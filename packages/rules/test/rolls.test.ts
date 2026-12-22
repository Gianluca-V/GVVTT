import { describe, expect, it } from "vitest";
import {
  type DamageComponent,
  type CharacterInput,
  CharacterSchema,
  createContent,
  createSrdPack,
  deriveCharacter,
  deriveNpc,
  npcAttack,
  NpcSchema,
  prepareSpell,
  type RollOptions,
  rollAttack,
  rollDamage,
  rollHealing,
  rollTest,
  RuleError,
  SPANISH_SRD,
  unarmedAttack,
  weaponAttack,
} from "../src/index";
import { fixedRng } from "./helpers";

const content = createContent(createSrdPack(SPANISH_SRD), {
  items: [
    {
      id: "flaming-longsword",
      name: "Espada larga flamígera +1",
      kind: "weapon",
      weapon: {
        category: "martial",
        type: "melee",
        damage: "1d8",
        versatileDamage: "1d10",
        damageType: "slashing",
        magicBonus: 1,
        extraDamage: [{ formula: "2d6", type: "fire" }],
      },
    },
  ],
});

const equip = (itemId: string) => [{ id: "w", itemId, equipped: true }];

function sheetOf(input: Partial<CharacterInput>, activate: string[] = []) {
  const character = CharacterSchema.parse({
    id: "c1",
    name: "Test",
    classes: [{ classId: "fighter", level: 5 }],
    abilities: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 8 },
    ...input,
  });
  return deriveCharacter(character, content, { activate });
}

const goblin = deriveNpc(
  NpcSchema.parse({
    id: "goblin",
    name: "Goblin",
    size: "small",
    ac: 15,
    maxHp: 10,
    abilities: { str: 8, dex: 15, con: 10, int: 10, wis: 8, cha: 8 },
    skills: { stealth: 6 },
    actions: [
      {
        id: "scimitar",
        name: "Cimitarra",
        attack: {
          type: "melee",
          bonus: 4,
          damage: [{ formula: "1d6 + 2", type: "slashing" }],
        },
      },
      { id: "hide", name: "Esconderse" },
    ],
  }),
);

