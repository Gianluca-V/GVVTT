import type { ContentPackInput, Effect } from "../content";
import facts from "./data/magic-items.json" with { type: "json" };
import { SRD_ITEMS, type Unnamed } from "./equipment";

type ItemInput = NonNullable<ContentPackInput["items"]>[number];
type WeaponInput = NonNullable<ItemInput["weapon"]>;
type ArmorInput = NonNullable<ItemInput["armor"]>;
type Rarity = NonNullable<ItemInput["rarity"]>;

/** Where the name and the description of a magic item come from. */
export interface MagicItem {
  item: Unnamed<ItemInput>;
  /** The entry of the SRD that describes it. */
  text: string;
  /** For an entry that covers several items: the bonus, or a name of its own. */
  naming?: { kind: "bonus"; bonus: number } | { kind: "own" };
}

const BASES = SRD_ITEMS.filter(({ weapon, armor }) => weapon || armor);
const idsOf = (matches: (item: Unnamed<ItemInput>) => boolean) =>
  BASES.filter(matches).map(({ id }) => id);

const ANY_WEAPON = idsOf(({ weapon }) => weapon !== undefined);
const ANY_MELEE = idsOf(({ weapon }) => weapon?.type === "melee");
const ANY_ARMOR = idsOf(({ armor }) => armor !== undefined && armor.category !== "shield");
const METAL_ARMOR = idsOf(
  ({ id, armor }) => (armor?.category === "medium" || armor?.category === "heavy") && id !== "hide",
);
const BLADES = ["glaive", "greatsword", "longsword", "rapier", "scimitar", "shortsword"];
const SHARP_BLADES = ["glaive", "greatsword", "longsword", "scimitar"];
const BOWS = ["longbow", "shortbow"];

const ac = (bonus: number): Effect => ({ target: "ac", bonus: String(bonus) });
const saves = (bonus: number): Effect => ({ target: "save", bonus: String(bonus) });
const spellAttack = (bonus: number): Effect => ({ target: "spell-attack", bonus: String(bonus) });
const scoreOf = (ability: NonNullable<Effect["ability"]>, atLeast: number): Effect => ({
  target: "ability-score",
  ability,
  atLeast,
});
const advantageOn = (skill: NonNullable<NonNullable<Effect["when"]>["skills"]>[number]): Effect => ({
  target: "skill",
  when: { skills: [skill] },
  advantage: true,
});
const quickToAct: Effect = { target: "initiative", advantage: true };

/** What a magic weapon or armor changes in the weapon or armor it is made from. */
interface Enchantment {
  bases: readonly string[];
  weapon?: Partial<WeaponInput>;
  /** Extra dice of the same type as the weapon. */
  extraDice?: string;
  armor?: Partial<ArmorInput>;
}

const bonus = (magicBonus: number) => ({ weapon: { magicBonus } });
const extra = (formula: string, type: WeaponInput["damageType"]) => ({
  extraDamage: [{ formula, type }],
});
const onlyShield = { bases: ["shield"] };

