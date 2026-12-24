import { describe, expect, it } from "vitest";
import { lightingOf, litAround } from "../src/map/lighting";
import { squaresBetween } from "../src/map/ruler";
import {
  drawnOn,
  gridPath,
  isUnder,
  nextLock,
  type SeenLayer,
  shiftRows,
  shortened,
} from "../src/map/places";
import { readUvtt } from "../src/prep/uvtt";
import type { SeenToken } from "../src/table/model";

const HEX = { shape: "hex", size: 5, unit: "ft" } as const;
const token = (x: number, y: number, more: Partial<SeenToken> = {}): SeenToken => ({
  id: "t",
  sceneId: "cave",
  name: "T",
  size: "medium",
  position: { x, y, elevation: 0 },
  color: "#ffffff",
  hidden: false,
  conditions: [],
  ...more,
});

describe("where things are drawn", () => {
  it("is where they are on squares of five feet", () => {
    const one = token(1, 1);
    expect(drawnOn(undefined, one)).toBe(one);
  });

  it("is half a hexagon to the right in odd rows", () => {
    expect(drawnOn(HEX, token(2, 3)).position.x).toBe(2.5);
    expect(drawnOn(HEX, token(2, 4)).position.x).toBe(2);
  });

  it("gets smaller when each square measures more, without changing what it says", () => {
    const glow = { bright: 20, dim: 20 };
    const tall = token(0, 0, { position: { x: 0, y: 0, elevation: 20 }, glow });
    const wide = { shape: "square", size: 10, unit: "ft" } as const;
    const drawn = drawnOn(wide, tall);
    expect(drawn.position.elevation).toBe(10);
    expect(drawn.glow).toEqual({ bright: 10, dim: 10 });
    expect(drawn.feetUp).toBe(20);
    expect(drawnOn(wide, tall)).toBe(drawn);
  });

  it("moves what is painted by rows together with the hexagons", () => {
    // Two rows of two squares, with two points for each side of a square.
    const points = Uint8Array.from([1, 1, 2, 2, 1, 1, 2, 2, 3, 3, 4, 4, 3, 3, 4, 4]);
    expect([...shiftRows(points, 4, 2, HEX)]).toEqual([
      1, 1, 2, 2, 1, 1, 2, 2, 3, 3, 3, 4, 3, 3, 3, 4,
    ]);
    expect(shiftRows(points, 4, 2, undefined)).toBe(points);
  });

  it("draws the lines of squares, of hexagons or none", () => {
    expect(gridPath("none")).toBeUndefined();
    expect(gridPath("hex")?.rows).toBe(2);
    expect(gridPath("square")?.rows).toBe(1);
  });
});

describe("roofs", () => {
  const layer = { id: "r", sceneId: "cave", assetId: "a", x: 2, y: 2, width: 4, height: 2 } as SeenLayer;

  it("know who is under them, also when they are turned", () => {
    expect(isUnder(layer, token(2, 2))).toBe(true);
    expect(isUnder(layer, token(3, 4))).toBe(false);
    expect(isUnder({ ...layer, rotation: 90 }, token(3, 4))).toBe(true);
    expect(isUnder({ ...layer, rotation: 90 }, token(2, 2))).toBe(false);
  });
});

describe("drawing by hand", () => {
  it("leaves out the points that say nothing", () => {
    const line = [0, 0.01, 0.5, 1, 1.5].map((x) => ({ x, y: 0 }));
    expect(shortened([...line, { x: 1.5, y: 1 }])).toEqual([
      { x: 0, y: 0 },
      { x: 1.5, y: 0 },
      { x: 1.5, y: 1 },
    ]);
  });
});

describe("doors", () => {
  it("go from open to everybody, to locked, to secret", () => {
    const door = { from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, door: "closed" } as const;
    const locked = nextLock(door);
    expect(locked).toEqual({ ...door, locked: true });
    const secret = nextLock(locked);
    expect(secret).toEqual({ ...door, secret: true });
    expect(nextLock(secret)).toEqual(door);
  });
});

