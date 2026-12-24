import {
  CONDITIONS,
  createContent,
  createSrdPack,
  DAMAGE_TYPES,
  REACHES,
  SKILLS,
  SPANISH_SRD,
  STRIKES,
  THEMES,
} from "@gvvtt/rules";
import { PROPS } from "@gvvtt/rules/workshop";
import { describe, expect, it } from "vitest";
import FEATURES_DATA from "../../rules/src/srd/data/features.json" with { type: "json" };
import SPELLS_DATA from "../../rules/src/srd/data/spells.json" with { type: "json" };
import type { Happening } from "@gvvtt/server";
import * as deeds from "../src/effects/deeds";
import { playedOf, recipesOf } from "../src/effects/magic";
import { isPassive } from "../src/effects/passive";
import { PROP_EFFECTS } from "../src/effects/props";
import { SPELLS } from "../src/effects/spells";
import { type Effect, lengthOf, SPRITES } from "../src/effects/types";
import { EMBLEMS } from "../src/ui/emblems";
import type { SeenToken } from "../src/table/model";

const content = createContent(createSrdPack(SPANISH_SRD));
const featureIds = new Set([
  ...Object.values(FEATURES_DATA).flatMap((list) => list.map(({ id }) => id)),
  ...content.feats.keys(),
]);

/** Seconds that nobody should wait for. */
const LONGEST = 4;

function expectAction(effect: Effect, name: string) {
  expect(effect.layers.length, name).toBeGreaterThan(0);
  const length = lengthOf(effect);
  expect(length, name).toBeGreaterThan(0.4);
  expect(length, name).toBeLessThanOrEqual(LONGEST);
  for (const layer of effect.layers) {
    if (layer.kind !== "particles") continue;
    expect(SPRITES, name).toContain(layer.sprite);
    expect(layer.count, name).toBeGreaterThan(0);
    expect(layer.count, name).toBeLessThanOrEqual(260);
    expect(layer.life[0], name).toBeLessThanOrEqual(layer.life[1]);
  }
}

describe("the animations", () => {
  it("has one for each spell of the manual, and all of them are different", () => {
    expect(Object.keys(SPELLS).sort()).toEqual(SPELLS_DATA.map(({ id }) => id).sort());
    for (const [id, recipe] of Object.entries(SPELLS)) expectAction(recipe, id);
    const looks = new Set(Object.values(SPELLS).map((recipe) => JSON.stringify(recipe)));
    expect(looks.size).toBe(SPELLS_DATA.length);
  });

  it("has one for each feature and feat that is activated, and none for what is always there", () => {
    const active = [...featureIds].filter((id) => !isPassive(id));
    expect(active.filter((id) => !deeds.FEATURES[id])).toEqual([]);
    expect(Object.keys(deeds.FEATURES).filter((id) => !active.includes(id))).toEqual([]);
    for (const [id, recipe] of Object.entries(deeds.FEATURES)) expectAction(recipe, id);
  });

  it("has one for whatever else can happen", () => {
    const happenings: Happening[] = [
      ...CONDITIONS.map((condition) => ({ kind: "condition", condition }) as const),
      { kind: "condition", condition: "exhaustion" },
      { kind: "condition" },
      ...SKILLS.map((skill) => ({ kind: "test", test: { kind: "skill", skill } }) as const),
      { kind: "test" },
      { kind: "test", test: { kind: "initiative" } },
      { kind: "test", test: { kind: "death-save" } },
      { kind: "test", test: { kind: "ability", ability: "str" } },
      { kind: "test", test: { kind: "save", ability: "wis" } },
      ...STRIKES.flatMap((strike) =>
        [[], ["fire"], ["slashing"]].map(
          (list) => ({ kind: "strike", strike, damage: list }) as Happening,
        ),
      ),
      ...[...THEMES, ...DAMAGE_TYPES].flatMap((theme) =>
        REACHES.map((reach) => ({ kind: "power", theme, reach }) as const),
      ),
      ...DAMAGE_TYPES.flatMap((type): Happening[] => [
        { kind: "hit", damage: [type] },
        { kind: "hit", damage: [type, "fire"], critical: true },
        { kind: "spell", school: "evocation", level: 5, damage: type, moment: "full" },
        { kind: "spell", school: "evocation", level: 5, damage: type, moment: "hit" },
      ]),
      ...(["damage", "healing", "temporary", "fall"] as const).map((change) => ({ kind: "health", change }) as const),
      { kind: "feature" },
      ...Object.keys(deeds.SCHOOL_HUES).map(
        (school) => ({ kind: "spell", school, level: 1, moment: "full" }) as Happening,
      ),
      { kind: "spell", school: "illusion", level: 9, moment: "circle" },
    ];
    for (const happening of happenings) {
      for (const recipe of recipesOf(happening)) expectAction(recipe, JSON.stringify(happening));
    }
  });

  it("shows a spell under a circle, and only what arrives when it arrives", () => {
    const spell = { kind: "spell", spellId: "fireball", school: "evocation", level: 3 } as const;
    expect(recipesOf({ ...spell, moment: "full" })).toContain(SPELLS.fireball);
    expect(recipesOf({ ...spell, moment: "full" })).toHaveLength(2);
    expect(recipesOf({ ...spell, moment: "circle" })).toHaveLength(1);
    expect(recipesOf({ ...spell, damage: "fire", moment: "hit" })).not.toContain(SPELLS.fireball);
  });

  it("goes to its target, or some squares in front of who does it", () => {
    const token = (id: string, x: number) =>
      ({ id, sceneId: "s", name: id, size: "medium", color: "#fff", position: { x, y: 2, elevation: 0 } }) as SeenToken;
    const tokens = [token("a", 0), token("b", 7)];
    const happening: Happening = { kind: "strike", strike: "shot", damage: ["piercing"] };
    const [aimed] = playedOf({ happening, tokenId: "a", targetTokenId: "b" }, tokens);
    expect(aimed).toMatchObject({ from: { x: 0.5, y: 2.5 }, to: { x: 7.5, y: 2.5 } });
    const [free] = playedOf({ happening, tokenId: "a" }, tokens);
    expect(free?.to?.y).toBeGreaterThan(5);
    expect(free?.to?.x).toBeCloseTo(0.5);
    // Somebody that this person does not see, or in another scene.
    expect(playedOf({ happening, tokenId: "z" }, tokens)).toEqual([]);
    const heal = { kind: "health", change: "healing" } as const;
    const [own] = playedOf({ happening: heal, tokenId: "a" }, tokens);
    expect(own?.to).toEqual(own?.from);
  });
});

describe("the particles of the props", () => {
  const props = PROPS.filter(({ id }) => id.startsWith("fx-"));

  it("has a recipe for each one and nothing else", () => {
    expect(props.length).toBeGreaterThan(100);
    expect(Object.keys(PROP_EFFECTS).sort()).toEqual(props.map(({ id }) => id).sort());
  });

  it("never ends, and only the weather covers the whole scene", () => {
    for (const { id, emblem } of props) {
      const effect = PROP_EFFECTS[id] as Effect;
      expect(lengthOf(effect), id).toBe(Number.POSITIVE_INFINITY);
      expect(effect.layers.some((layer) => layer.on === "scene"), id).toBe(id.startsWith("fx-sky-"));
      expect(EMBLEMS[emblem], id).toBeDefined();
    }
  });
});
