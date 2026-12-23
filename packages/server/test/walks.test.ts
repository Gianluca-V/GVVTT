import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Actor, type Command, Table } from "../src/index";
import { createEncounter, GM } from "./helpers";

const PACE = 100;
const move = (tokenId: string, x: number, y = 0, elevation = 0): Command => ({
  type: "token.move",
  tokenId,
  path: [{ x, y, elevation }],
});
const wall = (x: number, from: number, to: number) => ({ from: { x, y: from }, to: { x, y: to } });

/** Aria at 0,0 and a goblin at 6,0 in a dark cave of 20 by 10, at a table where people walk. */
function createWalk(patch: Record<string, unknown> = {}) {
  const { store, ana, beto } = createEncounter();
  const table = new Table(store, { pace: PACE });
  const gm = (command: Command) => table.execute(GM, command);
  gm({
    type: "entity.update",
    kind: "scene",
    id: "cave",
    patch: { fog: true, autoVision: true, ...patch },
  });
  const seen = (actor: Actor, token: string) =>
    table.view(actor).get(`token:${token}`) as { position: { x: number; y: number; elevation: number } } | undefined;
  const at = (actor: Actor, token = "t-aria") => {
    const position = seen(actor, token)?.position;
    return position && [position.x, position.y];
  };
  const vision = (actor: Actor) =>
    table.view(actor).get("vision:cave") as { sight: string[]; explored: string[]; lit?: string[] };
  return { store, table, gm, ana, beto, seen, at, vision };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("walking", () => {
  it("shows a token on each square of its way, for everybody", () => {
    const { store, table, at, ana } = createWalk();
    const told = vi.fn();
    table.subscribe(told);
    expect(table.execute(ana, move("t-aria", 3))).toMatchObject({ distance: 15 });
    // What is saved is where it ends, whatever happens to the server.
    expect(store.get("token", "t-aria")?.position.x).toBe(3);
    expect([at(ana), at(GM)]).toEqual([[1, 0], [1, 0]]);
    vi.advanceTimersByTime(PACE);
    expect([at(ana), at(GM)]).toEqual([[2, 0], [2, 0]]);
    vi.advanceTimersByTime(PACE);
    expect(at(ana)).toEqual([3, 0]);
    expect(told).toHaveBeenCalledTimes(3);
    vi.advanceTimersByTime(PACE * 10);
    expect(told).toHaveBeenCalledTimes(3);
  });

  it("carries the light and discovers what it lights on the way", () => {
    const { table, gm, ana, vision } = createWalk({ light: "dark" });
    gm({ type: "token.light", tokenId: "t-aria", light: { bright: 5, dim: 0 } });
    const lit = () => vision(ana).lit?.[0]?.lastIndexOf("2");
    expect(lit()).toBe(1);
    table.execute(ana, move("t-aria", 0, 9));
    table.execute(ana, move("t-aria", 10));
    const first = lit();
    vi.advanceTimersByTime(PACE * 3);
    expect(lit()).toBeGreaterThan(first ?? 0);
    expect(lit()).toBeLessThan(11);
    vi.advanceTimersByTime(PACE * 20);
    expect(lit()).toBe(11);
    // It went through the middle, and that is remembered although it is dark again.
    expect(vision(ana).sight[4]?.[5]).toBe("0");
    expect(vision(ana).explored.join("").split("1").length).toBeGreaterThan(20);
  });

  it("shows a creature when the light gets to it, and not before", () => {
    const { table, ana, seen } = createWalk({ walls: [wall(3, 0, 4)] });
    expect(seen(ana, "t-goblin")).toBeUndefined();
    table.execute(ana, move("t-aria", 4));
    expect(seen(ana, "t-goblin")).toBeUndefined();
    vi.advanceTimersByTime(PACE * 20);
    expect(seen(ana, "t-goblin")).toBeDefined();
  });

  it("does not tell players where a creature goes once it is out of sight", () => {
    const { gm, ana, at } = createWalk({ walls: [wall(8, 0, 4)] });
    expect(at(ana, "t-goblin")).toEqual([6, 0]);
    gm(move("t-goblin", 9));
    const places = [at(ana, "t-goblin")];
    for (let step = 0; step < 20; step++) {
      vi.advanceTimersByTime(PACE);
      places.push(at(ana, "t-goblin"));
    }
    expect(places[0]).toBeDefined();
    expect(places.at(-1)).toBeUndefined();
    expect(at(GM, "t-goblin")).toEqual([9, 0]);
  });

  it("does not look into what is between two places without a way", () => {
    // A closed room from 5 to 8 that nobody has been to.
    const { table, ana, at, vision } = createWalk({ walls: [wall(5, 0, 10), wall(8, 0, 10)] });
    table.execute(ana, move("t-aria", 12));
    expect(at(ana)).toEqual([12, 0]);
    vi.advanceTimersByTime(PACE * 30);
    expect(vision(ana).explored[0]?.slice(5, 8)).toBe("000");
  });

  it("turns from where it is seen when it is sent somewhere else", () => {
    const { table, ana, at } = createWalk();
    table.execute(ana, move("t-aria", 5));
    vi.advanceTimersByTime(PACE);
    expect(at(ana)).toEqual([2, 0]);
    table.execute(ana, move("t-aria", 2, 3));
    expect(at(ana)).toEqual([2, 1]);
    vi.advanceTimersByTime(PACE * 5);
    expect(at(ana)).toEqual([2, 3]);
  });

  it("stops when the move is undone or the token is gone", () => {
    const { table, gm, ana, at } = createWalk();
    table.execute(ana, move("t-aria", 5));
    vi.advanceTimersByTime(PACE);
    gm({ type: "history.undo" });
    expect(at(ana)).toEqual([0, 0]);
    vi.advanceTimersByTime(PACE * 5);
    expect(at(ana)).toEqual([0, 0]);
    table.execute(ana, move("t-aria", 5));
    gm({ type: "entity.delete", kind: "token", id: "t-aria" });
    vi.advanceTimersByTime(PACE * 5);
    expect(at(GM)).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("climbs little by little", () => {
    const { table, ana, seen } = createWalk();
    table.execute(ana, move("t-aria", 4, 0, 20));
    expect(seen(ana, "t-aria")?.position).toEqual({ x: 1, y: 0, elevation: 5 });
    vi.advanceTimersByTime(PACE * 3);
    expect(seen(ana, "t-aria")?.position).toEqual({ x: 4, y: 0, elevation: 20 });
  });

  it("does not keep anybody waiting on a long way", () => {
    const { gm, at } = createWalk({ columns: 200 });
    gm(move("t-aria", 199));
    vi.advanceTimersByTime(PACE * 24);
    expect(at(GM)).toEqual([199, 0]);
  });

  it("puts things and arrives at once when it has to", () => {
    const { table, gm, at } = createWalk();
    gm({
      type: "entity.create",
      kind: "token",
      data: { id: "box", sceneId: "cave", name: "Cofre", model: "chest", position: { x: 0, y: 5 } },
    });
    gm(move("box", 8, 5));
    expect(at(GM, "box")).toEqual([8, 5]);
    gm(move("t-aria", 5));
    table.walks.finish();
    expect(at(GM)).toEqual([5, 0]);
    expect(vi.getTimerCount()).toBe(0);
  });
});
