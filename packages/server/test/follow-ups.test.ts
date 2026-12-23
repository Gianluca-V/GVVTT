import { type CharacterSheet, weaponAttack } from "@gvvtt/rules";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it, vi } from "vitest";
import { type Command, type LogPage, Store, Table } from "../src/index";
import { createEncounter, GM } from "./helpers";

const aria = { kind: "character", id: "aria" } as const;
const blade = {
  id: "blade",
  name: "Hoja",
  kind: "weapon",
  weapon: {
    category: "martial",
    type: "melee",
    damage: "1d8",
    damageType: "slashing",
    magicBonus: 3,
    extraDamage: [{ formula: "2d6", type: "fire" }],
  },
};
const ring = {
  id: "ring",
  name: "SECRET-RING",
  kind: "gear",
  effects: [{ target: "save", bonus: "1" }],
};
const mail = { id: "mail", name: "Cota", kind: "armor", armor: { category: "heavy", ac: 16, magicBonus: 2 } };

function armed(hides: string[] | undefined) {
  const game = createEncounter();
  const { gm } = game;
  for (const data of [blade, ring, mail]) {
    gm({ type: "entity.create", kind: "item", data: { ...data, ...(hides ? { hides } : {}) } });
  }
  const inventory = ["blade", "ring", "mail"].map((id) => ({ id, itemId: id, equipped: true }));
  gm({ type: "entity.update", ...aria, patch: { inventory } });
  return game;
}

const attack = { type: "roll.attack", actor: aria, attack: { kind: "weapon", entryId: "blade" } } as Command;

describe("an item that nobody has identified", () => {
  it("adds its magic to the rolls without saying where it comes from", () => {
    const { table, ana, gm } = armed(["effects"]);
    const result = table.execute(ana, attack);
    const save = { type: "roll.test", actor: aria, test: { kind: "save", ability: "wis" } } as Command;
    const saved = table.execute(ana, save);
    const { inventory: _, ...sheet } = table.view(ana).get("sheet:character:aria") as Record<string, unknown>;
    const rolls = [...table.view(ana)].filter(([key]) => key.startsWith("roll:"));
    for (const seen of [result, saved, rolls, sheet]) {
      const text = JSON.stringify(seen);
      expect(text).toContain('"unknown"');
      expect(text).not.toMatch(/magic-weapon|hidden/);
    }
    expect(JSON.stringify([saved, rolls, sheet.effects])).not.toContain("SECRET-RING");
    expect(sheet.ac).toMatchObject({ total: 18 });
    // The GM still reads the whole sum.
    expect(JSON.stringify([...table.view(GM)])).toContain("magic-weapon");
    gm(attack);
  });

  it("does not tell the bonus of a shield, of an armor or of a filter", () => {
    const { table, gm, ana } = armed(["effects"]);
    const shield = { id: "shield-x", name: "SECRET-SHIELD", kind: "armor", hides: ["effects"] };
    const armor = { category: "shield", ac: 2, magicBonus: 3 };
    gm({ type: "entity.create", kind: "item", data: { ...shield, armor } });
    const effects = [{ target: "damage", when: { weapons: ["blade"] }, bonus: "1" }];
    gm({ type: "entity.update", kind: "item", id: "ring", patch: { effects } });
    const inventory = ["mail", "shield-x", "ring"].map((id) => ({ id, itemId: id, equipped: true }));
    gm({ type: "entity.update", ...aria, patch: { inventory } });
    const sheet = table.view(ana).get("sheet:character:aria") as Record<string, unknown>;
    const unknown = { kind: "situation", id: "unknown" };
    expect(sheet.ac).toEqual({
      total: 23,
      parts: [
        { source: { kind: "base" }, value: 16 },
        { source: unknown, value: 2 },
        { source: { kind: "custom", name: "SECRET-SHIELD" }, value: 2 },
        { source: unknown, value: 3 },
      ],
    });
    expect(JSON.stringify(sheet.effects)).not.toContain("blade");
  });

  it("shows on the attack what hidden effects add to it", () => {
    const { table, gm, ana } = armed(["effects"]);
    const when = { weapons: ["longsword", "secret-weapon"] };
    const effects = [
      { target: "attack", bonus: "1" },
      { target: "damage", when, bonus: "2" },
    ];
    gm({ type: "entity.update", kind: "item", id: "ring", patch: { effects } });
    const inventory = ["longsword", "ring"].map((id) => ({ id, itemId: id, equipped: true }));
    gm({ type: "entity.update", ...aria, patch: { inventory } });
    const seen = table.view(ana).get("sheet:character:aria") as CharacterSheet;
    const totals = (sheet: CharacterSheet) => {
      const { toHit, damage } = weaponAttack(sheet, "longsword");
      return [toHit.parts, damage[0]?.parts ?? []].map((parts) =>
        parts.reduce((sum, { value }) => sum + value, 0),
      );
    };
    expect(totals(seen)).toEqual(totals(table.characterSheet("aria")));
    expect(JSON.stringify(seen)).not.toContain("secret-weapon");
  });

  it("explains everything when it hides nothing", () => {
    const { table, ana } = armed(undefined);
    expect(JSON.stringify(table.execute(ana, attack))).toContain("magic-weapon");
    const sheet = table.view(ana).get("sheet:character:aria");
    expect(sheet).toMatchObject({
      weapons: [{ weapon: { magicBonus: 3, extraDamage: [{ formula: "2d6" }] } }],
    });
  });

  it("does not tell that something is hidden", () => {
    const { table, ana } = armed(["effects", "price"]);
    expect(table.view(ana).get("item:blade")).not.toHaveProperty("hides");
  });
});

