import type { Attack, DamageComponent } from "./attacks";
import { COVER_BONUS, type Cover } from "./cover";
import type { D20Stat, Sheet } from "./derive";
import {
  type D20Roll,
  type Rng,
  type RollPart,
  rollD20,
  rollD20Again,
  rollDicePart,
  sumOf,
} from "./dice";
import { expandConditions } from "./effects";
import type { Ability, Condition, FlatPart, RolledDamageType, Skill, Source } from "./types";

/** Adjustments a person makes to a single roll. */
export interface RollOptions {
  advantage?: boolean | undefined;
  disadvantage?: boolean | undefined;
  /** A formula such as "1d4" or "2". */
  bonus?: string | undefined;
  /** Conditions of the roller that do not apply this time. */
  ignoreConditions?: readonly Condition[] | undefined;
  /** Of the target of an attack, or of whoever makes a saving throw of Dexterity. */
  cover?: Cover | undefined;
}

export type Test =
  | { kind: "ability"; ability: Ability }
  | { kind: "save"; ability: Ability }
  | { kind: "skill"; skill: Skill }
  | { kind: "initiative" }
  | { kind: "death-save" };

export interface TestRoll {
  d20: D20Roll;
  automaticFailure: Source[];
}

export function rollTest(sheet: Sheet, test: Test, options: RollOptions, rng: Rng): TestRoll {
  const stat = applyOptions(statOf(sheet, test), options);
  const bonus = test.kind === "save" && test.ability === "dex" ? COVER_BONUS[options.cover ?? "none"] : 0;
  if (bonus > 0) {
    stat.parts = [...stat.parts, { source: { kind: "situation", id: "cover" }, value: bonus }];
  }
  return { d20: rollD20(stat, rng), automaticFailure: stat.automaticFailure };
}

function statOf(sheet: Sheet, test: Test): D20Stat {
  switch (test.kind) {
    case "ability":
      return sheet.checks[test.ability];
    case "save":
      return sheet.saves[test.ability];
    case "skill":
      return sheet.skills[test.skill];
    case "initiative":
      return sheet.initiative;
    case "death-save":
      return sheet.deathSave;
  }
}

const manual: Source = { kind: "situation", id: "manual" };

function applyOptions(stat: D20Stat, options: RollOptions): D20Stat {
  const applies = (source: Source) =>
    source.kind !== "condition" || !options.ignoreConditions?.includes(source.id);
  return {
    ...stat,
    dice: [...stat.dice, ...(options.bonus ? [{ source: manual, formula: options.bonus }] : [])],
    advantage: [...stat.advantage.filter(applies), ...(options.advantage ? [manual] : [])],
    disadvantage: [
      ...stat.disadvantage.filter(applies),
      ...(options.disadvantage ? [manual] : []),
    ],
    automaticFailure: stat.automaticFailure.filter(applies),
  };
}

/** What the table knows about the target. Every field is optional: the GM may attack freely. */
export interface AttackContext {
  /** Feet between attacker and target. */
  distance?: number | undefined;
  targetConditions?: readonly Condition[] | undefined;
  /** An enemy that can see the attacker is within 5 feet of them. */
  enemyAdjacent?: boolean | undefined;
  /** What the map says of it. Whoever rolls can know better. */
  cover?: Cover | undefined;
}

export interface AttackRoll {
  d20: D20Roll;
  /** The attack hits and its damage dice double. */
  critical: boolean;
  /** Only when it is lower than 20. */
  criticalFrom?: number;
  /** Natural 1. */
  automaticMiss: boolean;
  /** If the attack hits, it is a critical hit because of the state of the target. */
  criticalOnHit: boolean;
  warnings: ("out-of-range" | "total-cover")[];
  /** What adds to the armor class of the target. Missing without cover. */
  cover?: Cover;
}

const EXPOSED: ReadonlySet<Condition> = new Set([
  "blinded",
  "paralyzed",
  "petrified",
  "restrained",
  "stunned",
  "unconscious",
]);

