import { describe, expect, it } from "vitest";
import { createEncounter, createTable, GM } from "./helpers";

describe("edits that must not fail", () => {
  it("creates valid ids from long names", () => {
    const { gm } = createTable();
    const title = `${"a".repeat(49)} segunda parte`;
    const create = () => gm({ type: "entity.create", kind: "journal", data: { title } });
    expect(create()).toMatchObject({ id: "a".repeat(49) });
    expect(create()).toMatchObject({ id: `${"a".repeat(49)}-2` });
  });

  it("spends a high slot when no lower slot was spent", () => {
    const { gm, store } = createTable();
    const classes = [{ classId: "wizard", level: 5 }];
    const spells = [{ spellId: "magic-missile" }];
    gm({ type: "entity.create", kind: "character", data: { id: "w", name: "W", classes, spells } });
    const spell = { characterId: "w", spellId: "magic-missile", slotLevel: 3 };
    gm({ type: "spell.cast", ...spell });
    expect(store.get("character", "w")?.spellSlotsSpent[2]).toBe(1);
  });

  it("edits a token that a smaller scene left outside", () => {
    const { gm, store } = createEncounter();
    gm({ type: "entity.update", kind: "scene", id: "cave", patch: { columns: 5 } });
    const id = "t-goblin";
    gm({ type: "entity.update", kind: "token", id, patch: { hidden: true } });
    expect(store.get("token", id)?.hidden).toBe(true);
    const outside = { position: { x: 7, y: 0, elevation: 0 } };
    expect(() => gm({ type: "entity.update", kind: "token", id, patch: outside })).toThrow();
  });
});

describe("references to uploaded files", () => {
  const hash = "a".repeat(64);
  const update = (kind: string, id: string, patch: object) =>
    ({ type: "entity.update", kind, id, patch }) as never;

  it("accepts only names that an upload can return", () => {
    const { table, gm, ana, store } = createEncounter();
    const bad = ["\ud800", "https://example.com/a.png", "..", "", `${hash}.svg`, `${hash}.png/x`];
    for (const file of [...bad, `${hash}.glb`]) {
      expect(() => table.execute(ana, update("character", "aria", { portrait: file }))).toThrow();
      expect(() => gm(update("npc", "assassin", { portrait: file }))).toThrow();
      expect(() => gm(update("token", "t-goblin", { image: file }))).toThrow();
      expect(() => gm(update("scene", "cave", { map2d: { assetId: file } }))).toThrow();
    }
    for (const file of [...bad, `${hash}.png`]) {
      expect(() => gm(update("scene", "cave", { map3d: { assetId: file } }))).toThrow();
    }
    table.execute(ana, update("character", "aria", { portrait: `${hash}.png` }));
    expect(store.get("character", "aria")?.portrait).toBe(`${hash}.png`);
    gm(update("scene", "cave", { map2d: { assetId: `${hash}.webp` } }));
    gm(update("scene", "cave", { map3d: { assetId: `${hash}.glb` } }));
    expect(store.get("scene", "cave")?.map3d).toMatchObject({ assetId: `${hash}.glb`, scale: 1 });
  });
});

describe("history and trash for the GM", () => {
  it("shows what changed, what was undone and what can be restored, only to the GM", () => {
    const { table, gm, ana } = createEncounter();
    const { changeId } = gm({ type: "entity.delete", kind: "npc", id: "assassin" }) as {
      changeId: number;
    };
    const key = `history:${changeId}`;
    expect(table.view(GM).get(key)).toMatchObject({ label: "delete npc assassin", undone: false });
    expect(table.view(GM).get("trash:npc:assassin")).toMatchObject({ name: "SECRET-ASSASSIN" });
    gm({ type: "history.undo", changeId });
    expect(table.view(GM).get(key)).toMatchObject({ undone: true });
    expect(table.view(GM).has("trash:npc:assassin")).toBe(false);
    const keys = [...table.view(ana).keys()];
    expect(keys.filter((entry) => /^(history|trash):/.test(entry))).toEqual([]);
  });
});
