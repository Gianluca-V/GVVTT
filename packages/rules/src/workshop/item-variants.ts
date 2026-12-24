import type { ContentPackInput, Item } from "../content";

type ItemInput = NonNullable<ContentPackInput["items"]>[number];

export interface ItemVariant {
  id: string;
  name: string;
  /** Added to the name of the item. Missing when players must not notice. */
  suffix?: string;
  /** Any item if missing. */
  fits?: readonly ("weapon" | "armor" | "other")[];
  rarity?: NonNullable<Item["rarity"]>;
  cost?: number;
  description?: string;
  gmNotes?: string;
  attunement?: boolean;
  hides?: NonNullable<Item["hides"]>;
  magicBonus?: number;
  extraDamage?: NonNullable<NonNullable<ItemInput["weapon"]>["extraDamage"]>;
  effects?: NonNullable<ItemInput["effects"]>;
  /** Without disadvantage to hide nor a minimum strength. */
  lightArmor?: boolean;
}

const weapon = { fits: ["weapon"] } as const;
const armor = { fits: ["armor"] } as const;
const both = { fits: ["weapon", "armor"] } as const;

const elemental = (
  id: string,
  name: string,
  type: NonNullable<ItemVariant["extraDamage"]>[number]["type"],
  look: string,
): ItemVariant => ({
  id,
  name,
  suffix: name.toLowerCase(),
  ...weapon,
  rarity: "rare",
  cost: 4000,
  extraDamage: [{ formula: "1d6", type }],
  description: `${look} Cada impacto causa 1d6 de daño adicional.`,
});

/** In the order in which their names follow the name of the item. */
export const ITEM_VARIANTS: readonly ItemVariant[] = [
  {
    id: "masterwork",
    name: "De maestro",
    suffix: "de maestro",
    rarity: "common",
    cost: 100,
    description: "Una pieza de factura impecable, con la marca de quien la hizo.",
  },
  {
    id: "silvered",
    name: "Bañada en plata",
    suffix: "con baño de plata",
    ...weapon,
    rarity: "common",
    cost: 100,
    description: "El filo tiene un baño de plata, que hiere a criaturas como los licántropos.",
  },
  {
    id: "adamantine",
    name: "De adamantina",
    suffix: "de adamantina",
    ...both,
    rarity: "uncommon",
    cost: 500,
    description:
      "Metal casi irrompible. Un arma así causa un crítico al impactar en objetos; con una " +
      "armadura así, los críticos que recibís son impactos normales.",
  },
  {
    id: "mithral",
    name: "De mithril",
    suffix: "de mithril",
    ...armor,
    rarity: "uncommon",
    cost: 500,
    lightArmor: true,
    description: "Metal liviano y flexible: no estorba al esconderse ni exige fuerza.",
  },
  { id: "plus-1", name: "+1", suffix: "+1", ...both, rarity: "uncommon", cost: 400, magicBonus: 1 },
  { id: "plus-2", name: "+2", suffix: "+2", ...both, rarity: "rare", cost: 4000, magicBonus: 2 },
  { id: "plus-3", name: "+3", suffix: "+3", ...both, rarity: "very-rare", cost: 40_000, magicBonus: 3 },
  elemental("flames", "De llamas", "fire", "Lenguas de fuego recorren el arma sin quemar a quien la empuña."),
  elemental("frost", "De escarcha", "cold", "Una capa de hielo que nunca se derrite cubre el arma."),
  elemental("storm", "De tormenta", "lightning", "Chispas azules saltan del arma al moverla."),
  elemental("venom", "De ponzoña", "poison", "Un líquido verde brota del metal y nunca se agota."),
  elemental("dawn", "Del alba", "radiant", "El arma brilla apenas, como la primera luz del día."),
  elemental("shadows", "De sombras", "necrotic", "El arma no refleja la luz: la apaga."),
  {
    id: "warding",
    name: "De protección",
    suffix: "de protección",
    fits: ["armor", "other"],
    rarity: "uncommon",
    cost: 400,
    attunement: true,
    effects: [{ target: "save", bonus: "1" }],
    description: "Tenés un +1 a las tiradas de salvación mientras lo llevás equipado y sintonizado.",
  },
  {
    id: "swiftness",
    name: "De ligereza",
    suffix: "de ligereza",
    fits: ["armor", "other"],
    rarity: "uncommon",
    cost: 400,
    attunement: true,
    effects: [{ target: "speed", bonus: "10" }],
    description: "Tu velocidad aumenta 10 pies mientras lo llevás equipado y sintonizado.",
  },
  {
    id: "alertness",
    name: "De vigilia",
    suffix: "de vigilia",
    rarity: "uncommon",
    cost: 400,
    attunement: true,
    effects: [{ target: "initiative", bonus: "2" }],
    description: "Tenés un +2 a la iniciativa mientras lo llevás equipado y sintonizado.",
  },
  {
    id: "cursed",
    name: "Con maldición (secreta)",
    rarity: "uncommon",
    gmNotes:
      "Maldición: quien se sintoniza no quiere separarse del objeto y tiene desventaja en las " +
      "salvaciones de Sabiduría hasta que alguien levante la maldición.",
  },
  {
    id: "unidentified",
    name: "Sin identificar",
    hides: ["description", "price", "effects"],
    gmNotes: "Los jugadores no ven su descripción, su precio ni sus efectos hasta que lo identifiquen.",
  },
];
