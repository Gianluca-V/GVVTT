import { describe, expect, it } from "vitest";
import type { Wall } from "@gvvtt/rules";
import type { Command } from "../src/index";
import { createEncounter } from "./helpers";

const wall = (x: number, y: number, more: Partial<Wall> = {}): Wall => ({
  ...{ from: { x, y }, to: { x: x + 1, y } },
  ...more,
});

function createHouse() {
  const context = createEncounter();
  const { gm, table } = context;
  const walls = [
    wall(0, 0),
    wall(1, 0, { kind: "window" }),
    wall(2, 0, { door: "closed" }),
    wall(3, 0, { door: "closed", locked: true, secret: true }),
    wall(9, 0),
  ];
  gm({ type: "wall.place", sceneId: "cave", walls });
  const wallsNow = () => table.store.get("scene", "cave")?.walls ?? [];
  const at = (x: number) => wallsNow().find(({ from, to }) => Math.min(from.x, to.x) === x);
  const edit = (change: object) =>
    gm({
      ...{ type: "wall.edit", sceneId: "cave", area: { x: 0, y: 0, width: 4, height: 2 } },
      ...change,
    } as Command) as { count: number; changeId?: number };
  return { ...context, at, edit, wallsNow };
}

describe("the walls inside a box", () => {
  it("change their kind all at once, and the doors stay", () => {
    const { edit, at, wallsNow, gm } = createHouse();
    const before = wallsNow();
    const { count, changeId = 0 } = edit({ kind: "curtain" });
    expect([count, at(0)?.kind, at(1)?.kind, at(2)?.kind, at(9)?.kind]).toEqual([
      2,
      "curtain",
      "curtain",
      undefined,
      undefined,
    ]);
    gm({ type: "history.undo", changeId });
    expect(wallsNow()).toEqual(before);
    expect(edit({ kind: "wall" }).count).toBe(1);
    expect(at(1)).not.toHaveProperty("kind");
  });

  it("open, close, lock and hide only the doors", () => {
    const { edit, at } = createHouse();
    expect(edit({ door: "open", locked: false, secret: false }).count).toBe(2);
    expect([at(2)?.door, at(3)?.door, at(0)?.door]).toEqual(["open", "open", undefined]);
    expect(at(3)).not.toHaveProperty("locked");
    expect(at(3)).not.toHaveProperty("secret");
    edit({ door: "closed", locked: true });
    expect([at(2), at(3)]).toMatchObject([
      { door: "closed", locked: true },
      { door: "closed", locked: true },
    ]);
    expect(at(0)).not.toHaveProperty("locked");
  });

  it("are erased together, and nothing is written when there is nothing", () => {
    const { edit, wallsNow } = createHouse();
    expect(edit({ erase: true }).count).toBe(4);
    expect(wallsNow().map(({ from }) => from.x)).toEqual([9]);
    const nothing = edit({ erase: true });
    expect(nothing.count).toBe(0);
    expect(nothing.changeId).toBeUndefined();
    expect(() => edit({})).toThrow(expect.objectContaining({ code: "invalid" }));
  });

  it("are only for the GM", () => {
    const { table, ana } = createHouse();
    const command = {
      ...{ type: "wall.edit", sceneId: "cave", erase: true },
      area: { x: 0, y: 0, width: 4, height: 2 },
    } as Command;
    expect(() => table.execute(ana, command)).toThrow(expect.objectContaining({ code: "forbidden" }));
  });
});
