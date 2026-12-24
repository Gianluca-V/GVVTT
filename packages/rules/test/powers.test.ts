import { describe, expect, it } from "vitest";
import { NpcSchema, powerOf, strikeOf } from "../src/index";
import { SPANISH_BESTIARY } from "../src/srd/bestiary";

const creature = (id: string) => NpcSchema.parse(SPANISH_BESTIARY.find((one) => one.id === id));

/** What an action with this name looks like, whoever has it. */
function named(name: string) {
  for (const { id } of SPANISH_BESTIARY) {
    const action = creature(id).actions.find((one) => one.name.startsWith(name));
    if (action) return powerOf(action);
  }
  throw new Error(`Nobody has ${name}`);
}

describe("what creatures do, as it looks", () => {
  it.each([
    ["Aliento de fuego", { reach: "line", theme: "fire" }],
    ["Aliento gélido", { reach: "cone", theme: "cold" }],
    ["Aliento somnífero", { reach: "cone", theme: "sleep" }],
    ["Presencia aterradora", { theme: "fear" }],
    ["Teletransporte", { theme: "teleport" }],
    ["Invisibilidad", { reach: "self", theme: "vanish" }],
    ["Telaraña", { reach: "single", theme: "web" }],
    ["Tormenta de relámpagos", { reach: "burst", theme: "lightning" }],
    // Its recharge says "recarga", which is not a charge.
    ["Muro gélido", { theme: "cold" }],
    ["Mirada petrificadora", { theme: "stone" }],
  ])("knows %s", (name, expected) => expect(named(name)).toMatchObject(expected));

  it("does not take a hurry for a laugh", () => {
    expect(powerOf({ name: "Prisa", description: "" }).theme).not.toBe("charm");
  });

  it("reads the text when the name says nothing, and falls back to plain magic", () => {
    const told = { name: "Don de Zuzu", description: "El objetivo tendrá el estado de asustado." };
    expect(powerOf(told)).toEqual({ reach: "single", theme: "fear" });
    expect(powerOf({ name: "Zuzu", description: "" })).toEqual({ reach: "self", theme: "magic" });
  });

  it.each([
    ["Mordisco", "melee", ["piercing"], "bite"],
    ["Garra", "melee", ["slashing"], "claw"],
    ["Tentáculo", "melee", ["bludgeoning"], "lash"],
    ["Espada llameante", "melee", ["fire"], "slash"],
    ["Zuzu", "melee", ["piercing"], "thrust"],
    ["Zuzu", "melee", [], "blow"],
    ["Zuzu", "melee", ["necrotic"], "touch"],
    ["Arco largo", "ranged", ["piercing"], "shot"],
    ["Lanzamiento de rocas", "ranged", ["bludgeoning"], "throw"],
    ["Rayo necrótico", "ranged", ["necrotic"], "ray"],
  ] as const)("sees %s (%s, %s) as %s", (name, delivery, damage, strike) => {
    expect(strikeOf({ name, delivery, damage })).toBe(strike);
  });

  it("throws whatever is thrown", () => {
    const thrown = { name: "Daga", delivery: "ranged", thrown: true, damage: ["piercing"] } as const;
    expect(strikeOf(thrown)).toBe("throw");
  });
});
