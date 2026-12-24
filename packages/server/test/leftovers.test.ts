import { describe, expect, it } from "vitest";
import { type Command, TableError } from "../src/index";
import { createEncounter } from "./helpers";

const creature = (id: string): Command => ({
  type: "entity.create",
  kind: "npc",
  data: { id, name: id, ac: 12, maxHp: 7 },
});
const token = (id: string, actor?: { kind: "npc" | "character"; id: string }): Command => ({
  type: "entity.create",
  kind: "token",
  data: { id, sceneId: "cave", name: id, position: { x: 9, y: 9, elevation: 0 }, ...(actor ? { actor } : {}) },
});
const remove = (kind: "token" | "npc" | "character", id: string, related?: boolean): Command => ({
  type: "entity.delete",
  kind,
  id,
  ...(related === undefined ? {} : { related }),
});

describe("deleting something together with what depends on it", () => {
  it("leaves the creature of a token alone unless it is asked for", () => {
    const { table, gm } = createEncounter();
    gm(creature("bat"));
    gm(token("t-bat", { kind: "npc", id: "bat" }));
    gm(remove("token", "t-bat"));
    expect(table.store.get("npc", "bat")).toBeDefined();
  });

  it("deletes a creature with its last token, as one change", () => {
    const { table, gm } = createEncounter();
    gm(creature("bat"));
    gm(token("t-bat", { kind: "npc", id: "bat" }));
    gm(remove("token", "t-bat", true));
    expect(table.store.get("token", "t-bat")).toBeUndefined();
    expect(table.store.get("npc", "bat")).toBeUndefined();
    gm({ type: "history.undo" });
    expect(table.store.get("token", "t-bat")).toBeDefined();
    expect(table.store.get("npc", "bat")).toBeDefined();
  });

  it("keeps a creature that another token still uses", () => {
    const { table, gm } = createEncounter();
    gm(creature("bat"));
    gm(token("t-1", { kind: "npc", id: "bat" }));
    gm(token("t-2", { kind: "npc", id: "bat" }));
    gm(remove("token", "t-1", true));
    expect(table.store.get("npc", "bat")).toBeDefined();
  });

  it("never deletes a character because of its token", () => {
    const { table, gm } = createEncounter();
    gm({ type: "entity.create", kind: "character", data: { id: "zoe", name: "Zoe" } });
    gm(token("t-zoe", { kind: "character", id: "zoe" }));
    gm(remove("token", "t-zoe", true));
    expect(table.store.get("token", "t-zoe")).toBeUndefined();
    expect(table.store.get("character", "zoe")).toBeDefined();
  });

  it("takes from the map every token of what is deleted", () => {
    const { table, gm } = createEncounter();
    gm(creature("bat"));
    gm(token("t-1", { kind: "npc", id: "bat" }));
    gm(token("t-2", { kind: "npc", id: "bat" }));
    gm(token("barrel"));
    gm(remove("npc", "bat", true));
    expect(table.store.get("token", "t-1")).toBeUndefined();
    expect(table.store.get("token", "t-2")).toBeUndefined();
    expect(table.store.get("token", "barrel")).toBeDefined();
  });

  it("is still only for the GM", () => {
    const { table, ana } = createEncounter();
    expect(() => table.execute(ana, remove("token", "t-goblin", true))).toThrow(TableError);
    expect(table.store.get("token", "t-goblin")).toBeDefined();
  });
});
