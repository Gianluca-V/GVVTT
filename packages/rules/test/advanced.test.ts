import { describe, expect, it } from "vitest";
import {
  ammunitionFor,
  castingOf,
  type Character,
  CharacterSchema,
  coverBetween,
  createContent,
  createSrdPack,
  deriveCharacter,
  deriveNpc,
  FormSchema,
  formatTerms,
  FormulaError,
  gather,
  type InventoryEntry,
  InventoryEntrySchema,
  NpcSchema,
  npcAttack,
  parseFormula,
  piecesOf,
  prepareSpell,
  rollAttack,
  rollDicePart,
  rollFormula,
  rollTest,
  shoot,
  SPANISH_SRD,
  wayCost,
} from "../src/index";
import { SPANISH_BESTIARY } from "../src/srd/bestiary";
import { fixedRng } from "./helpers";

const content = createContent(createSrdPack(SPANISH_SRD));
const monster = (id: string) => {
  const found = SPANISH_BESTIARY.find((one) => one.id === id);
  if (!found) throw new Error(`There is no ${id}`);
  return NpcSchema.parse(found);
};

describe("advanced dice", () => {
  it("rolls again, once, the lowest faces", () => {
    const roll = rollFormula("2d6r2", fixedRng(1, 2, 5));
    expect(roll.total).toBe(7);
    expect(roll.terms[0]?.dice).toEqual([
      { sides: 6, face: 1, counts: false },
      { sides: 6, face: 2, counts: true },
      { sides: 6, face: 5, counts: true },
    ]);
  });

  it("brings another die for each highest face", () => {
    const roll = rollFormula("2d6!", fixedRng(6, 6, 1, 3));
    expect(roll.total).toBe(16);
    expect(roll.terms[0]?.rolls).toEqual([6, 6, 1, 3]);
    // Even dice that never stop, stop.
    expect(rollFormula("1d6!", () => 6).total).toBe(606);
  });

  it.each([
    ["5d10>=7", 3],
    ["5d10>7", 2],
    ["5d10<=2", 1],
    ["5d10<2", 0],
    ["5d10=9", 1],
    ["5d10 >= 7 + 1", 4],
  ])("counts the successes of %s", (formula, total) => {
    expect(rollFormula(formula, fixedRng(9, 7, 2, 8, 4)).total).toBe(total);
  });

  it("drops dice, and keeps one without saying how many", () => {
    expect(rollFormula("4d6dl1", fixedRng(1, 6, 3, 5)).total).toBe(14);
    expect(rollFormula("4d6dh1", fixedRng(1, 6, 3, 5)).total).toBe(9);
    expect(rollFormula("2d20kh", fixedRng(4, 18)).total).toBe(18);
    expect(rollFormula("d%", fixedRng(77)).total).toBe(77);
  });

  it("keeps the best after rolling again and exploding", () => {
    const roll = rollFormula("3d6r1!kh2", fixedRng(1, 4, 6, 2, 3));
    expect(roll.terms[0]?.dice?.filter(({ counts }) => counts).map(({ face }) => face)).toEqual([4, 6]);
    expect(roll.total).toBe(10);
  });

  it.each(["1d1!", "2d6!!", "2d6r1r2", "4d6dl4", "2d6>", "2d6 > = 3 4"])("rejects %j", (text) => {
    expect(() => parseFormula(text)).toThrow(FormulaError);
  });

  it("writes them again as they were", () => {
    const text = "4d6r1!kh3>=5 + 1d8 - 2";
    expect(formatTerms(parseFormula(text))).toBe("4d6r1!kh3>=5 + 1d8 - 2".replace("kh", "kh"));
  });

  it("tells which dice count in a bonus, and says nothing new of ordinary ones", () => {
    const source = { kind: "base" } as const;
    expect(rollDicePart({ source, formula: "1d6!" }, fixedRng(6, 2)).dice).toHaveLength(2);
    expect(rollDicePart({ source, formula: "4d6kh3" }, fixedRng(1, 2, 3, 4))).not.toHaveProperty("dice");
  });
});