describe("measuring", () => {
  it("counts hexagons, and in a straight line without squares", () => {
    const at = { x: 0.5, y: 0.5 };
    expect(squaresBetween(HEX, at, { x: 2.5, y: 4.5 })).toBe(20);
    const free = { shape: "none", size: 5, unit: "ft" } as const;
    expect(squaresBetween(free, at, { x: 3.5, y: 4.5 })).toBe(25);
    expect(squaresBetween(undefined, at, { x: 3.5, y: 4.5 })).toBe(20);
  });
});

describe("lamps", () => {
  const scene = { columns: 9, rows: 9 };
  const lamp = { x: 4.5, y: 4.5, body: 0.5, bright: 3, dim: 0, color: [255, 160, 70] as const };
  const opacityAt = (picture: Uint8ClampedArray | undefined, x: number, y: number) =>
    picture?.[(Math.floor((y + 0.5) * 4) * 9 * 4 + Math.floor((x + 0.5) * 4)) * 4 + 3] ?? 0;

  it("with a beam only color what is in front of them", () => {
    const picture = lightingOf(scene, [{ ...lamp, angle: 60, facing: 0 }]);
    expect(opacityAt(picture, 4, 5)).toBeGreaterThan(0);
    expect(opacityAt(picture, 4, 3)).toBe(0);
    const west = lightingOf(scene, [{ ...lamp, angle: 60, facing: 90 }]);
    expect(opacityAt(west, 3, 4)).toBeGreaterThan(0);
    expect(opacityAt(west, 5, 4)).toBe(0);
  });

  it("that move stop where the light does", () => {
    const lit = ["11100", "11100", "11100"];
    const around = litAround({ x: 1.5, y: 1.5 }, 10, lit);
    const [xs, ys] = [around.map(({ x }) => x), around.map(({ y }) => y)];
    expect(Math.max(...xs)).toBeLessThanOrEqual(3);
    expect(Math.max(...xs)).toBeGreaterThan(2.5);
    expect(Math.max(...ys)).toBeLessThanOrEqual(3);
    // Without walls that matter, as far as it reaches.
    expect(Math.max(...litAround({ x: 1.5, y: 1.5 }, 10, undefined).map(({ x }) => x))).toBe(11.5);
  });

  it("of darkness cover by day what they reach", () => {
    const picture = lightingOf(scene, [{ ...lamp, isDark: true }]);
    expect(opacityAt(picture, 4, 4)).toBeGreaterThan(150);
    expect(opacityAt(picture, 0, 0)).toBe(0);
  });
});

describe("a map of the Universal VTT format", () => {
  const file = {
    format: 0.3,
    resolution: { map_origin: { x: 1, y: 0 }, map_size: { x: 10, y: 8 }, pixels_per_grid: 70 },
    line_of_sight: [
      [
        { x: 1, y: 0 },
        { x: 4, y: 0 },
        { x: 4, y: 3.333333 },
        { x: 4, y: 3.333333 },
      ],
    ],
    portals: [{ position: { x: 5, y: 2 }, bounds: [{ x: 5, y: 2 }, { x: 6, y: 2 }], closed: true }],
    lights: [{ position: { x: 3.5, y: 2.5 }, range: 4, intensity: 1, color: "ffeccd8b" }],
    environment: { baked_lighting: false, ambient_light: "ff101018" },
    image: "iVBORw0KGgo=",
  };

  it("gives a scene with its walls, doors and lamps", () => {
    const map = readUvtt(JSON.stringify(file), "Cripta");
    expect(map?.scene).toMatchObject({
      name: "Cripta",
      columns: 10,
      rows: 8,
      fog: true,
      autoVision: true,
      light: "dark",
      walls: [
        { from: { x: 0, y: 0 }, to: { x: 3, y: 0 } },
        { from: { x: 3, y: 0 }, to: { x: 3, y: 3.33 } },
        { from: { x: 4, y: 2 }, to: { x: 5, y: 2 }, door: "closed" },
      ],
    });
    expect(map?.lamps).toEqual([
      { position: { x: 2, y: 2 }, light: { bright: 10, dim: 10, color: "#eccd8b" } },
    ]);
    expect(map?.image?.type).toBe("image/png");
  });

  it("is nothing when the file is something else", () => {
    expect(readUvtt("hola", "x")).toBeUndefined();
    expect(readUvtt('{"a":1}', "x")).toBeUndefined();
  });
});
