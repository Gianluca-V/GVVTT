import { PROPS } from "@gvvtt/rules/workshop";
import { describe, expect, it } from "vitest";
import { arrange, cornersOf, Furniture, groundUnder, standingAt } from "../src/map/furnish";
import { hullOf } from "../src/map/PropMarks";
import { turnCommand } from "../src/prep/place";
import type { SeenToken } from "../src/table/model";

let count = 0;
function prop(model: string, x: number, y: number, more: Partial<SeenToken> = {}): SeenToken {
  const { size, color, name, fixed } = PROPS.find(({ id }) => id === model) ?? PROPS[0]!;
  return {
    id: `${model}-${++count}`,
    sceneId: "cave",
    position: { x, y, elevation: 0 },
    hidden: false,
    conditions: [],
    ...{ model, name, size, color },
    ...(fixed ? { fixed } : {}),
    ...more,
  };
}
const standingOf = (model: string, tokens: SeenToken[]) => {
  const found = arrange(tokens).find(({ token }) => token.model === model);
  if (!found) throw new Error(`${model} does not stand anywhere`);
  return found;
};

describe("the models on the map", () => {
  it("stands each one in the middle of its squares, at its height", () => {
    const table = prop("table", 3, 4, { position: { x: 3, y: 4, elevation: 10 }, rotation: 90 });
    expect(standingOf("table", [table])).toMatchObject({ x: 4, y: 5, z: 2, scale: 1 });
  });

  it("leaves out what has no model, or one that nobody knows", () => {
    const { model: _, ...plain } = prop("table", 0, 0);
    expect(arrange([plain, prop("table", 0, 0, { model: "goblin" })])).toEqual([]);
  });

  it("puts a candle on the table, and moves it when its square goes past the edge", () => {
    const table = prop("table", 0, 0);
    for (const rotation of [0, 90]) {
      const { x, y, z, on } = standingOf("candle", [prop("candle", 0, 0), { ...table, rotation }]);
      expect(z).toBeCloseTo(0.48);
      expect(on?.token.id).toBe(table.id);
      // The table measures a square and a half by one, in the middle of its four squares.
      expect(rotation ? x : y).toBeGreaterThan(0.6);
      expect(rotation ? y : x).toBeCloseTo(0.5, 0);
    }
  });

  it("leaves on the ground what does not go on a table, and what is not near it", () => {
    expect(standingOf("chair", [prop("table", 0, 0), prop("chair", 0, 0)]).z).toBe(0);
    expect(standingOf("torch", [prop("table", 0, 0), prop("torch", 0, 0)]).z).toBe(0);
    expect(standingOf("candle", [prop("table-long", 0, 0), prop("candle", 0, 0)]).z).toBe(0);
    const above = prop("candle", 0, 0, { position: { x: 0, y: 0, elevation: 20 } });
    expect(standingOf("candle", [prop("table", 0, 0), above]).z).toBe(4);
  });

  it("stacks floors, rugs and furniture whatever the order in which they came", () => {
    const tokens = [prop("candle", 1, 1), prop("table", 1, 1), prop("rug", 1, 1), prop("floor-wood", 0, 0)];
    const heights = ["floor-wood", "rug", "table", "candle"].map((id) => standingOf(id, tokens).z);
    expect(heights[0]).toBe(0);
    expect(heights).toEqual(heights.toSorted((a, b) => a - b));
    expect(new Set(heights).size).toBe(4);
  });

  it("tells how high the floor of a creature is", () => {
    const place = arrange([prop("stage", 0, 0), prop("table", 6, 0)]);
    expect(groundUnder(place, { x: 1.5, y: 1.5, elevation: 0 })).toBeCloseTo(0.3);
    expect(groundUnder(place, { x: 7, y: 1, elevation: 0 })).toBe(0);
    expect(groundUnder(place, { x: 1.5, y: 1.5, elevation: 5 })).toBe(1);
  });

  it("grows with its token", () => {
    const [chair] = arrange([prop("chair", 0, 0, { size: "large" })]);
    expect(chair).toMatchObject({ scale: 2, x: 1, y: 1 });
  });

  it("turns clockwise as seen from above, so its front goes from the south to the west", () => {
    const [arrow] = arrange([prop("chair", 0, 0, { rotation: 90 })]);
    const front = standingAt(arrow!, [0, 0, 1]);
    expect(front.x).toBeCloseTo(-0.5);
    expect(front.y).toBeCloseTo(0.5);
    const corners = cornersOf(arrow!);
    expect(corners).toHaveLength(8);
    expect(hullOf(corners.slice(0, 4))).toHaveLength(4);
  });

  it("draws those that are the same at once, and again only when something changes", () => {
    const furniture = new Furniture();
    const trees = [prop("tree", 0, 0), prop("tree", 4, 0), prop("tree", 8, 0, { hidden: true })];
    expect(furniture.put(arrange(trees))).toBe(true);
    // Its wood and its leaves, for those that everybody sees and for the hidden one.
    expect(furniture.children).toHaveLength(4);
    expect(furniture.put(arrange(trees.map((tree) => ({ ...tree, name: "Roble" }))))).toBe(false);
    expect(furniture.put(arrange(trees.slice(1)))).toBe(true);
    furniture.dispose();
  });

  it("leaves everything where it is while only creatures walk", () => {
    const [table, candle] = [prop("table", 0, 0), prop("candle", 0, 0)];
    const wolf = (x: number) => ({ ...prop("creature-wolf", x, 5), id: "wolf" });
    const flat = arrange([table, candle, wolf(1)], false);
    expect(arrange([table, candle, wolf(2)], false)).toBe(flat);
    const solid = arrange([table, candle, wolf(3)]);
    expect(solid.filter(({ isFigure }) => !isFigure)).toEqual(flat);
    expect(solid.find(({ isFigure }) => isFigure)?.x).toBe(3.5);
    // The candle falls with its table.
    const moved = arrange([{ ...table, position: { x: 6, y: 0, elevation: 0 } }, candle], false);
    expect(moved).not.toBe(flat);
    expect(moved.find(({ token }) => token === candle)?.z).toBeLessThan(
      flat.find(({ token }) => token === candle)?.z ?? 0,
    );
  });

  it("tells where the shadows change: where something was and where it is", () => {
    const furniture = new Furniture();
    const [still, tree] = [prop("tree", 0, 0), prop("tree", 4, 0)];
    furniture.put(arrange([still, tree]));
    const meshes = [...furniture.children];
    expect(furniture.put(arrange([still, { ...tree, position: { x: 7, y: 2, elevation: 0 } }]))).toBe(true);
    expect(furniture.children).toEqual(meshes);
    const half = (furniture.touched[0]?.x ?? 0) - 4;
    expect(furniture.touched.map(({ x, y }) => [x - half, y - half])).toEqual([[4, 0], [7, 2]]);
    furniture.put(arrange([still, { ...tree, hidden: true }]));
    // What only the GM sees has no shadow.
    furniture.put(arrange([still, { ...tree, hidden: true, position: { x: 1, y: 1, elevation: 0 } }]));
    expect(furniture.touched).toEqual([]);
    furniture.dispose();
  });
});

describe("turning a model", () => {
  it("goes in steps that fit what it is", () => {
    const patchOf = (token: SeenToken) => (turnCommand(token) as { patch: unknown }).patch;
    expect(patchOf(prop("chair", 0, 0))).toEqual({ rotation: 45 });
    expect(patchOf(prop("chair", 0, 0, { rotation: 315 }))).toEqual({ rotation: 0 });
    expect(patchOf(prop("wall-stone", 0, 0, { rotation: 90 }))).toEqual({ rotation: 180 });
  });
});
