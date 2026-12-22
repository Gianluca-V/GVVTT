import { describe, expect, it } from "vitest";
import { createSight, eraseWall, placeWall, type Scenery, type Viewer, type Wall } from "../src/index";

const wall = (x1: number, y1: number, x2: number, y2: number, door?: Wall["door"]): Wall => ({
  from: { x: x1, y: y1 },
  to: { x: x2, y: y2 },
  ...(door ? { door } : {}),
});
const viewer = (x: number, y: number, more: Partial<Viewer> = {}): Viewer => ({
  position: { x, y },
  size: "medium",
  darkvision: 0,
  blind: false,
  ...more,
});
const scenery = (more: Partial<Scenery> = {}): Scenery => ({
  columns: 7,
  rows: 3,
  walls: [],
  light: "bright",
  lamps: [],
  ...more,
});
const see = (scene: Scenery, ...viewers: Viewer[]) => createSight(scene)(viewers);

describe("sight", () => {
  it("covers the whole scene in bright light and without walls", () => {
    expect(see(scenery(), viewer(0, 0))).toEqual(["2222222", "2222222", "2222222"]);
  });

  it("is empty without anybody to see", () => {
    expect(see(scenery())).toEqual(["0000000", "0000000", "0000000"]);
  });

  it("stops at walls and closed doors, and goes through open doors", () => {
    const closed = scenery({ walls: [wall(3, 0, 3, 3)] });
    expect(see(closed, viewer(1, 1))).toEqual(["2220000", "2220000", "2220000"]);
    const sides = [wall(3, 0, 3, 1), wall(3, 2, 3, 3)];
    const door = scenery({ walls: [...sides, wall(3, 1, 3, 2, "closed")] });
    expect(see(door, viewer(1, 1))[1]).toBe("2220000");
    const open = scenery({ walls: [...sides, wall(3, 1, 3, 2, "open")] });
    expect(see(open, viewer(1, 1))[1]).toBe("2222222");
  });

  it("hides what is around the corner of an opening", () => {
    const gap = scenery({ rows: 5, walls: [wall(3, 0, 3, 2), wall(3, 3, 3, 5)] });
    const seen = see(gap, viewer(1, 2));
    expect(seen[2]).toBe("2222222");
    expect([seen[0]?.[3], seen[4]?.[3]]).toEqual(["0", "0"]);
  });

  it("does not leak through the corner where two walls meet", () => {
    const room = [wall(0, 1, 1, 1), wall(1, 0, 1, 1)];
    expect(see(scenery({ walls: room }), viewer(0, 0))).toEqual([
      "2000000",
      "0000000",
      "0000000",
    ]);
  });

  it("understands diagonal walls", () => {
    const seen = see(scenery({ columns: 3, walls: [wall(0, 3, 3, 0)] }), viewer(0, 0));
    expect(seen[0]?.[0]).toBe("2");
    expect(seen[2]?.[2]).toBe("0");
  });

  it("stops at long walls that are almost flat, drawn from either end", () => {
    const leaks: string[] = [];
    for (let end = 1; end <= 6; end++) {
      for (const flipped of [false, true]) {
        const [a, b] = [wall(0, 0, 30, end), wall(30, end, 0, 0)];
        const sight = createSight(scenery({ columns: 30, rows: 20, walls: [flipped ? b : a] }));
        for (let x = 0; x < 30; x++) {
          // The square right above the wall, or crossed by it, and one that is well below.
          const y = Math.max(0, Math.ceil(((x + 0.5) * end) / 30 - 0.5) - 1);
          const isAbove = (x + 0.5) * end > (y + 0.5) * 30;
          if (isAbove && sight([viewer(x, y)])[y + 8]?.[x] !== "0") leaks.push(`${x},${y} ${end}`);
        }
      }
    }
    expect(leaks).toEqual([]);
  });

  it("adds up what several viewers see", () => {
    const split = scenery({ walls: [wall(3, 0, 3, 3)] });
    expect(see(split, viewer(0, 0), viewer(6, 2))).toEqual(["2222222", "2222222", "2222222"]);
  });

  it("looks from every square of a large creature", () => {
    const half = scenery({ walls: [wall(0, 1, 7, 1)] });
    expect(see(half, viewer(0, 0))).toEqual(["2222222", "0000000", "0000000"]);
    expect(see(half, viewer(0, 0, { size: "large" }))).toEqual(["2222222", "2222222", "2222222"]);
  });
});

