import { ABILITIES, type Ability } from "./types";

export type Scores = Record<Ability, number>;

/** The three ways to begin a character, before what its background adds. */
export const STANDARD_ARRAY: readonly number[] = [15, 14, 13, 12, 10, 8];
export const SCORE_ROLL = "4d6kh3";
export const POINT_BUDGET = 27;
export const POINT_COSTS: Readonly<Record<number, number>> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };

/** What some scores cost in points. Missing when points cannot buy one of them. */
export function pointsSpent(scores: Scores): number | undefined {
  let spent = 0;
  for (const ability of ABILITIES) {
    const cost = POINT_COSTS[scores[ability]];
    if (cost === undefined) return undefined;
    spent += cost;
  }
  return spent;
}

/** Hands out some results, the first one to the first ability. */
export const dealt = (results: readonly number[], order: readonly Ability[] = ABILITIES): Scores =>
  Object.fromEntries(order.map((ability, index) => [ability, results[index] ?? 10])) as Scores;

/** Gives a result to an ability, which leaves its own to whoever had that one. */
export function exchanged(scores: Scores, ability: Ability, score: number): Scores {
  const other = ABILITIES.find((one) => one !== ability && scores[one] === score);
  return { ...scores, ...(other ? { [other]: scores[ability] } : {}), [ability]: score };
}

const HIGHEST = 20;
/** Adds what a background gives, which never takes a score beyond 20. */
export function raised(scores: Scores, raises: Partial<Scores>): Scores {
  const next = { ...scores };
  for (const ability of ABILITIES) {
    next[ability] = Math.max(scores[ability], Math.min(HIGHEST, scores[ability] + (raises[ability] ?? 0)));
  }
  return next;
}
