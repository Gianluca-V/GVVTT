import type { Area } from "./areas";
import type { ActiveEffect } from "./character";
import type { DamageType } from "./types";

/** What a spell leaves on whoever it reaches, before somebody chooses on whom. */
export type Buff = Pick<ActiveEffect, "effects" | "conditions" | "senses" | "rounds" | "ends" | "turnDamage">;

const MINUTE = 10;
const HOUR = 60 * MINUTE;
const resists = (...types: DamageType[]) =>
  types.map((damageType) => ({ target: "resistance" as const, damageType }));

/** The spells of the manual whose effect the sheets can work out. */
export const SPELL_BUFFS: Readonly<Record<string, Buff>> = {
  aid: { effects: [{ target: "max-hp", bonus: "5" }], rounds: 8 * HOUR },
  bane: {
    effects: [
      { target: "attack", bonus: "-1d4" },
      { target: "save", bonus: "-1d4" },
    ],
    rounds: MINUTE,
  },
  bless: {
    effects: [
      { target: "attack", bonus: "1d4" },
      { target: "save", bonus: "1d4" },
    ],
    rounds: MINUTE,
  },
  "blindness-deafness": { effects: [], conditions: ["blinded"], rounds: MINUTE },
  darkvision: { effects: [], senses: "darkvision 150 feet", rounds: 8 * HOUR },
  entangle: { effects: [], conditions: ["restrained"], rounds: MINUTE },
  fear: { effects: [], conditions: ["frightened"], rounds: MINUTE },
  "greater-invisibility": { effects: [], conditions: ["invisible"], rounds: MINUTE },
  guidance: { effects: [{ target: "check", bonus: "1d4" }], rounds: MINUTE },
  haste: {
    effects: [
      { target: "ac", bonus: "2" },
      { target: "save", when: { abilities: ["dex"] }, advantage: true },
    ],
    rounds: MINUTE,
  },
  "hideous-laughter": { effects: [], conditions: ["prone", "incapacitated"], rounds: MINUTE },
  "hold-monster": { effects: [], conditions: ["paralyzed"], rounds: MINUTE },
  "hold-person": { effects: [], conditions: ["paralyzed"], rounds: MINUTE },
  "hypnotic-pattern": { effects: [], conditions: ["charmed", "incapacitated"], rounds: MINUTE },
  invisibility: { effects: [], conditions: ["invisible"], rounds: HOUR },
  longstrider: { effects: [{ target: "speed", bonus: "10" }], rounds: HOUR },
  "pass-without-trace": {
    effects: [{ target: "skill", when: { skills: ["stealth"] }, bonus: "10" }],
    rounds: HOUR,
  },
  "see-invisibility": { effects: [], senses: "see invisible", rounds: HOUR },
  shield: { effects: [{ target: "ac", bonus: "5" }], rounds: 1, ends: "start" },
  "shield-of-faith": { effects: [{ target: "ac", bonus: "2" }], rounds: 10 * MINUTE },
  slow: {
    effects: [
      { target: "ac", bonus: "-2" },
      { target: "save", when: { abilities: ["dex"] }, bonus: "-2" },
    ],
    rounds: MINUTE,
  },
  stoneskin: { effects: resists("bludgeoning", "piercing", "slashing"), rounds: HOUR },
  "true-seeing": { effects: [], senses: "truesight 120 feet", rounds: HOUR },
  web: { effects: [], conditions: ["restrained"], rounds: HOUR },
};

/** Burning, as in the manual: 1d4 of fire at the beginning of each turn. */
export const BURNING: Buff = {
  effects: [],
  turnDamage: { formula: "1d4", type: "fire", at: "start" },
};

/** How many rounds the text of a spell says that it lasts, or nothing when it does not tell. */
export function roundsIn(duration: string): number | undefined {
  const found = /(\d+)\s*(asalto|round|minuto|minute|hora|hour|día|day)/i.exec(duration);
  if (!found) return undefined;
  const unit = found[2]?.toLowerCase() ?? "";
  const each = /^(asalto|round)/.test(unit)
    ? 1
    : /^minut/.test(unit)
      ? MINUTE
      : /^h/.test(unit)
        ? HOUR
        : 24 * HOUR;
  return Number(found[1]) * each;
}

const FEET = String.raw`(\d+)\s*(?:pies|feet|foot|ft)`;
const SHAPES: readonly (readonly [Area["shape"], RegExp])[] = [
  ["sphere", new RegExp(String.raw`(?:esfera|cilindro)[^.;]{0,60}?${FEET} de radio`, "i")],
  ["sphere", new RegExp(String.raw`${FEET}[- ]radius (?:sphere|cylinder)`, "i")],
  ["cone", new RegExp(String.raw`cono de ${FEET}|${FEET}[- ]cone`, "i")],
  ["cube", new RegExp(String.raw`cubo[^.;\d]{0,30}?${FEET} de lado|${FEET}[- ]cube`, "i")],
  ["emanation", new RegExp(String.raw`emanación[^.;\d]{0,30}?${FEET}|${FEET}[- ]emanation`, "i")],
];
const LINE = new RegExp(String.raw`línea[^.;\d]{0,20}?${FEET} de (?:largo|longitud) y ${FEET} de an`, "i");

/** The area that a text tells, such as "un cono de 15 pies". */
export function areaIn(text: string): Pick<Area, "shape" | "size" | "width"> | undefined {
  const line = LINE.exec(text);
  if (line) return { shape: "line", size: Number(line[1]), width: Number(line[2]) };
  for (const [shape, pattern] of SHAPES) {
    const found = pattern.exec(text);
    const size = Number(found?.[1] ?? found?.[2]);
    if (found && size > 0) return { shape, size };
  }
  return undefined;
}
