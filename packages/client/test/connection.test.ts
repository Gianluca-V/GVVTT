import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Campaigns, type LiveServer, startLiveServer, Store, Table } from "@gvvtt/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CommandFailure, LiveConnection } from "../src/live/connection";

const GM = { role: "gm", name: "GM" } as const;

describe("live connection", () => {
  let store: Store;
  let table: Table;
  let server: LiveServer;
  let connections: LiveConnection[];

  const connect = (key: string, port = server.port) => {
    const connection = new LiveConnection({
      url: `ws://127.0.0.1:${port}/live`,
      key,
      retryDelays: [10, 20],
    });
    connections.push(connection);
    return connection;
  };
  const status = (connection: LiveConnection, expected: string) =>
    vi.waitFor(() => expect(connection.getSnapshot().status).toBe(expected), 3000);

  beforeEach(async () => {
    connections = [];
    store = new Store(":memory:");
    table = new Table(store);
    server = await startLiveServer(table, { gmKey: "gm-key", port: 0 });
  });
  afterEach(async () => {
    for (const connection of connections) connection.close();
    await server.close();
    store.close();
  });

  const createNote = (id: string) =>
    table.execute(GM, { type: "entity.create", kind: "journal", data: { id, title: id } });

  it("receives the view of the table and later changes", async () => {
    createNote("first");
    const gm = connect("gm-key");
    expect(gm.getSnapshot().status).toBe("connecting");
    await status(gm, "online");
    expect(gm.getSnapshot().role).toBe("gm");
    expect(gm.getSnapshot().entries.get("journal:first")).toMatchObject({ title: "first" });

    const before = gm.getSnapshot();
    const listener = vi.fn();
    const stop = gm.subscribe(listener);
    createNote("second");
    await vi.waitFor(() => expect(gm.getSnapshot().entries.has("journal:second")).toBe(true));
    expect(listener).toHaveBeenCalled();
    // React compares snapshots by identity, so a published snapshot never changes.
    expect(before.entries.has("journal:second")).toBe(false);
    expect(gm.getSnapshot().entries.get("journal:first")).toBe(before.entries.get("journal:first"));

    stop();
    listener.mockClear();
    table.execute(GM, { type: "entity.delete", kind: "journal", id: "first" });
    await vi.waitFor(() => expect(gm.getSnapshot().entries.has("journal:first")).toBe(false));
    expect(listener).not.toHaveBeenCalled();
  });

  it("runs commands and reports why one was rejected", async () => {
    const gm = connect("gm-key");
    await status(gm, "online");
    const [invite, roll] = await Promise.all([
      gm.execute({ type: "player.invite", name: "Ana" }),
      gm.execute({ type: "roll.formula", formula: "1d20" }),
    ]);
    expect(invite).toMatchObject({ key: expect.any(String) });
    expect(roll).toMatchObject({ rollId: expect.any(Number) });

    const ana = connect((invite as { key: string }).key);
    await status(ana, "online");
    expect(ana.getSnapshot().role).toBe("player");
    const failure = await ana.execute({ type: "history.undo" }).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(CommandFailure);
    expect(failure).toMatchObject({ code: "forbidden" });
  });

  it("comes back by itself with what changed while it was away", async () => {
    createNote("old");
    const gm = connect("gm-key");
    await status(gm, "online");
    const { port } = server;
    await server.close();
    await status(gm, "reconnecting");
    // The last known table stays on screen, but nothing can be sent.
    expect(gm.getSnapshot().entries.has("journal:old")).toBe(true);
    await expect(gm.execute({ type: "history.undo" })).rejects.toMatchObject({ code: "offline" });

    table.execute(GM, { type: "entity.delete", kind: "journal", id: "old" });
    createNote("new");
    server = await startLiveServer(table, { gmKey: "gm-key", port });
    await status(gm, "online");
    expect([...gm.getSnapshot().entries.keys()].filter((key) => key.startsWith("journal"))).toEqual([
      "journal:new",
    ]);
  });

  it("says that the outcome is unknown when the connection drops during a command", async () => {
    const gm = connect("gm-key");
    await status(gm, "online");
    const pending = gm.execute({ type: "roll.formula", formula: "1d20" });
    const outcome = expect(pending).rejects.toMatchObject({ code: "interrupted" });
    await server.close();
    await outcome;
    server = await startLiveServer(table, { gmKey: "gm-key", port: 0 });
  });

  it("stops retrying when the key is not valid", async () => {
    const stranger = connect("wrong");
    await status(stranger, "unauthorized");
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(stranger.getSnapshot()).toMatchObject({ status: "unauthorized", role: undefined });
  });

  it("waits while the campaign is not hosted, and goes in when it opens", async () => {
    const folder = mkdtempSync(join(tmpdir(), "gvvtt-hosted-"));
    const campaigns = new Campaigns(folder);
    await server.close();
    server = await startLiveServer(campaigns, { gmKey: "gm-key", port: 0 });
    try {
      const { key } = campaigns.get("main")?.execute(GM, { type: "player.invite", name: "Ana" }) as { key: string };
      const gm = connect("gm-key");
      const ana = connect(key);
      await status(ana, "offline");
      await vi.waitFor(() => expect(gm.getSnapshot().isHosted).toBe(false));
      campaigns.host("main", true);
      await status(ana, "online");
      await vi.waitFor(() => expect(gm.getSnapshot().isHosted).toBe(true));
      expect(ana.getSnapshot().isHosted).toBeUndefined();
      expect(ana.getSnapshot().entries.size).toBeGreaterThan(0);
      campaigns.host("main", false);
      await status(ana, "offline");
      expect(ana.getSnapshot().entries.size).toBe(0);
    } finally {
      for (const connection of connections) connection.close();
      await server.close();
      campaigns.close();
      rmSync(folder, { recursive: true, force: true });
      server = await startLiveServer(table, { gmKey: "gm-key", port: 0 });
    }
  });

  it("forgets the table when the key stops being valid", async () => {
    createNote("first");
    const { playerId, key } = table.execute(GM, { type: "player.invite", name: "Ana" }) as {
      playerId: string;
      key: string;
    };
    const ana = connect(key);
    await status(ana, "online");
    table.execute(GM, { type: "player.new-key", playerId });
    await status(ana, "unauthorized");
    expect(ana.getSnapshot().entries.size).toBe(0);
  });
});
