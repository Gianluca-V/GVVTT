import { describe, expect, it } from "vitest";
import { FOG_PRESETS, WHOLE } from "@gvvtt/rules";
import { coverOf, DETAIL, shadesOf } from "../src/map/fog";
import { kindOfFog } from "../src/editors/fogKind";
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
    const vision = { light: "bright" as const, id: "cave", explored: ["0111"], sight: ["0012"], edges: [] };
    expect([...(shadesOf(scene, vision) ?? [])]).toEqual([0, 1, 2, 3]);
  });

  it("covers everything until it knows what is in sight", () => {
    expect([...(shadesOf(scene, undefined) ?? [])]).toEqual([0, 0, 0, 0]);
  });
});

describe("cover of the map", () => {
  const style = { ...FOG_PRESETS.dark, softness: 0 };
  const at = (cover: Uint8Array, columns: number, x: number, y: number) =>
    cover[y * columns * DETAIL + x];

  it("is whole over covered squares and fades only outwards", () => {
    const cover = coverOf({ columns: 4, rows: 1 }, new Uint8Array([0, 0, 3, 3]), undefined, style);
    expect(cover).toHaveLength(4 * DETAIL * DETAIL);
    for (let x = 0; x < 2 * DETAIL; x++) expect(at(cover, 4, x, 0)).toBe(255);
    // The next point is whole too, so that mixing both never uncovers the edge.
    expect(at(cover, 4, 2 * DETAIL, 0)).toBe(255);
    const soft = coverOf({ columns: 4, rows: 1 }, new Uint8Array([0, 0, 3, 3]), undefined, {
      ...style,
      softness: 50,
    });
    const faded = at(soft, 4, 2 * DETAIL + 1, 0) ?? 0;
    expect(faded).toBeGreaterThan(0);
    expect(faded).toBeLessThan(255);
    expect(at(cover, 4, 4 * DETAIL - 1, 0)).toBe(0);
  });

  it("keeps covered squares whole however soft the edge is", () => {
    const shades = new Uint8Array(9).fill(3);
    shades[4] = 0;
    const cover = coverOf({ columns: 3, rows: 3 }, shades, undefined, { ...style, softness: 100 });
    for (let y = DETAIL; y < 2 * DETAIL; y++) {
      for (let x = DETAIL; x < 2 * DETAIL; x++) expect(at(cover, 3, x, y)).toBe(255);
    }
  });

  it("shows a wall up to its far side, with no shadow over it nor on its side of the room", () => {
    const size = { columns: 3, rows: 3 };
    const shades = new Uint8Array([0, 0, 0, 0, 3, 3, 0, 3, 3]);
    const soft = { ...style, softness: 60 };
    const along = { from: { x: 1, y: 1 }, to: { x: 3, y: 1 } };
    const down = { from: { x: 1, y: 3 }, to: { x: 1, y: 1 } };
    const cover = coverOf(size, shades, undefined, soft, [along, down]);
    const points = Array.from({ length: 2 * DETAIL }, (_, part) => DETAIL + part);
    for (const part of points) {
      for (const [x, y] of [[part, DETAIL - 1], [part, DETAIL], [DETAIL - 1, part], [DETAIL, part]] as const) {
        expect(at(cover, 3, x, y)).toBe(0);
      }
      // What is farther stays covered.
      expect(at(cover, 3, part, DETAIL - 2)).toBe(255);
      expect(at(cover, 3, DETAIL - 2, part)).toBe(255);
    }
    expect(at(cover, 3, DETAIL - 1, DETAIL - 1)).toBe(0);
    // A wall that nobody sees shows nothing.
    const hidden = coverOf(size, new Uint8Array(9), undefined, soft, [along, down]);
    expect(hidden.every((value) => value === 255)).toBe(true);
  });

  it("shows the parts in shadow of a square as a remembered place", () => {
    const shades = new Uint8Array([3, 3, 3]);
    const cover = coverOf({ columns: 3, rows: 1 }, shades, [[1, WHOLE & ~1]], style);
    expect(at(cover, 3, DETAIL, 0)).toBe(Math.round(2.55 * style.memory));
    expect(at(cover, 3, 0, DETAIL - 1)).toBe(0);
  });
});

describe("kind of fog", () => {
  it("recognizes the ready-made ones, old scenes and changed ones", () => {
    expect(kindOfFog({ fog: false })).toBe("none");
    expect(kindOfFog({ fog: true })).toBe("dark");
    expect(kindOfFog({ fog: true, autoVision: true })).toBe("light");
    expect(kindOfFog({ fog: true, fogStyle: { ...FOG_PRESETS.white } })).toBe("white");
    expect(kindOfFog({ fog: true, autoVision: true, fogStyle: FOG_PRESETS.white })).toBe("custom");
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