describe("weapon attacks", () => {
  it("adds ability, proficiency and magic, and explains each one", () => {
    const attack = weaponAttack(sheetOf({ inventory: equip("flaming-longsword") }), "w");
    const roll = rollAttack(attack, {}, {}, fixedRng(10));
    expect(roll.d20.total).toBe(17);
    expect(roll.d20.parts).toEqual([
      { source: { kind: "ability", id: "str" }, value: 3 },
      { source: { kind: "proficiency" }, value: 3 },
      { source: { kind: "situation", id: "magic-weapon" }, value: 1 },
    ]);
  });

  it("omits proficiency for an untrained weapon", () => {
    const wizard = sheetOf({
      classes: [{ classId: "wizard", level: 1 }],
      inventory: equip("longsword"),
    });
    expect(rollAttack(weaponAttack(wizard, "w"), {}, {}, fixedRng(10)).d20.total).toBe(13);
  });

  it("chooses the best ability for finesse and dexterity for ranged weapons", () => {
    const abilities = { str: 10, dex: 18, con: 10, int: 10, wis: 10, cha: 10 };
    const ability = (itemId: string) =>
      weaponAttack(sheetOf({ abilities, inventory: equip(itemId) }), "w").ability;
    expect([ability("rapier"), ability("longbow"), ability("longsword")]).toEqual([
      "dex",
      "dex",
      "str",
    ]);
  });

  it("deals damage by type, using the versatile die with two hands", () => {
    const sheet = sheetOf({ inventory: equip("flaming-longsword") });
    const damage = rollDamage(
      weaponAttack(sheet, "w", { twoHanded: true }).damage,
      {},
      fixedRng(9, 4, 5),
    );
    expect(damage.total).toBe(22);
    expect(damage.components.map(({ type, total }) => ({ type, total }))).toEqual([
      { type: "slashing", total: 13 },
      { type: "fire", total: 9 },
    ]);
  });

  it("doubles every damage die on a critical but not the modifiers", () => {
    const sheet = sheetOf({ inventory: equip("flaming-longsword") });
    const damage = rollDamage(
      weaponAttack(sheet, "w").damage,
      { critical: true },
      fixedRng(8, 7, 1, 2, 3, 4),
    );
    expect(damage.total).toBe(8 + 7 + 4 + 10);
  });

  it("removes the positive modifier from off-hand damage unless trained", () => {
    const base = { inventory: equip("shortsword") };
    const offHand = (input: Partial<CharacterInput>) =>
      rollDamage(weaponAttack(sheetOf(input), "w", { offHand: true }).damage, {}, fixedRng(4))
        .total;
    expect(offHand(base)).toBe(4);
    expect(offHand({ ...base, feats: ["two-weapon-fighting"] })).toBe(7);
  });

  it("applies fighting styles only to the weapons they cover", () => {
    const hit = (itemId: string) =>
      rollAttack(
        weaponAttack(sheetOf({ feats: ["archery"], inventory: equip(itemId) }), "w"),
        {},
        {},
        fixedRng(10),
      ).d20.total;
    expect(hit("longbow")).toBe(17);
    expect(hit("longsword")).toBe(16);

    const greatsword = weaponAttack(
      sheetOf({ feats: ["great-weapon-fighting"], inventory: equip("greatsword") }),
      "w",
    );
    expect(rollDamage(greatsword.damage, {}, fixedRng(1, 2)).total).toBe(9);
  });

  it("adds sneak attack dice only when the roll asks for them", () => {
    const rogue = { classes: [{ classId: "rogue", level: 5 }], inventory: equip("dagger") };
    expect(rollDamage(weaponAttack(sheetOf(rogue), "w").damage, {}, fixedRng(4)).total).toBe(7);
    const sneak = weaponAttack(sheetOf(rogue, ["sneak-attack"]), "w");
    expect(rollDamage(sneak.damage, {}, fixedRng(4, 6, 5, 1)).total).toBe(19);
  });

  it("adds rage damage to strength attacks only", () => {
    const damage = (itemId: string) =>
      rollDamage(
        weaponAttack(
          sheetOf({
            classes: [{ classId: "barbarian", level: 1 }],
            activeFeatures: ["rage"],
            inventory: equip(itemId),
          }),
          "w",
        ).damage,
        {},
        fixedRng(5),
      ).total;
    expect(damage("longsword")).toBe(10);
    expect(damage("shortbow")).toBe(7);
  });

  it("widens the critical range for a champion", () => {
    const champion = (level: number) =>
      weaponAttack(
        sheetOf({
          classes: [{ classId: "fighter", subclassId: "champion", level }],
          inventory: equip("longsword"),
        }),
        "w",
      );
    expect(champion(2).criticalFrom).toBe(20);
    expect(champion(3).criticalFrom).toBe(19);
    expect(champion(15).criticalFrom).toBe(18);
    expect(rollAttack(champion(3), {}, {}, fixedRng(19)).critical).toBe(true);
  });

  it("rejects a weapon that is not equipped", () => {
    const sheet = sheetOf({ inventory: [{ id: "w", itemId: "longsword" }] });
    expect(() => weaponAttack(sheet, "w")).toThrow(RuleError);
  });
});

describe("unarmed strikes", () => {
  it("deals 1 plus strength, or the martial arts die with dexterity", () => {
    expect(rollDamage(unarmedAttack(sheetOf({})).damage, {}, fixedRng()).total).toBe(4);
    const monk = sheetOf({
      classes: [{ classId: "monk", level: 5 }],
      abilities: { str: 10, dex: 18, con: 10, int: 10, wis: 10, cha: 10 },
    });
    expect(unarmedAttack(monk).ability).toBe("dex");
    expect(rollDamage(unarmedAttack(monk).damage, {}, fixedRng(8)).total).toBe(12);
  });
});

