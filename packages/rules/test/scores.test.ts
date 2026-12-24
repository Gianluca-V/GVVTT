import { describe, expect, it } from "vitest";
import { dealt, exchanged, pointsSpent, raised, rollFormula, SCORE_ROLL, STANDARD_ARRAY } from "../src/index";

const EIGHTS = { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 };

describe("ability scores", () => {
  it("cost what the manual says, and the standard array is worth all the points", () => {
    expect(pointsSpent(EIGHTS)).toBe(0);
    expect(pointsSpent({ ...EIGHTS, str: 15, dex: 15, con: 15 })).toBe(27);
    expect(pointsSpent(dealt(STANDARD_ARRAY))).toBe(27);
    expect(pointsSpent({ ...EIGHTS, str: 16 })).toBeUndefined();
  });

  it("change places, so that no result is used twice", () => {
    const scores = dealt(STANDARD_ARRAY);
    expect(exchanged(scores, "cha", 15)).toEqual({ ...scores, cha: 15, str: 8 });
    expect(exchanged(scores, "str", 15)).toEqual(scores);
  });

  it("grow with the background, but not beyond 20", () => {
    expect(raised(EIGHTS, { con: 2, wis: 1 })).toEqual({ ...EIGHTS, con: 10, wis: 9 });
    expect(raised({ ...EIGHTS, str: 19, dex: 22 }, { str: 2, dex: 1 })).toMatchObject({ str: 20, dex: 22 });
  });

  it("are the best three of four dice", () => {
    const faces = [1, 6, 5, 4];
    expect(rollFormula(SCORE_ROLL, () => faces.shift() ?? 1).total).toBe(15);
  });
});
