import { PROPS, SHELVES } from "@gvvtt/rules/workshop";
import { describe, expect, it } from "vitest";
import { areaFrom } from "../src/map/fog";
import { arrange, cornersOf, groundUnder } from "../src/map/furnish";
import { tileOf } from "../src/models";
import { tilesOf } from "../src/models/floors";
import { floorCommand, stretchCommand } from "../src/prep/place";
import { freeSquare, type SeenScene, type SeenToken } from "../src/table/model";

const scene = { id: "cave", columns: 60, rows: 60 } as SeenScene;
const propOf = (id: string) => {
  const prop = PROPS.find((each) => each.id === id);
  if (!prop) throw new Error(`There is no ${id}`);
  return prop;
};
let count = 0;
/** The token that the table keeps when somebody draws a floor. */
function drawn(id: string, x: number, y: number, width: number, height: number, more: Partial<SeenToken> = {}) {
  const command = floorCommand(scene, propOf(id), { x, y, width, height });
  if (command.type !== "entity.create") throw new Error("It creates nothing");
  return { ...command.data, id: `floor-${++count}`, conditions: [], ...more } as unknown as SeenToken;
}
const FLOORS = SHELVES.find(({ id }) => id === "floors")?.props.map(({ id }) => id) ?? [];

describe("a floor from one square to another", () => {
  it("covers exactly the squares that somebody chose", () => {
    const [floor] = arrange([drawn("floor-wood", 3, 2, 7, 5)]);
    if (!floor) throw new Error("There is no floor");
    const corners = cornersOf(floor).slice(0, 4).map(({ x, y }) => [x, y]);
    expect(corners).toEqual([[3, 2], [10, 2], [10, 7], [3, 7]]);
  });

  it.each(
    FLOORS.flatMap((id) => [[1, 1], [1, 9], [3, 2], [4, 4], [7, 5], [21, 10], [5, 30]].map(([columns = 0, rows = 0]) => [id, columns, rows] as const)),
  )("fills %s of %i by %i without gaps, nor tiles over others", (id, columns, rows) => {
    const tiles = tilesOf(id, { columns, rows });
    const boxes = tiles.map(({ x, z, wide, deep, turn }) => {
      const [across, down] = turn % 180 ? [deep, wide] : [wide, deep];
      return [x - across / 2, z - down / 2, x + across / 2, z + down / 2] as const;
    });
    const covered = boxes.reduce((sum, [left, back, right, front]) => sum + (right - left) * (front - back), 0);
    expect(covered).toBeCloseTo(columns * rows, 6);
    for (const [index, [left, back, right, front]] of boxes.entries()) {
      expect(left).toBeGreaterThanOrEqual(-columns / 2 - 1e-6);
      expect(right).toBeLessThanOrEqual(columns / 2 + 1e-6);
      expect(back).toBeGreaterThanOrEqual(-rows / 2 - 1e-6);
      expect(front).toBeLessThanOrEqual(rows / 2 + 1e-6);
      for (const other of boxes.slice(index + 1)) {
        const [wide, deep] = [Math.min(right, other[2]) - Math.max(left, other[0]), Math.min(front, other[3]) - Math.max(back, other[1])];
        expect(wide > 1e-6 && deep > 1e-6).toBe(false);
      }
    }
  });

  it.each(FLOORS)("keeps the tiles of %s inside their squares", (id) => {
    for (const [columns, rows] of [[1, 1], [2, 3], [7, 5]] as const) {
      for (const tile of tilesOf(id, { columns, rows })) {
        const { model } = tileOf(tile, propOf(id).color);
        expect(model.parts.size).toBeGreaterThan(0);
        for (const shape of model.parts.values()) {
          shape.computeBoundingBox();
          const { min, max } = shape.boundingBox!;
          for (const value of [min.x, min.y, min.z, max.x, max.y, max.z]) expect(Number.isFinite(value)).toBe(true);
          // Grass, cobbles and puddles may go a little over the edge.
          expect(Math.max(max.x, -min.x)).toBeLessThan(tile.wide / 2 + 0.25);
          expect(Math.max(max.z, -min.z)).toBeLessThan(tile.deep / 2 + 0.25);
        }
      }
    }
  });

  it("turns its boards without leaving its squares", () => {
    const [plain, turned] = [0, 90].map((rotation) => arrange([drawn("floor-wood", 0, 0, 12, 4, { rotation })])[0]);
    if (!plain?.tiles || !turned?.tiles) throw new Error("There are no tiles");
    const spanOf = (corners: ReturnType<typeof cornersOf>) => [
      Math.max(...corners.map(({ x }) => Math.round(x * 1e6) / 1e6)),
      Math.max(...corners.map(({ y }) => Math.round(y * 1e6) / 1e6)),
    ];
    expect(spanOf(cornersOf(plain))).toEqual([12, 4]);
    expect(spanOf(cornersOf(turned))).toEqual([12, 4]);
    expect(turned.tiles[0]?.key).not.toBe(plain.tiles[0]?.key);
  });

  it("sends a path along the longest side", () => {
    expect(drawn("floor-path", 0, 0, 12, 4)).toHaveProperty("rotation", 90);
    expect(drawn("floor-path", 0, 0, 4, 12)).not.toHaveProperty("rotation");
  });

  it("goes over the bigger floor that it shares some square with", () => {
    const [big, small, apart] = arrange([
      drawn("floor-stone", 8, 8, 3, 3),
      drawn("floor-grass", 0, 0, 10, 10),
      drawn("floor-dirt", 20, 0, 2, 2),
    ]);
    expect([big?.token.model, small?.token.model]).toEqual(["floor-grass", "floor-stone"]);
    expect(small?.z).toBeGreaterThan(big?.z ?? 9);
    expect(small?.tiles?.[0]?.z).toBe(small?.z);
    expect(apart?.z).toBe(big?.z);
  });

  it("holds whoever is on any of its squares", () => {
    const placed = arrange([drawn("floor-wood", 0, 0, 20, 3)]);
    expect(groundUnder(placed, { x: 19.5, y: 2.5, elevation: 0 })).toBeGreaterThan(0);
    expect(groundUnder(placed, { x: 19.5, y: 3.5, elevation: 0 })).toBe(0);
  });

  it("does not draw a floor of 200 by 200 square by square", () => {
    expect(new Set(tilesOf("floor-wood", { columns: 200, rows: 200 }).map(({ wide, deep }) => `${wide} ${deep}`)).size).toBe(1);
  });

  it("leaves its squares taken only for other floors", () => {
    const { position, size, model, area } = drawn("floor-wood", 0, 0, 10, 2);
    const taken = freeSquare(scene, [{ position, size, model, area }], { x: 8, y: 0 }, "medium");
    expect(taken.x >= 10 || taken.y >= 2).toBe(true);
  });
});

