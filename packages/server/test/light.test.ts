import { describe, expect, it } from "vitest";
import type { Actor, Command, SceneVision, Table } from "../src/index";
import { createEncounter, GM } from "./helpers";

const TORCH = { bright: 10, dim: 10 };
const update = (kind: "scene" | "token" | "character", id: string, patch: object): Command => ({
  type: "entity.update",
  kind,
  id,
  patch: patch as Record<string, unknown>,
});
const visionOf = (table: Table, actor: Actor) => table.view(actor).get("vision:cave") as SceneVision;
const tokenOf = (table: Table, actor: Actor, id: string) =>
  table.view(actor).get(`token:${id}`) as { light?: object; glow?: object } | undefined;

/** A dark cave where Aria, at 0,0, cannot see behind the wall of column 5. */
function createDarkness() {
  const context = createEncounter();
  context.gm(
    update("scene", "cave", {
      fog: true,
      autoVision: true,
      light: "dark",
      walls: [{ from: { x: 5, y: 0 }, to: { x: 5, y: 10 } }],
    }),
  );
  return context;
}

describe("light of the things that are carried", () => {
  it("shines around whoever has it equipped, and only then", () => {
    const { table, gm, ana } = createDarkness();
    const carry = (equipped: boolean) =>
      gm(update("character", "aria", { inventory: [{ id: "one", itemId: "torch", equipped }] }));
    carry(false);
    expect(tokenOf(table, ana, "t-aria")?.glow).toBeUndefined();
    expect(visionOf(table, ana).lit).toBeUndefined();
    carry(true);
    expect(tokenOf(table, ana, "t-aria")?.glow).toEqual({ bright: 20, dim: 20 });
    expect(tokenOf(table, ana, "t-aria")?.light).toBeUndefined();
    expect(visionOf(table, ana).lit?.[0]?.slice(0, 8)).toBe("22222000");
    expect(visionOf(table, ana).sight[0]?.slice(0, 8)).toBe("22222000");
  });

  it("is the one that reaches farther when the token has its own", () => {
    const { table, gm } = createDarkness();
    gm(update("character", "aria", { inventory: [{ id: "one", itemId: "candle", equipped: true }] }));
    gm(update("token", "t-aria", { light: TORCH }));
    const token = table.store.get("token", "t-aria");
    expect(token && table.lightOf(token)).toEqual(TORCH);
  });
});

describe("where the lamps shine", () => {
  it("reaches the GM whole, and players only as far as they see", () => {
    const { table, gm, ana } = createDarkness();
    gm(update("token", "t-goblin", { light: TORCH }));
    expect(visionOf(table, GM).lit?.[0]?.slice(0, 12)).toBe("000002222110");
    // Not even an empty answer, which would tell that there is a lamp somewhere.
    expect(visionOf(table, ana)).not.toHaveProperty("lit");
  });

  it("tells whoever cannot see no more than what they do see", () => {
    const { table, gm, ana } = createDarkness();
    gm({ type: "condition.set", actor: { kind: "character", id: "aria" }, add: ["blinded"] });
    gm(update("token", "t-assassin", { light: TORCH, position: { x: 1, y: 1, elevation: 0 } }));
    const { sight, lit } = visionOf(table, ana);
    // Blinded, she only makes out her own square, however bright it is.
    expect(sight[0]?.slice(0, 3)).toBe("100");
    expect(lit?.[0]?.slice(0, 3)).toBe("100");
    for (const [y, row] of (lit ?? []).entries()) {
      for (const [x, level] of [...row].entries()) {
        expect(Number(level)).toBeLessThanOrEqual(Number(sight[y]?.[x]));
      }
    }
  });

  it("tells nothing about lamps that make no difference", () => {
    const { table, gm, ana } = createDarkness();
    gm(update("scene", "cave", { light: "bright" }));
    gm(update("token", "t-assassin", { light: TORCH }));
    expect(visionOf(table, ana)).not.toHaveProperty("lit");
    expect(JSON.stringify([...table.view(ana)])).not.toContain("assassin");
  });
});

describe("an item whose effects nobody knows", () => {
  it("does not tell in its text that it shines", () => {
    const { table, gm, ana } = createEncounter();
    const item = { id: "orb", name: "Orbe", kind: "gear", light: TORCH };
    gm({ type: "entity.create", kind: "item", data: { ...item, hides: ["effects"] } });
    gm(update("character", "aria", { inventory: [{ id: "one", itemId: "orb" }] }));
    expect(table.view(ana).get("item:orb")).not.toHaveProperty("light");
    gm(update("character", "aria", { inventory: [{ id: "one", itemId: "orb", equipped: true }] }));
    gm({ type: "entity.delete", kind: "token", id: "t-aria" });
    expect(table.view(ana).get("sheet:character:aria")).not.toHaveProperty("light");
    gm({ type: "entity.update", kind: "item", id: "orb", patch: { hides: [] } });
    expect(table.view(ana).get("item:orb")).toMatchObject({ light: TORCH });
  });
});
