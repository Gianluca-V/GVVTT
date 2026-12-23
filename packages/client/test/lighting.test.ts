import { describe, expect, it } from "vitest";
import { FINENESS, FLAME, glowsOf, lightingOf } from "../src/map/lighting";
import type { SeenToken } from "../src/table/model";

const scene = { columns: 10, rows: 1 };
const lamp = (x: number, glow: SeenToken["glow"]) =>
  ({ position: { x, y: 0, elevation: 0 }, size: "medium", glow }) as unknown as SeenToken;
/** Red, green, blue and opacity in the middle of a square of the first row. */
const at = (picture: Uint8ClampedArray | undefined, x: number) => {
  const start = (Math.floor(FINENESS / 2) * scene.columns * FINENESS + (x + 0.5) * FINENESS) * 4;
  return [...(picture?.slice(start, start + 4) ?? [])] as [number, number, number, number];
};

describe("the light over the map", () => {
  it("adds nothing to a bright scene without lamps", () => {
    expect(lightingOf(scene, [])).toBeUndefined();
    expect(lightingOf(scene, [], { light: "bright" })).toBeUndefined();
  });

  it("takes the color of each lamp and fades with the distance", () => {
    const glows = glowsOf([lamp(0, { bright: 20, dim: 20, color: "#0000ff" })]);
    const picture = lightingOf(scene, glows);
    const [near, far] = [at(picture, 0), at(picture, 2)];
    expect(near[2]).toBeGreaterThan(200);
    expect(near[0]).toBeLessThan(20);
    expect(near[3]).toBeGreaterThan(far[3]);
    expect(at(picture, 9)[3]).toBe(0);
  });

  it("covers with night what no lamp reaches, behind a wall too", () => {
    const glows = glowsOf([lamp(0, { bright: 40, dim: 0 })]);
    const picture = lightingOf(scene, glows, { light: "dark", lit: ["2222200000"] });
    const [lit, wall] = [at(picture, 3), at(picture, 5)];
    expect(lit[0]).toBeGreaterThan(wall[0]);
    expect(wall[0]).toBeLessThan(30);
    expect(wall[3]).toBeGreaterThan(100);
  });

  it("shows light whose lamp cannot be seen", () => {
    const [red, , blue, opacity] = at(lightingOf(scene, [], { light: "dark", lit: ["0022200000"] }), 3);
    expect(red).toBeGreaterThan(blue);
    expect(opacity).toBeGreaterThan(0);
    expect(opacity).toBeLessThan(at(lightingOf(scene, [], { light: "dark" }), 3)[3]);
  });

  it("gives the color of a flame to a lamp without one", () => {
    expect(glowsOf([lamp(0, { bright: 5, dim: 5 })])[0]?.color).toEqual([
      Number.parseInt(FLAME.slice(1, 3), 16),
      Number.parseInt(FLAME.slice(3, 5), 16),
      Number.parseInt(FLAME.slice(5, 7), 16),
    ]);
    expect(glowsOf([lamp(0, { bright: 0, dim: 0 }), lamp(1, undefined)])).toEqual([]);
  });
});