describe("legendary actions in several scenes", () => {
  it("only looks at the fight that is being played", () => {
    const { table, gm } = createEncounter();
    gm({ type: "entity.update", kind: "npc", id: "goblin", patch: { legendary: { uses: 3, resistances: 0 } } });
    gm({ type: "entity.create", kind: "scene", data: { id: "hall", name: "Sala" } });
    const place = (id: string, actor: object, x: number) =>
      gm({
        type: "entity.create",
        kind: "token",
        data: { id, name: id, sceneId: "hall", position: { x, y: 0, elevation: 0 }, actor },
      });
    place("h-goblin", { kind: "npc", id: "goblin" }, 0);
    place("h-aria", aria, 2);
    const turnOf = (sceneId: string, tokenId: string) => {
      for (let i = 0; i < 2; i++) {
        const { entries, turn } = table.store.get("combat", sceneId) ?? { entries: [], turn: 0 };
        if (entries[turn]?.tokenId !== tokenId) gm({ type: "combat.next", sceneId });
      }
    };
    gm({ type: "combat.start", sceneId: "cave", tokenIds: ["t-aria", "t-goblin"] });
    gm({ type: "combat.start", sceneId: "hall", tokenIds: ["h-aria", "h-goblin"] });
    turnOf("cave", "t-goblin");
    turnOf("hall", "h-aria");
    const spend = (sceneId?: string) =>
      gm({ type: "legendary.spend", npcId: "goblin", ...(sceneId ? { sceneId } : {}) });
    expect(() => spend()).toThrow(/own turn/);
    expect(() => spend("cave")).toThrow(/own turn/);
    expect(spend("hall")).toMatchObject({ left: 2 });
    expect(() => spend("hall")).toThrow(/already used/);
    expect(table.store.get("combat", "cave")?.acted ?? []).toEqual([]);
  });
});

