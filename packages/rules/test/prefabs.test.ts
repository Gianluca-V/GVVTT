import { describe, expect, it } from "vitest";
import { backOf, behind, isOnAnEdge, joins, sidesOf, tokenOfProp } from "../src";
import { PREFAB_GROUPS, PREFABS, prefabArea, prefabAt, PROP_CATEGORIES, PROPS } from "../src/workshop";

const hall = PREFABS.find(({ id }) => id === "stable")!;

describe("prefabs", () => {
  it("have a name of their own, a text and a family", () => {
    expect(PREFABS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(PREFABS.map(({ id }) => id)).size).toBe(PREFABS.length);
    expect(new Set(PREFABS.map(({ name }) => name)).size).toBe(PREFABS.length);
    for (const { description, group } of PREFABS) {
      expect(description).toBeTruthy();
      expect(PREFAB_GROUPS).toContain(group);
    }
  });

  it.each(PREFABS.map((prefab) => [prefab.id, prefab] as const))("%s fits its squares, turned or not", (_, prefab) => {
    for (const turns of [0, 1, 2, 3]) {
      const { columns, rows } = prefabArea(prefab, { turns });
      const { tokens, walls } = prefabAt(prefab, "cave", { x: 5, y: 7 }, { turns });
      // One change creates it all.
      expect(tokens.length).toBeLessThanOrEqual(200);
      expect(walls.length).toBeLessThanOrEqual(100);
      for (const token of tokens) {
        const { model, position } = token;
        const sides = sidesOf(token);
        expect(position.x, model).toBeGreaterThanOrEqual(5);
        expect(position.y, model).toBeGreaterThanOrEqual(7);
        expect(position.x + sides.columns, model).toBeLessThanOrEqual(5 + columns);
        expect(position.y + sides.rows, model).toBeLessThanOrEqual(7 + rows);
      }
      for (const { x, y } of walls.flatMap(({ from, to }) => [from, to])) {
        expect(x >= 5 && x <= 5 + columns && y >= 7 && y <= 7 + rows).toBe(true);
      }
      // Each door that is drawn is the one that opens.
      const doors = tokens.filter(({ model }) => /^(door-|portcullis|bars)/.test(model));
      const openings = walls.filter(({ door }) => door);
      expect(openings).toHaveLength(doors.length);
      for (const token of doors) {
        const { from, to } = backOf(token);
        expect(openings.some((wall) => joins(wall, from, to)), token.model).toBe(true);
      }
    }
  });

  it("turn clockwise with everything that is inside", () => {
    const [plain, turned] = [0, 1].map((turns) => prefabAt(hall, "cave", { x: 0, y: 0 }, { turns }).tokens);
    const find = (tokens: typeof plain) => tokens!.find(({ model }) => model === "door-double")!;
    // In the middle of the south, and then in the middle of the west.
    expect(find(plain)).toMatchObject({ position: { x: 5, y: 6 }, rotation: 180 });
    expect(find(turned)).toMatchObject({ position: { x: 0, y: 5 }, rotation: 270 });
  });

  it("have one floor for each room, which turns with it", () => {
    const floorsOf = (turns: number) =>
      prefabAt(hall, "cave", { x: 0, y: 0 }, { turns }).tokens.filter(({ model }) => model.startsWith("floor-"));
    const { columns, rows } = hall;
    expect(floorsOf(0)).toMatchObject([{ position: { x: 0, y: 0 }, area: { columns, rows } }]);
    expect(floorsOf(1)).toMatchObject([{ position: { x: 0, y: 0 }, area: { columns: rows, rows: columns }, rotation: 90 }]);
  });

  it("can leave out the floors, for scenes that have a map", () => {
    const { tokens, walls } = prefabAt(hall, "cave", { x: 0, y: 0 }, { floors: false });
    expect(tokens.some(({ model }) => model.startsWith("floor-"))).toBe(false);
    expect(tokens.some(({ model }) => model.startsWith("wall-"))).toBe(true);
    expect(walls).not.toHaveLength(0);
  });
});

it("gives a token the model, the light and the secrets of its prop", () => {
  const of = (id: string) => tokenOfProp(PROPS.find((prop) => prop.id === id)!);
  expect(of("torch")).toMatchObject({ model: "torch", light: { bright: 20 }, hidden: false });
  expect(of("floor-wood")).toMatchObject({ model: "floor-wood", fixed: true });
  expect(of("pit-trap")).toMatchObject({ hidden: true });
  expect(of("table")).not.toHaveProperty("fixed");
});

describe("what stands between two squares", () => {
  it("are all the walls and doors, and nothing else", () => {
    for (const { id: category, props } of PROP_CATEGORIES) {
      for (const { id } of props) {
        const expected = (category === "walls" && !id.startsWith("pillar-")) || category === "doors";
        expect(isOnAnEdge(id), id).toBe(expected);
      }
    }
  });

  it("is seen from the squares behind it, whatever its turn", () => {
    const wall = { model: "wall-stone", size: "large", position: { x: 4, y: 4 } } as const;
    const from = (rotation: number) => behind({ ...wall, rotation }).map(({ x, y }) => [x, y]);
    expect(from(0)).toEqual([[4, 3], [5, 3]]);
    expect(from(90)).toEqual([[6, 4], [6, 5]]);
    expect(from(180)).toEqual([[5, 6], [4, 6]]);
    expect(from(270)).toEqual([[3, 5], [3, 4]]);
    expect(behind({ ...wall, model: "table" })).toEqual([]);
    expect(behind({ ...wall, model: "pillar-wood", size: "medium" })).toContainEqual({ x: 3, y: 3 });
  });
});
