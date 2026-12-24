import { SPANISH_BESTIARY } from "@gvvtt/rules/bestiary";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Campaigns, Store, Table } from "@gvvtt/server";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createCampaignMcpHandler } from "../src/index";

const SCORES = { str: 10, dex: 12, con: 12, int: 10, wis: 16, cha: 10 };

describe("campaign MCP server", () => {
  let store: Store;
  let table: Table;
  let client: Client;

  beforeEach(async () => {
    store = new Store(":memory:");
    table = new Table(store);
    const handler = createCampaignMcpHandler(table);
    client = new Client({ name: "test", version: "1.0.0" });
    await client.connect(
      new StreamableHTTPClientTransport(new URL("http://test.local/mcp"), {
        fetch: (url, init) => handler.fetch(new Request(url, init)),
      }),
    );
  });
  afterEach(async () => {
    await client.close();
    store.close();
  });

  async function call(name: string, args: Record<string, unknown> = {}) {
    const result = await client.callTool({ name, arguments: args });
    const [block] = result.content as { type: string; text: string }[];
    return { isError: result.isError === true, text: block?.text ?? "" };
  }
  const json = async (name: string, args?: Record<string, unknown>) => {
    const { isError, text } = await call(name, args);
    expect(isError, text).toBe(false);
    return JSON.parse(text);
  };

  it("describes every tool", async () => {
    const { tools } = await client.listTools();
    expect(tools.map(({ name }) => name).sort()).toEqual([
      "add_monsters",
      "add_prefab",
      "add_props",
      "assign_characters",
      "create_entities",
      "delete_entity",
      "describe_kind",
      "get_campaign_overview",
      "get_entity",
      "list_entities",
      "list_history",
      "list_trash",
      "restore_entity",
      "search_monsters",
      "search_props",
      "summon_creatures",
      "take_form",
      "undo_change",
      "update_entity",
    ]);
    expect(tools.every(({ description }) => (description ?? "").length > 20)).toBe(true);
  });

  it("builds a campaign in one call that can be undone", async () => {
    await json("create_entities", {
      entities: [
        { kind: "journal", data: { title: "Prólogo", content: "Llueve.", visibility: "players" } },
        { kind: "npc", data: { id: "goblin", name: "Goblin", ac: 15, maxHp: 10 } },
        { kind: "scene", data: { id: "cave", name: "Cueva" } },
        {
          kind: "token",
          data: {
            sceneId: "cave",
            name: "Goblin",
            actor: { kind: "npc", id: "goblin" },
            position: { x: 1, y: 1 },
          },
        },
      ],
    });
    const overview = await json("get_campaign_overview");
    expect(overview.entities.npc).toEqual([{ id: "goblin", name: "Goblin" }]);
    expect(overview.entities.journal).toEqual([{ id: "prologo", name: "Prólogo" }]);
    expect((await json("list_history"))[0]).toMatchObject({ author: "IA" });

    await json("undo_change");
    expect(store.list("npc")).toEqual([]);
  });

  it("edits, deletes and restores", async () => {
    await json("create_entities", {
      entities: [{ kind: "npc", data: { id: "goblin", name: "Goblin", ac: 15, maxHp: 10 } }],
    });
    await json("update_entity", { kind: "npc", id: "goblin", patch: { maxHp: 12 } });
    expect((await json("get_entity", { kind: "npc", id: "goblin" })).entity.maxHp).toBe(12);
    await json("delete_entity", { kind: "npc", id: "goblin" });
    expect(await json("list_trash")).toMatchObject([{ kind: "npc", id: "goblin" }]);
    await json("restore_entity", { kind: "npc", id: "goblin" });
    expect(store.get("npc", "goblin")?.maxHp).toBe(12);
  });

  it("explains mistakes so that the agent can correct them", async () => {
    const missingFields = await call("create_entities", {
      entities: [{ kind: "npc", data: { name: "Goblin" } }],
    });
    expect(missingFields.isError).toBe(true);
    expect(missingFields.text).toContain("maxHp");
    const unknown = await call("get_entity", { kind: "npc", id: "nobody" });
    expect(unknown).toMatchObject({ isError: true });
    expect(unknown.text).toContain("nobody");
  });

  it("finds built-in content and returns the derived sheet of a character", async () => {
    const swords = await json("list_entities", { kind: "item", query: "espada" });
    expect(swords).toContainEqual({ id: "longsword", name: "Espada larga", source: "srd" });
    await json("create_entities", {
      entities: [
        {
          kind: "character",
          data: { id: "aria", name: "Aria", classes: [{ classId: "fighter", level: 1 }] },
        },
      ],
    });
    const { sheet } = await json("get_entity", { kind: "character", id: "aria" });
    expect(sheet.maxHp.total).toBe(10);
    expect(sheet.features[0]).toMatchObject({ id: "fighter-fighting-style", level: 1 });
    expect(JSON.stringify(sheet)).not.toContain("description");
    const full = await json("get_entity", { kind: "character", id: "aria", withDescriptions: true });
    expect(full.sheet.features[0].description).toContain("estilo de combate");
  });

  it("adds copies of the creatures of the manual", async () => {
    const found = await json("search_monsters", { query: "dragon rojo", maxChallenge: 10 });
    expect(found).toEqual([
      {
        monsterId: "red-dragon-wyrmling",
        name: "Cría de dragón rojo",
        creatureType: "Dragón (cromático)",
        challengeRating: 4,
      },
      {
        monsterId: "young-red-dragon",
        name: "Dragón rojo joven",
        creatureType: "Dragón (cromático)",
        challengeRating: 10,
      },
    ]);
    const added = await json("add_monsters", {
      monsters: [
        { monsterId: "goblin-boss", name: "Brok" },
        { monsterId: "goblin-boss" },
        { monsterId: "goblin-boss" },
      ],
    });
    expect(added).toHaveLength(3);
    expect(store.get("npc", "brok")).toMatchObject({ name: "Brok", ac: 17, maxHp: 21 });
    expect(store.list("npc")).toHaveLength(3);
    const missing = await call("add_monsters", { monsters: [{ monsterId: "tarrasca" }] });
    expect(missing).toMatchObject({ isError: true });
    expect(missing.text).toContain("tarrasca");
  });

  it("calls creatures, and turns a character into one and back", async () => {
    await json("create_entities", {
      entities: [
        { kind: "scene", data: { id: "grove", name: "Claro", columns: 12, rows: 12 } },
        {
          kind: "character",
          data: { id: "ivy", name: "Ivy", classes: [{ classId: "druid", level: 5 }], abilities: SCORES },
        },
      ],
    });
    const { npcIds, tokenIds } = await json("summon_creatures", {
      ...{ sceneId: "grove", creatureId: "wolf", x: 4, y: 4, count: 2 },
      by: { kind: "character", id: "ivy" },
    });
    expect([npcIds.length, tokenIds.length]).toEqual([2, 2]);
    expect(store.get("npc", npcIds[0])).toMatchObject({ master: "ivy" });
    await json("take_form", { characterId: "ivy", creatureId: "brown-bear", kind: "wild-shape" });
    expect(store.get("character", "ivy")?.form).toMatchObject({ kind: "wild-shape" });
    await json("take_form", { characterId: "ivy" });
    expect(store.get("character", "ivy")?.form).toBeUndefined();
  });

  it("furnishes a scene with props and whole places", async () => {
    await json("create_entities", {
      entities: [{ kind: "scene", data: { id: "inn", name: "Posada", columns: 20, rows: 14 } }],
    });
    const all = await json("search_props");
    expect(all.categories).toContainEqual(expect.objectContaining({ id: "trees" }));
    expect(all.prefabs).toContainEqual(
      expect.objectContaining({ prefabId: "tavern", columns: 16, rows: 12 }),
    );
    const { props } = await json("search_props", { query: "arbol" });
    expect(props).toContainEqual(expect.objectContaining({ propId: "tree" }));
    const weather = await json("search_props", { query: "clima" });
    expect(weather.props).toContainEqual(expect.objectContaining({ propId: "fx-sky-rain" }));

    const added = await json("add_prefab", { sceneId: "inn", prefabId: "tavern", x: 1, y: 1 });
    expect(added.length).toBe(store.list("token").length);
    expect(store.get("scene", "inn")?.walls).toContainEqual({
      from: { x: 8, y: 13 },
      to: { x: 10, y: 13 },
      door: "closed",
    });
    const [torch, trap] = await json("add_props", {
      sceneId: "inn",
      props: [
        { propId: "torch", x: 18, y: 2, rotation: 90, name: "Antorcha vieja" },
        { propId: "pit-trap", x: 18, y: 6 },
        { propId: "fx-sky-rain", x: 0, y: 0 },
      ],
    });
    expect(store.list("token")).toContainEqual(expect.objectContaining({ model: "fx-sky-rain" }));
    expect(store.get("token", torch.id)).toMatchObject({
      ...{ name: "Antorcha vieja", model: "torch", rotation: 90, hidden: false },
      light: { bright: 20 },
    });
    expect(store.get("token", trap.id)).toMatchObject({ hidden: true });
    const [floor] = await json("add_props", {
      sceneId: "inn",
      props: [{ propId: "floor-stone", x: 0, y: 0, columns: 9, rows: 3 }],
    });
    expect(store.get("token", floor.id)).toMatchObject({ area: { columns: 9, rows: 3 }, fixed: true });
    const table = { propId: "table", x: 0, y: 0, columns: 3, rows: 3 };
    expect(await call("add_props", { sceneId: "inn", props: [table] })).toMatchObject({ isError: true });

    for (const wrong of [
      { sceneId: "inn", prefabId: "tavern", x: 10 },
      { sceneId: "inn", prefabId: "nope" },
      { sceneId: "nope", prefabId: "tavern" },
    ]) {
      expect(await call("add_prefab", wrong)).toMatchObject({ isError: true });
    }
    expect(await call("add_props", { sceneId: "inn", props: [{ propId: "nope", x: 0, y: 0 }] })).toMatchObject({
      isError: true,
    });
  });

  it("adds original creatures and variants", async () => {
    const [queen] = await json("search_monsters", { query: "reina de la forja" });
    expect(queen).toMatchObject({ monsterId: "forge-queen" });
    await json("add_monsters", {
      monsters: [
        { monsterId: "forge-queen" },
        { monsterId: "goblin-warrior", name: "Zub", variants: ["elite", "armored"] },
      ],
    });
    expect(store.list("npc").map(({ name }) => name)).toEqual(
      expect.arrayContaining([queen.name, "Zub"]),
    );
    const plain = SPANISH_BESTIARY.find(({ id }) => id === "goblin-warrior");
    expect(store.get("npc", "zub")?.maxHp).toBeGreaterThan(plain?.maxHp ?? Infinity);
    const wrong = await call("add_monsters", {
      monsters: [{ monsterId: "goblin-warrior", variants: ["nope"] }],
    });
    expect(wrong.isError).toBe(true);
  });

  it("documents the fields of each kind", async () => {
    const schema = await json("describe_kind", { kind: "npc" });
    expect(schema.properties).toHaveProperty("actions");
    expect(schema.required).toEqual(expect.arrayContaining(["name", "ac", "maxHp"]));
  });

  it("builds a scene with automatic vision", async () => {
    const schema = await json("describe_kind", { kind: "scene" });
    expect(schema.properties.walls.description).toContain("corners of the grid");
    const walls = [{ from: { x: 0, y: 1 }, to: { x: 3, y: 1 }, door: "closed" }];
    const created = await call("create_entities", {
      entities: [
        {
          kind: "scene",
          data: { id: "crypt", name: "Cripta", fog: true, autoVision: true, light: "dark", walls },
        },
        {
          kind: "token",
          data: {
            sceneId: "crypt",
            name: "Brasero",
            position: { x: 2, y: 0 },
            hidden: true,
            light: { bright: 20, dim: 20 },
          },
        },
      ],
    });
    expect(created.isError).toBeFalsy();
    expect(table.store.get("scene", "crypt")).toMatchObject({ autoVision: true, walls });
  });

  it("never exposes player keys", async () => {
    const { key } = table.execute(
      { role: "gm", name: "GM" },
      { type: "player.invite", name: "Ana" },
    ) as { key: string };
    const everything = [await call("get_campaign_overview"), await call("list_history")];
    expect(JSON.stringify(everything)).not.toContain(key);
    expect((await call("get_entity", { kind: "player", id: "ana" })).isError).toBe(true);
  });
});

it("works on the campaign that the agent opens", async () => {
  const folder = mkdtempSync(join(tmpdir(), "gvvtt-mcp-"));
  const campaigns = new Campaigns(folder);
  const { id } = campaigns.create({ role: "gm", name: "GM" }, "Otra");
  const handler = createCampaignMcpHandler(campaigns);
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL("http://test.local/mcp"), {
      fetch: (url, init) => handler.fetch(new Request(url, init)),
    }),
  );
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const result = await client.callTool({ name, arguments: args });
    return JSON.parse((result.content as { text: string }[])[0]?.text ?? "");
  };
  expect(await call("list_campaigns")).toMatchObject([{ id: "main", open: true }, { id, open: false }]);
  await call("open_campaign", { id });
  await call("create_entities", {
    entities: [{ kind: "journal", data: { id: "nota", title: "Nota" } }],
  });
  expect(campaigns.get(id)?.store.get("journal", "nota")).toBeDefined();
  expect(campaigns.get("main")?.store.get("journal", "nota")).toBeUndefined();
  await call("back_up_campaign");
  expect(campaigns.backups(id).map(({ reason }) => reason)).toContain("hand");
  await client.close();
  campaigns.close();
  rmSync(folder, { recursive: true, force: true });
});
