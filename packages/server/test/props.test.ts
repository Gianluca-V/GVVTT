import { describe, expect, it } from "vitest";
import type { Command } from "../src/index";
import { createEncounter, GM } from "./helpers";

const wall = { from: { x: 3, y: 0 }, to: { x: 3, y: 10 } };
const prop = (id: string, x: number, more: Record<string, unknown> = {}) => ({
  id,
  sceneId: "cave",
  name: id,
  model: "wall-stone",
  position: { x, y: 5 },
  ...more,
});
const move = (x: number): Command => ({
  type: "token.move",
  tokenId: "t-aria",
  path: [{ x, y: 5, elevation: 0 }],
});

describe("props with a model", () => {
  it("tells players which model it is and how it is turned", () => {
    const { table, gm, ana } = createEncounter();
    gm({ type: "entity.create", kind: "token", data: prop("arch", 5, { rotation: 90, fixed: true }) });
    gm({ type: "entity.create", kind: "token", data: prop("plain", 6) });
    expect(table.view(ana).get("token:arch")).toMatchObject({
      model: "wall-stone",
      rotation: 90,
      fixed: true,
    });
    const plain = table.view(ana).get("token:plain");
    expect(plain).not.toHaveProperty("rotation");
    expect(plain).not.toHaveProperty("fixed");
  });

  it("keeps the place in the memory of players, but neither what is loose nor its light", () => {
    const { table, gm, ana } = createEncounter();
    gm({
      type: "entity.update",
      kind: "scene",
      id: "cave",
      patch: { fog: true, autoVision: true, walls: [wall] },
    });
    const light = { bright: 10, dim: 10 };
    gm({ type: "entity.create", kind: "token", data: prop("hearth", 2, { fixed: true, light }) });
    gm({ type: "entity.create", kind: "token", data: prop("chair", 1) });
    gm({ type: "entity.create", kind: "token", data: prop("beyond", 8, { fixed: true, light }) });
    gm(move(0));
    const seen = (id: string) => table.view(ana).get(`token:${id}`);
    expect(seen("hearth")).toHaveProperty("light");
    expect(seen("chair")).toBeDefined();
    expect(seen("beyond")).toBeUndefined();
    gm(move(6));
    expect(seen("hearth")).toMatchObject({ model: "wall-stone" });
    expect(seen("hearth")).not.toHaveProperty("light");
    expect(seen("hearth")).not.toHaveProperty("glow");
    expect(seen("chair")).toBeUndefined();
    expect(seen("beyond")).toHaveProperty("light");
  });

  it("shows the walls of a room to whoever is outside, but nothing of what it has inside", () => {
    const { table, gm, ana } = createEncounter();
    const data = { fog: true, autoVision: true, walls: [wall] };
    gm({ type: "entity.update", kind: "scene", id: "cave", patch: data });
    const fixed = { size: "medium", fixed: true };
    // Both are on the square after the wall, one with its back against it.
    gm({ type: "entity.create", kind: "token", data: prop("near", 3, { ...fixed, rotation: 270 }) });
    gm({ type: "entity.create", kind: "token", data: prop("away", 3, { ...fixed, rotation: 90 }) });
    gm({
      type: "entity.create",
      kind: "token",
      data: prop("floor", 3, { ...fixed, model: "floor-wood-2", rotation: 270 }),
    });
    gm(move(0));
    const seen = ["near", "away", "floor"].filter((id) => table.view(ana).has(`token:${id}`));
    expect(seen).toEqual(["near"]);
  });

  it("shows a floor from any of its squares, with the ones that it covers", () => {
    const { table, gm, ana } = createEncounter();
    gm({ type: "entity.update", kind: "scene", id: "cave", patch: { fog: true, revealed: [] } });
    const area = { columns: 6, rows: 3 };
    const at = { model: "floor-wood", fixed: true, position: { x: 2, y: 5 } };
    gm({ type: "entity.create", kind: "token", data: prop("hall", 2, { ...at, area }) });
    // Only floors are more than a square.
    gm({ type: "entity.create", kind: "token", data: prop("shelf", 2, { ...at, model: "bookshelf", area }) });
    const seen = () => ["hall", "shelf"].filter((id) => table.view(ana).has(`token:${id}`));
    expect(seen()).toEqual([]);
    gm({ type: "fog.set", sceneId: "cave", area: { x: 7, y: 7, width: 1, height: 1 }, revealed: true });
    expect(seen()).toEqual(["hall"]);
    expect(table.view(ana).get("token:hall")).toMatchObject({ area });
    const wrong = { ...at, area: { columns: 0, rows: 3 } };
    expect(() => gm({ type: "entity.create", kind: "token", data: prop("none", 2, wrong) })).toThrow();
  });

  it("swings the door that stands on a wall that opens, as the same change", () => {
    const { table, gm } = createEncounter();
    const doorway = { from: { x: 4, y: 5 }, to: { x: 4, y: 6 } };
    gm({
      type: "entity.update",
      kind: "scene",
      id: "cave",
      patch: { walls: [{ ...doorway, door: "closed" }] },
    });
    const add = (id: string, x: number, model: string, rotation = 0) =>
      gm({ type: "entity.create", kind: "token", data: prop(id, x, { model, rotation, fixed: true }) });
    // Its back is against the east side of its square.
    add("oak", 3, "door-wood", 90);
    add("other-side", 3, "door-wood", 270);
    add("window", 3, "window-wood", 90);
    const models = () =>
      ["oak", "other-side", "window"].map((id) => table.store.get("token", id)?.model);
    const swing = (open: boolean) => gm({ type: "door.set", sceneId: "cave", ...doorway, open });
    swing(true);
    expect(models()).toEqual(["door-wood-open", "door-wood", "window-wood"]);
    gm({ type: "history.undo" });
    expect(models()).toEqual(["door-wood", "door-wood", "window-wood"]);
    swing(true);
    swing(false);
    expect(models()).toEqual(["door-wood", "door-wood", "window-wood"]);
  });

  it("builds a place with its walls as one change", () => {
    const { table, gm } = createEncounter();
    const before = table.store.get("scene", "cave")?.walls ?? [];
    gm({
      type: "entity.create-many",
      entities: [{ kind: "token", data: prop("bar", 5) }],
      walls: { sceneId: "cave", walls: [wall] },
    });
    expect(table.store.get("scene", "cave")?.walls).toHaveLength(before.length + 1);
    table.execute(GM, { type: "history.undo" });
    expect(table.store.get("scene", "cave")?.walls ?? []).toEqual(before);
    expect(table.store.get("token", "bar")).toBeUndefined();
    const outside = { from: { x: 0, y: 0 }, to: { x: 150, y: 0 } };
    expect(() =>
      gm({
        type: "entity.create-many",
        entities: [{ kind: "token", data: prop("bar", 5) }],
        walls: { sceneId: "cave", walls: [outside] },
      }),
    ).toThrow("outside scene");
    expect(table.store.get("token", "bar")).toBeUndefined();
  });
});