/** Bonuses against some creatures only, or that spend charges, are left to the description. */
const ENCHANTMENTS: Readonly<Record<string, Enchantment>> = {
  "adamantine-armor": { bases: METAL_ARMOR },
  "animated-shield": onlyShield,
  "armor-of-invulnerability": { bases: ["plate"] },
  "armor-of-resistance": { bases: ANY_ARMOR },
  "armor-of-vulnerability": { bases: ANY_ARMOR },
  "arrow-catching-shield": onlyShield,
  "berserker-axe": { bases: ["battleaxe", "greataxe", "halberd"], ...bonus(1) },
  "dagger-of-venom": { bases: ["dagger"], ...bonus(1) },
  "dancing-sword": { bases: ["greatsword", "longsword", "rapier", "scimitar", "shortsword"] },
  defender: { bases: ANY_MELEE, ...bonus(3) },
  "demon-armor": { bases: ANY_ARMOR, armor: { magicBonus: 1 } },
  "dragon-scale-mail": { bases: ["scale-mail"], armor: { magicBonus: 1 } },
  "dragon-slayer": { bases: ANY_WEAPON, ...bonus(1) },
  "dwarven-plate": { bases: ["half-plate", "plate"], armor: { magicBonus: 2 } },
  "dwarven-thrower": {
    bases: ["warhammer"],
    weapon: { magicBonus: 3, properties: ["thrown"], range: { normal: 20, long: 60 } },
  },
  "elven-chain": { bases: ["chain-mail", "chain-shirt"], armor: { magicBonus: 1 } },
  "energy-bow": { bases: BOWS, weapon: { magicBonus: 1, damageType: "force" } },
  // The flames are a Bonus Action away, so in a fight the sword is always ablaze.
  "flame-tongue": { bases: ANY_MELEE, weapon: extra("2d6", "fire") },
  "frost-brand": { bases: BLADES, weapon: extra("1d6", "cold") },
  "giant-slayer": { bases: ANY_WEAPON, ...bonus(1) },
  "glamoured-studded-leather": { bases: ["studded-leather"], armor: { magicBonus: 1 } },
  "hammer-of-thunderbolts": { bases: ["maul", "warhammer"], ...bonus(1) },
  "holy-avenger": { bases: ANY_WEAPON, ...bonus(3) },
  "javelin-of-lightning": { bases: ["javelin"] },
  "luck-blade": { bases: [...BLADES, "sickle"], ...bonus(1) },
  "mace-of-disruption": { bases: ["mace"] },
  "mace-of-smiting": { bases: ["mace"], ...bonus(1) },
  "mace-of-terror": { bases: ["mace"] },
  "mithral-armor": { bases: METAL_ARMOR, armor: { stealthDisadvantage: false, strength: 1 } },
  "nine-lives-stealer": { bases: ANY_WEAPON, ...bonus(2) },
  oathbow: { bases: BOWS },
  "plate-armor-of-etherealness": { bases: ["half-plate", "plate"] },
  "quarterstaff-of-the-acrobat": { bases: ["quarterstaff"], ...bonus(2) },
  "rod-of-lordly-might": { bases: ["mace"], ...bonus(3) },
  "scimitar-of-speed": { bases: ["scimitar"], ...bonus(2) },
  "sentinel-shield": onlyShield,
  "shield-of-missile-attraction": onlyShield,
  "shield-of-the-cavalier": { bases: ["shield"], armor: { magicBonus: 2 } },
  "spellguard-shield": onlyShield,
  "staff-of-power": { bases: ["quarterstaff"], ...bonus(2) },
  "staff-of-striking": { bases: ["quarterstaff"], ...bonus(3) },
  "staff-of-the-magi": { bases: ["quarterstaff"], ...bonus(2) },
  "staff-of-the-woodlands": { bases: ["quarterstaff"], ...bonus(2) },
  "staff-of-thunder-and-lightning": { bases: ["quarterstaff"], ...bonus(2) },
  "staff-of-withering": { bases: ["quarterstaff"] },
  "sun-blade": {
    bases: ["longsword"],
    weapon: { magicBonus: 2, damageType: "radiant", properties: ["finesse"] },
  },
  "sword-of-life-stealing": { bases: BLADES },
  "sword-of-sharpness": { bases: SHARP_BLADES },
  "sword-of-wounding": { bases: BLADES, weapon: extra("2d6", "necrotic") },
  "thunderous-greatclub": { bases: ["greatclub"], weapon: extra("1d8", "thunder") },
  "trident-of-fish-command": { bases: ["trident"] },
  "vicious-weapon": { bases: ANY_WEAPON, extraDice: "2d6" },
  "vorpal-sword": { bases: SHARP_BLADES, ...bonus(3) },
  "weapon-of-warning": { bases: ANY_WEAPON },
};

