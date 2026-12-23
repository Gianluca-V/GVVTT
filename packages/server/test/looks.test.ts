import { describe, expect, it } from "vitest";
import { createEncounter } from "./helpers";

const file = (letter: string, extension: string) => `${letter.repeat(64)}.${extension}`;
const figure = { assetId: file("a", "glb"), scale: 1.2, turn: 90 };

describe("what characters and creatures look like", () => {
  it("lets players dress their own character, and its token follows", () => {
    const { table, ana, gm } = createEncounter();
    const id = table.store.get("token", "t-aria")?.actor?.id as string;
    const portrait = file("b", "png");
    table.execute(ana, { type: "entity.update", kind: "character", id, patch: { figure, portrait } });
    expect(table.store.get("token", "t-aria")).toMatchObject({ figure, image: portrait });
    expect(table.view(ana).get("token:t-aria")).toMatchObject({ figure, image: portrait });

    // The GM dressed the token in another way: it stays like that.
    const model = "knight";
    gm({ type: "entity.update", kind: "token", id: "t-aria", patch: { model }, unset: ["figure"] });
    table.execute(ana, { type: "entity.update", kind: "character", id, unset: ["figure"] });
    expect(table.store.get("token", "t-aria")).toMatchObject({ model, image: portrait });

    table.execute(ana, { type: "entity.update", kind: "character", id, unset: ["portrait"] });
    expect(table.store.get("token", "t-aria")).not.toHaveProperty("image");
    gm({ type: "history.undo" });
    expect(table.store.get("token", "t-aria")).toMatchObject({ image: portrait });
  });

  it("does not let them dress somebody else, nor their token directly", () => {
    const { table, ana } = createEncounter();
    const patch = { figure };
    const change = (kind: "npc" | "token", id: string) => () =>
      table.execute(ana, { type: "entity.update", kind, id, patch });
    expect(change("token", "t-aria")).toThrow();
    const npc = table.store.list("npc")[0]?.id as string;
    expect(change("npc", npc)).toThrow();
  });

  it("keeps the disguise of a creature whose token has another name", () => {
    const { table, gm } = createEncounter();
    gm({ type: "entity.create", kind: "npc", data: { id: "ruin", name: "Ruina", ac: 10, maxHp: 5 } });
    const token = (id: string, name: string) => ({
      ...{ id, name, sceneId: "cave", actor: { kind: "npc", id: "ruin" } },
      position: { x: 1, y: 1 },
    });
    gm({ type: "entity.create", kind: "token", data: token("open", "Ruina 2") });
    gm({ type: "entity.create", kind: "token", data: token("secret", "Mercader") });
    gm({ type: "entity.update", kind: "npc", id: "ruin", patch: { model: "creature-lich" } });
    expect(table.store.get("token", "open")).toMatchObject({ model: "creature-lich" });
    expect(table.store.get("token", "secret")).not.toHaveProperty("model");
  });
});