describe("light", () => {
  const dark = (more: Partial<Scenery> = {}) => scenery({ rows: 1, light: "dark", ...more });

  it("leaves only the own space in the dark", () => {
    expect(see(dark(), viewer(2, 0))).toEqual(["0010000"]);
  });

  it("shows darkness as dim within darkvision, and dim light as bright", () => {
    const eyes = viewer(0, 0, { darkvision: 10 });
    expect(see(dark(), eyes)).toEqual(["1110000"]);
    expect(see(scenery({ rows: 1, light: "dim" }), eyes)).toEqual(["2221111"]);
  });

  it("adds the dim light of a lamp beyond its bright light", () => {
    const lamp = { position: { x: 0, y: 0 }, size: "medium" as const, bright: 10, dim: 10 };
    expect(see(dark({ lamps: [lamp] }), viewer(0, 0))).toEqual(["2221100"]);
  });

  it("shows a lit place from far away", () => {
    const lamp = { position: { x: 5, y: 0 }, size: "medium" as const, bright: 5, dim: 0 };
    expect(see(dark({ lamps: [lamp] }), viewer(0, 0))).toEqual(["1000222"]);
  });

  it("stops light at walls", () => {
    const lamp = { position: { x: 0, y: 0 }, size: "medium" as const, bright: 30, dim: 0 };
    // The viewer sees both sides of the wall, but only one is lit.
    const scene = scenery({ light: "dark", lamps: [lamp], walls: [wall(2, 0, 2, 2)] });
    expect(see(scene, viewer(3, 2))[0]).toMatch(/^..0/);
  });

  it("leaves a blind creature with its own space", () => {
    expect(see(scenery({ rows: 1 }), viewer(2, 0, { blind: true, darkvision: 60 }))).toEqual([
      "0010000",
    ]);
  });
});

describe("walls", () => {
  it("replaces the stretch of a wall where a door goes", () => {
    const door = wall(2, 0, 3, 0, "closed");
    expect(placeWall([wall(0, 0, 5, 0)], door)).toEqual([
      wall(0, 0, 2, 0),
      wall(3, 0, 5, 0),
      door,
    ]);
    // The direction in which each one was drawn does not matter.
    expect(placeWall([wall(5, 0, 0, 0)], wall(3, 0, 2, 0, "closed"))).toHaveLength(3);
  });

  it("does not pile up equal walls, and keeps the ones that only touch or cross", () => {
    expect(placeWall([wall(0, 0, 3, 0)], wall(0, 0, 3, 0))).toEqual([wall(0, 0, 3, 0)]);
    const others = [wall(3, 0, 5, 0), wall(1, 0, 1, 4), wall(0, 1, 3, 1)];
    expect(placeWall(others, wall(0, 0, 3, 0))).toEqual([...others, wall(0, 0, 3, 0)]);
  });

  it("cuts diagonal walls at corners of the grid", () => {
    const door = wall(1, 1, 2, 2, "open");
    expect(placeWall([wall(0, 0, 4, 4)], door)).toEqual([
      wall(0, 0, 1, 1),
      wall(2, 2, 4, 4),
      door,
    ]);
  });

  it("erases one wall by its ends", () => {
    const walls = [wall(0, 0, 3, 0), wall(0, 0, 0, 3)];
    expect(eraseWall(walls, { from: { x: 3, y: 0 }, to: { x: 0, y: 0 } })).toEqual([walls[1]]);
  });
});
