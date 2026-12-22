import type { ContentPackInput } from "../content";
import GEAR from "./data/gear.json" with { type: "json" };

type ItemInput = NonNullable<ContentPackInput["items"]>[number];
type WeaponInput = NonNullable<ItemInput["weapon"]>;
export type Unnamed<T> = Omit<T, "name">;

const DAMAGE = { b: "bludgeoning", p: "piercing", s: "slashing" } as const;

interface WeaponOptions {
  props?: WeaponInput["properties"];
  range?: [normal: number, long: number];
  versatile?: string;
}

const weapon =
  (category: "simple" | "martial", type: "melee" | "ranged") =>
  (
    id: string,
    damage: string,
    damageType: keyof typeof DAMAGE,
    mastery: NonNullable<WeaponInput["mastery"]>,
    weight: number,
    cost: number,
    { props = [], range, versatile }: WeaponOptions = {},
  ): Unnamed<ItemInput> => ({
    id,
    kind: "weapon",
    weight,
    cost,
    weapon: {
      category,
      type,
      damage,
      damageType: DAMAGE[damageType],
      mastery,
      properties: props,
      ...(range ? { range: { normal: range[0], long: range[1] } } : {}),
      ...(versatile ? { versatileDamage: versatile } : {}),
    },
  });

const simpleMelee = weapon("simple", "melee");
const simpleRanged = weapon("simple", "ranged");
const martialMelee = weapon("martial", "melee");
const martialRanged = weapon("martial", "ranged");

const WEAPONS: Unnamed<ItemInput>[] = [
  simpleMelee("club", "1d4", "b", "slow", 2, 0.1, { props: ["light"] }),
  simpleMelee("dagger", "1d4", "p", "nick", 1, 2, {
    props: ["finesse", "light", "thrown"],
    range: [20, 60],
  }),
  simpleMelee("greatclub", "1d8", "b", "push", 10, 0.2, { props: ["two-handed"] }),
  simpleMelee("handaxe", "1d6", "s", "vex", 2, 5, { props: ["light", "thrown"], range: [20, 60] }),
  simpleMelee("javelin", "1d6", "p", "slow", 2, 0.5, { props: ["thrown"], range: [30, 120] }),
  simpleMelee("light-hammer", "1d4", "b", "nick", 2, 2, {
    props: ["light", "thrown"],
    range: [20, 60],
  }),
  simpleMelee("mace", "1d6", "b", "sap", 4, 5),
  simpleMelee("quarterstaff", "1d6", "b", "topple", 4, 0.2, { versatile: "1d8" }),
  simpleMelee("sickle", "1d4", "s", "nick", 2, 1, { props: ["light"] }),
  simpleMelee("spear", "1d6", "p", "sap", 3, 1, {
    props: ["thrown"],
    range: [20, 60],
    versatile: "1d8",
  }),

  simpleRanged("dart", "1d4", "p", "vex", 0.25, 0.05, {
    props: ["finesse", "thrown"],
    range: [20, 60],
  }),
  simpleRanged("light-crossbow", "1d8", "p", "slow", 5, 25, {
    props: ["ammunition", "loading", "two-handed"],
    range: [80, 320],
  }),
  simpleRanged("shortbow", "1d6", "p", "vex", 2, 25, {
    props: ["ammunition", "two-handed"],
    range: [80, 320],
  }),
  simpleRanged("sling", "1d4", "b", "slow", 0, 0.1, { props: ["ammunition"], range: [30, 120] }),

  martialMelee("battleaxe", "1d8", "s", "topple", 4, 10, { versatile: "1d10" }),
  martialMelee("flail", "1d8", "b", "sap", 2, 10),
  martialMelee("glaive", "1d10", "s", "graze", 6, 20, { props: ["heavy", "reach", "two-handed"] }),
  martialMelee("greataxe", "1d12", "s", "cleave", 7, 30, { props: ["heavy", "two-handed"] }),
  martialMelee("greatsword", "2d6", "s", "graze", 6, 50, { props: ["heavy", "two-handed"] }),
  martialMelee("halberd", "1d10", "s", "cleave", 6, 20, {
    props: ["heavy", "reach", "two-handed"],
  }),
  martialMelee("lance", "1d10", "p", "topple", 6, 10, { props: ["heavy", "reach", "two-handed"] }),
  martialMelee("longsword", "1d8", "s", "sap", 3, 15, { versatile: "1d10" }),
  martialMelee("maul", "2d6", "b", "topple", 10, 10, { props: ["heavy", "two-handed"] }),
  martialMelee("morningstar", "1d8", "p", "sap", 4, 15),
  martialMelee("pike", "1d10", "p", "push", 18, 5, { props: ["heavy", "reach", "two-handed"] }),
  martialMelee("rapier", "1d8", "p", "vex", 2, 25, { props: ["finesse"] }),
  martialMelee("scimitar", "1d6", "s", "nick", 3, 25, { props: ["finesse", "light"] }),
  martialMelee("shortsword", "1d6", "p", "vex", 2, 10, { props: ["finesse", "light"] }),
  martialMelee("trident", "1d8", "p", "topple", 4, 5, {
    props: ["thrown"],
    range: [20, 60],
    versatile: "1d10",
  }),
  martialMelee("warhammer", "1d8", "b", "push", 5, 15, { versatile: "1d10" }),
  martialMelee("war-pick", "1d8", "p", "sap", 2, 5, { versatile: "1d10" }),
  martialMelee("whip", "1d4", "s", "slow", 3, 2, { props: ["finesse", "reach"] }),

  martialRanged("blowgun", "1", "p", "vex", 1, 10, {
    props: ["ammunition", "loading"],
    range: [25, 100],
  }),
  martialRanged("hand-crossbow", "1d6", "p", "vex", 3, 75, {
    props: ["ammunition", "light", "loading"],
    range: [30, 120],
  }),
  martialRanged("heavy-crossbow", "1d10", "p", "push", 18, 50, {
    props: ["ammunition", "heavy", "loading", "two-handed"],
    range: [100, 400],
  }),
  martialRanged("longbow", "1d8", "p", "slow", 2, 50, {
    props: ["ammunition", "heavy", "two-handed"],
    range: [150, 600],
  }),
  martialRanged("musket", "1d12", "p", "slow", 10, 500, {
    props: ["ammunition", "loading", "two-handed"],
    range: [40, 120],
  }),
  martialRanged("pistol", "1d10", "p", "vex", 3, 250, {
    props: ["ammunition", "loading"],
    range: [30, 90],
  }),
];