describe("attack circumstances", () => {
  const bow = weaponAttack(sheetOf({ inventory: equip("longbow") }), "w");
  const sword = weaponAttack(sheetOf({ inventory: equip("longsword") }), "w");
  const modeOf = (
    attack: typeof bow,
    context: Parameters<typeof rollAttack>[1],
    options: RollOptions = {},
  ) => rollAttack(attack, context, options, () => 10).d20.mode;

  it("accounts for range and adjacent enemies", () => {
    expect(modeOf(bow, { distance: 150 })).toBe("normal");
    expect(modeOf(bow, { distance: 155 })).toBe("disadvantage");
    expect(modeOf(bow, { distance: 30, enemyAdjacent: true })).toBe("disadvantage");
    expect(modeOf(sword, { distance: 5, enemyAdjacent: true })).toBe("normal");
  });

  it("warns when the target is out of reach but lets the GM decide", () => {
    expect(rollAttack(bow, { distance: 605 }, {}, () => 10).warnings).toEqual(["out-of-range"]);
    expect(rollAttack(sword, { distance: 10 }, {}, () => 10).warnings).toEqual(["out-of-range"]);
    expect(rollAttack(sword, { distance: 5 }, {}, () => 10).warnings).toEqual([]);
  });

  it("applies the conditions of the target", () => {
    expect(modeOf(sword, { distance: 5, targetConditions: ["prone"] })).toBe("advantage");
    expect(modeOf(bow, { distance: 30, targetConditions: ["prone"] })).toBe("disadvantage");
    expect(modeOf(sword, { targetConditions: ["restrained"] })).toBe("advantage");
    expect(modeOf(sword, { targetConditions: ["invisible"] })).toBe("disadvantage");
  });

  it("marks hits on a paralyzed target within 5 feet as critical", () => {
    const targetConditions = ["paralyzed"] as const;
    expect(rollAttack(sword, { distance: 5, targetConditions }, {}, () => 10).criticalOnHit).toBe(
      true,
    );
    expect(rollAttack(bow, { distance: 30, targetConditions }, {}, () => 10).criticalOnHit).toBe(
      false,
    );
  });

  it("applies the conditions of the attacker, which the GM can ignore", () => {
    const scared = weaponAttack(
      sheetOf({ conditions: ["frightened"], inventory: equip("longsword") }),
      "w",
    );
    expect(modeOf(scared, {})).toBe("disadvantage");
    expect(modeOf(scared, {}, { ignoreConditions: ["frightened"] })).toBe("normal");
    expect(modeOf(scared, {}, { advantage: true })).toBe("normal");
  });

  it("penalizes heavy weapons for weak wielders", () => {
    const weak = sheetOf({
      abilities: { str: 12, dex: 14, con: 10, int: 10, wis: 10, cha: 10 },
      inventory: equip("greataxe"),
    });
    expect(modeOf(weaponAttack(weak, "w"), {})).toBe("disadvantage");
  });

  it("reports natural 20 and natural 1", () => {
    expect(rollAttack(sword, {}, {}, fixedRng(20))).toMatchObject({ critical: true });
    expect(rollAttack(sword, {}, {}, fixedRng(1))).toMatchObject({ automaticMiss: true });
  });
});

