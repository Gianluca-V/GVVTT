import { describe, expect, it } from "vitest";
import {
  applyDamage,
  distanceBetween,
  heal,
  nextTurn,
  pathLength,
  sortInitiative,
} from "../src/index";

const at = (x: number, y: number, elevation = 0, size: "medium" | "large" = "medium") => ({
  position: { x, y, elevation },
  size,
});

describe("distances", () => {
  it("counts diagonals as 5 feet", () => {
    expect(distanceBetween(at(0, 0), at(1, 0))).toBe(5);
    expect(distanceBetween(at(0, 0), at(1, 1))).toBe(5);
    expect(distanceBetween(at(0, 0), at(3, 6))).toBe(30);
  });

  it("includes elevation", () => {
    expect(distanceBetween(at(0, 0), at(0, 0, 30))).toBe(30);
    expect(distanceBetween(at(0, 0), at(2, 0, 30))).toBe(30);
    expect(distanceBetween(at(0, 0), at(8, 0, 30))).toBe(40);
    expect(distanceBetween(at(0, 0, -10), at(0, 0))).toBe(10);
  });

  it("measures large creatures from their nearest square", () => {
    const ogre = at(0, 0, 0, "large");
    expect(distanceBetween(ogre, at(2, 0))).toBe(5);
    expect(distanceBetween(at(2, 0), ogre)).toBe(5);
    expect(distanceBetween(ogre, at(1, 1))).toBe(0);
    // A large creature is 10 feet tall.
    expect(distanceBetween(ogre, at(0, 0, 10))).toBe(5);
  });

  it("measures the length of a path step by step", () => {
    const path = [at(0, 0), at(1, 1), at(2, 1), at(2, 1, 10)].map(({ position }) => position);
    expect(pathLength(path)).toBe(20);
    expect(pathLength([])).toBe(0);
  });
});

describe("hit points", () => {
  it("spends temporary hit points first", () => {
    const vitals = { damageTaken: 3, temporaryHp: 5 };
    expect(applyDamage(vitals, 12, 20)).toEqual({ damageTaken: 10, temporaryHp: 0 });
    expect(applyDamage(vitals, 4, 20)).toEqual({ damageTaken: 3, temporaryHp: 1 });
  });

  it("stays between 0 and the maximum", () => {
    expect(applyDamage({ damageTaken: 0, temporaryHp: 0 }, 99, 20).damageTaken).toBe(20);
    expect(heal({ damageTaken: 4, temporaryHp: 2 }, 99)).toEqual({
      damageTaken: 0,
      temporaryHp: 2,
    });
  });

  it("rejects negative amounts", () => {
    expect(() => applyDamage({ damageTaken: 0, temporaryHp: 0 }, -1, 20)).toThrow();
    expect(() => heal({ damageTaken: 0, temporaryHp: 0 }, -1)).toThrow();
  });
});

describe("initiative", () => {
  it("orders by total and then by dexterity", () => {
    const order = sortInitiative([
      { id: "a", total: 12, dexterity: 1 },
      { id: "b", total: 18, dexterity: 0 },
      { id: "c", total: 12, dexterity: 4 },
    ]);
    expect(order.map(({ id }) => id)).toEqual(["b", "c", "a"]);
  });

  it("starts a new round after the last turn", () => {
    expect(nextTurn({ round: 1, turn: 0 }, 2)).toEqual({ round: 1, turn: 1 });
    expect(nextTurn({ round: 1, turn: 1 }, 2)).toEqual({ round: 2, turn: 0 });
    expect(nextTurn({ round: 1, turn: 0 }, 0)).toEqual({ round: 1, turn: 0 });
  });
});
