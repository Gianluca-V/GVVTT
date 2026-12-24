import { describe, expect, it } from "vitest";
import { type Corner, hexagonsBetween, routeBetween, type Wall, walks } from "../src/index";

const ONE = { columns: 1, rows: 1 };
const wall = (x1: number, y1: number, x2: number, y2: number, door?: Wall["door"]): Wall => ({
  from: { x: x1, y: y1 },
  to: { x: x2, y: y2 },
  ...(door ? { door } : {}),
});
const cave = (...walls: Wall[]) => ({ columns: 20, rows: 10, walls });
const isStepByStep = (from: Corner, route: readonly Corner[]) =>
  route.every((next, index) => {
    const before = route[index - 1] ?? from;
    return Math.max(Math.abs(next.x - before.x), Math.abs(next.y - before.y)) === 1;
  });

describe("the way between two squares", () => {
  it("is direct when nothing is in it", () => {
    expect(routeBetween(cave(), ONE, { x: 1, y: 1 }, { x: 4, y: 1 })).toEqual([
      { x: 2, y: 1 },
      { x: 3, y: 1 },
      { x: 4, y: 1 },
    ]);
    const slanted = routeBetween(cave(), ONE, { x: 0, y: 0 }, { x: 6, y: 2 }) ?? [];
    expect(slanted).toHaveLength(6);
    expect(isStepByStep({ x: 0, y: 0 }, slanted)).toBe(true);
    expect(routeBetween(cave(), ONE, { x: 3, y: 3 }, { x: 3, y: 3 })).toEqual([]);
  });

  it("goes around a wall without cutting its corner", () => {
    const from = { x: 2, y: 0 };
    const route = routeBetween(cave(wall(3, 0, 3, 3)), ONE, from, { x: 3, y: 0 }) ?? [];
    expect(isStepByStep(from, route)).toBe(true);
    expect(route).toContainEqual({ x: 2, y: 3 });
    expect(route).toContainEqual({ x: 3, y: 3 });
    expect(route.at(-1)).toEqual({ x: 3, y: 0 });
  });

  it("goes through an open door and not through a closed one", () => {
    const room = (door: Wall["door"]) => cave(wall(3, 0, 3, 4), wall(3, 4, 3, 5, door), wall(3, 5, 3, 10));
    const [from, to] = [{ x: 1, y: 4 }, { x: 5, y: 4 }];
    expect(routeBetween(room("open"), ONE, from, to)).toHaveLength(4);
    expect(routeBetween(room("closed"), ONE, from, to)).toBeUndefined();
  });

  it("gives up when the way around is far too long", () => {
    const long = { columns: 60, rows: 60, walls: [wall(3, 0, 3, 50)] };
    expect(routeBetween(long, ONE, { x: 2, y: 0 }, { x: 3, y: 0 })).toBeUndefined();
  });

  it("only takes big creatures where they fit", () => {
    // A gap of one square, and another of two farther down.
    const gaps = cave(wall(5, 0, 5, 2), wall(5, 3, 5, 5), wall(5, 7, 5, 10));
    const [from, to] = [{ x: 2, y: 2 }, { x: 7, y: 2 }];
    expect(routeBetween(gaps, ONE, from, to)).toHaveLength(5);
    const big = routeBetween(gaps, { columns: 2, rows: 2 }, from, to) ?? [];
    expect(big).toContainEqual({ x: 4, y: 5 });
    expect(big).toContainEqual({ x: 5, y: 5 });
  });

  it("is quick in a big scene full of walls", () => {
    const walls = Array.from({ length: 1900 }, (_, index) => {
      const [x, y] = [(index % 60) * 3, Math.floor(index / 60) * 6];
      return wall(x, y, x, y + 5);
    });
    const start = Date.now();
    routeBetween({ columns: 200, rows: 200, walls }, ONE, { x: 0, y: 0 }, { x: 190, y: 190 });
    expect(Date.now() - start).toBeLessThan(1500);
  });

  it("goes from one hexagon to another that touches it", () => {
    const grid = { shape: "hex", size: 5, unit: "ft" } as const;
    const from = { x: 0, y: 0 };
    for (const to of [{ x: 2, y: 4 }, { x: 5, y: 1 }, { x: 1, y: 5 }, { x: 4, y: 3 }]) {
      const open = [from, ...(routeBetween({ ...cave(), grid }, ONE, from, to) ?? [])];
      expect(open.at(-1)).toEqual(to);
      expect(open).toHaveLength(hexagonsBetween(from, to) + 1);
      const around = [from, ...(routeBetween({ ...cave(wall(0, 1, 2, 1)), grid }, ONE, from, to) ?? [])];
      for (const way of [open, around]) {
        const steps = way.slice(1).map((next, index) => hexagonsBetween(way[index] ?? from, next));
        expect(steps.every((step) => step === 1)).toBe(true);
      }
    }
  });
});

it("tells who walks from what is only put somewhere else", () => {
  expect(walks({})).toBe(true);
  expect(walks({ model: "creature-wolf" })).toBe(true);
  expect(walks({ model: "chest", figure: { assetId: "a" } })).toBe(true);
  expect(walks({ model: "chest" })).toBe(false);
  expect(walks({ fixed: true })).toBe(false);
});
