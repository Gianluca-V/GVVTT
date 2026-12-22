import { describe, expect, it } from "vitest";
import {
  type CharacterInput,
  CharacterSchema,
  createContent,
  createSrdPack,
  deriveCharacter,
  SPANISH_SRD,
  weaponAttack,
} from "../src/index";

const content = createContent(createSrdPack(SPANISH_SRD));

function derive(input: Partial<CharacterInput>) {
  const character = CharacterSchema.parse({
    id: "c1",
    name: "Test",
    classes: [{ classId: "fighter", level: 1 }],
    abilities: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 8 },
    ...input,
  });
  return deriveCharacter(character, content);
}

const totalOf = (parts: { value: number }[]) => parts.reduce((sum, part) => sum + part.value, 0);

describe("character schema", () => {
  it("fills everything a new sheet does not specify", () => {
    const character = CharacterSchema.parse({ id: "c1", name: "Aria" });
    expect(character).toMatchObject({
      backstory: "",
      classes: [],
      inventory: [],
      exhaustion: 0,
      damageTaken: 0,
      temporaryHp: 0,
    });
  });

  it("rejects more than 20 levels in total", () => {
    const classes = [
      { classId: "fighter", level: 15 },
      { classId: "wizard", level: 6 },
    ];
    expect(CharacterSchema.safeParse({ id: "c1", name: "X", classes }).success).toBe(false);
  });
});

describe("derived numbers", () => {
  it("computes proficiency bonus from the total level", () => {
    const at = (level: number) => derive({ classes: [{ classId: "fighter", level }] });
    expect([1, 4, 5, 9, 13, 17, 20].map((level) => at(level).proficiencyBonus)).toEqual([
      2, 2, 3, 4, 5, 6, 6,
    ]);
  });

  it("adds proficiency to the saves of the first class only", () => {
    const sheet = derive({
      classes: [
        { classId: "fighter", level: 1 },
        { classId: "wizard", level: 1 },
      ],
    });
    expect(totalOf(sheet.saves.str.parts)).toBe(5);
    expect(totalOf(sheet.saves.int.parts)).toBe(0);
  });

  it("applies proficiency and expertise to skills", () => {
    const sheet = derive({ skills: { athletics: "proficient", stealth: "expertise" } });
    expect(totalOf(sheet.skills.athletics.parts)).toBe(5);
    expect(totalOf(sheet.skills.stealth.parts)).toBe(6);
    expect(totalOf(sheet.skills.perception.parts)).toBe(1);
    expect(sheet.passivePerception).toBe(11);
  });

  it("takes background skills and gives a bard half proficiency in the rest", () => {
    const sheet = derive({
      background: "sage",
      classes: [{ classId: "bard", level: 5 }],
      abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 16 },
    });
    expect(totalOf(sheet.skills.arcana.parts)).toBe(3);
    expect(totalOf(sheet.skills.athletics.parts)).toBe(1);
  });

  it("bases half proficiency on the total level, not on the bard level", () => {
    const sheet = derive({
      classes: [
        { classId: "fighter", level: 7 },
        { classId: "bard", level: 2 },
      ],
      abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 16 },
    });
    expect(totalOf(sheet.skills.arcana.parts)).toBe(2);
  });

  it("computes hit points: full first die, then averages, plus constitution", () => {
    // Fighter 3 with +2 CON: 10 + 6 + 6 + 3 * 2.
    expect(derive({ classes: [{ classId: "fighter", level: 3 }] }).maxHp.total).toBe(28);
    // Dwarves get 1 more per level.
    expect(
      derive({ species: "dwarf", classes: [{ classId: "fighter", level: 3 }] }).maxHp.total,
    ).toBe(31);
    expect(derive({ maxHpOverride: 50 }).maxHp.total).toBe(50);
  });

  it("reports current hit points from the damage taken", () => {
    expect(derive({ damageTaken: 5 }).currentHp).toBe(7);
    expect(derive({ damageTaken: 500 }).currentHp).toBe(0);
  });
});

