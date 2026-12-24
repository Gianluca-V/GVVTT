import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import {
  CLOSE_OFFLINE,
  CLOSE_UNAUTHORIZED,
  type Actor,
  type Backup,
  type CampaignInfo,
  Campaigns,
  type Command,
  type LiveServer,
  type ServerMessage,
  startLiveServer,
  Store,
} from "../src/index";
import { createEncounter, createTable, GM } from "./helpers";

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from("rest of the image"),
]);

type Body = string | Buffer<ArrayBuffer> | ArrayBuffer;

describe("assistants", () => {
  it("do what the GM does, except deciding who plays", () => {
    const { table, gm, store } = createEncounter();
    const { playerId, key } = gm({ type: "player.invite", name: "Caro" }) as Record<string, string>;
    expect(table.authenticate(key as string)).toEqual({ role: "player", playerId });
    gm({ type: "player.update", playerId: playerId as string, patch: { role: "assistant" } });
    const caro = table.authenticate(key as string) as Actor;
    expect(caro).toEqual({ role: "gm", name: "Caro", assistant: playerId });

    const run = (command: Command) => table.execute(caro, command);
    run({ type: "entity.update", kind: "npc", id: "goblin", patch: { ac: 17 } });
    expect(store.get("npc", "goblin")?.ac).toBe(17);
    expect(store.history(1)[0]?.author).toBe("Caro");
    expect(table.view(caro).get("npc:goblin")).toMatchObject({ gmNotes: "SECRET-GOBLIN" });

    const refused: Command[] = [
      { type: "player.invite", name: "Dani" },
      { type: "player.new-key", playerId: "ana" },
      { type: "player.update", playerId: "ana", patch: { role: "assistant" } },
      { type: "player.remove", playerId: "ana" },
    ];
    for (const command of refused) expect(() => run(command)).toThrow("Only the GM decides");
    // Nor by undoing what the GM decided.
    const { changeId } = gm({
      type: "player.update",
      playerId: "ana",
      patch: { name: "Anita" },
    }) as unknown as { changeId?: number };
    expect(() => run({ type: "history.undo", ...(changeId ? { changeId } : {}) })).toThrow(
      "Only the GM decides",
    );
    expect(() => run({ type: "history.undo" })).toThrow("Only the GM decides");
  });

  it("keep their own macros and dice", () => {
    const { table, gm, store } = createEncounter();
    gm({ type: "player.update", playerId: "ana", patch: { role: "assistant" } });
    const dice = { body: "#112233", ink: "#ffffff" };
    table.execute({ role: "gm", name: "Ana", assistant: "ana" }, { type: "profile.set", dice });
    expect(store.get("player", "ana")?.dice).toEqual(dice);
    expect(store.get("campaign", "main")?.dice).toBeUndefined();
  });
});

describe("free sheets", () => {
  const FIELDS = [
    { id: "might", label: "Fuerza", type: "number", value: 3 },
    { id: "hit", label: "Golpe", type: "roll", formula: "1d20 + [Fuerza]" },
  ];

  it("are written by their players, and read by the rest only when they are open", () => {
    const { table, gm, store, ana, beto } = createEncounter();
    const run = (command: Command, actor = ana) => table.execute(actor, command);
    run({ type: "entity.create", kind: "record", data: { id: "nave", name: "Nave", fields: FIELDS } });
    expect(store.get("record", "nave")?.players).toEqual(["ana"]);
    gm({ type: "entity.update", kind: "record", id: "nave", patch: { gmNotes: "SECRET" } });

    const seen = (actor: Actor) => table.view(actor).get("record:nave");
    expect(seen(ana)).toMatchObject({ name: "Nave", mine: true });
    expect(JSON.stringify(seen(ana))).not.toContain("SECRET");
    expect(seen(beto)).toBeUndefined();

    const patch = { fields: [{ ...FIELDS[0], value: 5 }] };
    const change: Command = { type: "entity.update", kind: "record", id: "nave", patch };
    run(change);
    expect(store.get("record", "nave")?.fields).toHaveLength(1);
    expect(() => run(change, beto)).toThrow('There is no record "nave"');
    gm({ type: "entity.update", kind: "record", id: "nave", patch: { open: true } });
    expect(seen(beto)).not.toHaveProperty("mine");
    expect(() => run(change, beto)).toThrow();
    // Only the GM decides whose it is.
    for (const other of [{ players: ["beto"] }, { gmNotes: "x" }, { open: false }]) {
      expect(() => run({ ...change, patch: other } as Command)).toThrow();
    }
    expect(() =>
      run({ type: "entity.create", kind: "record", data: { name: "X", players: ["beto"] } }),
    ).toThrow();
  });

  it("move their tokens", () => {
    const { table, gm, store, ana, beto } = createEncounter();
    gm({ type: "entity.create", kind: "record", data: { id: "nave", name: "Nave", players: ["ana"] } });
    gm({
      type: "entity.create",
      kind: "token",
      data: { id: "ship", sceneId: "cave", name: "Nave", record: "nave", position: { x: 8, y: 8 } },
    });
    const move: Command = { type: "token.move", tokenId: "ship", path: [{ x: 9, y: 8 }] };
    expect(() => table.execute(beto, move)).toThrow();
    table.execute(ana, move);
    expect(store.get("token", "ship")?.position).toMatchObject({ x: 9, y: 8 });
    expect(table.view(ana).get("token:ship")).toMatchObject({ record: "nave" });
    expect(table.view(beto).get("token:ship")).not.toHaveProperty("record");
  });
});

