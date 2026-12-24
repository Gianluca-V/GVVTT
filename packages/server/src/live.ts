import { createHash, timingSafeEqual } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { type WebSocket, WebSocketServer } from "ws";
import { z } from "zod";
import { type Campaigns, type Hall, hallOf } from "./campaigns";
import type { Command } from "./commands";
import type { Cue, StagedCue } from "./cues";
import { TableError } from "./errors";
import { People, type PeopleMessage } from "./people";
import { Platform } from "./platform";
import { GM_ID, idOfActor, type Signal, signalFor } from "./signals";
import { type Actor, Table } from "./table";
import { cueFor } from "./view";
import { type VoiceMessage, VoiceRoom } from "./voice";
import { createWebHandler, type WebOptions } from "./web";

const ClientMessageSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("hello"),
    key: z.string().min(1).max(200),
    /** The GM sees what this player sees, without being able to change anything. */
    as: z.string().min(1).max(100).optional(),
    /** Where the GM wants to go. The key of a player already says it. */
    campaign: z.string().max(100).optional(),
  }),
  z.strictObject({ type: z.literal("command"), id: z.int().min(0), command: z.unknown() }),
  z.strictObject({
    type: z.literal("hand"),
    up: z.boolean(),
    /** For the GM: whose hand goes down. */
    of: z.string().max(100).optional(),
  }),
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
      /** Whoever helps the GM does not decide who plays, nor keeps the campaigns. */
      isAssistant?: true;
      campaign: string;
      /** The clock of the server, by which everybody hears the same at once. */
      now: number;
      /** Servers that tell a page its public address, to talk over the internet. */
      stun?: string[];
    }
  | VoiceMessage
  | PeopleMessage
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
/** Standard close code for something that begins again: whoever was there comes back. */
const CLOSE_RESTART = 1012;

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

/** Where somebody sits. */
interface Seat {
  key: string;
  as?: string | undefined;
  campaign: string;
  table: Table;
  actor: Actor;
}

/** An assistant is there as themselves, although they do what the GM does. */
const personOf = (actor: Actor): string =>
  actor.role === "gm" ? (actor.assistant ?? GM_ID) : actor.playerId;

/** Everybody who is at one table. */
class Place {
  readonly connections = new Set<Connection>();
  readonly room = new VoiceRoom<Connection>((connection, message) => connection.send(message));
  readonly people = new People<Connection>();
  private readonly stops: (() => void)[];

  constructor(readonly table: Table) {
    this.stops = [
      table.subscribe(() => {
        this.each((connection) => connection.refresh());
        this.showPeople();
      }),
      table.onCue((cue) => this.each((connection) => connection.show(cue))),
      table.onSignal((signal) => this.each((connection) => connection.point(signal))),
    ];
  }

  showVoice(): void {
    this.each((connection) => connection.showVoice());
  }

  /** Only to those for whom something changed. */
  showPeople(): void {
    const nameOf = (id: string) => this.table.store.get("player", id)?.name ?? "GM";
    this.each((connection) => connection.showPeople(this.people, nameOf));
  }

  close(): void {
    for (const stop of this.stops) stop();
  }

  private each(act: (connection: Connection) => void): void {
    for (const connection of this.connections) act(connection);
  }
}