describe("stretching a floor", () => {
  const before = { x: 4, y: 4, width: 3, height: 2 };

  it("moves the corner that is grabbed, and never the one in front of it", () => {
    expect(areaFrom({ x: 4, y: 4 }, { x: 10, y: 9 }, before)).toEqual({ x: 4, y: 4, width: 6, height: 5 });
    expect(areaFrom({ x: 7, y: 6 }, { x: 1, y: 2 }, before)).toEqual({ x: 1, y: 2, width: 6, height: 4 });
    expect(areaFrom({ x: 4, y: 4 }, { x: 2, y: 9 }, before)).toEqual({ x: 2, y: 4, width: 2, height: 5 });
  });

  it("always leaves one square, on its side", () => {
    expect(areaFrom({ x: 4, y: 4 }, { x: 4, y: 4 }, before)).toEqual({ x: 4, y: 4, width: 1, height: 1 });
    expect(areaFrom({ x: 7, y: 6 }, { x: 7, y: 6 }, before)).toEqual({ x: 6, y: 5, width: 1, height: 1 });
  });

  it("changes where it is and what it covers as one change", () => {
    const token = drawn("floor-wood", 4, 4, 3, 2, { position: { x: 4, y: 4, elevation: 10 } });
    expect(stretchCommand(token, { x: 1, y: 2, width: 6, height: 4 })).toMatchObject({
      id: token.id,
      patch: { position: { x: 1, y: 2, elevation: 10 }, area: { columns: 6, rows: 4 } },
    });
  });
});