describe("tests outside attacks", () => {
  it("rolls skills with temporary bonuses and exhaustion", () => {
    const sheet = sheetOf({ skills: { athletics: "proficient" }, exhaustion: 1 });
    const roll = rollTest(
      sheet,
      { kind: "skill", skill: "athletics" },
      { bonus: "1d4" },
      fixedRng(10, 3),
    );
    expect(roll.d20.total).toBe(10 + 3 + 3 - 2 + 3);
  });

  it("applies active effects such as Bless to saves and attacks", () => {
    const bless = {
      id: "bless",
      name: "Bendición",
      effects: [
        { target: "attack" as const, bonus: "1d4" },
        { target: "save" as const, bonus: "1d4" },
      ],
    };
    const sheet = sheetOf({ activeEffects: [bless], inventory: equip("longsword") });
    expect(rollTest(sheet, { kind: "save", ability: "wis" }, {}, fixedRng(10, 4)).d20.total).toBe(
      15,
    );
    expect(rollAttack(weaponAttack(sheet, "w"), {}, {}, fixedRng(10, 2)).d20.total).toBe(18);
  });

  it("flags saves that fail automatically", () => {
    const sheet = sheetOf({ conditions: ["stunned"] });
    const save = (ability: "dex" | "wis") =>
      rollTest(sheet, { kind: "save", ability }, {}, () => 10).automaticFailure;
    expect(save("dex")).toEqual([{ kind: "condition", id: "stunned" }]);
    expect(save("wis")).toEqual([]);
  });

  it("applies species and class features", () => {
    const halfling = sheetOf({ species: "halfling" });
    expect(rollTest(halfling, { kind: "initiative" }, {}, fixedRng(1, 15)).d20.total).toBe(17);
    const rogue = sheetOf({
      classes: [{ classId: "rogue", level: 7 }],
      skills: { stealth: "proficient" },
    });
    expect(
      rollTest(rogue, { kind: "skill", skill: "stealth" }, {}, fixedRng(2)).d20.total,
    ).toBe(15);
  });

  it("gives disadvantage on stealth in noisy armor and in armor without training", () => {
    const wizard = sheetOf({
      classes: [{ classId: "wizard", level: 1 }],
      inventory: equip("chain-mail"),
    });
    const mode = (test: Parameters<typeof rollTest>[1]) =>
      rollTest(wizard, test, {}, () => 10).d20.mode;
    expect(mode({ kind: "skill", skill: "stealth" })).toBe("disadvantage");
    expect(mode({ kind: "save", ability: "str" })).toBe("disadvantage");
    expect(mode({ kind: "save", ability: "wis" })).toBe("normal");
  });

  it("rolls a death save without modifiers", () => {
    expect(rollTest(sheetOf({}), { kind: "death-save" }, {}, fixedRng(11)).d20.total).toBe(11);
  });
});

describe("NPCs", () => {
  it("uses the numbers of the stat block", () => {
    expect(goblin).toMatchObject({ currentHp: 10, size: "small", proficiencyBonus: 2 });
    expect(goblin.ac.total).toBe(15);
    const stealth = rollTest(goblin, { kind: "skill", skill: "stealth" }, {}, fixedRng(10));
    expect(stealth.d20.total).toBe(16);
    expect(rollTest(goblin, { kind: "initiative" }, {}, fixedRng(10)).d20.total).toBe(12);
  });

  it("attacks with its actions", () => {
    const attack = npcAttack(goblin, "scimitar");
    expect(rollAttack(attack, { distance: 5 }, {}, fixedRng(10)).d20.total).toBe(14);
    expect(rollDamage(attack.damage, { critical: true }, fixedRng(3, 4)).total).toBe(9);
  });

  it("rejects actions that are not attacks", () => {
    expect(() => npcAttack(goblin, "hide")).toThrow(RuleError);
    expect(() => npcAttack(goblin, "missing")).toThrow(RuleError);
  });

  it("suffers conditions like everyone else", () => {
    const poisoned = deriveNpc(
      NpcSchema.parse({
        id: "n",
        name: "N",
        ac: 10,
        maxHp: 5,
        conditions: ["poisoned"],
        actions: [{ id: "bite", name: "Bite", attack: { type: "melee", bonus: 3 } }],
      }),
    );
    expect(rollAttack(npcAttack(poisoned, "bite"), {}, {}, () => 10).d20.mode).toBe(
      "disadvantage",
    );
  });
});

