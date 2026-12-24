import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WebSocket from "ws";
import { type LiveServer, startLiveServer } from "../src/index";
import { createEncounter } from "./helpers";

type Message = Record<string, unknown> & { type: string };

/** A client that keeps its own copy of the view, as the browser will. */
class Client {
  readonly state = new Map<string, unknown>();
  readonly received: Message[] = [];
  closeCode: number | undefined;
  private readonly socket: WebSocket;
  private waiting: (() => void)[] = [];
  private nextId = 1;

  constructor(url: string) {
    this.socket = new WebSocket(url);
    this.socket.on("message", (raw) => {
      const message = JSON.parse(String(raw)) as Message;
      this.received.push(message);
      if (message.type === "patch") {
        const { set, remove } = message as unknown as {
          set: Record<string, unknown>;
          remove: string[];
        };
        for (const [key, value] of Object.entries(set)) this.state.set(key, value);
        for (const key of remove) this.state.delete(key);
      }
      this.wake();
    });
    this.socket.on("close", (code) => {
      this.closeCode = code;
      this.wake();
    });
    this.socket.on("error", () => this.wake());
  }

  async until(condition: () => boolean): Promise<void> {
    const deadline = Date.now() + 2000;
    while (!condition()) {
      if (Date.now() > deadline) throw new Error("Timed out waiting for the server");
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, 50);
        this.waiting.push(() => {
          clearTimeout(timer);
          resolve();
        });
      });
    }
  }

  async send(message: unknown): Promise<void> {
    await this.until(() => this.socket.readyState === WebSocket.OPEN);
    this.socket.send(typeof message === "string" ? message : JSON.stringify(message));
  }

  async join(key: string): Promise<void> {
    await this.send({ type: "hello", key });
    await this.until(() => this.state.size > 0 || this.closeCode !== undefined);
  }

  async run(command: unknown): Promise<Message> {
    const id = this.nextId++;
    await this.send({ type: "command", id, command });
    const find = () => this.received.find((m) => m.type === "result" && m.id === id);
    await this.until(() => find() !== undefined);
    return find() as Message;
  }

  close(): void {
    this.socket.close();
  }

  private wake(): void {
    const waiting = this.waiting;
    this.waiting = [];
    for (const resolve of waiting) resolve();
  }
}

