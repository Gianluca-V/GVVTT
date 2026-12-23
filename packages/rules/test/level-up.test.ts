import { describe, expect, it } from "vitest";
import {
  applyLevel,
  type Character,
  CharacterSchema,
  createContent,
  createSrdPack,
  deriveCharacter,
  type LevelPlan,
  planLevel,
  SPANISH_SRD,
  spellLimits,
} from "../src/index";

const content = createContent(createSrdPack(SPANISH_SRD));
const hero = (data: object): Character => CharacterSchema.parse({ id: "hero", name: "Hero", ...data });
const inClass = (classId: string, level: number, more: object = {}) =>
  hero({ classes: [{ classId, level, ...more }] });
const plan = (character: Character, classId: string, subclassId?: string): LevelPlan => {
  const found = planLevel(character, content, classId, subclassId);
  if (!found) throw new Error("no plan");
  return found;
};
const definitionOf = (id: string) => {
  const found = content.classes.get(id);
  if (!found) throw new Error(id);
  return found;
};

describe("what the next level brings", () => {
  it("offers the subclasses of the class at level 3, and shows what the chosen one gives", () => {
    const wizard = inClass("wizard", 2);
    expect(plan(wizard, "wizard").subclasses.map(({ id }) => id)).toEqual(["evoker"]);
    expect(plan(wizard, "wizard").features).toEqual([]);
    expect(plan(wizard, "wizard", "evoker").features.map(({ id }) => id)).toContain("potent-cantrip");
    expect(plan(inClass("wizard", 3, { subclassId: "evoker" }), "wizard").subclasses).toEqual([]);
  });

  it.each([
    ["wizard", 4, "general"],
    ["wizard", 6, undefined],
    ["fighter", 6, "general"],
    ["fighter", 14, "general"],
    ["rogue", 10, "general"],
    ["rogue", 19, "epic-boon"],
    ["cleric", 16, "general"],
    ["cleric", 20, undefined],
  ])("knows when a %s of level %i improves", (classId, level, boost) => {
    expect(plan(inClass(classId, level - 1), classId).boost).toBe(boost);
  });

  it("counts the cantrips and the spells that a wizard adds", () => {
    const spells = ["fire-bolt", "light", "mage-hand", "magic-missile"].map((spellId) => ({
      spellId,
      classId: "wizard",
    }));
    const wizard = hero({ classes: [{ classId: "wizard", level: 3, subclassId: "evoker" }], spells });
    expect(plan(wizard, "wizard").spells).toMatchObject({
      newCantrips: 1,
      newSpells: 2,
      maxLevel: 2,
      hasBook: true,
      lists: ["wizard"],
    });
    expect(plan(hero({}), "wizard").spells).toMatchObject({ newCantrips: 3, newSpells: 6 });
  });

  it("counts what others prepare, without the arcana of a warlock", () => {
    const spells = [{ spellId: "bless", classId: "cleric" }];
    const cleric = hero({ classes: [{ classId: "cleric", level: 1 }], spells });
    expect(plan(cleric, "cleric").spells).toMatchObject({ newCantrips: 3, newSpells: 4, maxLevel: 1 });
    expect(plan(inClass("warlock", 10), "warlock").spells).toMatchObject({ maxLevel: 5, arcanum: 6 });
    expect(plan(inClass("fighter", 4), "fighter").spells).toBeUndefined();
  });

  it("asks for the options of each class", () => {
    expect(plan(inClass("sorcerer", 1), "sorcerer").options).toEqual([{ category: "metamagic", count: 2 }]);
    expect(plan(inClass("warlock", 1), "warlock").options).toEqual([{ category: "invocation", count: 3 }]);
    expect(plan(inClass("paladin", 1), "paladin").options).toEqual([
      { category: "fighting-style", count: 1 },
    ]);
    expect(plan(inClass("fighter", 3), "fighter").masteries).toBe(4);
  });

  it("adds the masteries of each class that has them", () => {
    const fighter = hero({
      classes: [{ classId: "fighter", level: 1 }],
      weaponMasteries: ["longsword", "dagger", "longbow"],
    });
    expect(plan(fighter, "barbarian").masteries).toBe(2);
    expect(plan(fighter, "fighter").masteries).toBe(0);
  });

  it("counts a spell without a class only for the first that has it", () => {
    const spells = ["bless", "cure-wounds", "detect-magic", "healing-word"].map((spellId) => ({ spellId }));
    const cleric = hero({ classes: [{ classId: "cleric", level: 1 }], spells });
    expect(plan(cleric, "druid").spells?.newSpells).toBe(4);
    expect(plan(cleric, "cleric").spells?.newSpells).toBe(1);
  });

  it("offers expertise only where there is training, counting the background", () => {
    const wizard = hero({
      classes: [{ classId: "wizard", level: 1 }],
      background: "sage",
      skills: { investigation: "proficient", stealth: "proficient" },
    });
    expect(plan(wizard, "wizard").expertise).toEqual({
      count: 1,
      from: ["arcana", "history", "investigation"],
    });
  });

  it("gives the skills of the class only to the first one", () => {
    expect(plan(hero({}), "rogue").skills?.count).toBe(4);
    expect(plan(inClass("fighter", 1), "rogue").skills?.count).toBe(1);
    expect(plan(inClass("fighter", 1), "wizard").skills).toBeUndefined();
  });

  it("lets the first rogue level master what it has just learned", () => {
    expect(plan(hero({}), "rogue").expertise?.from).toContain("stealth");
    expect(plan(inClass("wizard", 1), "wizard").expertise?.from).toEqual([]);
  });

  it("stops at level 20, counting every class", () => {
    expect(planLevel(inClass("wizard", 20), content, "wizard")).toBeUndefined();
    const mixed = hero({ classes: [{ classId: "wizard", level: 10 }, { classId: "cleric", level: 10 }] });
    expect(planLevel(mixed, content, "wizard")).toBeUndefined();
    expect(planLevel(hero({}), content, "nothing")).toBeUndefined();
  });

  it("has a plan for every level of every class", () => {
    for (const { id } of content.classes.values()) {
      let character = hero({});
      for (let level = 1; level <= 20; level++) {
        const next = plan(character, id);
        const [subclass] = next.subclasses;
        character = CharacterSchema.parse({
          ...character,
          ...applyLevel(character, content, next, { subclassId: subclass?.id }),
        });
      }
      expect(deriveCharacter(character, content).level).toBe(20);
      expect(character.classes[0]?.subclassId, id).toBeDefined();
    }
  });
});