describe("armor class", () => {
  const wear = (...itemIds: string[]) =>
    itemIds.map((itemId, index) => ({ id: `i${index}`, itemId, equipped: true }));

  it("uses dexterity according to the armor category", () => {
    expect(derive({}).ac.total).toBe(12);
    expect(derive({ inventory: wear("leather") }).ac.total).toBe(13);
    expect(derive({ inventory: wear("plate") }).ac.total).toBe(18);
    expect(
      derive({
        abilities: { str: 10, dex: 18, con: 10, int: 10, wis: 10, cha: 10 },
        inventory: wear("breastplate", "shield"),
      }).ac.total,
    ).toBe(18);
  });

  it("uses the best unarmored formula", () => {
    const abilities = { str: 16, dex: 14, con: 16, int: 10, wis: 16, cha: 8 };
    const barbarian = [{ classId: "barbarian", level: 1 }];
    const monk = [{ classId: "monk", level: 1 }];
    expect(derive({ abilities, classes: barbarian }).ac.total).toBe(15);
    expect(derive({ abilities, classes: barbarian, inventory: wear("shield") }).ac.total).toBe(17);
    expect(derive({ abilities, classes: monk }).ac.total).toBe(15);
    // A shield disables the monk formula, and monks have no shield training: 10 + 2.
    expect(derive({ abilities, classes: monk, inventory: wear("shield") }).ac.total).toBe(12);
  });

  it("names the shield in the breakdown", () => {
    expect(derive({ inventory: wear("shield") }).ac.parts).toContainEqual({
      source: { kind: "custom", name: "Escudo" },
      value: 2,
    });
  });

  it("gives no shield bonus without shield training", () => {
    const sheet = derive({
      classes: [{ classId: "wizard", level: 1 }],
      inventory: wear("shield"),
    });
    expect(sheet.ac.total).toBe(12);
  });

  it("applies magic items only while equipped and attuned", () => {
    const ring = { id: "r", itemId: "ring-of-protection" };
    const ac = (entry: object) => derive({ inventory: [{ ...ring, ...entry }] }).ac.total;
    expect(ac({ equipped: true })).toBe(12);
    expect(ac({ equipped: false, attuned: true })).toBe(12);
    expect(ac({ equipped: true, attuned: true })).toBe(13);
  });

  it("raises an ability score to the value an item sets, never lowers it", () => {
    const gauntlets = [
      { id: "g", itemId: "gauntlets-of-ogre-power", equipped: true, attuned: true },
    ];
    expect(derive({ inventory: gauntlets }).abilities.str).toEqual({ score: 19, modifier: 4 });
    const strong = { str: 20, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
    expect(derive({ abilities: strong, inventory: gauntlets }).abilities.str.score).toBe(20);
  });
});

describe("features that change the numbers", () => {
  const scores = { str: 18, dex: 14, con: 16, int: 10, wis: 12, cha: 16 };

  it("raises the scores of a level 20 barbarian and monk", () => {
    const at = (classId: string) =>
      derive({ classes: [{ classId, level: 20 }], abilities: scores }).abilities;
    expect(at("barbarian")).toMatchObject({ str: { score: 22 }, con: { score: 20 } });
    expect(at("monk")).toMatchObject({ dex: { score: 18 }, wis: { score: 16 } });
  });

  it("applies the optional ones only while they are active", () => {
    const sheet = (activeFeatures: string[]) =>
      derive({
        species: "goliath",
        abilities: scores,
        classes: [{ classId: "paladin", subclassId: "devotion", level: 5 }],
        inventory: [{ id: "w", itemId: "mace", equipped: true }],
        activeFeatures,
      });
    const toHit = (active: string[]) => totalOf(weaponAttack(sheet(active), "w").toHit.parts);
    expect(toHit(["sacred-weapon"]) - toHit([])).toBe(3);
    expect(sheet(["large-form"]).speed - sheet([]).speed).toBe(10);
  });
});

describe("magic items", () => {
  const carrying = (itemId: string, input: Partial<CharacterInput> = {}) =>
    derive({ inventory: [{ id: "i", itemId, equipped: true, attuned: true }], ...input });

  it("treats a magic weapon as the weapon it is made from", () => {
    const sheet = carrying("longsword-2", { weaponMasteries: ["longsword"] });
    expect(sheet.weapons).toMatchObject([
      {
        item: { name: "Espada larga +2", rarity: "rare", weight: 3 },
        weapon: { damage: "1d8", versatileDamage: "1d10", magicBonus: 2 },
        trained: true,
        hasMastery: true,
      },
    ]);
    const rogue = { classes: [{ classId: "rogue", level: 1 }] };
    expect(carrying("dagger-of-venom", rogue).weapons[0]?.trained).toBe(true);
  });

  it("adds the bonus of magic armor", () => {
    expect(carrying("chain-mail-1").ac.total).toBe(17);
    expect(carrying("dwarven-plate-half-plate").ac.total).toBe(15 + 2 + 2);
    expect(carrying("mithral-armor-plate").speed).toBe(30);
    expect(content.items.get("mithral-armor-plate")?.armor?.stealthDisadvantage).toBe(false);
  });

  it("applies what the item gives while it is worn", () => {
    expect(carrying("belt-of-storm-giant-strength").abilities.str.score).toBe(29);
    expect(carrying("bracers-of-defense").ac.total).toBe(14);
    expect(carrying("robe-of-the-archmagi").ac.total).toBe(17);
    expect(totalOf(carrying("staff-of-power").saves.cha.parts)).toBe(1);
    const wizard = { classes: [{ classId: "wizard", level: 1 }] };
    expect(carrying("wand-of-the-war-mage-3", wizard).spellcasting[0]).toMatchObject({
      saveDc: { total: 10 },
    });
  });

  it("limits a bonus to the weapons it names, magic ones included", () => {
    const damageWith = (itemId: string) => {
      const sheet = derive({
        inventory: [
          { id: "w", itemId, equipped: true },
          { id: "b", itemId: "bracers-of-archery", equipped: true, attuned: true },
        ],
      });
      return totalOf(weaponAttack(sheet, "w").damage[0]?.parts ?? []);
    };
    expect(["longbow", "shortbow-1", "light-crossbow"].map(damageWith)).toEqual([4, 5, 2]);
  });

  it("has a potion for each kind of giant", () => {
    const potion = content.items.get("potion-of-cloud-giant-strength");
    expect(potion).toMatchObject({
      name: "Poción de fuerza de gigante (nubes)",
      kind: "consumable",
      rarity: "very-rare",
    });
    expect(carrying("potion-of-cloud-giant-strength").abilities.str.score).toBe(27);
  });

  it("raises a score only up to the limit of the item", () => {
    const scores = { str: 19, dex: 14, con: 14, int: 10, wis: 12, cha: 8 };
    const strength = (str: number) =>
      carrying("ioun-stone-of-strength", { abilities: { ...scores, str } }).abilities.str.score;
    expect([16, 19, 20, 22].map(strength)).toEqual([18, 20, 20, 22]);
  });
});

describe("speed", () => {
  it("depends on species, class features, armor strength and conditions", () => {
    const weak = { str: 8, dex: 14, con: 14, int: 10, wis: 12, cha: 8 };
    const plate = [{ id: "p", itemId: "plate", equipped: true }];
    const monk = [{ classId: "monk", level: 2 }];
    expect(derive({ species: "goliath" }).speed).toBe(35);
    expect(derive({ classes: monk }).speed).toBe(40);
    expect(derive({ abilities: weak, inventory: plate }).speed).toBe(20);
    expect(derive({ exhaustion: 2 }).speed).toBe(20);
    expect(derive({ conditions: ["grappled"] }).speed).toBe(0);
  });

  it("explains the speed and the passive perception with parts that add up", () => {
    const weak = { str: 8, dex: 14, con: 14, int: 10, wis: 12, cha: 8 };
    const plate = [{ id: "p", itemId: "plate", equipped: true }];
    const slowed = derive({ abilities: weak, inventory: plate, exhaustion: 1 });
    expect(slowed.speedParts).toEqual([
      { source: { kind: "base" }, value: 30 },
      { source: { kind: "exhaustion" }, value: -5 },
      { source: { kind: "situation", id: "heavy-armor" }, value: -10 },
    ]);
    const held = derive({ conditions: ["grappled"] });
    expect(held.speedParts.at(-1)).toEqual({
      source: { kind: "condition", id: "grappled" },
      value: -30,
    });
    const stuck = derive({ abilities: weak, inventory: plate, exhaustion: 5 });
    expect(stuck.speed).toBe(0);
    expect(stuck.speedParts.at(-1)).toEqual({
      source: { kind: "situation", id: "minimum" },
      value: 5,
    });
    for (const sheet of [slowed, held, stuck, derive({ conditions: ["poisoned"] })]) {
      expect(totalOf(sheet.speedParts)).toBe(sheet.speed);
      expect(totalOf(sheet.passiveParts)).toBe(sheet.passivePerception);
    }
  });
});

describe("spellcasting", () => {
  it("computes DC, attack bonus and slots of a single class", () => {
    const sheet = derive({
      classes: [{ classId: "wizard", level: 5 }],
      abilities: { str: 8, dex: 14, con: 14, int: 18, wis: 12, cha: 10 },
    });
    expect(sheet.spellcasting).toHaveLength(1);
    expect(sheet.spellcasting[0]).toMatchObject({ classId: "wizard", ability: "int" });
    expect(totalOf(sheet.spellcasting[0]?.saveDc.parts ?? [])).toBe(15);
    expect(totalOf(sheet.spellcasting[0]?.attack.parts ?? [])).toBe(7);
    expect(sheet.spellSlots).toEqual([4, 3, 2, 0, 0, 0, 0, 0, 0]);
  });

  it("combines multiclass slots and keeps pact magic apart", () => {
    const sheet = derive({
      classes: [
        { classId: "paladin", level: 3 },
        { classId: "sorcerer", level: 3 },
        { classId: "warlock", level: 3 },
      ],
    });
    // Paladin 3 counts as 2 (rounded up) plus sorcerer 3: a level 5 caster.
    expect(sheet.spellSlots).toEqual([4, 3, 2, 0, 0, 0, 0, 0, 0]);
    expect(sheet.pactMagic).toEqual({ slots: 2, level: 2 });
  });

  it("gives a level 1 paladin two slots", () => {
    const sheet = derive({ classes: [{ classId: "paladin", level: 1 }] });
    expect(sheet.spellSlots).toEqual([2, 0, 0, 0, 0, 0, 0, 0, 0]);
  });
});

describe("inventory", () => {
  it("adds weight and carrying capacity", () => {
    const sheet = derive({
      inventory: [
        { id: "a", itemId: "longsword", quantity: 2 },
        { id: "b", itemId: "plate" },
      ],
    });
    expect(sheet.carriedWeight).toBe(71);
    expect(sheet.carryingCapacity).toBe(240);
  });

  it("reports unknown content instead of failing", () => {
    const sheet = derive({ species: "missing", inventory: [{ id: "a", itemId: "nope" }] });
    expect(sheet.missingContent).toEqual(["species:missing", "item:nope"]);
  });
});