describe("ammunition", () => {
  const entry = (id: string, itemId: string, more: object = {}): InventoryEntry =>
    InventoryEntrySchema.parse({ id, itemId, ...more });
  const item = (id: string) => {
    const found = content.items.get(id);
    if (!found) throw new Error(`There is no ${id}`);
    return found;
  };

  it("finds what a weapon shoots, first what is equipped", () => {
    const bag = [entry("a", "bolts"), entry("b", "arrows"), entry("c", "arrows", { equipped: true })];
    expect(ammunitionFor(item("longbow"), bag, content.items)?.id).toBe("c");
    expect(ammunitionFor(item("light-crossbow"), bag, content.items)?.id).toBe("a");
    expect(ammunitionFor(item("dagger"), bag, content.items)).toBeUndefined();
    expect(ammunitionFor(item("sling"), bag, content.items)).toBeUndefined();
  });

  it("goes on with another pack once one is empty, and finds the empty one when there is no other", () => {
    const bag = [entry("a", "arrows", { quantity: 0 }), entry("b", "arrows")];
    expect(ammunitionFor(item("shortbow"), bag, content.items)?.id).toBe("b");
    expect(ammunitionFor(item("shortbow"), bag.slice(0, 1), content.items)?.id).toBe("a");
  });

  it("takes them one by one out of their packs, and gathers half", () => {
    const arrows = item("arrows");
    let quiver = entry("a", "arrows", { quantity: 2 });
    expect(piecesOf(quiver, arrows)).toBe(40);
    for (let shot = 0; shot < 21; shot++) quiver = shoot(quiver, arrows);
    expect(quiver).toMatchObject({ quantity: 1, opened: 1, fired: 21 });
    expect(piecesOf(quiver, arrows)).toBe(19);
    quiver = gather(quiver, arrows);
    expect(piecesOf(quiver, arrows)).toBe(29);
    expect(quiver).not.toHaveProperty("fired");
  });
});

describe("cover", () => {
  const at = (x: number, y: number) => ({
    size: "medium" as const,
    position: { x, y, elevation: 0 },
  });
  const wall = (x1: number, y1: number, x2: number, y2: number, more = {}) => ({
    from: { x: x1, y: y1 },
    to: { x: x2, y: y2 },
    ...more,
  });

  it("comes from the walls in the way, from the best corner", () => {
    expect(coverBetween(at(0, 0), at(5, 0), [])).toBe("none");
    expect(coverBetween(at(0, 0), at(5, 0), [wall(3, -4, 3, 5)])).toBe("total");
    expect(coverBetween(at(0, 0), at(5, 0), [wall(5, 0.5, 5, 3)])).toBe("half");
    expect(coverBetween(at(0, 0), at(5, 0), [wall(3, -4, 3, 5, { door: "open" })])).toBe("none");
  });

  it("comes from a window and from whoever stands between", () => {
    expect(coverBetween(at(0, 0), at(5, 0), [wall(3, -4, 3, 5, { kind: "window" })])).toBe("half");
    expect(coverBetween(at(0, 0), at(5, 0), [], [at(3, 0)])).toBe("half");
    expect(coverBetween(at(0, 0), at(5, 0), [], [at(3, 2)])).toBe("none");
  });

  it("is told with an attack, and helps a saving throw of Dexterity", () => {
    const sheet = deriveNpc(monster("goblin-warrior"), content);
    const action = sheet.actions.find(({ attack }) => attack);
    if (!action) throw new Error("It does not attack");
    const attack = npcAttack(sheet, action.id);
    expect(rollAttack(attack, { cover: "half" }, {}, fixedRng(10))).toMatchObject({ cover: "half", warnings: [] });
    expect(rollAttack(attack, { cover: "half" }, { cover: "none" }, fixedRng(10))).not.toHaveProperty("cover");
    expect(rollAttack(attack, { cover: "total" }, {}, fixedRng(10)).warnings).toEqual(["total-cover"]);
    const save = (ability: "dex" | "con", cover?: "three-quarters") =>
      rollTest(sheet, { kind: "save", ability }, { cover }, fixedRng(10)).d20.total;
    expect(save("dex", "three-quarters") - save("dex")).toBe(5);
    expect(save("con", "three-quarters")).toBe(save("con"));
  });
});

