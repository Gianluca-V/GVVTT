/** Creatures below 1 use fractions, as in the manual. */
export function challengeText(rating: number): string {
  return { 0.125: "1/8", 0.25: "1/4", 0.5: "1/2" }[rating] ?? String(rating);
}
