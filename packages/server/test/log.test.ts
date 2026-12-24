import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { type Actor, type Command, type LogPage, Store } from "../src/index";
import { createEncounter } from "./helpers";

const aria = { kind: "character", id: "aria" } as const;

function createGame() {
  const game = createEncounter();
  const { table, gm, ana, beto } = game;
  table.execute(ana, { type: "roll.test", actor: aria, test: { kind: "initiative" } });
  table.execute(beto, { type: "roll.formula", formula: "1d6", label: "azar" });
  gm({ type: "hp.adjust", actor: aria, damage: 3 });
  gm({ type: "entity.update", kind: "campaign", id: "main", patch: { synopsis: "Hola" } });
  const log = (filter: object = {}) => gm({ type: "log.query", ...filter } as Command) as LogPage;
  return { ...game, log };
}

describe("log", () => {
  it("has changes and rolls together, newest first, with what changed", () => {
    const { log } = createGame();
    const { entries } = log();
    expect(entries[0]).toMatchObject({ source: "change", category: "campaign", author: "GM" });
    expect(entries[1]).toMatchObject({
      category: "character",
      entities: [
        {
          kind: "character",
          id: "aria",
          name: "Aria",
          action: "update",
          fields: [{ field: "damageTaken", before: 0, after: 3 }],
        },
      ],
    });
    expect(entries.some(({ source }) => source === "roll")).toBe(true);
    expect([...entries].sort((a, b) => b.at.localeCompare(a.at))).toEqual(entries);
  });

  it("filters by category, by side, by player and by text", () => {
    const { log, ana } = createGame();
    const playerId = (ana as Extract<Actor, { role: "player" }>).playerId;
    expect(new Set(log({ categories: ["roll"] }).entries.map(({ category }) => category))).toEqual(
      new Set(["roll"]),
    );
    expect(log({ by: "players" }).entries.every((entry) => entry.playerId)).toBe(true);
    expect(log({ by: "gm" }).entries.some((entry) => entry.playerId)).toBe(false);
    // What Ana did, and what happened to her character.
    const hers = log({ playerId }).entries;
    expect(hers.some(({ author, category }) => author === "GM" && category === "character")).toBe(true);
    expect(hers.some(({ author }) => author === "Beto")).toBe(false);
    expect(log({ text: "ázar" }).entries).toHaveLength(1);
    expect(log({ text: "nada de esto" }).entries).toEqual([]);
  });

  it("comes in pages without repeating anything", () => {
    const { log } = createGame();
    const all = log({ limit: 100 }).entries.map(({ key }) => key);
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = log({ limit: 3, ...(cursor ? { cursor } : {}) });
      seen.push(...page.entries.map(({ key }) => key));
      cursor = page.next;
    } while (cursor);
    expect(seen).toEqual(all);
  });

  it("belongs to the GM", () => {
    const { table, ana } = createGame();
    expect(() => table.execute(ana, { type: "log.query" })).toThrow(/cannot run/);
  });

  it("notes spells that spend nothing, which cannot be undone", () => {
    const { table, gm, log } = createGame();
    const patch = { classes: [{ classId: "wizard", level: 1 }], spells: [{ spellId: "fire-bolt", classId: "wizard" }] };
    gm({ type: "entity.update", kind: "character", id: "aria", patch });
    gm({ type: "spell.cast", characterId: "aria", spellId: "fire-bolt" });
    expect(log().entries[0]).toMatchObject({ category: "character", entities: [{ id: "aria" }] });
    expect(log().entries[0]?.label).toMatch(/^cast /);
    gm({ type: "history.undo" });
    expect(table.store.get("character", "aria")?.classes[0]?.classId).toBe("fighter");
  });

  it("reads campaigns saved before it", () => {
    const folder = mkdtempSync(join(tmpdir(), "gvvtt-log-"));
    const path = join(folder, "campaign.sqlite");
    const db = new DatabaseSync(path);
    db.exec(`
      CREATE TABLE entities (kind TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL,
        deleted_at TEXT, PRIMARY KEY (kind, id)) STRICT;
      CREATE TABLE history (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL,
        author TEXT NOT NULL, label TEXT NOT NULL, undoes INTEGER, changes TEXT NOT NULL,
        undone INTEGER NOT NULL DEFAULT 0, effective INTEGER NOT NULL DEFAULT 0) STRICT;
      PRAGMA user_version = 1;
    `);
    const player = JSON.stringify({ id: "ana", name: "Ana", characterIds: ["aria"] });
    db.prepare("INSERT INTO entities (kind, id, data) VALUES ('player', 'ana', ?)").run(player);
    const after = JSON.stringify({ id: "aria", name: "Aria" });
    db.prepare(
      "INSERT INTO history (at, author, label, changes) VALUES ('2026', 'Ana', 'create', ?)",
    ).run(JSON.stringify([{ kind: "character", id: "aria", before: null, after }]));
    db.close();
    const store = new Store(path);
    expect(store.log({ playerId: "ana", characterIds: [] }).entries).toMatchObject([
      { playerId: "ana", category: "character", entities: [{ name: "Aria", action: "create" }] },
    ]);
    store.close();
    new Store(path).close();
    rmSync(folder, { recursive: true, force: true });
  });
});