describe("creatures that cast", () => {
  it("reads its spells from the stat block", () => {
    const dragon = monster("adult-black-dragon");
    expect(castingOf(dragon, content.spells)).toMatchObject({ ability: "cha", saveDc: 17, attack: 9 });
    const sheet = deriveNpc(dragon, content);
    expect(sheet.spellcasting[0]?.saveDc.total).toBe(17);
    const arrow = sheet.spells.find(({ slotLevel }) => slotLevel === 3);
    expect(arrow).toMatchObject({ slotLevel: 3 });
    expect(arrow).not.toHaveProperty("uses");
    expect(sheet.spells.find(({ uses }) => uses)).toMatchObject({ uses: 1, left: 1 });
    const prepared = prepareSpell(sheet, arrow?.spell.id ?? "");
    expect(prepared.slotLevel).toBe(3);
    expect(prepared.attack?.toHit.parts.reduce((sum, { value }) => sum + value, 0)).toBe(9);
  });

  it("knows every spell that the bestiary lists", () => {
    const casters = SPANISH_BESTIARY.map((one) => NpcSchema.parse(one)).filter((one) =>
      [...one.actions, ...one.traits].some(({ description }) => /\n\n?A voluntad:/.test(description)),
    );
    expect(casters.length).toBeGreaterThan(40);
    for (const caster of casters) {
      expect(deriveNpc(caster, content).spells.length, caster.id).toBeGreaterThan(1);
    }
  });

  it("spends its uses, and follows what somebody writes for it", () => {
    const dragon = monster("adult-black-dragon");
    const [once] = deriveNpc(dragon, content).spells.filter(({ uses }) => uses);
    const id = once?.spell.id ?? "";
    expect(
      deriveNpc({ ...dragon, spellUses: { [id]: 1 } }, content).spells.find(({ spell }) => spell.id === id),
    ).toMatchObject({ left: 0 });
    const mage = NpcSchema.parse({
      ...{ id: "mage", name: "Mage", ac: 12, maxHp: 20, abilities: { int: 16 } },
      spellcasting: { ability: "int", slots: [2], spells: [{ spellId: "magic-missile" }] },
    });
    const sheet = deriveNpc(mage, content);
    expect(sheet.spellcasting[0]?.saveDc.total).toBe(13);
    expect(sheet.spellSlots).toEqual([2]);
    expect(deriveNpc(mage).spells).toEqual([]);
  });
});

describe("other bodies", () => {
  const druid: Character = CharacterSchema.parse({
    ...{ id: "druid", name: "Druida", classes: [{ classId: "druid", level: 4 }] },
    abilities: { str: 8, dex: 14, con: 14, int: 10, wis: 17, cha: 10 },
    skills: { perception: "proficient" },
    inventory: [{ id: "armor", itemId: "leather", equipped: true }],
    damageTaken: 5,
  });
  const bear = monster("brown-bear");
  const as = (kind: "wild-shape" | "polymorph") => {
    const picked = Object.fromEntries(
      Object.entries(bear).filter(([key]) => key in FormSchema.shape),
    );
    return CharacterSchema.parse({ ...druid, form: { ...picked, kind } });
  };
  const own = deriveCharacter(druid, content);

  it("keeps the mind and the hit points in wild shape", () => {
    const sheet = deriveCharacter(as("wild-shape"), content);
    expect(sheet.abilities.str.score).toBe(bear.abilities.str);
    expect(sheet.abilities.wis.score).toBe(17);
    expect(sheet.ac.total).toBe(bear.ac);
    expect(sheet.speed).toBe(bear.speed);
    expect(sheet.size).toBe("large");
    expect([sheet.maxHp.total, sheet.currentHp]).toEqual([own.maxHp.total, own.currentHp]);
    expect(sheet.spells).toEqual(own.spells);
    expect(sheet.weapons).toEqual([]);
    const attack = sheet.form && npcAttack({ ...sheet, actions: sheet.form.actions }, sheet.form.actions.find((a) => a.attack)?.id ?? "");
    expect(attack?.toHit.parts[0]?.value).toBeGreaterThan(0);
    // Its own training was better than that of the bear.
    const total = (stat: typeof sheet.skills.perception) => stat.parts.reduce((sum, { value }) => sum + value, 0);
    expect(total(sheet.skills.perception)).toBe(Math.max(total(own.skills.perception), bear.skills.perception ?? 0));
  });

  it("changes everything but the hit points when polymorphed", () => {
    const sheet = deriveCharacter(as("polymorph"), content);
    expect(sheet.abilities.wis.score).toBe(bear.abilities.wis);
    expect(sheet.spellcasting).toEqual([]);
    expect(sheet.maxHp.total).toBe(own.maxHp.total);
    expect(sheet.level).toBe(4);
  });
});

it("counts twice every foot of difficult terrain", () => {
  const way = [0, 1, 2, 3].map((x) => ({ x, y: 0, elevation: 0 }));
  expect(wayCost(way, () => false)).toBe(15);
  expect(wayCost(way, ({ x }) => x === 2)).toBe(20);
});