/** `where` is one table, or the campaigns of a folder. */
export async function startLiveServer(
  where: Table | Campaigns,
  { gmKey, port, host = "127.0.0.1", stun, ...web }: LiveServerOptions,
): Promise<LiveServer> {
  const hall: Hall = where instanceof Table ? hallOf(where) : where;
  /** The GM goes to the campaign that they say, or to the first one. */
  const find = (key: string, wanted?: string): Seat | undefined => {
    const ids = hall.ids();
    if (sameKey(key, gmKey)) {
      const campaign = wanted !== undefined && ids.includes(wanted) ? wanted : ids[0];
      const table = campaign === undefined ? undefined : hall.get(campaign);
      return campaign && table ? { key, campaign, table, actor: { role: "gm", name: "GM" } } : undefined;
    }
    for (const campaign of ids) {
      const table = hall.get(campaign);
      const actor = table?.authenticate(key);
      if (table && actor) return { key, campaign, table, actor };
    }
    return undefined;
  };
  const platform =
    where instanceof Table || !web.assetsFolder
      ? undefined
      : new Platform(where, web.assetsFolder, (key) => {
          if (sameKey(key, gmKey)) return { actor: { role: "gm", name: "GM" } };
          return find(key);
        });
  const http = createServer(createWebHandler(web, (key) => find(key)?.actor, platform));
  const sockets = new WebSocketServer({ server: http, path: "/live", maxPayload: MAX_MESSAGE });
  // The HTTP server reports its errors below; without this, they would also stop the process.
  sockets.on("error", () => {});
  const connections = new Set<Connection>();
  const places = new Map<Table, Place>();
  const sit = (connection: Connection, table: Table): Place => {
    const place = places.get(table) ?? new Place(table);
    places.set(table, place);
    place.connections.add(connection);
    return place;
  };

  sockets.on("connection", (socket) => {
    const connection = new Connection(socket, find, sit, stun);
    connections.add(connection);
    socket.on("close", () => {
      connections.delete(connection);
      connection.leave();
    });
  });
  const unwatch = hall.onGone((table) => {
    const place = places.get(table);
    places.delete(table);
    place?.close();
    for (const connection of place?.connections ?? []) connection.restart();
  });

  await new Promise<void>((resolve, reject) => {
    http.once("error", reject);
    http.listen(port, host, resolve);
  });

  const heartbeat = setInterval(() => {
    for (const connection of connections) connection.checkAlive();
  }, HEARTBEAT);

  return {
    port: (http.address() as AddressInfo).port,
    http,
    async close() {
      clearInterval(heartbeat);
      unwatch();
      for (const place of places.values()) place.close();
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
  private session: Seat | undefined;
  private place: Place | undefined;
  /** What the client already has, serialized, to send only the differences. */
  private sent = new Map<string, string>();
  private sentPeople = "";
  private alive = true;
  private readonly helloTimer: NodeJS.Timeout;

  constructor(
    private readonly socket: WebSocket,
    private readonly find: (key: string, campaign?: string) => Seat | undefined,
    private readonly sit: (connection: Connection, table: Table) => Place,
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

  leave(): void {
    this.session = undefined;
    this.place?.connections.delete(this);
    this.place?.people.leave(this);
    this.place?.showPeople();
    if (this.place?.room.leave(this)) this.place.showVoice();
  }

  /** The table is not what it was: the page comes back and gets everything again. */
  restart(): void {
    this.session = undefined;
    this.socket.close(CLOSE_RESTART, "restart");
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
    const seat = this.seatOf(this.session);
    const { table, actor: before } = this.session;
    if (seat?.table !== table) {
      this.reject();
      return;
    }
    const { actor } = seat;
    // Somebody began or stopped helping the GM: the page is another one.
    if (actor.role !== before.role) {
      this.restart();
      return;
    }
    this.session = seat;

    let view: ReadonlyMap<string, unknown>;
    try {
      view = table.view(actor);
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
    const cue = cueFor(this.session.table, this.session.actor, staged);
    if (cue) this.send({ type: "cue", cue });
  }

  point(staged: Signal): void {
    if (!this.session) return;
    const signal = signalFor(this.session.table, this.session.actor, staged);
    if (signal) this.send({ type: "signal", signal });
  }

  /** Only the GM can look at the table as somebody else. */
  private seatOf({ key, as, campaign }: Pick<Seat, "key" | "as"> & { campaign?: string | undefined }) {
    const seat = this.find(key, campaign);
    if (as === undefined || !seat) return seat;
    const player = seat.table.store.get("player", as);
    // Not as another assistant, who sees everything.
    const isThere = seat.actor.role === "gm" && player !== undefined && player.role !== "assistant";
    const actor: Actor = { role: "player", playerId: as };
    return isThere ? { ...seat, as, actor } : undefined;
  }

  private receive(text: string): void {
    const message = parseMessage(text);
    if (!this.session) {
      const seat = message?.type === "hello" ? this.seatOf(message) : undefined;
      if (message?.type !== "hello" || !seat) {
        this.reject();
        return;
      }
      clearTimeout(this.helloTimer);
      const { as } = message;
      const { actor, campaign, table } = seat;
      this.session = seat;
      this.place = this.sit(this, table);
      this.send({
        type: "welcome",
        role: actor.role,
        campaign,
        ...(as === undefined ? {} : { isWatching: true }),
        ...(actor.role === "gm" && actor.assistant !== undefined ? { isAssistant: true } : {}),
        now: Date.now(),
        ...(this.stun?.length ? { stun: this.stun } : {}),
      });
      this.refresh();
      // Whoever only looks at the table as somebody else is not another one there.
      if (as === undefined) this.place.people.sit(this, personOf(actor));
      this.place.showPeople();
      if (!this.place.room.isEmpty) this.showVoice();
      return;
    }
    if (message?.type === "command" && this.session.as !== undefined) {
      const error = { code: "forbidden", message: "Whoever only looks changes nothing" };
      this.send({ type: "result", id: message.id, ok: false, error });
      return;
    }
    if (message?.type === "command") {
      this.execute(this.session, message.id, message.command);
      return;
    }
    if (message?.type === "hand") {
      const { actor, as } = this.session;
      const own = personOf(actor);
      const id = actor.role === "gm" && !message.up ? (message.of ?? own) : own;
      if (as === undefined) this.place?.people.raise(id, message.up);
      this.place?.showPeople();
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
    if (this.session) this.place?.room.show(this);
  }

  showPeople(people: People<Connection>, nameOf: (id: string) => string): void {
    if (!this.session) return;
    const list = people.list(personOf(this.session.actor), nameOf);
    const text = JSON.stringify(list);
    if (text === this.sentPeople) return;
    this.sentPeople = text;
    this.send({ type: "people", people: list });
  }

  private talk(message: ClientMessage): void {
    const { session, place } = this;
    if (!session || !place) return;
    const { actor, table } = session;
    if (message.type === "voice.signal") return place.room.signal(this, message.to, message.data);
    if (message.type === "voice.join") {
      place.room.join(this, { by: idOfActor(actor), name: table.nameOf(actor) });
    } else {
      place.room.leave(this);
    }
    place.showVoice();
  }

  private execute({ actor, table }: Seat, id: number, command: unknown): void {
    try {
      const result = table.execute(actor, command as Command);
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
