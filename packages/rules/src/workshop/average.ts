/** The average that stat blocks print next to a formula, rounded down. */
export function averageOf(formula: string): number {
  let sum = 0;
  for (const [, sign, count, sides] of formula.matchAll(/([+-]?) ?(\d+)(?:d(\d+))?/g)) {
    const value = sides ? (Number(count) * (Number(sides) + 1)) / 2 : Number(count);
    sum += sign === "-" ? -value : value;
  }
  return Math.max(1, Math.floor(sum));
}