export function rollAttack(
  attack: Attack,
  context: AttackContext,
  options: RollOptions,
  rng: Rng,
): AttackRoll {
  const { distance } = context;
  const cover = options.cover ?? context.cover ?? "none";
  const target = expandConditions(context.targetConditions ?? []);
  const adjacent = distance === undefined ? attack.delivery === "melee" : distance <= 5;

  const advantage: Source[] = [];
  const disadvantage: Source[] = [];
  for (const id of target) {
    const source: Source = { kind: "target-condition", id };
    if (EXPOSED.has(id)) advantage.push(source);
    if (id === "invisible") disadvantage.push(source);
    if (id === "prone") (adjacent ? advantage : disadvantage).push(source);
  }

  const limit = attack.range?.long ?? attack.reach;
  const outOfRange = distance !== undefined && distance > limit;
  if (attack.range && distance !== undefined && distance > attack.range.normal && !outOfRange) {
    disadvantage.push({ kind: "situation", id: "long-range" });
  }
  if (attack.delivery === "ranged" && context.enemyAdjacent) {
    disadvantage.push({ kind: "situation", id: "enemy-adjacent" });
  }

  const stat = applyOptions(attack.toHit, options);
  const d20 = rollD20(
    {
      ...stat,
      advantage: [...stat.advantage, ...advantage],
      disadvantage: [...stat.disadvantage, ...disadvantage],
    },
    rng,
  );
  return {
    d20,
    critical: d20.natural >= attack.criticalFrom,
    automaticMiss: d20.natural === 1,
    criticalOnHit: adjacent && (target.includes("paralyzed") || target.includes("unconscious")),
    warnings: [
      ...(outOfRange ? (["out-of-range"] as const) : []),
      ...(cover === "total" ? (["total-cover"] as const) : []),
    ],
    ...(cover === "none" ? {} : { cover }),
    ...(attack.criticalFrom < 20 ? { criticalFrom: attack.criticalFrom } : {}),
  };
}

/** The same attack with another throw of the d20 that counted. */
export function rollAttackAgain(roll: AttackRoll, rng: Rng): AttackRoll {
  const d20 = rollD20Again(roll.d20, rng);
  return {
    ...roll,
    d20,
    critical: d20.natural >= (roll.criticalFrom ?? 20),
    automaticMiss: d20.natural === 1,
  };
}

export interface DamageRoll {
  critical: boolean;
  components: { type: RolledDamageType; source: Source; parts: RollPart[]; total: number }[];
  total: number;
}

export function rollDamage(
  damage: readonly DamageComponent[],
  options: { critical?: boolean | undefined; bonus?: string | undefined },
  rng: Rng,
): DamageRoll {
  const critical = options.critical ?? false;
  const components = damage.map(({ source, type, formula, parts, minimumFace }, index) => {
    // A manual bonus has the type of the main damage, which comes first.
    const bonus = index === 0 ? options.bonus : undefined;
    const rolled: RollPart[] = [
      ...(formula ? [rollDicePart({ source, formula }, rng, { critical, minimumFace })] : []),
      ...parts,
      ...(bonus ? [rollDicePart({ source: manual, formula: bonus }, rng, { critical })] : []),
    ];
    return { type, source, parts: rolled, total: Math.max(0, totalOf(rolled)) };
  });
  return { critical, components, total: sumOf(components.map(({ total }) => total)) };
}

export function rollHealing(
  healing: { formula: string; parts: FlatPart[] },
  options: { bonus?: string | undefined },
  rng: Rng,
): { parts: RollPart[]; total: number } {
  const parts: RollPart[] = [
    rollDicePart({ source: { kind: "base" }, formula: healing.formula }, rng),
    ...healing.parts,
    ...(options.bonus ? [rollDicePart({ source: manual, formula: options.bonus }, rng)] : []),
  ];
  return { parts, total: Math.max(0, totalOf(parts)) };
}

function totalOf(parts: RollPart[]): number {
  return sumOf(parts.map(({ value }) => value));
}