describe("the log", () => {
  const read = (table: Table, more: object = {}) =>
    table.execute(GM, { type: "log.query", limit: 50, ...more } as Command) as LogPage;

  it("keeps the order of what happens in the same millisecond", () => {
    vi.useFakeTimers({ now: new Date("2026-01-01T00:00:00Z"), toFake: ["Date"] });
    try {
      const { table, gm } = createEncounter();
      gm({ type: "roll.formula", formula: "1d6", label: "Antes" });
      gm({ type: "entity.update", ...aria, patch: { notes: "x" } });
      gm({ type: "roll.formula", formula: "1d6", label: "Después" });
      expect(read(table).entries.slice(0, 3).map(({ source }) => source)).toEqual(["roll", "change", "roll"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("finds rolls by the author that it shows", () => {
    const { table, ana, gm } = createEncounter();
    table.execute(ana, { type: "roll.test", actor: aria, test: { kind: "initiative" } });
    gm({ type: "roll.formula", formula: "1d6", label: "Suerte" });
    const found = (text: string) => read(table, { text, categories: ["roll"] }).entries;
    expect(found("Ana").map(({ author }) => author)).toEqual(["Ana"]);
    expect(found("GM").map(({ author }) => author)).toEqual(["GM"]);
    expect(found("Aria")).toHaveLength(1);
  });
});

describe("a campaign saved before the log", () => {
  function openOld(description: string, more: [string, object[]][] = []) {
    const folder = mkdtempSync(join(tmpdir(), "gvvtt-old-"));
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
    const save = db.prepare("INSERT INTO entities (kind, id, data) VALUES (?, ?, ?)");
    const player = { id: "p1", name: "Ana María", characterIds: [] };
    save.run("player", "p1", JSON.stringify(player));
    save.run("campaign", "main", JSON.stringify({ id: "main", name: "Vieja", synopsis: "", gmNotes: "" }));
    save.run("npc", "spy", JSON.stringify({ id: "spy", name: "Espía", ac: 10, maxHp: 5, description }));
    const before = JSON.stringify({ ...player, name: "Ana" });
    const log = db.prepare("INSERT INTO history (at, author, label, changes) VALUES (?, ?, ?, ?)");
    const about = JSON.stringify([{ kind: "npc", id: "spy", before: "{}", after: "{}" }]);
    log.run("2025-01-01", "Ana", "old", about);
    const renamed = [{ kind: "player", id: "p1", before, after: JSON.stringify(player) }];
    log.run("2025-01-02", "GM", "update player p1", JSON.stringify(renamed));
    for (const [author, changes] of more) log.run("2025-01-03", author, "more", JSON.stringify(changes));
    db.close();
    return { path, clean: () => rmSync(folder, { recursive: true, force: true }) };
  }

  it("knows players by the names that they had", () => {
    const { path, clean } = openOld("");
    const store = new Store(path);
    expect(store.log({ playerId: "p1" }).entries).toMatchObject([{ label: "old", playerId: "p1" }]);
    expect(store.log({ by: "gm" }).entries.map(({ label }) => label)).not.toContain("old");
    expect(store.get("campaign", "main")?.shows).toBeUndefined();
    store.close();
    clean();
  });

  it("follows players who swap their names or come back", () => {
    const player = (id: string, name: string) => JSON.stringify({ id, name, characterIds: [] });
    const rename = (id: string, before: string | null, after: string | null) => ({
      ...{ kind: "player", id },
      before: before && player(id, before),
      after: after && player(id, after),
    });
    const { path, clean } = openOld("", [
      ["GM", [rename("p2", null, "Ana")]],
      ["Ana", []],
      ["GM", [rename("p2", "Ana", null)]],
      ["GM", [rename("p3", null, "Ana")]],
      ["Ana", []],
      ["Ana María", []],
    ]);
    const store = new Store(path);
    const authors = store.log({}).entries.filter(({ author }) => author !== "GM");
    expect(authors.map(({ playerId }) => playerId)).toEqual(["p1", "p3", "p2", "p1"]);
    store.close();
    clean();
  });

  it("still undoes what changed in the campaign, without showing the descriptions", () => {
    const [before, after] = ["Antes", "Vieja"].map((name) =>
      JSON.stringify({ id: "main", name, synopsis: "", gmNotes: "" }),
    );
    const { path, clean } = openOld("SECRET-SPY", [["GM", [{ kind: "campaign", id: "main", before, after }]]]);
    const store = new Store(path);
    store.undo("GM", 3);
    expect(store.get("campaign", "main")).toMatchObject({ name: "Antes", shows: ["health", "conditions"] });
    store.close();
    clean();
  });

  it("does not start to show descriptions that were written for the GM", () => {
    const { path, clean } = openOld("SECRET-SPY");
    for (let opening = 0; opening < 2; opening++) {
      const store = new Store(path);
      expect(store.get("campaign", "main")?.shows).toEqual(["health", "conditions"]);
      expect(store.history(10)).toHaveLength(2);
      store.close();
    }
    // The choice belongs to the GM from then on, even after going back to the usual.
    const table = new Table(new Store(path));
    table.execute(GM, { type: "entity.update", kind: "campaign", id: "main", patch: {}, unset: ["shows"] });
    table.store.close();
    const again = new Store(path);
    expect(again.get("campaign", "main")?.shows).toBeUndefined();
    again.close();
    clean();
  });
});

describe("an entry of the manual that was changed, deleted and changed again", () => {
  const spell = (more: object) => ({ id: "fireball", name: "Bola", level: 3, school: "evocation", ...more });
  const create = (data: object, more: object = {}) =>
    ({ type: "entity.create", kind: "spell", data, ...more }) as Command;

  it("starts again without what the deleted one had", () => {
    const { table, gm, ana } = createEncounter();
    gm(create(spell({ gmNotes: "OLD" })));
    gm({ type: "entity.delete", kind: "spell", id: "fireball" });
    expect(() => gm(create(spell({})))).toThrow(/already exists/);
    gm(create(spell({ description: "Nueva" }), { replaceDeleted: true }));
    expect(table.store.get("spell", "fireball")).not.toHaveProperty("gmNotes");
    expect(table.store.trash()).toEqual([]);
    // It never replaces something that is in use, and undoing is one step.
    expect(() => gm(create(spell({}), { replaceDeleted: true }))).toThrow(/already exists/);
    gm({ type: "history.undo" });
    expect(table.store.get("spell", "fireball")).toBeUndefined();
    // The trash has again what it had.
    expect(table.store.trash()).toMatchObject([{ id: "fireball", data: { gmNotes: "OLD" } }]);
    gm({ type: "entity.restore", kind: "spell", id: "fireball" });
    expect(table.store.get("spell", "fireball")).toHaveProperty("gmNotes", "OLD");

    gm({ type: "entity.delete", ...aria });
    const stolen = { type: "entity.create", kind: "character", data: { id: "aria", name: "X" }, replaceDeleted: true };
    expect(() => table.execute(ana, stolen as Command)).toThrow(/cannot run/);
  });
});

describe("what a token tells", () => {
  it("does not give away a hidden state through the speed", () => {
    const { table, gm, ana } = createEncounter();
    gm({ type: "condition.set", actor: { kind: "npc", id: "goblin" }, add: ["restrained"] });
    const speedWith = (shows: string[]) => {
      gm({ type: "entity.update", kind: "token", id: "t-goblin", patch: { shows } });
      return (table.view(ana).get("token:t-goblin") as { details: { speed: string } }).details.speed;
    };
    expect(speedWith(["speed"])).toBe("30");
    expect(speedWith(["speed", "conditions"])).toBe("0");
  });

  it("does not give away a creature that goes by another name", () => {
    const { table, gm, ana } = createEncounter();
    gm({ type: "entity.update", kind: "npc", id: "goblin", patch: { description: "Pequeño y verde." } });
    const named = (name: string) => {
      gm({ type: "entity.update", kind: "token", id: "t-goblin", patch: { name } });
      return table.view(ana).get("token:t-goblin");
    };
    expect(named("Goblin 2")).toMatchObject({ details: { description: "Pequeño y verde." } });
    expect(named("Mendigo")).not.toHaveProperty("details");
  });

  it("does not log own states that nobody changed", () => {
    const { table, gm } = createEncounter();
    gm({ type: "condition.set", actor: aria, add: ["prone"] });
    expect(table.store.get("character", "aria")).not.toHaveProperty("statuses");
  });
});
