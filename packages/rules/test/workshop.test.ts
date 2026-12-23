import { describe, expect, it } from "vitest";
import {
  createContent,
  createSrdPack,
  deriveNpc,
  ItemSchema,
  legendaryOf,
  npcActionDamage,
  npcAttack,
  NpcSchema,
  publicItem,
  SPANISH_SRD,
} from "../src/index";
import { npcFromMonster, SPANISH_BESTIARY } from "../src/srd/bestiary";
import {
  CREATURE_VARIANTS,
  ITEM_VARIANTS,
  ORIGINAL_CREATURES,
  ORIGINAL_ITEMS,
  PROP_CATEGORIES,
  PROPS,
  variantOfCreature,
  variantOfItem,
  variantsFor,
} from "../src/workshop/index";

const content = createContent(createSrdPack(SPANISH_SRD));
const item = (id: string) => {
  const found = content.items.get(id);
  if (!found) throw new Error(id);
  return found;
};
const goblin = SPANISH_BESTIARY.find(({ id }) => id === "goblin-warrior");
if (!goblin) throw new Error("goblin-warrior");
const total = ({ parts }: { parts: { value: number }[] }) =>
  parts.reduce((sum, { value }) => sum + value, 0);

describe("variants of items", () => {
  it("combine, and keep the training of the ordinary one", () => {
    const sword = ItemSchema.parse({
      id: "x",
      ...variantOfItem(item("longsword"), ["plus-2", "flames"]),
    });
    expect(sword).toMatchObject({
      name: "Espada larga +2 de llamas",
      base: "longsword",
      rarity: "rare",
      weapon: { magicBonus: 2, extraDamage: [{ formula: "1d6", type: "fire" }] },
    });
    // The one of the manual is still the same.
    expect(item("longsword").weapon).toMatchObject({ magicBonus: 0, extraDamage: [] });
  });

  it("only offer what makes sense", () => {
    const names = (id: string) => variantsFor(item(id)).map((variant) => variant.id);
    expect(names("plate")).toContain("mithral");
    expect(names("plate")).not.toContain("flames");
    expect(names("longsword")).not.toContain("mithral");
    const plate = variantOfItem(item("plate"), ["mithral"]);
    expect(plate.armor).toMatchObject({ ac: 18, stealthDisadvantage: false });
    expect(plate.armor?.strength).toBeUndefined();
  });

  it("hide a curse from the players", () => {
    const cursed = ItemSchema.parse({ id: "x", ...variantOfItem(item("dagger"), ["cursed"]) });
    expect(cursed.name).toBe("Daga");
    expect(cursed.gmNotes).toMatch(/maldi/i);
    expect(JSON.stringify(publicItem(cursed))).not.toMatch(/maldi/i);
  });

  it("are valid for every weapon and armor", () => {
    for (const base of content.items.values()) {
      if (!base.weapon && !base.armor) continue;
      for (const { id } of variantsFor(base)) {
        const made = ItemSchema.safeParse({ id: "x", ...variantOfItem(base, [id]) });
        expect(made.error?.issues, `${base.id} ${id}`).toBeUndefined();
      }
    }
    expect(ITEM_VARIANTS.length).toBeGreaterThanOrEqual(15);
  });
});

describe("variants of creatures", () => {
  it("change the numbers and the texts that repeat them", () => {
    const elite = NpcSchema.parse({ id: "x", ...variantOfCreature(goblin, ["elite"]) });
    const before = NpcSchema.parse({ id: "x", ...npcFromMonster(goblin) });
    expect(elite.maxHp).toBe(15);
    expect(elite.ac).toBe(before.ac + 1);
    const sheet = deriveNpc(elite);
    expect(total(npcAttack(sheet, "cimitarra").toHit)).toBe(5);
    expect(npcActionDamage(sheet, "cimitarra")).toMatchObject([{ formula: "1d6 + 4" }]);
    expect(sheet.actions[0]?.description).toContain("+5, alcance 5 pies. Acierto: 7 (1d6 + 4)");
    expect(goblin.maxHp).toBe(10);
  });

  it("make a boss with legendary actions out of anything", () => {
    const boss = NpcSchema.parse({ id: "x", ...variantOfCreature(goblin, ["boss", "embers"]) });
    expect(boss.name).toBe("Guerrero goblin (jefe, de brasas)");
    expect(legendaryOf(boss)).toMatchObject({ uses: 3, resistances: 2 });
    expect(boss.actions.filter(({ kind }) => kind === "legendary").length).toBeGreaterThan(1);
    expect(boss.immunities).toContain("fire");
  });

  it("are valid for every creature", () => {
    for (const creature of [...SPANISH_BESTIARY, ...ORIGINAL_CREATURES]) {
      for (const { id } of CREATURE_VARIANTS) {
        const made = NpcSchema.safeParse({ id: "x", ...variantOfCreature(creature, [id]) });
        expect(made.error?.issues, `${creature.id} ${id}`).toBeUndefined();
      }
    }
  });
});

describe("original content", () => {
  it("is valid, has a text for players and does not repeat the manual", () => {
    const monsters = new Set(SPANISH_BESTIARY.map(({ id }) => id));
    for (const creature of ORIGINAL_CREATURES) {
      expect(NpcSchema.safeParse(creature).error?.issues, creature.id).toBeUndefined();
      expect(creature.description, creature.id).toBeTruthy();
      expect(monsters.has(creature.id)).toBe(false);
    }
    for (const made of ORIGINAL_ITEMS) {
      expect(ItemSchema.safeParse(made).error?.issues, made.id).toBeUndefined();
      expect(content.items.has(made.id)).toBe(false);
    }
    expect(ORIGINAL_ITEMS.some(({ rarity }) => rarity === "mythic")).toBe(true);
    expect(ORIGINAL_CREATURES.some(({ legendary }) => legendary)).toBe(true);
    for (const list of [ORIGINAL_CREATURES, ORIGINAL_ITEMS, PROPS, PROP_CATEGORIES]) {
      expect(new Set(list.map(({ id }) => id)).size).toBe(list.length);
    }
  });

  it("keeps the texts of the attacks equal to their numbers", () => {
    for (const { id, actions = [] } of ORIGINAL_CREATURES) {
      for (const { attack, description } of actions) {
        if (attack) expect(description, id).toContain(`: +${attack.bonus},`);
      }
    }
  });
});

it("keeps the name of an item with every variant within its limit", () => {
  const sword = createSrdPack(SPANISH_SRD).items?.find(({ id }) => id === "longsword");
  const item = ItemSchema.parse({ ...sword, name: "Espada".repeat(18) });
  const made = variantOfItem(item, variantsFor(item).map(({ id }) => id));
  expect(ItemSchema.safeParse({ ...made, id: "x" }).success).toBe(true);
});
