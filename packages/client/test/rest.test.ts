import { CharacterSchema } from "@gvvtt/rules";
import { describe, expect, it } from "vitest";
import { restPatch } from "../src/sheet/rest";

describe("rests", () => {
  const tired = CharacterSchema.parse({
    id: "aria",
    name: "Aria",
    damageTaken: 9,
    temporaryHp: 4,
    exhaustion: 2,
    pactSlotsSpent: 1,
    spellSlotsSpent: [2, 1, 0, 0, 0, 0, 0, 0, 0],
    hitDiceSpent: { fighter: 2 },
    deathSaves: { successes: 1, failures: 2 },
    resources: [
      { id: "surge", name: "A", max: 1, used: 1, recharge: "short-rest" },
      { id: "rage", name: "B", max: 2, used: 2, recharge: "long-rest" },
      { id: "wand", name: "C", max: 7, used: 5, recharge: "manual" },
    ],
  });
  const used = (kind: "short" | "long") =>
    restPatch(tired, kind).resources?.map((resource) => resource.used);

  it("recovers only what a short rest gives back", () => {
    expect(used("short")).toEqual([0, 2, 5]);
    expect(Object.keys(restPatch(tired, "short")).sort()).toEqual(["pactSlotsSpent", "resources"]);
  });

  it("recovers everything but manual resources and one level of exhaustion", () => {
    expect(used("long")).toEqual([0, 0, 5]);
    const rested = CharacterSchema.parse({ ...tired, ...restPatch(tired, "long") });
    expect(rested).toMatchObject({
      damageTaken: 0,
      temporaryHp: 0,
      exhaustion: 1,
      pactSlotsSpent: 0,
      spellSlotsSpent: [0, 0, 0, 0, 0, 0, 0, 0, 0],
      hitDiceSpent: {},
      deathSaves: { successes: 0, failures: 0 },
    });
  });
});