describe("states", () => {
  const conditions = (more: object) =>
    ({ type: "condition.set", actor: aria, ...more }) as Command;

  it("adds and removes several at once, own ones included", () => {
    const { table, gm, ana } = createEncounter();
    gm(conditions({ add: ["prone", "burning"], addStatuses: ["Bendecida"] }));
    table.execute(ana, conditions({ add: ["prone", "poisoned"], remove: ["burning"], exhaustion: 2 }));
    expect(table.store.get("character", "aria")).toMatchObject({
      conditions: ["prone", "poisoned"],
      statuses: ["Bendecida"],
      exhaustion: 2,
    });
    gm(conditions({ removeStatuses: ["Bendecida"] }));
    expect(table.store.get("character", "aria")?.statuses).toEqual([]);
  });

  it("lets players change only their own characters", () => {
    const { table, beto, ana } = createEncounter();
    expect(() => table.execute(beto, conditions({ add: ["prone"] }))).toThrow(/cannot run/);
    const goblin = { type: "condition.set", actor: { kind: "npc", id: "goblin" }, add: ["prone"] };
    expect(() => table.execute(ana, goblin as Command)).toThrow(/cannot run/);
  });
});

describe("legendary actions", () => {
  function createBoss() {
    const game = createEncounter();
    const { gm } = game;
    gm({
      type: "entity.update",
      kind: "npc",
      id: "goblin",
      patch: {
        legendary: { uses: 2, resistances: 1 },
        actions: [{ id: "tail", name: "Cola", kind: "legendary", cost: 2 }],
        initiative: 30,
      },
    });
    gm({ type: "combat.start", sceneId: "cave", tokenIds: ["t-aria", "t-goblin", "t-assassin"] });
    return { ...game, spent: () => game.store.get("npc", "goblin")?.legendarySpent };
  }
  const spend = { type: "legendary.spend", npcId: "goblin" } as const;

  it("are used once after the turn of another creature, and come back on its own turn", () => {
    const { gm, spent } = createBoss();
    expect(() => gm(spend)).toThrow(/own turn/);
    gm({ type: "combat.next", sceneId: "cave" });
    gm(spend);
    expect(spent()).toBe(1);
    expect(() => gm(spend)).toThrow(/already/);
    gm({ type: "combat.next", sceneId: "cave" });
    expect(() => gm({ ...spend, actionId: "tail" })).toThrow(/uses left/);
    gm(spend);
    expect(() => gm(spend)).toThrow();
    gm({ type: "combat.next", sceneId: "cave" });
    expect(spent()).toBe(0);
  });

  it("spends resistances, which do not come back with the turn", () => {
    const { gm, store } = createBoss();
    gm({ type: "legendary.resist", npcId: "goblin" });
    expect(() => gm({ type: "legendary.resist", npcId: "goblin" })).toThrow(/left/);
    for (let turn = 0; turn < 3; turn++) gm({ type: "combat.next", sceneId: "cave" });
    expect(store.get("npc", "goblin")?.resistancesSpent).toBe(1);
  });

  it("tells players nothing about them", () => {
    const { table, ana } = createBoss();
    expect(JSON.stringify([...table.view(ana)])).not.toContain("legendary");
  });
});