describe("campaigns", () => {
  let folder: string;
  let campaigns: Campaigns;
  let server: LiveServer;
  let now: Date;

  beforeEach(async () => {
    folder = mkdtempSync(join(tmpdir(), "gvvtt-campaigns-"));
    // A folder from before there could be several.
    const store = new Store(join(folder, "campaign.sqlite"));
    store.initialize("campaign", { name: "La primera" });
    store.close();
    now = new Date("2026-12-23T12:00:00.000Z");
    campaigns = new Campaigns(folder, { now: () => new Date(now) });
    campaigns.host("main", true);
    server = await startLiveServer(campaigns, {
      gmKey: "gm-key",
      port: 0,
      assetsFolder: join(folder, "assets"),
    });
  });
  afterEach(async () => {
    await server.close();
    campaigns.close();
    rmSync(folder, { recursive: true, force: true });
  });

  const table = (id = "main") => {
    const found = campaigns.get(id);
    if (!found) throw new Error(`No campaign ${id}`);
    return found;
  };
  const gm = (command: Command, id?: string) => table(id).execute(GM, command);
  const ask = (method: string, path: string, key = "gm-key", body?: Body) =>
    fetch(`http://127.0.0.1:${server.port}/api${path}`, {
      method,
      headers: { authorization: `Bearer ${key}` },
      ...(body === undefined ? {} : { body }),
    });
  async function json<T>(method: string, path: string, key?: string, body?: Body): Promise<T> {
    const response = await ask(method, path, key, body);
    expect(response.ok, `${response.status}`).toBe(true);
    return (await response.json()) as T;
  }
  const upload = async () => {
    const response = await fetch(`http://127.0.0.1:${server.port}/assets`, {
      method: "POST",
      body: PNG,
      headers: { authorization: "Bearer gm-key" },
    });
    return ((await response.json()) as { assetId: string }).assetId;
  };
  const invite = (name: string, id?: string) =>
    gm({ type: "player.invite", name }, id) as { playerId: string; key: string };

  function enter(hello: object) {
    const socket = new WebSocket(`ws://127.0.0.1:${server.port}/live`);
    const messages: ServerMessage[] = [];
    socket.on("open", () => socket.send(JSON.stringify({ type: "hello", ...hello })));
    socket.on("message", (raw) => messages.push(JSON.parse(String(raw)) as ServerMessage));
    const closed = new Promise<number>((resolve) => socket.on("close", resolve));
    const until = async (type: ServerMessage["type"]) => {
      for (;;) {
        const found = messages.find((message) => message.type === type);
        if (found) return found as never;
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
    };
    return { socket, messages, closed, until };
  }

  it("are several in the same server, each with its own people", async () => {
    const made = await json<CampaignInfo>("POST", "/campaigns", "gm-key", '{"name":"Costa Ébano"}');
    expect(made).toEqual({ id: "costa-ebano", name: "Costa Ébano", players: 0 });
    const { key } = invite("Ana", "costa-ebano");
    await json("POST", "/campaigns/costa-ebano/host");
    expect(await json("GET", "/campaigns")).toEqual({
      campaigns: [{ id: "main", name: "La primera", players: 0 }, { ...made, players: 1 }],
    });

    const player = enter({ key });
    const first = enter({ key: "gm-key" });
    const other = enter({ key: "gm-key", campaign: "costa-ebano" });
    expect(await player.until("welcome")).toMatchObject({ role: "player", campaign: "costa-ebano" });
    expect(await first.until("welcome")).toMatchObject({ campaign: "main" });
    expect(await other.until("welcome")).toMatchObject({ campaign: "costa-ebano" });
    await Promise.all([player, first, other].map(({ until }) => until("patch")));
    // What happens at a table stays at that table.
    const before = first.messages.length;
    gm({ type: "entity.update", kind: "campaign", id: "main", patch: { synopsis: "Mar" } }, "costa-ebano");
    await expect.poll(() => player.messages.filter(({ type }) => type === "patch").length).toBe(2);
    expect(first.messages).toHaveLength(before);
    for (const { socket } of [player, first, other]) socket.close();
  });

  it("let nobody in but the GM until they are hosted", async () => {
    const { key } = invite("Ana");
    const { playerId, key: helper } = invite("Beto");
    gm({ type: "player.update", playerId, patch: { role: "assistant" } });
    const owner = enter({ key: "gm-key" });
    expect(await owner.until("hosting")).toEqual({ type: "hosting", isHosted: true });
    const player = enter({ key });
    const assistant = enter({ key: helper });
    await Promise.all([player.until("patch"), assistant.until("patch")]);

    await json("DELETE", "/campaigns/main/host");
    expect(await player.closed).toBe(CLOSE_OFFLINE);
    expect(await assistant.closed).toBe(CLOSE_OFFLINE);
    expect(owner.messages).toContainEqual({ type: "hosting", isHosted: false });
    expect(await enter({ key }).closed).toBe(CLOSE_OFFLINE);
    expect(await enter({ key: "another" }).closed).toBe(CLOSE_UNAUTHORIZED);
    // Nor by the other doors.
    expect((await ask("GET", "/modules", key)).status).toBe(401);
    expect((await ask("POST", "/campaigns/main/host", key)).status).toBe(401);
    // The GM sees it as Ana does, also while nobody else is there.
    const watching = enter({ key: "gm-key", as: "ana" });
    await watching.until("patch");
    expect(watching.messages.some(({ type }) => type === "hosting")).toBe(false);

    await json("POST", "/campaigns/main/host");
    expect((await ask("POST", "/campaigns/main/host", key)).status).toBe(403);
    const again = enter({ key });
    await again.until("patch");
    for (const { socket } of [owner, again, watching]) socket.close();
  });

  it("tell from outside what a key opens, and nothing else", async () => {
    await json("POST", "/campaigns", "gm-key", '{"name":"La mina"}');
    const { key } = invite("Ana");
    const look = async (key: string) => {
      const socket = new WebSocket(`ws://127.0.0.1:${server.port}/live`);
      const answer = new Promise<unknown>((resolve) => {
        socket.on("open", () => socket.send(JSON.stringify({ type: "look", key })));
        socket.on("message", (raw) => resolve(JSON.parse(String(raw)).doors));
        socket.on("close", resolve);
      });
      const told = await answer;
      socket.close();
      return told;
    };
    const there = enter({ key: "gm-key" });
    await there.until("people");
    const first = { campaign: "main", name: "La primera", isHosted: true, people: ["GM"] };
    const mine = { campaign: "la-mina", name: "La mina", isHosted: false, people: [] };
    expect(await look("gm-key")).toEqual([{ ...first, role: "gm" }, { ...mine, role: "gm" }]);
    expect(await look(key)).toEqual([{ ...first, role: "player", as: "Ana" }]);
    expect(await look("another")).toBe(CLOSE_UNAUTHORIZED);
    await json("DELETE", "/campaigns/main/host");
    expect(await look(key)).toEqual([{ ...first, role: "player", as: "Ana", isHosted: false, people: [] }]);
    there.socket.close();
  });

  it("come back when the server starts again, and are deleted without being lost", async () => {
    await json("POST", "/campaigns", "gm-key", '{"name":"Otra"}');
    campaigns.close();
    const again = new Campaigns(folder, { now: () => new Date(now) });
    expect(again.ids()).toEqual(["main", "otra"]);
    const gone: unknown[] = [];
    again.onGone((one) => gone.push(one));
    again.remove("main");
    expect(gone).toHaveLength(1);
    expect(again.ids()).toEqual(["otra"]);
    expect(() => again.remove("otra")).toThrow("only campaign");
    const [kept] = readdirSync(join(folder, "deleted"));
    expect(readdirSync(join(folder, "deleted", kept as string)).sort()).toEqual([
      "backups",
      "campaign.sqlite",
    ]);
    again.close();
    // The first one is not made again when there are others.
    const third = new Campaigns(folder);
    expect(third.ids()).toEqual(["otra"]);
    third.close();
  });

  it("are only kept by the GM", async () => {
    const { key } = invite("Ana");
    const helper = invite("Caro");
    gm({ type: "player.update", playerId: helper.playerId, patch: { role: "assistant" } });
    const calls = [
      ["GET", "/campaigns"],
      ["POST", "/campaigns"],
      ["DELETE", "/campaigns/main"],
      ["GET", "/campaigns/main/export"],
      ["POST", "/campaigns/main/import"],
      ["GET", "/campaigns/main/backups"],
      ["POST", "/campaigns/main/backups"],
    ] as const;
    for (const [method, path] of calls) {
      expect((await ask(method, path, "wrong")).status).toBe(401);
      expect((await ask(method, path, key)).status, `${method} ${path}`).toBe(403);
      expect((await ask(method, path, helper.key)).status, `${method} ${path}`).toBe(403);
    }
    const seat = enter({ key: helper.key });
    expect(await seat.until("welcome")).toMatchObject({ role: "gm", isAssistant: true });
    // The page of somebody who stops helping begins again.
    gm({ type: "player.update", playerId: helper.playerId, patch: { role: "player" } });
    expect(await seat.closed).toBe(1012);
  });

  it("go back to a copy, which can also be undone, without bringing back old keys", async () => {
    const old = invite("Ana");
    const { id } = await json<Backup>("POST", "/campaigns/main/backups");
    const { key } = gm({ type: "player.new-key", playerId: old.playerId }) as { key: string };
    gm({ type: "entity.update", kind: "campaign", id: "main", patch: { name: "Después" } });

    const seat = enter({ key: "gm-key" });
    await seat.until("patch");
    await json("POST", `/campaigns/main/backups/${id}/restore`);
    expect(await seat.closed).toBe(1012);
    expect(campaigns.list()[0]?.name).toBe("La primera");
    expect(table().authenticate(old.key)).toBeUndefined();
    expect(table().authenticate(key)).toBeDefined();

    const { backups } = await json<{ backups: Backup[] }>("GET", "/campaigns/main/backups");
    const before = backups.find(({ reason }) => reason === "before");
    await json("POST", `/campaigns/main/backups/${before?.id}/restore`);
    expect(campaigns.list()[0]?.name).toBe("Después");

    await json("DELETE", `/campaigns/main/backups/${id}`);
    expect((await ask("POST", `/campaigns/main/backups/${id}/restore`)).status).toBe(404);
    expect((await ask("DELETE", "/campaigns/main/backups/..%2F..%2Fcampaign")).status).toBe(404);
  });

  it("refuse a damaged copy and stay as they were", () => {
    const { id } = campaigns.backUp("main");
    writeFileSync(join(folder, "backups", "main", `${id}.sqlite`), "nothing");
    expect(() => campaigns.restore("main", id)).toThrow("damaged");
    expect(campaigns.list()[0]?.name).toBe("La primera");
  });

  it("are copied once a day, and only the latest copies stay", () => {
    const daily = () => campaigns.backups("main").filter(({ reason }) => reason === "daily");
    expect(daily()).toHaveLength(1);
    for (let day = 0; day < 12; day++) {
      campaigns.close();
      campaigns = new Campaigns(folder, { now: () => new Date(now) });
      now = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    }
    expect(daily()).toHaveLength(10);
    campaigns.backUp("main");
    expect(daily()).toHaveLength(10);
  });

  it("travel whole to another one, with their images and without keys", async () => {
    const image = await upload();
    const { key } = invite("Ana");
    gm({ type: "entity.create", kind: "scene", data: { id: "cave", name: "Cueva", columns: 9, rows: 9, map2d: { assetId: image } } });
    gm({ type: "entity.update", kind: "campaign", id: "main", patch: { gmNotes: "Secreto" } });
    const response = await ask("GET", "/campaigns/main/export");
    expect(response.headers.get("content-disposition")).toContain("La%20primera.gvvtt");
    const file = Buffer.from(await response.arrayBuffer());

    rmSync(join(folder, "assets", image));
    const made = await json<CampaignInfo>("POST", "/campaigns?file", "gm-key", file);
    expect(made).toMatchObject({ id: "la-primera", players: 1, missing: 0 });
    expect(existsSync(join(folder, "assets", image))).toBe(true);
    const copy = table("la-primera");
    expect(copy.store.get("scene", "cave")).toMatchObject({ name: "Cueva", map2d: { assetId: image } });
    expect(copy.store.get("campaign", "main")?.gmNotes).toBe("Secreto");
    expect(copy.authenticate(key)).toBeUndefined();
    expect(readdirSync(join(folder, "incoming"))).toEqual([]);
  });

  it("share a scene with what it needs, under ids that are free", async () => {
    const image = await upload();
    const create = (kind: string, data: object) =>
      gm({ type: "entity.create", kind, data } as Command);
    create("scene", { id: "cave", name: "Cueva", columns: 20, rows: 20, visible: true });
    create("item", { id: "daga", name: "Daga rara", kind: "gear" });
    create("npc", { id: "goblin", name: "Goblin", ac: 15, maxHp: 10 });
    create("journal", { id: "nota", title: "Nota", content: "Una nota" });
    create("token", {
      ...{ id: "goblin", sceneId: "cave", name: "Goblin", image, position: { x: 1, y: 1 } },
      actor: { kind: "npc", id: "goblin" },
    });
    create("pin", { id: "aviso", sceneId: "cave", name: "Aviso", journalId: "nota", x: 2, y: 2 });
    create("npc", { id: "otro", name: "Otro", ac: 10, maxHp: 5 });
    const file = Buffer.from(
      await (await ask("GET", "/campaigns/main/export?kind=scene&id=cave")).arrayBuffer(),
    );

    const back = await json<object>("POST", "/campaigns/main/import", "gm-key", file);
    expect(back).toMatchObject({ name: "Cueva", count: 5, root: { kind: "scene", id: "cave-2" } });
    const { store } = table();
    expect(store.get("scene", "cave-2")?.visible).toBe(false);
    expect(store.get("token", "goblin-2")).toMatchObject({
      sceneId: "cave-2",
      actor: { kind: "npc", id: "goblin-2" },
    });
    expect(store.get("pin", "aviso-2")).toMatchObject({ sceneId: "cave-2", journalId: "nota-2" });
    expect(store.get("token", "goblin-2")?.image).toBe(image);
    expect(store.get("npc", "otro-2")).toBeUndefined();
    // It is one change.
    gm({ type: "history.undo" });
    expect(store.get("scene", "cave-2")).toBeUndefined();
    expect(store.get("npc", "goblin-2")).toBeUndefined();
  });

  it("leave behind the token of a chest that comes alone", async () => {
    gm({ type: "entity.create", kind: "scene", data: { id: "cave", name: "Cueva", columns: 9, rows: 9 } });
    const token = { id: "chest", sceneId: "cave", name: "Cofre", position: { x: 1, y: 1 } };
    gm({ type: "entity.create", kind: "token", data: token });
    gm({ type: "entity.create", kind: "container", data: { id: "chest", name: "Cofre", tokenId: "chest" } });
    const response = await ask("GET", "/campaigns/main/export?kind=container&id=chest");
    await json("POST", "/campaigns/main/import", "gm-key", await response.arrayBuffer());
    expect(table().store.get("container", "chest-2")).toMatchObject({ name: "Cofre" });
    expect(table().store.get("container", "chest-2")).not.toHaveProperty("tokenId");
    // With the whole campaign, the chest has its own token there.
    const whole = await (await ask("GET", "/campaigns/main/export")).arrayBuffer();
    await json("POST", "/campaigns/main/import", "gm-key", whole);
    expect(table().store.get("container", "chest-3")).toMatchObject({ tokenId: "chest-2" });
  });

  it("let players take their own character, without secrets", async () => {
    const { playerId, key } = invite("Ana");
    const other = invite("Beto");
    const data = { name: "Garra", kind: "gear", gmNotes: "SECRET-ITEM" };
    gm({ type: "entity.create", kind: "item", data: { id: "garra", ...data } });
    gm({
      type: "entity.create",
      kind: "character",
      data: {
        ...{ id: "aria", name: "Aria", gmNotes: "SECRET-ARIA" },
        classes: [{ classId: "fighter", level: 2 }],
        abilities: { str: 16 },
        inventory: [{ id: "one", itemId: "garra" }],
      },
    });
    gm({ type: "player.update", playerId, patch: { characterIds: ["aria"] } });
    const path = "/campaigns/main/export?kind=character&id=aria";
    expect((await ask("GET", path, other.key)).status).toBe(403);
    expect((await ask("GET", "/campaigns/main/export?kind=item&id=garra", key)).status).toBe(403);
    const response = await ask("GET", path, key);
    expect(response.status).toBe(200);
    const file = Buffer.from(await response.arrayBuffer());
    expect(file.includes("Garra")).toBe(true);
    expect(file.includes("SECRET")).toBe(false);

    await json("POST", "/campaigns", "gm-key", '{"name":"Otra"}');
    await json("POST", "/campaigns/otra/import", "gm-key", file);
    expect(table("otra").characterSheet("aria").name ?? "Aria").toBe("Aria");
    expect(table("otra").store.get("item", "garra")?.name).toBe("Garra");
    // Something equal is not repeated the second time.
    await json("POST", "/campaigns/otra/import", "gm-key", file);
    expect(table("otra").store.list("item")).toHaveLength(1);
    expect(table("otra").store.list("character")).toHaveLength(2);
  });

  it("refuse a file that is not from a table, and one of a part as a whole campaign", async () => {
    expect((await ask("POST", "/campaigns/main/import", "gm-key", "nothing")).status).toBe(400);
    gm({ type: "entity.create", kind: "journal", data: { id: "nota", title: "Nota" } });
    const part = await (await ask("GET", "/campaigns/main/export?kind=journal&id=nota")).arrayBuffer();
    expect((await ask("POST", "/campaigns?file", "gm-key", part)).status).toBe(400);
    expect((await ask("GET", "/campaigns/main/export?kind=journal&id=other")).status).toBe(404);
    expect((await ask("GET", "/campaigns/main/export?kind=player&id=x")).status).toBe(400);
    expect(campaigns.ids()).toEqual(["main"]);
    expect(readdirSync(join(folder, "incoming"))).toEqual([]);
  });

  it("use the modules of the server", async () => {
    const own = join(folder, "modules", "lunas");
    mkdirSync(own, { recursive: true });
    const content = { format: "gvvtt", version: 1, name: "Lunas", entities: [] as object[] };
    content.entities.push({ kind: "journal", data: { id: "luna", title: "Las lunas" } });
    writeFileSync(join(own, "module.json"), '{"name":"Lunas","script":"main.js","content":"c.json"}');
    writeFileSync(join(own, "c.json"), JSON.stringify(content));
    writeFileSync(join(own, "main.js"), "export default () => {}");
    mkdirSync(join(folder, "modules", "roto"));
    writeFileSync(join(folder, "modules", "roto", "module.json"), "{");

    const { key } = invite("Ana");
    expect(await json("GET", "/modules", key)).toEqual({
      modules: [{ id: "lunas", name: "Lunas", script: "main.js", content: "c.json" }],
    });
    const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`);
    const script = await get("/modules/lunas/main.js");
    expect(script.headers.get("content-type")).toContain("javascript");
    for (const path of ["/modules/lunas/..%2f..%2fcampaign.sqlite", "/modules/lunas/", "/modules/x/a.js"]) {
      expect((await get(path)).status).toBe(404);
    }
    await json("POST", "/campaigns/main/import?module=lunas");
    expect(table().store.get("journal", "luna")?.title).toBe("Las lunas");
    gm({ type: "entity.update", kind: "campaign", id: "main", patch: { modules: ["lunas"] } });
    expect(table().view({ role: "player", playerId: "ana" }).get("campaign:main")).toMatchObject({
      modules: ["lunas"],
    });
  });
});

it("keeps a table by itself working without campaigns", async () => {
  const { table } = createTable();
  const server = await startLiveServer(table, { gmKey: "gm-key", port: 0 });
  const headers = { authorization: "Bearer gm-key" };
  const response = await fetch(`http://127.0.0.1:${server.port}/api/campaigns`, { headers });
  expect(response.status).toBe(404);
  await server.close();
});
