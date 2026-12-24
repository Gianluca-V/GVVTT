import type { NpcInput } from "../npc";
import type { DamageType } from "../types";

export interface CreatureVariant {
  id: string;
  name: string;
  /** What it changes, for the GM. */
  summary: string;
  /** Multiplies them. */
  hitPoints?: number;
  /** The rest is added. */
  ac?: number;
  toHit?: number;
  dc?: number;
  damage?: number;
  speed?: number;
  /** Steps in the list of sizes and in the list of challenge ratings. */
  size?: number;
  challenge?: number;
  /** For every attack. */
  extra?: { formula: string; type: DamageType };
  darkvision?: number;
  resistances?: DamageType[];
  immunities?: DamageType[];
  vulnerabilities?: DamageType[];
  traits?: NonNullable<NpcInput["traits"]>;
  actions?: NonNullable<NpcInput["actions"]>;
  legendary?: NonNullable<NpcInput["legendary"]>;
}

const element = (
  id: string,
  name: string,
  type: DamageType,
  look: string,
  weakness?: DamageType,
): CreatureVariant => ({
  id,
  name,
  summary: `Inmune a su elemento y suma 1d6 de ese daño a sus ataques.`,
  challenge: 1,
  extra: { formula: "1d6", type },
  immunities: [type],
  ...(weakness ? { vulnerabilities: [weakness] } : {}),
  traits: [{ id: `variante-${id}`, name, description: look }],
});

export const CREATURE_VARIANTS: readonly CreatureVariant[] = [
  {
    id: "minion",
    name: "Esbirro",
    summary: "Un cuarto de los PG y ataques más flojos, para pelear en grupo.",
    hitPoints: 0.25,
    toHit: -1,
    dc: -1,
    damage: -2,
    challenge: -2,
  },
  {
    id: "young",
    name: "Cría",
    summary: "Más chica, con la mitad de los PG.",
    hitPoints: 0.5,
    ac: -1,
    toHit: -2,
    dc: -2,
    damage: -2,
    size: -1,
    challenge: -2,
  },
  {
    id: "elite",
    name: "Élite",
    summary: "Más PG, CA, puntería y daño.",
    hitPoints: 1.5,
    ac: 1,
    toHit: 1,
    dc: 1,
    damage: 2,
    challenge: 2,
  },
  {
    id: "boss",
    name: "Jefe",
    summary: "El doble de PG, 3 acciones legendarias y 2 resistencias legendarias.",
    hitPoints: 2,
    ac: 2,
    toHit: 2,
    dc: 2,
    damage: 3,
    challenge: 4,
    legendary: { uses: 3, resistances: 2 },
    actions: [
      {
        id: "legendaria-golpe",
        name: "Golpe veloz",
        kind: "legendary",
        description: "Hace uno de sus ataques.",
      },
      {
        id: "legendaria-paso",
        name: "Reposicionarse",
        kind: "legendary",
        description: "Se mueve hasta la mitad de su velocidad sin provocar ataques de oportunidad.",
      },
      {
        id: "legendaria-orden",
        name: "Dar una orden",
        kind: "legendary",
        cost: 2,
        description:
          "Una criatura aliada que la oiga, a 60 pies o menos, usa su reacción para moverse o atacar.",
      },
    ],
  },
  {
    id: "colossal",
    name: "Colosal",
    summary: "Un tamaño más, con más PG y golpes más fuertes, pero más fácil de acertar.",
    hitPoints: 1.75,
    ac: -1,
    damage: 4,
    size: 1,
    challenge: 2,
  },
  {
    id: "armored",
    name: "Con coraza",
    summary: "CA +3 y 5 pies menos de velocidad.",
    ac: 3,
    speed: -5,
    challenge: 1,
  },
  element("embers", "De brasas", "fire", "Le arde la piel, y da luz tenue a 10 pies.", "cold"),
  element("frost", "De escarcha", "cold", "Está cubierta de hielo y su aliento congela.", "fire"),
  element("storm", "De tormenta", "lightning", "El aire a su alrededor crepita."),
  element("venom", "De ponzoña", "poison", "Le gotea veneno de las garras o de las armas."),
  {
    id: "spectral",
    name: "Espectral",
    summary: "Atraviesa cosas y resiste las armas comunes.",
    hitPoints: 0.75,
    challenge: 1,
    darkvision: 60,
    resistances: ["bludgeoning", "piercing", "slashing"],
    immunities: ["necrotic", "poison"],
    traits: [
      {
        id: "variante-incorporea",
        name: "Movimiento incorpóreo",
        description:
          "Puede atravesar criaturas y objetos como si fueran terreno difícil. Si termina su turno " +
          "dentro de un objeto, sufre 5 (1d10) de daño de fuerza.",
      },
    ],
  },
  {
    id: "shadow",
    name: "De las sombras",
    summary: "Se esconde en la penumbra y ve en la oscuridad.",
    challenge: 1,
    darkvision: 120,
    extra: { formula: "1d4", type: "necrotic" },
    vulnerabilities: ["radiant"],
    traits: [
      {
        id: "variante-sigilo-de-sombra",
        name: "Sigilo de sombra",
        description: "Con luz tenue u oscuridad, puede esconderse como acción adicional.",
      },
    ],
  },
];