const armor = (
  id: string,
  category: "light" | "medium" | "heavy" | "shield",
  ac: number,
  weight: number,
  cost: number,
  options: { stealthDisadvantage?: boolean; strength?: number } = {},
): Unnamed<ItemInput> => ({
  id,
  kind: "armor",
  weight,
  cost,
  armor: { category, ac, ...options },
});

const noisy = { stealthDisadvantage: true };

const ARMOR: Unnamed<ItemInput>[] = [
  armor("padded", "light", 11, 8, 5, noisy),
  armor("leather", "light", 11, 10, 10),
  armor("studded-leather", "light", 12, 13, 45),
  armor("hide", "medium", 12, 12, 10),
  armor("chain-shirt", "medium", 13, 20, 50),
  armor("scale-mail", "medium", 14, 45, 50, noisy),
  armor("breastplate", "medium", 14, 20, 400),
  armor("half-plate", "medium", 15, 40, 750, noisy),
  armor("ring-mail", "heavy", 14, 40, 30, noisy),
  armor("chain-mail", "heavy", 16, 55, 75, { ...noisy, strength: 13 }),
  armor("splint", "heavy", 17, 60, 200, { ...noisy, strength: 15 }),
  armor("plate", "heavy", 18, 65, 1500, { ...noisy, strength: 15 }),
  armor("shield", "shield", 2, 6, 10),
];

/** The weapons and armor, which the magic items are also made from. */
export const SRD_ITEMS = [...WEAPONS, ...ARMOR];

/** These also work as an ordinary quarterstaff. */
const STAFFS = ["arcane-staff", "druidic-staff"];
const QUARTERSTAFF = WEAPONS.find(({ id }) => id === "quarterstaff");

/** Everything else that can be bought: adventuring gear, ammunition, focuses and tools. */
export const SRD_GEAR: Unnamed<ItemInput>[] = (GEAR as Unnamed<ItemInput>[]).map((item) =>
  STAFFS.includes(item.id) && QUARTERSTAFF?.weapon
    ? { ...item, kind: "weapon", base: QUARTERSTAFF.id, weapon: QUARTERSTAFF.weapon }
    : item,
);
