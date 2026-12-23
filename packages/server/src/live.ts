import { createHash, timingSafeEqual } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { type WebSocket, WebSocketServer } from "ws";
import { z } from "zod";
import type { Command } from "./commands";
import type { Cue, StagedCue } from "./cues";
import { TableError } from "./errors";
import { idOfActor, type Signal, signalFor } from "./signals";
import type { Actor, Table } from "./table";
import { cueFor } from "./view";
import { type VoiceMessage, VoiceRoom } from "./voice";
import { createWebHandler, type WebOptions } from "./web";

const ClientMessageSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("hello"),
    key: z.string().min(1).max(200),
    /** The GM sees what this player sees, without being able to change anything. */
    as: z.string().min(1).max(100).optional(),
  }),
  z.strictObject({ type: z.literal("command"), id: z.int().min(0), command: z.unknown() }),
  z.strictObject({ type: z.literal("voice.join") }),
  z.strictObject({ type: z.literal("voice.leave") }),
  z.strictObject({ type: z.literal("voice.signal"), to: z.string().max(100), data: z.unknown() }),
]);

type ClientMessage = z.infer<typeof ClientMessageSchema>;

export type ServerMessage =
  | {
      type: "welcome";
      role: Actor["role"];
      isWatching?: true;
      /** The clock of the server, by which everybody hears the same at once. */
      now: number;
      /** Servers that tell a page its public address, to talk over the internet. */
      stun?: string[];
    }
  | VoiceMessage
  /** Changes to the view of this person; the first one contains everything. */
  | { type: "patch"; set: Record<string, unknown>; remove: string[] }
  /** Something to show once. Whoever is not there misses it. */
  | { type: "cue"; cue: Cue }
  | { type: "signal"; signal: Signal }
  | { type: "result"; id: number; ok: true; result: unknown }
  | { type: "result"; id: number; ok: false; error: { code: string; message: string } };

/** Close code for a missing, wrong or replaced key. */
export const CLOSE_UNAUTHORIZED = 4001;
/** Standard close code for a message that breaks the protocol. */
const CLOSE_INVALID = 1008;

const HELLO_TIMEOUT = 10_000;
const HEARTBEAT = 30_000;
const MAX_MESSAGE = 1024 * 1024;

export interface LiveServerOptions extends WebOptions {
  gmKey: string;
  port: number;
  host?: string;
  /** Such as `stun:example.org:3478`. Without any, people talk only within the same network. */
  stun?: string[] | undefined;
}

export interface LiveServer {
  port: number;
  http: Server;
  close(): Promise<void>;
}

export async function startLiveServer(
  table: Table,
  { gmKey, port, host = "127.0.0.1", stun, ...web }: LiveServerOptions,
): Promise<LiveServer> {
  const authenticate = (key: string): Actor | undefined =>
    sameKey(key, gmKey) ? { role: "gm", name: "GM" } : table.authenticate(key);
  const http = createServer(createWebHandler(web, authenticate));
  const sockets = new WebSocketServer({ server: http, path: "/live", maxPayload: MAX_MESSAGE });
  // The HTTP server reports its errors below; without this, they would also stop the process.
  sockets.on("error", () => {});
  const connections = new Set<Connection>();
  const room = new VoiceRoom<Connection>((connection, message) => connection.send(message));
  const showRoom = () => {
    for (const connection of connections) connection.showVoice();
  };

  sockets.on("connection", (socket) => {
    const connection = new Connection(socket, table, authenticate, room, showRoom, stun);
    connections.add(connection);
    socket.on("close", () => {
      connections.delete(connection);
      if (room.leave(connection)) showRoom();
    });
  });

  await new Promise<void>((resolve, reject) => {
    http.once("error", reject);
    http.listen(port, host, resolve);
  });

  const unsubscribe = table.subscribe(() => {
    for (const connection of connections) connection.refresh();
  });
  const uncue = table.onCue((cue) => {
    for (const connection of connections) connection.show(cue);
  });
  const unsignal = table.onSignal((signal) => {
    for (const connection of connections) connection.point(signal);
  });
  const heartbeat = setInterval(() => {
    for (const connection of connections) connection.checkAlive();
  }, HEARTBEAT);

  return {
    port: (http.address() as AddressInfo).port,
    http,
    async close() {
      clearInterval(heartbeat);
      unsubscribe();
      uncue();
      unsignal();
      for (const socket of sockets.clients) socket.terminate();
      await new Promise((resolve) => sockets.close(resolve));
      const closed = new Promise((resolve) => http.close(resolve));
      // Otherwise an upload that never ends would keep the table open.
      http.closeAllConnections();
      await closed;
    },
  };
}

class Connection {
  private session: { key: string; as?: string | undefined; actor: Actor } | undefined;
  /** What the client already has, serialized, to send only the differences. */
  private sent = new Map<string, string>();
  private alive = true;
  private readonly helloTimer: NodeJS.Timeout;

  constructor(
    private readonly socket: WebSocket,
    private readonly table: Table,
    private readonly authenticate: (key: string) => Actor | undefined,
    private readonly room: VoiceRoom<Connection>,
    private readonly showRoom: () => void,
    private readonly stun: string[] | undefined,
  ) {
    this.helloTimer = setTimeout(() => this.reject(), HELLO_TIMEOUT);
    socket.on("message", (raw) => this.receive(String(raw)));
    socket.on("pong", () => {
      this.alive = true;
    });
    socket.on("error", () => socket.terminate());
    socket.on("close", () => clearTimeout(this.helloTimer));
  }

