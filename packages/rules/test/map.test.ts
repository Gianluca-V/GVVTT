import { describe, expect, it } from "vitest";
import {
  createSight,
  deriveNpc,
  distanceBetween,
  type Grid,
  type Lamp,
  NpcSchema,
  pathLength,
  reaches,
  routeBetween,
  type Scenery,
  sensesIn,
  SPELL_BUFFS,
  stopsSound,
  type Viewer,
  type Wall,
} from "../src/index";

const across = (more: Partial<Wall> = {}): Wall => ({
  from: { x: 3, y: 0 },
  to: { x: 3, y: 3 },
  ...more,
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
const at = (x: number, y: number, elevation = 0) =>
  ({ position: { x, y, elevation }, size: "medium" }) as const;
const side = { columns: 1, rows: 1 };

describe("kinds of walls", () => {
  const passes = (wall: Wall) => ({
    sight: see(scenery({ walls: [wall] }), viewer(1, 1))[1] === "2222222",
    steps: routeBetween(scenery({ walls: [wall] }), side, { x: 1, y: 1 }, { x: 5, y: 1 }) !== undefined,
    sound: !stopsSound(wall),
  });

  it("let some things through and stop others", () => {
    expect(passes(across())).toEqual({ sight: false, steps: false, sound: false });
    expect(passes(across({ kind: "window" }))).toEqual({ sight: true, steps: false, sound: false });
    expect(passes(across({ kind: "curtain" }))).toEqual({ sight: false, steps: true, sound: true });
    expect(passes(across({ kind: "barrier" }))).toEqual({ sight: true, steps: false, sound: true });
  });

  it("open like any other when they are doors", () => {
    expect(passes(across({ kind: "window", door: "open" }))).toEqual({
      sight: true,
      steps: true,
      sound: true,
    });
    expect(passes(across({ door: "closed", locked: true })).steps).toBe(false);
  });
});

describe("special senses", () => {
  const dark = (more: Partial<Scenery> = {}) => scenery({ light: "dark", ...more });
  const night: Lamp = { position: { x: 3, y: 0 }, size: "large", bright: 0, dim: 5, darkness: true };

  it("are read from how the manual writes them", () => {
    expect(sensesIn("visión ciega 30 pies, sentir vibraciones 60 pies")).toEqual({
      blindsight: 30,
      tremorsense: 60,
    });
    expect(sensesIn("truesight 120 ft.")).toEqual({ truesight: 120 });
    expect(sensesIn("visión en la oscuridad 120 pies (no afectada por la oscuridad mágica)")).toEqual({
      darkvision: 120,
      devilsight: true,
    });
    expect(sensesIn("ver lo invisible 60 pies")).toEqual({ seesInvisible: 60 });
    expect(sensesIn("ver lo invisible")).toEqual({ seesInvisible: 1000 });
    expect(sensesIn("olfato agudo")).toEqual({});
  });

  it("see clearly as far as they reach, and never through walls", () => {
    expect(see(dark(), viewer(1, 1, { truesight: 10 }))[1]).toBe("2222000");
    expect(see(dark(), viewer(1, 1, { blindsight: 10, blind: true }))[1]).toBe("2222000");
    expect(see(dark({ walls: [across()] }), viewer(1, 1, { truesight: 30 }))[1]).toBe("2220000");
  });

  it("are what it takes to see inside of magical darkness", () => {
    const covered = scenery({ lamps: [night] });
    expect(see(covered, viewer(0, 1))[1]).toBe("2200002");
    expect(see(covered, viewer(0, 1, { darkvision: 60 }))[1]).toBe("2200002");
    expect(see(covered, viewer(0, 1, { darkvision: 60, devilsight: true }))[1]).toBe("2211112");
    expect(see(covered, viewer(0, 1, { truesight: 60 }))[1]).toBe("2222222");
    // Whoever is inside still perceives their own space.
    expect(see(covered, viewer(3, 1))[1]).toBe("2201002");
  });
});

describe("the senses of a sheet", () => {
  it("are those of the body and those that a spell gives", () => {
    const npc = NpcSchema.parse({ id: "ooze", name: "Ooze", ac: 8, maxHp: 9, darkvision: 30, senses: "visión ciega 60 pies" });
    const [seeing] = [SPELL_BUFFS["true-seeing"]];
    const sheet = deriveNpc({
      ...npc,
      activeEffects: [{ id: "a", name: "A", ...(seeing ?? { effects: [] }) }],
    });
    expect(sheet.darkvision).toBe(30);
    expect(sheet.senses).toEqual({ blindsight: 60, truesight: 120 });
  });
});

describe("lamps", () => {
  it("can shine to one side only", () => {
    const lamp: Lamp = { position: { x: 3, y: 1 }, size: "medium", bright: 10, dim: 0 };
    const lit = (more: Partial<Lamp>) =>
      see(scenery({ rows: 5, light: "dark", lamps: [{ ...lamp, position: { x: 3, y: 2 }, ...more }] }), viewer(0, 0));
    expect(lit({}).filter((row) => row.includes("2"))).toHaveLength(5);
    // At 0 degrees it looks south.
    expect(lit({ angle: 90, facing: 0 })).toEqual([
      "1000000",
      "0000000",
      "0002000",
      "0022200",
      "0222220",
    ]);
    expect(lit({ angle: 90, facing: 270 })[2]).toBe("0002220");
  });
});

describe("grids", () => {
  const hex: Grid = { shape: "hex", size: 5, unit: "ft" };
  const free: Grid = { shape: "none", size: 5, unit: "ft" };

  it("of hexagons count the ones that somebody crosses", () => {
    // Odd rows are half a hexagon to the right.
    expect(distanceBetween(at(2, 2), at(1, 1), hex)).toBe(5);
    expect(distanceBetween(at(2, 2), at(3, 1), hex)).toBe(10);
    expect(distanceBetween(at(0, 0), at(0, 4), hex)).toBe(20);
    expect(distanceBetween(at(0, 0), at(3, 4), hex)).toBe(25);
    expect(pathLength([at(0, 0).position, at(3, 4).position, at(3, 0).position], hex)).toBe(45);
  });

  it("without squares measure in a straight line", () => {
    expect(distanceBetween(at(0, 0), at(3, 4), free)).toBe(25);
    expect(pathLength([at(0, 0).position, at(1.5, 2).position], free)).toBe(13);
    expect(distanceBetween(at(0, 0), at(0.4, 0), free)).toBe(0);
  });

  it("can be worth another distance", () => {
    const wide: Grid = { shape: "square", size: 10, unit: "ft" };
    expect(distanceBetween(at(0, 0), at(3, 1), wide)).toBe(30);
    expect(distanceBetween(at(0, 0), at(0, 0, 20), wide)).toBe(20);
    expect(pathLength([at(0, 0).position, at(2, 0).position], { ...wide, unit: "mi" })).toBe(105_600);
    expect(see(scenery({ light: "dark", grid: wide }), viewer(0, 1, { darkvision: 30 }))[1]).toBe("1111000");
    const ball = { shape: "sphere", origin: { x: 0.5, y: 0.5 }, size: 20 } as const;
    expect(reaches(ball, at(2, 0), undefined, wide)).toBe(true);
    expect(reaches(ball, at(3, 0), undefined, wide)).toBe(false);
  });

  it("of hexagons are seen and covered from the middle of each one", () => {
    const wall: Wall = { from: { x: 2, y: 1 }, to: { x: 2, y: 2 } };
    const line = scenery({ rows: 3, walls: [wall], grid: hex });
    // The wall goes through the middle of the second hexagon of the odd row, and not beside it.
    expect(see(line, viewer(0, 1))[1]?.slice(0, 3)).toBe("220");
    const ball = { shape: "sphere", origin: { x: 1, y: 1.5 }, size: 4 } as const;
    expect(reaches(ball, at(0, 1), undefined, hex)).toBe(true);
    expect(reaches(ball, at(1, 1), undefined, hex)).toBe(false);
  });
});