/** What an item gives whoever wears or holds it, when it does not depend on the situation. */
const EFFECTS: Readonly<Record<string, Effect[]>> = {
  "amulet-of-health": [scoreOf("con", 19)],
  "berserker-axe": [{ target: "max-hp", bonus: "@level" }],
  "boots-of-elvenkind": [advantageOn("stealth")],
  "bracers-of-archery": [{ target: "damage", when: { weapons: BOWS }, bonus: "2" }],
  "bracers-of-defense": [{ ...ac(2), when: { armor: "none", shield: false } }],
  "cloak-of-elvenkind": [advantageOn("stealth")],
  "cloak-of-protection": [ac(1), saves(1)],
  "cloak-of-the-bat": [advantageOn("stealth")],
  "gauntlets-of-ogre-power": [scoreOf("str", 19)],
  "gloves-of-thievery": [{ target: "skill", when: { skills: ["sleight-of-hand"] }, bonus: "5" }],
  "headband-of-intellect": [scoreOf("int", 19)],
  "luck-blade": [saves(1)],
  "quarterstaff-of-the-acrobat": [advantageOn("acrobatics")],
  "ring-of-protection": [ac(1), saves(1)],
  "robe-of-stars": [saves(1)],
  "robe-of-the-archmagi": [
    { ...ac(5), when: { armor: "none" } },
    spellAttack(2),
    { target: "spell-dc", bonus: "2" },
  ],
  "rod-of-alertness": [advantageOn("perception"), quickToAct],
  "scarab-of-protection": [ac(1)],
  "sentinel-shield": [advantageOn("perception"), quickToAct],
  "staff-of-power": [ac(2), saves(2), spellAttack(2)],
  "staff-of-the-magi": [spellAttack(2)],
  "staff-of-the-woodlands": [spellAttack(2)],
  "stone-of-good-luck-luckstone": [{ target: "check", bonus: "1" }, saves(1)],
  "talisman-of-pure-good": [spellAttack(2)],
  "talisman-of-ultimate-evil": [spellAttack(2)],
  "thunderous-greatclub": [scoreOf("str", 20)],
};

const raised = (ability: NonNullable<Effect["ability"]>): Effect[] => [
  { target: "ability-score", ability, bonus: "2", atMost: 20 },
];
type Member = readonly [id: string, rarity: Rarity, effects?: Effect[]];
const giantStrength = (
  kind: "belt" | "potion",
  ...rarities: readonly [hill: Rarity, frost: Rarity, fire: Rarity, cloud: Rarity, storm: Rarity]
): Member[] =>
  (["hill", "frost-or-stone", "fire", "cloud", "storm"] as const).map((giant, index) => [
    `${kind}-of-${giant}-giant-strength`,
    rarities[index] ?? "legendary",
    [scoreOf("str", 21 + 2 * index)],
  ]);

/** Entries that describe several items at once: each one with its rarity and its effects. */
const FAMILIES: Readonly<Record<string, readonly Member[]>> = {
  "belt-of-giant-strength": giantStrength(
    "belt",
    "rare",
    "very-rare",
    "very-rare",
    "legendary",
    "legendary",
  ),
  "potion-of-giant-strength": giantStrength(
    "potion",
    "uncommon",
    "rare",
    "rare",
    "very-rare",
    "legendary",
  ),
  "ioun-stone": [
    ["ioun-stone-of-absorption", "very-rare"],
    ["ioun-stone-of-greater-absorption", "legendary"],
    ["ioun-stone-of-agility", "very-rare", raised("dex")],
    ["ioun-stone-of-awareness", "rare", [advantageOn("perception"), quickToAct]],
    ["ioun-stone-of-fortitude", "very-rare", raised("con")],
    ["ioun-stone-of-strength", "very-rare", raised("str")],
    ["ioun-stone-of-intellect", "very-rare", raised("int")],
    ["ioun-stone-of-leadership", "very-rare", raised("cha")],
    ["ioun-stone-of-mastery", "legendary"],
    ["ioun-stone-of-insight", "very-rare", raised("wis")],
    ["ioun-stone-of-protection", "rare", [ac(1)]],
    ["ioun-stone-of-regeneration", "legendary"],
    ["ioun-stone-of-reserve", "rare"],
    ["ioun-stone-of-sustenance", "rare"],
  ],
  "potions-of-healing": [
    ["potion-of-healing", "common"],
    ["potion-of-greater-healing", "uncommon"],
    ["potion-of-superior-healing", "rare"],
    ["potion-of-supreme-healing", "very-rare"],
  ],
};