  checkAlive(): void {
    if (!this.alive) {
      this.socket.terminate();
      return;
    }
    this.alive = false;
    this.socket.ping();
  }

  refresh(): void {
    if (!this.session || this.socket.readyState !== this.socket.OPEN) return;
    // The key may have been replaced, or the player removed, since the last change.
    const actor = this.whoIs(this.session);
    if (!actor) {
      this.reject();
      return;
    }

    let view: ReadonlyMap<string, unknown>;
    try {
      view = this.table.view(actor);
    } catch (error) {
      // The client keeps what it had and catches up with the next change.
      console.error("A view cannot be computed", error);
      return;
    }
    const next = new Map<string, string>();
    const set: Record<string, unknown> = {};
    for (const [key, value] of view) {
      const text = JSON.stringify(value);
      next.set(key, text);
      if (this.sent.get(key) !== text) set[key] = value;
    }
    const remove = [...this.sent.keys()].filter((key) => !next.has(key));
    this.sent = next;
    if (Object.keys(set).length > 0 || remove.length > 0) {
      this.send({ type: "patch", set, remove });
    }
  }

  show(staged: StagedCue): void {
    if (!this.session) return;
    const cue = cueFor(this.table, this.session.actor, staged);
    if (cue) this.send({ type: "cue", cue });
  }

  point(staged: Signal): void {
    if (!this.session) return;
    const signal = signalFor(this.table, this.session.actor, staged);
    if (signal) this.send({ type: "signal", signal });
  }

  /** Only the GM can look at the table as somebody else. */
  private whoIs({ key, as }: { key: string; as?: string | undefined }): Actor | undefined {
    const actor = this.authenticate(key);
    if (as === undefined || !actor) return actor;
    const isThere = actor.role === "gm" && this.table.store.get("player", as) !== undefined;
    return isThere ? { role: "player", playerId: as } : undefined;
  }

  private receive(text: string): void {
    const message = parseMessage(text);
    if (!this.session) {
      const actor = message?.type === "hello" ? this.whoIs(message) : undefined;
      if (message?.type !== "hello" || !actor) {
        this.reject();
        return;
      }
      clearTimeout(this.helloTimer);
      const { key, as } = message;
      this.session = { key, as, actor };
      this.send({
        type: "welcome",
        role: actor.role,
        ...(as === undefined ? {} : { isWatching: true }),
        now: Date.now(),
        ...(this.stun?.length ? { stun: this.stun } : {}),
      });
      this.refresh();
      if (!this.room.isEmpty) this.showVoice();
      return;
    }
    if (message?.type === "command" && this.session.as !== undefined) {
      const error = { code: "forbidden", message: "Whoever only looks changes nothing" };
      this.send({ type: "result", id: message.id, ok: false, error });
      return;
    }
    if (message?.type === "command") {
      this.execute(this.session.actor, message.id, message.command);
      return;
    }
    if (message?.type.startsWith("voice.")) {
      if (this.session.as === undefined) this.talk(message);
      return;
    }
    // Whoever sent it may be waiting for an answer.
    const id = idOf(text);
    if (id === undefined) {
      this.socket.close(CLOSE_INVALID, "invalid message");
      return;
    }
    const error = { code: "invalid", message: "That message is not valid" };
    this.send({ type: "result", id, ok: false, error });
  }

  showVoice(): void {
    if (this.session) this.room.show(this);
  }

  private talk(message: ClientMessage): void {
    const actor = this.session?.actor;
    if (!actor) return;
    if (message.type === "voice.signal") return this.room.signal(this, message.to, message.data);
    if (message.type === "voice.join") {
      this.room.join(this, { by: idOfActor(actor), name: this.table.nameOf(actor) });
    } else {
      this.room.leave(this);
    }
    this.showRoom();
  }

  private execute(actor: Actor, id: number, command: unknown): void {
    try {
      const result = this.table.execute(actor, command as Command);
      this.send({ type: "result", id, ok: true, result });
    } catch (error) {
      if (!(error instanceof TableError)) console.error("Unexpected command failure", error);
      const { code, message } =
        error instanceof TableError ? error : { code: "internal", message: "Unexpected error" };
      this.send({ type: "result", id, ok: false, error: { code, message } });
    }
  }

  private reject(): void {
    this.session = undefined;
    this.socket.close(CLOSE_UNAUTHORIZED, "unauthorized");
  }

  send(message: ServerMessage): void {
    if (this.socket.readyState === this.socket.OPEN) this.socket.send(JSON.stringify(message));
  }
}

function parseMessage(text: string) {
  try {
    return ClientMessageSchema.safeParse(JSON.parse(text)).data;
  } catch {
    return undefined;
  }
}

/** The id of a message that is not valid, if it has one. */
function idOf(text: string): number | undefined {
  try {
    return z.object({ id: z.int().min(0) }).safeParse(JSON.parse(text)).data?.id;
  } catch {
    return undefined;
  }
}

function sameKey(a: string, b: string): boolean {
  const digest = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(digest(a), digest(b));
}