describe("spell limits", () => {
  it.each([
    ["wizard", 5, 3],
    ["wizard", 20, 9],
    ["paladin", 1, 1],
    ["paladin", 5, 2],
    ["paladin", 20, 5],
    ["warlock", 20, 5],
  ])("lets a %s of level %i cast up to level %i", (id, level, most) => {
    expect(spellLimits(definitionOf(id), level)?.maxLevel).toBe(most);
  });

  it("opens other lists to the secrets of a bard", () => {
    expect(spellLimits(definitionOf("bard"), 9)?.lists).toEqual(["bard"]);
    expect(spellLimits(definitionOf("bard"), 10)?.lists).toContain("wizard");
  });
});

describe("going up a level", () => {
  const up = (character: Character, classId: string, choices: Parameters<typeof applyLevel>[3] = {}) =>
    CharacterSchema.parse({
      ...character,
      ...applyLevel(character, content, plan(character, classId, choices.subclassId), choices),
    });
  const hpOf = (character: Character) => deriveCharacter(character, content).maxHp.total;

  it("keeps what the character had and adds what was chosen", () => {
    const before = hero({
      classes: [{ classId: "wizard", level: 3, subclassId: "evoker" }],
      abilities: { int: 17, con: 14 },
      spells: [{ spellId: "light", classId: "wizard" }],
    });
    const after = up(before, "wizard", {
      abilities: { int: 2 },
      spells: [
        { spellId: "light", prepared: true },
        { spellId: "misty-step", prepared: false },
      ],
    });
    expect(after.classes).toEqual([{ classId: "wizard", level: 4, subclassId: "evoker" }]);
    expect(after.abilities).toMatchObject({ int: 19, con: 14 });
    expect(after.spells).toEqual([
      { spellId: "light", classId: "wizard", prepared: true },
      { spellId: "misty-step", classId: "wizard", prepared: false },
    ]);
    expect(after.maxHpOverride).toBeUndefined();
  });

  it("never raises a score above 20, nor lowers one that already was", () => {
    const character = hero({ classes: [{ classId: "fighter", level: 3 }], abilities: { str: 19, con: 22 } });
    expect(up(character, "fighter", { abilities: { str: 2, con: 1 } }).abilities).toMatchObject({
      str: 20,
      con: 22,
    });
  });

  it("writes down the total when the hit die is rolled", () => {
    const wizard = hero({ classes: [{ classId: "wizard", level: 2 }], abilities: { con: 14 } });
    expect(hpOf(up(wizard, "wizard"))).toBe(hpOf(wizard) + 4 + 2);
    expect(hpOf(up(wizard, "wizard", { hitDie: 6 }))).toBe(hpOf(wizard) + 6 + 2);
    const rolled = up(wizard, "wizard", { hitDie: 1 });
    expect(hpOf(rolled)).toBe(hpOf(wizard) + 1 + 2);
    expect(hpOf(up(rolled, "wizard"))).toBe(hpOf(rolled) + 4 + 2);
  });

  it("counts a better constitution in the levels before, with a total written down too", () => {
    const wizard = hero({
      classes: [{ classId: "wizard", level: 3 }],
      abilities: { con: 13 },
      maxHpOverride: 30,
    });
    expect(hpOf(up(wizard, "wizard", { abilities: { con: 1 } }))).toBe(30 + 4 + 2 + 3);
  });

  it("starts a second class without losing the first", () => {
    const after = up(inClass("fighter", 5), "wizard", { skills: [] });
    expect(after.classes).toEqual([
      { classId: "fighter", level: 5 },
      { classId: "wizard", level: 1 },
    ]);
  });

  it("raises the counters that follow the table of the class", () => {
    const barbarian = hero({
      classes: [{ classId: "barbarian", level: 2 }],
      resources: [
        { id: "rage", name: "Furias", max: 2, used: 1 },
        { id: "luck", name: "Suerte", max: 1 },
      ],
    });
    expect(up(barbarian, "barbarian").resources).toMatchObject([
      { max: 3, used: 1 },
      { max: 1 },
    ]);
  });

  it("turns training into expertise, also that of the background", () => {
    const rogue = hero({ classes: [{ classId: "rogue", level: 5 }], background: "sage" });
    expect(up(rogue, "rogue", { expertise: ["arcana", "stealth"] }).skills).toEqual({
      arcana: "expertise",
    });
  });
});
