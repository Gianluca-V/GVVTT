import { describe, expect, it } from "vitest";
import { FormulaError, parseFormula, rollD20, rollFormula } from "../src/index";
import { fixedRng } from "./helpers";

describe("parseFormula", () => {
  it("parses dice, flat numbers and signs", () => {
    expect(parseFormula("2d6 + 1d4 - 3")).toEqual([
      { kind: "dice", sign: 1, count: 2, sides: 6 },
      { kind: "dice", sign: 1, count: 1, sides: 4 },
      { kind: "flat", sign: -1, value: 3 },
    ]);
  });

  it("parses an implicit single die and keep rules", () => {
    expect(parseFormula("d20")).toEqual([{ kind: "dice", sign: 1, count: 1, sides: 20 }]);
    expect(parseFormula("4d6kh3")).toEqual([
      { kind: "dice", sign: 1, count: 4, sides: 6, keep: { which: "highest", count: 3 } },
    ]);
  });

  it.each(["", "2d", "abc", "1d6 +", "1d6 1d4", "0d6", "1d0", "1000d6", "1d99999", "2d6kh3"])(
    "rejects %j",
    (text) => {
      expect(() => parseFormula(text)).toThrow(FormulaError);
    },
  );
});

describe("rollFormula", () => {
  it("adds and subtracts every term", () => {
    const roll = rollFormula("2d6 + 1d4 - 3", fixedRng(5, 2, 4));
    expect(roll.total).toBe(8);
    expect(roll.terms.map((term) => term.rolls)).toEqual([[5, 2], [4], []]);
  });

  it("keeps only the requested dice", () => {
    expect(rollFormula("4d6kh3", fixedRng(1, 6, 3, 5)).total).toBe(14);
    expect(rollFormula("2d20kl1", fixedRng(18, 4)).total).toBe(4);
  });

  it("doubles dice but not flat numbers on a critical", () => {
    expect(rollFormula("1d8 + 3", fixedRng(5, 7), { critical: true }).total).toBe(15);
  });

  it("raises low faces to the minimum", () => {
    expect(rollFormula("2d6", fixedRng(1, 4), { minimumFace: 3 }).total).toBe(7);
  });
});

describe("rollD20", () => {
  const bless = { kind: "custom", name: "Bless" } as const;
  const strength = { kind: "ability", id: "str" } as const;

  it("explains every number in the total", () => {
    const roll = rollD20(
      { parts: [{ source: strength, value: 3 }], dice: [{ source: bless, formula: "1d4" }] },
      fixedRng(12, 2),
    );
    expect(roll).toMatchObject({ mode: "normal", dice: [12], natural: 12, total: 17 });
    expect(roll.parts).toEqual([
      { source: strength, value: 3 },
      { source: bless, value: 2, formula: "1d4", rolls: [2] },
    ]);
  });

  it("takes the best die with advantage and the worst with disadvantage", () => {
    expect(rollD20({ advantage: [bless] }, fixedRng(4, 15)).natural).toBe(15);
    expect(rollD20({ disadvantage: [bless] }, fixedRng(4, 15)).natural).toBe(4);
  });

  it("cancels advantage against disadvantage regardless of how many there are", () => {
    const roll = rollD20({ advantage: [bless, strength], disadvantage: [bless] }, fixedRng(9));
    expect(roll).toMatchObject({ mode: "normal", dice: [9] });
    expect(roll.advantage).toHaveLength(2);
  });

  it("rerolls a natural 1 once when allowed", () => {
    const roll = rollD20({ rerollOnes: true }, fixedRng(1, 1));
    expect(roll).toMatchObject({ dice: [1], rerolled: 1, natural: 1 });
  });

  it("raises the die to a minimum without hiding the natural face", () => {
    expect(rollD20({ minimumDie: 10 }, fixedRng(3))).toMatchObject({ natural: 3, total: 10 });
  });
});