describe("spells", () => {
  const caster = (level: number, spellId: string, classId = "wizard") =>
    sheetOf({
      classes: [{ classId, level }],
      abilities: { str: 8, dex: 14, con: 14, int: 18, wis: 16, cha: 10 },
      spells: [{ spellId }],
    });

  it("rolls a spell attack with the casting ability", () => {
    const spell = prepareSpell(caster(5, "fire-bolt"), "fire-bolt");
    expect(spell.attack && rollAttack(spell.attack, {}, {}, fixedRng(10)).d20.total).toBe(17);
  });

  it("scales cantrips with the character level", () => {
    const dice = (level: number) =>
      prepareSpell(caster(level, "fire-bolt"), "fire-bolt").damage[0]?.formula;
    expect([1, 5, 11, 17].map(dice)).toEqual(["1d10", "2d10", "3d10", "4d10"]);
    expect(prepareSpell(caster(11, "eldritch-blast"), "eldritch-blast").projectiles).toBe(3);
  });

  it("adds dice and projectiles for higher slots", () => {
    const fireball = prepareSpell(caster(9, "fireball"), "fireball", { slotLevel: 5 });
    expect(fireball.save).toMatchObject({ ability: "dex", onSuccess: "half" });
    expect(fireball.save?.dc.total).toBe(16);
    expect(
      rollDamage(fireball.damage, {}, fixedRng(...Array<number>(10).fill(3))).total,
    ).toBe(30);
    const missile = prepareSpell(caster(5, "magic-missile"), "magic-missile", { slotLevel: 3 });
    expect(missile.projectiles).toBe(5);
  });

  it("adds the casting ability to the damage of the spells that say so", () => {
    const [weapon] = prepareSpell(caster(5, "spiritual-weapon", "cleric"), "spiritual-weapon", {
      slotLevel: 3,
    }).damage;
    expect(weapon).toMatchObject({ formula: "2d8", type: "force", parts: [{ value: 3 }] });
    expect(prepareSpell(caster(5, "fireball"), "fireball").damage[0]?.parts).toEqual([]);
  });

  it("leaves the damage type open when the caster chooses it", () => {
    const orb = prepareSpell(caster(1, "chromatic-orb"), "chromatic-orb");
    expect(orb.damage).toMatchObject([{ formula: "3d8", type: "chosen" }]);
  });

  it("rejects a slot below the spell level and unknown spells", () => {
    const sheet = caster(5, "fireball");
    expect(() => prepareSpell(sheet, "fireball", { slotLevel: 2 })).toThrow(RuleError);
    expect(() => prepareSpell(sheet, "shatter")).toThrow(RuleError);
  });

  it("adds a manual bonus once, to the main damage, and to healing", () => {
    const damage = [
      { source: { kind: "base" }, formula: "1d6", type: "fire", parts: [] },
      { source: { kind: "base" }, formula: "1d6", type: "cold", parts: [] },
    ] as const satisfies DamageComponent[];
    const roll = rollDamage(damage, { bonus: "1d4+1", critical: true }, fixedRng(1, 2, 3, 4, 5, 6));
    // The dice of the bonus double on a critical hit, like the others, and its flat part does not.
    expect(roll.components.map(({ total }) => total)).toEqual([1 + 2 + 3 + 4 + 1, 5 + 6]);
    const healing = rollHealing({ formula: "1d8", parts: [] }, { bonus: "-2" }, fixedRng(5));
    expect(healing.total).toBe(3);
  });

  it("heals with the casting ability", () => {
    const spell = prepareSpell(caster(3, "cure-wounds", "cleric"), "cure-wounds", {
      slotLevel: 2,
    });
    expect(spell.healing && rollHealing(spell.healing, {}, fixedRng(1, 2, 3, 4)).total).toBe(13);
  });
});