const RARITIES_BY_BONUS: Readonly<Record<string, readonly [Rarity, Rarity, Rarity]>> = {
  "weapon-1-2-or-3": ["uncommon", "rare", "very-rare"],
  "armor-1-2-or-3": ["rare", "very-rare", "legendary"],
  "shield-1-2-or-3": ["uncommon", "rare", "very-rare"],
  "wand-of-the-war-mage-1-2-or-3": ["uncommon", "rare", "very-rare"],
};
const BASES_BY_BONUS: Readonly<Record<string, readonly string[]>> = {
  "weapon-1-2-or-3": ANY_WEAPON,
  "armor-1-2-or-3": ANY_ARMOR,
  "shield-1-2-or-3": ["shield"],
};

function enchant(id: string, baseId: string, change: Omit<Enchantment, "bases">) {
  const base = BASES.find((item) => item.id === baseId);
  if (!base) throw new Error(`Unknown base item: ${baseId}`);
  const { weapon, armor } = base;
  const properties = [...(weapon?.properties ?? []), ...(change.weapon?.properties ?? [])];
  const extraDamage = change.extraDice
    ? { extraDamage: [{ formula: change.extraDice, type: weapon?.damageType ?? "force" }] }
    : {};
  return {
    id,
    base: baseId,
    kind: base.kind,
    ...(base.weight === undefined ? {} : { weight: base.weight }),
    ...(weapon ? { weapon: { ...weapon, ...change.weapon, ...extraDamage, properties } } : {}),
    ...(armor ? { armor: { ...armor, ...change.armor } } : {}),
  };
}

type Fact = Pick<Unnamed<ItemInput>, "id" | "kind" | "rarity" | "attunement">;

export const SRD_MAGIC_ITEMS: readonly MagicItem[] = (facts as Fact[]).flatMap((fact): MagicItem[] => {
  const { id, rarity, attunement = false } = fact;
  const text = id;

  const family = FAMILIES[id];
  if (family) {
    return family.map(([member, memberRarity, effects = []]) => ({
      item: { id: member, kind: fact.kind, rarity: memberRarity, attunement, effects },
      text,
      naming: { kind: "own" },
    }));
  }

  const rarities = RARITIES_BY_BONUS[id];
  if (rarities) {
    return rarities.flatMap((tier, index): MagicItem[] => {
      const magicBonus = index + 1;
      const naming = { kind: "bonus", bonus: magicBonus } as const;
      const shared = { rarity: tier, attunement };
      const bases = BASES_BY_BONUS[id];
      if (!bases) {
        const effects = [spellAttack(magicBonus)];
        const item = { ...fact, ...shared, id: `wand-of-the-war-mage-${magicBonus}`, effects };
        return [{ item, text, naming }];
      }
      const change = { weapon: { magicBonus }, armor: { magicBonus } };
      return bases.map((baseId) => ({
        item: { ...enchant(`${baseId}-${magicBonus}`, baseId, change), ...shared },
        text,
        naming,
      }));
    });
  }

  const effects = EFFECTS[id] ?? [];
  const enchantment = ENCHANTMENTS[id];
  if (!enchantment) return [{ item: { ...fact, effects }, text }];
  const { bases, ...change } = enchantment;
  return bases.map((baseId) => ({
    item: {
      ...enchant(bases.length > 1 ? `${id}-${baseId}` : id, baseId, change),
      ...(rarity ? { rarity } : {}),
      attunement,
      effects,
    },
    text,
  }));
});
