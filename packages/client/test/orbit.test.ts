import { describe, expect, it } from "vitest";
import { boundsAfterTurn, placeModel } from "../src/map/model3d";
import { groundAt, type Orbit, pan, quarter, seen, turn, whole, zoom } from "../src/map/orbit";

const BOX = { width: 900, height: 600 };
const SCENE = { columns: 24, rows: 16 };
const ORBIT: Orbit = { x: 12, y: 8, distance: 20, turn: 0.6, tilt: 0.9 };

describe("3D camera", () => {
  it("finds the place under a point of the screen, at any height", () => {
    for (const place of [
      { x: 3, y: 4, z: 0 },
      { x: 15.5, y: 9.25, z: 2 },
      { x: 10, y: 12, z: -1 },
    ]) {
      const at = groundAt(ORBIT, BOX, seen(ORBIT, BOX, place), place.z);
      expect(at?.x).toBeCloseTo(place.x);
      expect(at?.y).toBeCloseTo(place.y);
    }
  });

  it("shows north up, east to the right and heights upwards before it is turned", () => {
    const front = { ...ORBIT, turn: 0 };
    const middle = seen(front, BOX, { x: 12, y: 8, z: 0 });
    expect([middle.x, middle.y].map(Math.round)).toEqual([450, 300]);
    expect(seen(front, BOX, { x: 13, y: 8, z: 0 }).x).toBeGreaterThan(450);
    expect(seen(front, BOX, { x: 12, y: 7, z: 0 }).y).toBeLessThan(300);
    expect(seen(front, BOX, { x: 12, y: 8, z: 1 }).y).toBeLessThan(300);
    expect(seen(front, BOX, { x: 12, y: 9, z: 0 }).square).toBeGreaterThan(middle.square);
  });

  it("finds nothing above the horizon", () => {
    expect(groundAt({ ...ORBIT, tilt: 0.1 }, BOX, { x: 450, y: 0 }, 0)).toBeUndefined();
  });

  it("keeps the same place under the finger while it moves and zooms", () => {
    const from = { x: 500, y: 350 };
    const place = { ...groundAt(ORBIT, BOX, from, 0)!, z: 0 };
    const moved = seen(pan(ORBIT, BOX, SCENE, from, { x: 440, y: 390 }), BOX, place);
    expect(moved.x).toBeCloseTo(440);
    expect(moved.y).toBeCloseTo(390);
    const closer = seen(zoom(ORBIT, BOX, SCENE, from, 1.5), BOX, place);
    expect(closer.x).toBeCloseTo(500);
    expect(closer.y).toBeCloseTo(350);
    expect(closer.square).toBeGreaterThan(seen(ORBIT, BOX, place).square);
  });

  it("never loses the scene nor goes under the table", () => {
    const lost = pan(ORBIT, BOX, SCENE, { x: 450, y: 300 }, { x: 450, y: 90_000 });
    expect(lost.y).toBeGreaterThanOrEqual(0);
    expect(turn(ORBIT, 0, -9).tilt).toBeGreaterThan(0.3);
    expect(turn(ORBIT, 0, 9).tilt).toBeLessThanOrEqual(Math.PI / 2);
  });

  it("shows the whole scene", () => {
    for (const box of [BOX, { width: 390, height: 330 }]) {
      const view = whole(SCENE, box);
      for (const [x, y] of [[0, 0], [24, 0], [0, 16], [24, 16]] as const) {
        const corner = seen(view, box, { x, y, z: 0 });
        expect(corner.x).toBeGreaterThanOrEqual(0);
        expect(corner.x).toBeLessThanOrEqual(box.width);
        expect(corner.y).toBeGreaterThanOrEqual(0);
        expect(corner.y).toBeLessThanOrEqual(box.height);
      }
    }
  });

  it("moves tokens towards the side of the screen that the arrow points to", () => {
    expect(quarter({ ...ORBIT, turn: 0 }, 1, 0)).toEqual([1, 0]);
    // Seen from the east, the right of the screen is the north.
    expect(quarter({ ...ORBIT, turn: Math.PI / 2 }, 1, 0)).toEqual([0, -1]);
    expect(quarter({ ...ORBIT, turn: Math.PI }, 0, -1)).toEqual([0, 1]);
  });
});

describe("3D model on the grid", () => {
  // Twelve units wide, six deep and two high, away from its origin.
  const bounds = { min: { x: -2, y: 1, z: -1 }, max: { x: 10, y: 7, z: 1 } };

  it("covers the columns and rests on the floor", () => {
    expect(placeModel(bounds, 0, 24)).toEqual({
      scale: 2,
      rotation: 0,
      offset: { x: 4, y: -2, z: 2 },
      rows: 12,
    });
  });

  it("also covers them after a turn", () => {
    const { scale, offset, rows } = placeModel(bounds, 90, 24);
    expect([scale, rows]).toEqual([4, 48]);
    const turned = boundsAfterTurn(bounds, 90);
    expect(turned.min.x * scale + offset.x).toBeCloseTo(0);
    expect(turned.max.x * scale + offset.x).toBeCloseTo(24);
    expect(turned.min.y * scale + offset.y).toBeCloseTo(0);
  });
});