describe("live server", () => {
  let server: LiveServer;
  let context: ReturnType<typeof createEncounter>;
  let clients: Client[];
  const connect = () => {
    const client = new Client(`ws://127.0.0.1:${server.port}/live`);
    clients.push(client);
    return client;
  };

  beforeEach(async () => {
    clients = [];
    context = createEncounter();
    server = await startLiveServer(context.table, { gmKey: "gm-key", port: 0 });
  });
  afterEach(async () => {
    for (const client of clients) client.close();
    await server.close();
  });

  it("gives each person their own view and sends changes to everyone", async () => {
    const [gm, ana] = [connect(), connect()];
    await Promise.all([gm.join("gm-key"), ana.join(context.invite.key)]);
    expect(gm.state.has("npc:goblin")).toBe(true);
    expect(ana.state.has("npc:goblin")).toBe(false);

    const move = { type: "token.move", tokenId: "t-aria", path: [{ x: 2, y: 2, elevation: 0 }] };
    expect(await ana.run(move)).toMatchObject({ ok: true, result: { distance: 10 } });
    const position = { x: 2, y: 2, elevation: 0 };
    await gm.until(
      () => JSON.stringify(gm.state.get("token:t-aria")).includes(JSON.stringify(position)),
    );
    expect(ana.state.get("token:t-aria")).toMatchObject({ position });
  });

  it("tells who is there, with one place for all the pages of a person, and who wants to speak", async () => {
    const [gm, ana, other] = [connect(), connect(), connect()];
    const people = (client: Client) =>
      (client.received.findLast(({ type }) => type === "people")?.people ?? []) as object[];
    await gm.join("gm-key");
    await ana.join(context.invite.key);
    const { playerId } = context.invite;
    await gm.until(() => people(gm).length === 2);
    expect(people(gm)).toEqual([
      { id: ":gm", name: "GM", self: true },
      { id: playerId, name: "Ana" },
    ]);
    await other.join(context.invite.key);
    await ana.send({ type: "hand", up: true });
    await gm.until(() => JSON.stringify(people(gm)).includes("hand"));
    expect(people(gm)).toEqual([
      { id: playerId, name: "Ana", hand: true },
      { id: ":gm", name: "GM", self: true },
    ]);
    // Only the GM lowers the hand of somebody else.
    await gm.send({ type: "hand", up: false, of: playerId });
    await ana.until(() => !JSON.stringify(people(ana)).includes("hand"));

    await ana.send({ type: "hand", up: true });
    await gm.until(() => JSON.stringify(people(gm)).includes("hand"));
    ana.close();
    other.close();
    await gm.until(() => people(gm).length === 1);
    expect(people(gm)).toEqual([{ id: ":gm", name: "GM", self: true }]);
  });

  it("does not count whoever looks as a player, and asks everybody to stop without a name", async () => {
    const [gm, watcher, ana] = [connect(), connect(), connect()];
    await gm.join("gm-key");
    await watcher.send({ type: "hello", key: "gm-key", as: context.invite.playerId });
    await watcher.until(() => watcher.state.size > 0);
    expect(gm.received.filter(({ type }) => type === "people").at(-1)?.people).toHaveLength(1);
    await ana.join(context.invite.key);
    expect(await ana.run({ type: "signal.stop" })).toMatchObject({ ok: true });
    await gm.until(() => gm.received.some(({ type }) => type === "signal"));
    expect(gm.received.find(({ type }) => type === "signal")).toEqual({
      type: "signal",
      signal: { kind: "stop" },
    });
  });

  it("adds and removes a token when the GM shows or hides it", async () => {
    const [gm, ana] = [connect(), connect()];
    await Promise.all([gm.join("gm-key"), ana.join(context.invite.key)]);
    const hide = (hidden: boolean) =>
      gm.run({ type: "entity.update", kind: "token", id: "t-assassin", patch: { hidden } });
    await hide(false);
    await ana.until(() => ana.state.has("token:t-assassin"));
    await hide(true);
    await ana.until(() => !ana.state.has("token:t-assassin"));
  });

  it("tells what happens after the change that it comes from, without saving it", async () => {
    const [gm, ana] = [connect(), connect()];
    await Promise.all([gm.join("gm-key"), ana.join(context.invite.key)]);
    const actor = { kind: "npc", id: "goblin" };
    await gm.run({ type: "condition.set", actor, add: ["prone"] });
    await ana.until(() => ana.received.some(({ type }) => type === "cue"));
    expect(ana.received.slice(-2).map(({ type }) => type)).toEqual(["patch", "cue"]);
    expect(ana.received.at(-1)).toEqual({
      type: "cue",
      cue: { happening: { kind: "condition", condition: "prone" }, tokenId: "t-goblin" },
    });
    await gm.run({ type: "hp.adjust", actor: { kind: "npc", id: "assassin" }, damage: 1 });
    await ana.run({ type: "roll.formula", formula: "1d6" });
    expect(ana.received.filter(({ type }) => type === "cue")).toHaveLength(1);
  });

  it("never sends a secret to a player, not even in passing", async () => {
    const [gm, ana] = [connect(), connect()];
    await Promise.all([gm.join("gm-key"), ana.join(context.invite.key)]);
    await gm.run({
      type: "entity.update",
      kind: "npc",
      id: "goblin",
      patch: { gmNotes: "SECRET-NEW", damageTaken: 7 },
    });
    await ana.until(() => JSON.stringify(ana.state.get("token:t-goblin")).includes("bloodied"));
    expect(JSON.stringify(ana.received)).not.toMatch(/SECRET-(?!ARIA)/);
  });

  it("reports rejected commands without closing the connection", async () => {
    const ana = connect();
    await ana.join(context.invite.key);
    expect(await ana.run({ type: "history.undo" })).toMatchObject({
      ok: false,
      error: { code: "forbidden" },
    });
    expect(await ana.run({ type: "nonsense" })).toMatchObject({
      ok: false,
      error: { code: "invalid" },
    });
    expect(await ana.run({ type: "roll.formula", formula: "1d20" })).toMatchObject({ ok: true });
  });

  it("survives a view that fails and reports a port in use", async () => {
    const silence = vi.spyOn(console, "error").mockImplementation(() => {});
    const gm = connect();
    await gm.join("gm-key");
    const view = context.table.view.bind(context.table);
    context.table.view = () => {
      throw new Error("broken view");
    };
    expect(await gm.run({ type: "roll.formula", formula: "1d20" })).toMatchObject({ ok: true });
    const late = connect();
    await late.send({ type: "hello", key: "gm-key" });
    await late.until(() => late.received.length > 0);
    context.table.view = view;
    await gm.run({ type: "roll.formula", formula: "1d20" });
    await late.until(() => late.state.has("npc:goblin"));
    silence.mockRestore();

    await expect(
      startLiveServer(context.table, { gmKey: "x", port: server.port }),
    ).rejects.toThrow("EADDRINUSE");
  });

  it("answers malformed messages from people who already joined", async () => {
    const [gm, broken] = [connect(), connect()];
    await Promise.all([gm.join("gm-key"), broken.join("gm-key")]);
    const command = { type: "roll.formula", formula: "1d20" };
    await gm.send({ type: "command", id: 7, command, extra: true });
    await gm.until(() => gm.received.some((message) => message.type === "result"));
    expect(gm.received.at(-1)).toMatchObject({ id: 7, ok: false, error: { code: "invalid" } });
    // Without an id there is nobody to answer to, so the connection starts over.
    await broken.send("{");
    await broken.until(() => broken.closeCode !== undefined);
    expect(broken.closeCode).toBe(1008);
  });

  it("leaves nothing behind when the port is in use", async () => {
    const subscribe = vi.spyOn(context.table, "subscribe");
    await expect(startLiveServer(context.table, { gmKey: "x", port: server.port })).rejects.toThrow();
    expect(subscribe).not.toHaveBeenCalled();
  });

  it("rejects wrong keys and commands before joining", async () => {
    const wrong = connect();
    await wrong.join("not-a-key");
    expect(wrong.closeCode).toBe(4001);

    const eager = connect();
    await eager.send({ type: "command", id: 1, command: { type: "history.undo" } });
    await eager.until(() => eager.closeCode !== undefined);
    expect(eager.closeCode).toBe(4001);
    expect(eager.received).toEqual([]);

    const broken = connect();
    await broken.send("{");
    await broken.until(() => broken.closeCode !== undefined);
    expect(broken.closeCode).toBe(4001);
  });

  it("lets a player come back with the same key and disconnects revoked ones", async () => {
    const first = connect();
    await first.join(context.invite.key);
    first.close();
    await first.until(() => first.closeCode !== undefined);
    const again = connect();
    await again.join(context.invite.key);
    expect(again.state.get("character:aria")).toMatchObject({ backstory: "SECRET-ARIA" });

    context.gm({ type: "player.new-key", playerId: context.invite.playerId });
    await again.until(() => again.closeCode !== undefined);
    expect(again.closeCode).toBe(4001);
  });

  it("lets the GM look at the table as a player, without touching anything", async () => {
    const watcher = connect();
    await watcher.send({ type: "hello", key: "gm-key", as: "ana" });
    await watcher.until(() => watcher.state.size > 0);
    expect(watcher.received[0]).toMatchObject({ type: "welcome", role: "player", isWatching: true });
    expect(watcher.state.has("npc:goblin")).toBe(false);
    expect(watcher.state.has("sheet:character:aria")).toBe(true);
    const moved = await watcher.run({ type: "token.move", tokenId: "t-aria", path: [{ x: 1, y: 1 }] });
    expect(moved).toMatchObject({ ok: false, error: { code: "forbidden" } });
  });

  it("does not let a player look as another", async () => {
    const spy = connect();
    await spy.send({ type: "hello", key: context.invite.key, as: "beto" });
    await spy.until(() => spy.closeCode !== undefined);
    expect(spy.closeCode).toBe(4001);
  });

  describe("voice", () => {
    type Member = { id: string; name: string; self?: true };
    const membersOf = (client: Client) =>
      (client.received.findLast(({ type }) => type === "voice")?.members ?? []) as Member[];
    const joined = async () => {
      const [gm, ana] = [connect(), connect()];
      await Promise.all([gm.join("gm-key"), ana.join(context.invite.key)]);
      return { gm, ana };
    };

    it("tells everybody who is talking, also those who come later", async () => {
      const { gm, ana } = await joined();
      await ana.send({ type: "voice.join" });
      await gm.until(() => membersOf(gm).length === 1);
      expect(membersOf(gm)[0]).toMatchObject({ name: "Ana" });
      expect(membersOf(gm)[0]).not.toHaveProperty("self");
      await ana.until(() => membersOf(ana)[0]?.self === true);
      const late = connect();
      await late.join("gm-key");
      await late.until(() => membersOf(late).length === 1);
      ana.close();
      await gm.until(() => membersOf(gm).length === 0);
    });

    it("carries what two of them need to connect, and only between them", async () => {
      const { gm, ana } = await joined();
      await ana.send({ type: "voice.join" });
      await gm.until(() => membersOf(gm).length === 1);
      const [target] = membersOf(gm);
      // Whoever is not talking cannot reach those who are.
      await gm.send({ type: "voice.signal", to: target?.id, data: { early: true } });
      await gm.send({ type: "voice.join" });
      await ana.until(() => membersOf(ana).length === 2);
      await gm.send({ type: "voice.signal", to: target?.id, data: { sdp: "offer" } });
      const signals = () => ana.received.filter(({ type }) => type === "voice.signal");
      await ana.until(() => signals().length > 0);
      const from = membersOf(ana).find(({ self }) => !self)?.id;
      expect(signals()).toEqual([{ type: "voice.signal", from, data: { sdp: "offer" } }]);
      expect(gm.received.some(({ type }) => type === "voice.signal")).toBe(false);
      await gm.send({ type: "voice.leave" });
      await ana.until(() => membersOf(ana).length === 1);
    });

    it("does not let somebody who only looks talk", async () => {
      const watcher = connect();
      await watcher.send({ type: "hello", key: "gm-key", as: "ana" });
      await watcher.until(() => watcher.state.size > 0);
      await watcher.send({ type: "voice.join" });
      expect(await watcher.run({ type: "roll.formula", formula: "1d6" })).toMatchObject({ ok: false });
      expect(membersOf(watcher)).toEqual([]);
    });
  });
});
