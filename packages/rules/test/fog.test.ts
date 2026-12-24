import { describe, expect, it } from "vitest";
import { createLineOfSight, createWatch, FOG_PRESETS, FogStyleSchema, fogStyleOf } from "../src/index";

const eye = { position: { x: 0, y: 0 }, size: "medium" as const, darkvision: 0, blind: false };

describe("fog style", () => {
  it("fills in what is missing, and rejects what cannot be drawn", () => {
    expect(FogStyleSchema.parse({ color: "#ff0000" })).toMatchObject({
      color: "#ff0000",
      clouds: FOG_PRESETS.dark.clouds,
    });
    expect(FogStyleSchema.safeParse({ color: "red" }).success).toBe(false);
    expect(FogStyleSchema.safeParse({ clouds: 101 }).success).toBe(false);
  });

  it("gives scenes saved before it the look of their kind of fog", () => {
    expect(fogStyleOf({})).toEqual(FOG_PRESETS.dark);
    expect(fogStyleOf({ autoVision: true })).toEqual(FOG_PRESETS.light);
    expect(fogStyleOf({ autoVision: true, fogStyle: FOG_PRESETS.white })).toBe(FOG_PRESETS.white);
  });
});

describe("edges of the sight", () => {
  const scene = {
    columns: 6,
    rows: 6,
    walls: [{ from: { x: 2, y: 0 }, to: { x: 2, y: 2 } }],
    light: "bright" as const,
    lamps: [],
  };

  it("tells which part of a square is in the shadow of a wall", () => {
    const { sight, edges } = createWatch(scene, createLineOfSight(scene))([eye]);
    expect(edges.length).toBeGreaterThan(0);
    for (const [square, parts] of edges) {
      // Only squares that are seen, and never whole or empty.
      expect(sight[Math.floor(square / 6)]?.[square % 6]).not.toBe("0");
      expect(parts).toBeGreaterThan(0);
      expect(parts).toBeLessThan(0xffff);
    }
    // The shadow leaves the lower end of the wall along the diagonal: below it everything is seen.
    const crossed = new Set(edges.map(([square]) => square));
    expect(crossed.has(5 * 6)).toBe(false);
    expect(crossed.has(3 * 6 + 2) || crossed.has(2 * 6 + 2)).toBe(true);
  });

  it("has no edges without walls, and adds up what several viewers see", () => {
    const open = { ...scene, walls: [] };
    expect(createWatch(open)([eye]).edges).toEqual([]);
    const other = { ...eye, position: { x: 5, y: 0 } };
    expect(createWatch(scene)([eye, other]).edges.length).toBeLessThan(
      createWatch(scene)([eye]).edges.length,
    );
  });
});
