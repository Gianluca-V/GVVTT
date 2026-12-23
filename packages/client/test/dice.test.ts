import type { RollResult } from "@gvvtt/server";
import { describe, expect, it } from "vitest";
import { diceOf, facesFor, MOST_DICE, shapeOf } from "../src/rolls/dice";

const roll = (result: unknown) => ({ id: 1, at: "", actorName: "Ana", result: result as RollResult });
const source = { kind: "weapon" };
const d20 = (dice: number[], natural: number, parts: object[] = []) => ({ dice, natural, parts });
const brief = (result: unknown) =>
  diceOf(roll(result)).map(({ sides, face, dropped }) => [sides, face, dropped]);

describe("the dice of a roll", () => {
  it("throws both of an advantage, and sets apart the one that does not count", () => {
    expect(brief({ kind: "test", d20: d20([7, 15], 15) })).toEqual([
      [20, 7, true],
      [20, 15, false],
    ]);
    expect(brief({ kind: "test", d20: d20([9, 9], 9) })).toEqual([
      [20, 9, false],
      [20, 9, true],
    ]);
  });

  it("adds the dice of a bonus", () => {
    const parts = [{ source, value: 3 }, { source, value: 2, formula: "1d4", rolls: [2] }];
    expect(brief({ kind: "attack", attack: { d20: d20([12], 12, parts) } })).toEqual([
      [20, 12, false],
      [4, 2, false],
    ]);
  });

  it("tells apart each kind of die, also when a critical hit doubles them", () => {
    const parts = [{ source, value: 20, formula: "2d6+1d8+3", rolls: [1, 2, 3, 4, 7, 8] }];
    expect(brief({ kind: "damage", damage: { components: [{ parts }] } })).toEqual([
      [6, 1, false],
      [6, 2, false],
      [6, 3, false],
      [6, 4, false],
      [8, 7, false],
      [8, 8, false],
    ]);
  });

  it("throws those of healing and of any formula", () => {
    const parts = [{ source, value: 5, formula: "1d4", rolls: [3] }];
    expect(brief({ kind: "healing", healing: { parts } })).toEqual([[4, 3, false]]);
    const terms = [
      { term: { kind: "dice", sides: 12, count: 1 }, rolls: [11] },
      { term: { kind: "flat" }, rolls: [] },
    ];
    expect(brief({ kind: "formula", roll: { terms } })).toEqual([[12, 11, false]]);
  });

  it("sets apart those that a formula does not keep, in each half of a critical hit too", () => {
    const keep = { which: "highest", count: 1 };
    const terms = [{ term: { kind: "dice", sides: 20, count: 2, keep }, rolls: [5, 17] }];
    expect(brief({ kind: "formula", roll: { terms } })).toEqual([
      [20, 5, true],
      [20, 17, false],
    ]);
    const parts = [{ source, value: 5, formula: "2d4kl1", rolls: [3, 1, 2, 4] }];
    expect(brief({ kind: "healing", healing: { parts } }).map(([, , dropped]) => dropped)).toEqual([
      true,
      false,
      false,
      true,
    ]);
  });

  it("throws a hundred as two dice of ten", () => {
    const labels = (face: number) =>
      diceOf(roll({ kind: "formula", roll: { terms: [{ term: { kind: "dice", sides: 100, count: 1 }, rolls: [face] }] } }))
        .map(({ sides, label }) => [sides, label]);
    expect(labels(73)).toEqual([[10, "70"], [10, "3"]]);
    expect(labels(100)).toEqual([[10, "00"], [10, "0"]]);
    expect(labels(5)).toEqual([[10, "00"], [10, "5"]]);
  });

  it("tells nothing about a roll whose dice are not public", () => {
    expect(diceOf({ id: 1, at: "", actorName: "Goblin", kind: "attack", total: 17 })).toEqual([
      { sides: 20, dropped: false },
    ]);
  });

  it("stops before covering the table with dice", () => {
    const terms = [{ term: { kind: "dice", sides: 6, count: 100 }, rolls: Array(100).fill(4) }];
    expect(diceOf(roll({ kind: "formula", roll: { terms } }))).toHaveLength(MOST_DICE);
  });
});

describe("the faces of a die", () => {
  it("has a shape for any number of sides", () => {
    expect([2, 3, 4, 5, 6, 7, 10, 12, 20, 1000].map(shapeOf)).toEqual([4, 4, 4, 6, 6, 8, 10, 12, 20, 20]);
  });

  it("shows on top what was rolled, and every number once", () => {
    const { labels, top } = facesFor({ sides: 20, face: 13, label: "13", dropped: false }, 20);
    expect(labels[top]).toBe("13");
    expect(new Set(labels).size).toBe(20);
    const huge = facesFor({ sides: 1000, face: 777, label: "777", dropped: false }, 20);
    expect(huge.labels[huge.top]).toBe("777");
  });

  it("leaves blank a die that nobody may read", () => {
    expect(new Set(facesFor({ sides: 20, dropped: false }, 20).labels)).toEqual(new Set([""]));
  });
});
