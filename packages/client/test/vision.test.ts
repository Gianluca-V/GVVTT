import { describe, expect, it } from "vitest";
import { shadesOf } from "../src/map/fog";
import { nearestWall, stretchesOf } from "../src/map/walls";

const scene = { columns: 4, rows: 1, fog: true, autoVision: true, revealed: ["1000"] };

describe("shades of the map", () => {
  it("covers nothing without fog", () => {
    expect(shadesOf({ ...scene, fog: false }, undefined)).toBeUndefined();
  });

  it("shows what the GM revealed when the fog is manual", () => {
    expect([...(shadesOf({ ...scene, autoVision: false }, undefined) ?? [])]).toEqual([3, 0, 0, 0]);
    // Scenes saved before automatic vision do not have the field.
    const { autoVision: _, ...old } = scene;
    expect([...(shadesOf(old, undefined) ?? [])]).toEqual([3, 0, 0, 0]);
  });

  it("tells apart covered, remembered, dim and clear squares", () => {
    const vision = { id: "cave", explored: ["0111"], sight: ["0012"] };
    expect([...(shadesOf(scene, vision) ?? [])]).toEqual([0, 1, 2, 3]);
  });

  it("covers everything until it knows what is in sight", () => {
    expect([...(shadesOf(scene, undefined) ?? [])]).toEqual([0, 0, 0, 0]);
  });
});

describe("drawing walls", () => {
  const [a, b] = [
    { x: 1, y: 1 },
    { x: 4, y: 3 },
  ];

  it("turns a stroke into walls, a door or a room", () => {
    expect(stretchesOf("wall", a, b)).toEqual([{ from: a, to: b }]);
    expect(stretchesOf("door", a, b)).toEqual([{ from: a, to: b, door: "closed" }]);
    expect(stretchesOf("room", a, b)).toEqual([
      { from: { x: 1, y: 1 }, to: { x: 4, y: 1 } },
      { from: { x: 4, y: 1 }, to: { x: 4, y: 3 } },
      { from: { x: 4, y: 3 }, to: { x: 1, y: 3 } },
      { from: { x: 1, y: 3 }, to: { x: 1, y: 1 } },
    ]);
  });

  it("draws nothing without moving, and one wall for a flat room", () => {
    expect(stretchesOf("wall", a, a)).toEqual([]);
    expect(stretchesOf("room", a, a)).toEqual([]);
    expect(stretchesOf("room", a, { x: 4, y: 1 })).toEqual([{ from: a, to: { x: 4, y: 1 } }]);
  });

  it("finds the closest wall within reach", () => {
    const walls = [
      { from: { x: 0, y: 0 }, to: { x: 4, y: 0 } },
      { from: { x: 2, y: 0 }, to: { x: 2, y: 4 }, door: "open" as const },
    ];
    expect(nearestWall(walls, { x: 1.9, y: 2 }, 0.3)).toBe(walls[1]);
    expect(nearestWall(walls, { x: 1, y: 0.2 }, 0.3)).toBe(walls[0]);
    expect(nearestWall(walls, { x: 1, y: 2 }, 0.3)).toBeUndefined();
    // Beyond the end of a wall, the distance is to its end.
    expect(nearestWall(walls, { x: 4.5, y: 0 }, 0.3)).toBeUndefined();
  });
});
