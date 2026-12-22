import { describe, expect, it } from "vitest";
import { createEncounter, createTable } from "./helpers";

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
