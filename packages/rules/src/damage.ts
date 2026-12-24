import type { Condition, DamageType, RolledDamageType } from "./types";

export interface Defenses {
  resistances: readonly DamageType[];
  immunities: readonly DamageType[];
  vulnerabilities: readonly DamageType[];
}

export interface DamageAmount {
  amount: number;
  /** Without it, no defense counts. */
  type?: RolledDamageType | undefined;
}

export const DAMAGE_PARTS = ["full", "half", "none", "double"] as const;
/** How much of the damage somebody takes, before their defenses. */
export type DamagePart = (typeof DAMAGE_PARTS)[number];

export interface TakenDamage {
  total: number;
  parts: (DamageAmount & {
    taken: number;
    because?: "resistance" | "immunity" | "vulnerability";
  })[];
}

const FACTORS: Record<DamagePart, number> = { full: 1, half: 0.5, none: 0, double: 2 };

/**
 * What somebody takes of some damage. First the part that the attack or the saving throw leaves,
 * then the resistance and at last the vulnerability, always rounding down.
 */
export function damageTaken(
  damage: readonly DamageAmount[],
  { resistances, immunities, vulnerabilities }: Defenses,
  part: DamagePart = "full",
  conditions: readonly Condition[] = [],
): TakenDamage {
  const resistsAll = conditions.includes("petrified");
  // The half of the whole, and not of each type: 3 and 3 are 3 in all.
  const share = shares(damage.map(({ amount }) => amount), FACTORS[part]);
  const parts = damage.map(({ amount, type }, index): TakenDamage["parts"][number] => {
    const left = share[index] ?? 0;
    const known = { amount, ...(type ? { type } : {}) };
    const has = (list: readonly DamageType[]) => list.some((one) => one === type);
    if (has(immunities)) return { ...known, taken: 0, because: "immunity" };
    const resists = resistsAll || has(resistances);
    const isWeak = has(vulnerabilities);
    if (resists && isWeak) return { ...known, taken: Math.floor(left / 2) * 2 };
    if (resists) return { ...known, taken: Math.floor(left / 2), because: "resistance" };
    if (isWeak) return { ...known, taken: left * 2, because: "vulnerability" };
    return { ...known, taken: left };
  });
  return { total: parts.reduce((sum, { taken }) => sum + taken, 0), parts };
}

/** Splits the rounded total of several amounts, so that it does not lose one in each. */
function shares(amounts: readonly number[], factor: number): number[] {
  let [whole, given] = [0, 0];
  return amounts.map((amount) => {
    whole += amount;
    const share = Math.floor(whole * factor) - given;
    given += share;
    return share;
  });
}

/** The saving throw that keeps the concentration after taking damage. */
export const concentrationDc = (damage: number): number =>
  Math.min(30, Math.max(10, Math.floor(damage / 2)));
