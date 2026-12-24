import { afterEach, describe, expect, it, vi } from "vitest";
import { type Actor, buildView, type Command, Store, Table } from "../src/index";
import { createEncounter, GM } from "./helpers";

const PICTURE = `${"a".repeat(64)}.png`;

/** A ship of two squares by two at 4,4 with its crew, its sails, its hull and what happens on deck. */
function createShip() {
  const context = createEncounter();
  const { gm, store } = context;
  const make = (kind: string, data: object) =>
    gm({ type: "entity.create", kind, data: { sceneId: "cave", ...data } } as Command);
  const at = (x: number, y: number, elevation = 0) => ({ x, y, elevation });
  gm({ type: "entity.update", kind: "scene", id: "cave", patch: { columns: 20, rows: 20 } });
  make("token", { id: "ship", name: "Barco", size: "large", position: at(4, 4) });
  make("token", { id: "lamp", name: "Farol", position: at(4, 4, 10), light: { bright: 20, dim: 20 } });
  make("token", { id: "rock", name: "Roca", position: at(9, 9) });
  gm({ type: "entity.update", kind: "token", id: "t-aria", patch: { position: at(5, 5) } });
  make("layer", { id: "sails", name: "Velas", assetId: PICTURE, x: 4, y: 4, width: 2, height: 1 });
  make("drawing", { id: "flag", shape: "line", points: [{ x: 4, y: 4 }, { x: 5, y: 4 }] });
  make("pin", { id: "helm", name: "Timón", x: 4.5, y: 5.5 });
  make("region", {
    id: "trap",
    name: "Trampa",
    areas: [{ x: 4, y: 5, columns: 2, rows: 1 }],
    does: [{ type: "door", from: { x: 5, y: 4 }, to: { x: 5, y: 5 }, open: true }],
  });
  const wall = (x1: number, y1: number, x2: number, y2: number, more = {}) => ({
    ...{ from: { x: x1, y: y1 }, to: { x: x2, y: y2 } },
    ...more,
  });
  gm({
    type: "wall.place",
    sceneId: "cave",
    walls: [wall(5, 4, 5, 5, { door: "closed" }), wall(4, 4, 4, 6), wall(12, 4, 12, 6)],
  });
  const attach = (more: object = {}) => gm({ type: "token.attach", carrierId: "ship", ...more } as Command);
  const move = (tokenId: string, x: number, y: number, actor: Actor = GM) =>
    context.table.execute(actor, { type: "token.move", tokenId, path: [at(x, y)] });
  const place = (id: string) => store.get("token", id)?.position;
  return { ...context, make, attach, move, place, at };
}

describe("what goes along with a token", () => {
  it("takes what is on top, but not the wall of the pier beside it", () => {
    const { attach, store } = createShip();
    expect(attach()).toMatchObject({ count: 7 });
    const [pier, inner] = [4, 5].map((x) => store.get("scene", "cave")?.walls.find(({ from }) => from.x === x));
    expect([pier?.attachedTo, inner?.attachedTo]).toEqual([undefined, "ship"]);
    expect(store.get("token", "rock")?.attachedTo).toBeUndefined();
  });

  it("takes everything inside a box, with the walls of its edge", () => {
    const { attach, store } = createShip();
    expect(attach({ area: { x: 4, y: 4, width: 8, height: 8 } })).toMatchObject({ count: 10 });
    expect(store.get("token", "rock")?.attachedTo).toBe("ship");
  });

  it("moves with it as one change", () => {
    const { attach, move, place, at, store, gm } = createShip();
    attach();
    move("ship", 7, 6);
    expect([place("ship"), place("lamp"), place("t-aria")]).toEqual([at(7, 6), at(7, 6, 10), at(8, 7)]);
    expect(store.get("layer", "sails")).toMatchObject({ x: 7, y: 6 });
    expect(store.get("drawing", "flag")?.points).toEqual([{ x: 7, y: 6 }, { x: 8, y: 6 }]);
    expect(store.get("pin", "helm")).toMatchObject({ x: 7.5, y: 7.5 });
    expect(store.get("region", "trap")).toMatchObject({
      areas: [{ x: 7, y: 7, columns: 2, rows: 1 }],
      does: [{ from: { x: 8, y: 6 }, to: { x: 8, y: 7 } }],
    });
    const doors = store.get("scene", "cave")?.walls.filter(({ door }) => door);
    expect(doors).toMatchObject([{ from: { x: 8, y: 6 }, to: { x: 8, y: 7 } }]);
    gm({ type: "history.undo" });
    expect([place("ship"), place("t-aria")]).toEqual([at(4, 4), at(5, 5)]);
    expect(store.get("layer", "sails")).toMatchObject({ x: 4, y: 4 });
  });

  it("rises, falls and changes of scene with it", () => {
    const { attach, place, at, store, gm } = createShip();
    attach();
    gm({ type: "token.move", tokenId: "ship", path: [at(4, 4, 30)] });
    expect([place("lamp"), place("t-aria")]).toEqual([at(4, 4, 40), at(5, 5, 30)]);
    gm({ type: "entity.create", kind: "scene", data: { id: "sea", name: "Mar", columns: 10, rows: 10 } });
    gm({ type: "entity.update", kind: "token", id: "ship", patch: { sceneId: "sea", position: at(0, 0) } });
    expect(store.get("token", "t-aria")).toMatchObject({ sceneId: "sea", position: at(1, 1) });
    expect(store.get("layer", "sails")).toMatchObject({ sceneId: "sea", x: 0, y: 0 });
    expect(store.get("scene", "sea")?.walls).toMatchObject([{ from: { x: 1, y: 0 }, door: "closed" }]);
    expect(store.get("scene", "cave")?.walls.some(({ attachedTo }) => attachedTo)).toBe(false);
  });

  it("turns around it and comes back to the same place", () => {
    const { attach, place, at, store, gm } = createShip();
    attach();
    const before = [place("t-aria"), store.get("layer", "sails"), store.get("region", "trap")?.areas];
    const turn = (rotation: number) =>
      gm({ type: "entity.update", kind: "token", id: "ship", patch: { rotation } });
    turn(90);
    expect(place("t-aria")).toEqual(at(4, 5));
    expect(store.get("token", "t-aria")?.rotation).toBe(90);
    expect(store.get("region", "trap")?.areas).toEqual([{ x: 4, y: 4, columns: 1, rows: 2 }]);
    expect(store.get("layer", "sails")).toMatchObject({ rotation: 90, x: 4.5, y: 4.5 });
    for (const rotation of [135, 180, 225, 270, 315, 0]) turn(rotation);
    const { rotation: _, ...sails } = store.get("layer", "sails") ?? {};
    expect([place("t-aria"), sails, store.get("region", "trap")?.areas]).toEqual(before);
  });

  it("goes along with whoever goes along", () => {
    const { attach, move, place, at, make } = createShip();
    make("token", { id: "box", name: "Caja", position: at(5, 5) });
    attach({ things: [{ kind: "token", id: "t-aria" }] });
    attach({ things: [{ kind: "token", id: "box" }], carrierId: "t-aria" });
    move("ship", 6, 4);
    expect([place("t-aria"), place("box")]).toEqual([at(7, 5), at(7, 5)]);
    expect(() => attach({ things: [{ kind: "token", id: "ship" }], carrierId: "box" })).toThrow();
  });

  it("moves once when it is moved together with its carrier", () => {
    const { attach, place, at, gm } = createShip();
    attach();
    const moves = [
      { tokenId: "ship", path: [at(5, 4)] },
      { tokenId: "t-aria", path: [at(6, 5)] },
    ];
    gm({ type: "token.move-many", moves });
    expect([place("t-aria"), place("lamp")]).toEqual([at(6, 5), at(5, 4, 10)]);
  });

  it("lets the crew walk on deck, and stays on land whoever leaves it", () => {
    const { attach, move, place, at, store, ana } = createShip();
    attach();
    move("t-aria", 5, 4, ana);
    move("ship", 5, 4);
    expect(place("t-aria")).toEqual(at(6, 4));
    move("t-aria", 10, 10, ana);
    expect(store.get("token", "t-aria")?.attachedTo).toBeUndefined();
    move("ship", 6, 4);
    expect(place("t-aria")).toEqual(at(10, 10));
  });

  it("does not leave the map", () => {
    const { attach, move, place, at } = createShip();
    attach({ things: [{ kind: "token", id: "rock" }] });
    expect(() => move("ship", 16, 4)).toThrow(expect.objectContaining({ code: "carried" }));
    expect(place("ship")).toEqual(at(4, 4));
  });

  it("does not run into its own hull", () => {
    const { attach, gm, table, place, at, store } = createShip();
    attach({ area: { x: 4, y: 4, width: 2, height: 2 } });
    gm({ type: "entity.update", kind: "scene", id: "cave", patch: { fog: true, autoVision: true } });
    gm({
      type: "entity.update",
      kind: "token",
      id: "ship",
      patch: { actor: { kind: "character", id: "aria" } },
    });
    const [player] = store.list("player");
    const ana: Actor = { role: "player", playerId: player?.id ?? "" };
    table.execute(ana, { type: "token.move", tokenId: "ship", path: [at(2, 4)] });
    expect(place("ship")).toEqual(at(2, 4));
    const quay = { from: { x: 16, y: 0 }, to: { x: 16, y: 20 } };
    gm({ type: "wall.place", sceneId: "cave", walls: [quay] });
    expect(() => table.execute(ana, { type: "token.move", tokenId: "ship", path: [at(17, 4)] })).toThrow();
  });

  it("leaves the wall of the harbour as it was", () => {
    const { attach, move, store, gm } = createShip();
    attach({ area: { x: 4, y: 4, width: 2, height: 2 } });
    move("ship", 12, 4);
    gm({ type: "entity.update", kind: "scene", id: "cave", patch: { name: "Puerto", walls: store.get("scene", "cave")?.walls } });
    move("ship", 4, 4);
    const there = store.get("scene", "cave")?.walls.filter(({ from, to }) => from.x === 12 && to.x === 12);
    expect(there).toEqual([{ from: { x: 12, y: 4 }, to: { x: 12, y: 6 } }]);
  });

  it("keeps a door drawn on the hull as part of the ship", () => {
    const { attach, store, gm } = createShip();
    attach({ area: { x: 4, y: 4, width: 2, height: 2 } });
    const door = { from: { x: 4, y: 5 }, to: { x: 4, y: 6 }, door: "closed" } as const;
    gm({ type: "wall.place", sceneId: "cave", walls: [door] });
    expect(store.get("scene", "cave")?.walls.at(-1)).toEqual({ ...door, attachedTo: "ship" });
  });

  it("stays when it is let go, and when its carrier is gone", () => {
    const { attach, move, place, at, store, gm } = createShip();
    attach();
    expect(gm({ type: "token.detach", things: [{ kind: "token", id: "lamp" }] })).toMatchObject({ count: 1 });
    move("ship", 5, 4);
    expect([place("lamp"), place("t-aria")]).toEqual([at(4, 4, 10), at(6, 5)]);
    expect(gm({ type: "token.detach", carrierId: "ship" })).toMatchObject({ count: 6 });
    attach();
    gm({ type: "entity.delete", kind: "token", id: "ship" });
    expect(store.get("token", "t-aria")).toMatchObject({ position: at(6, 5) });
    expect(JSON.stringify([...store.list("token"), ...store.list("scene")])).not.toContain("attachedTo");
  });

  it("is copied with its carrier, but the characters", () => {
    const { attach, move, store, gm, at } = createShip();
    attach();
    gm({ type: "token.attach", carrierId: "ship", things: [{ kind: "token", id: "t-goblin" }] });
    const { tokenIds } = gm({ type: "token.copy", tokenIds: ["ship"], sceneId: "cave", at: { x: 10, y: 10 } }) as {
      tokenIds: string[];
    };
    const [copy = ""] = tokenIds;
    const theirs = store.list("token").filter(({ attachedTo }) => attachedTo === copy);
    expect(theirs.map(({ position }) => position)).toEqual(expect.arrayContaining([at(10, 10, 10), at(12, 6)]));
    expect(theirs).toHaveLength(2);
    expect(theirs.find(({ actor }) => actor)?.actor?.id).not.toBe("goblin");
    const sails = store.list("layer").find(({ attachedTo }) => attachedTo === copy);
    expect(sails).toMatchObject({ x: 10, y: 10 });
    expect(store.get("scene", "cave")?.walls.filter(({ attachedTo }) => attachedTo === copy)).toHaveLength(1);
    move("ship", 5, 4);
    expect(store.get("layer", sails?.id ?? "")).toMatchObject({ x: 10, y: 10 });
  });

  it("goes with the copy of a scene to the ship of that scene", () => {
    const { attach, store, gm } = createShip();
    attach();
    const { id } = gm({ type: "entity.copy", kind: "scene", id: "cave", name: "Otra" }) as { id: string };
    const ship = store.list("token").find(({ sceneId, name }) => sceneId === id && name === "Barco");
    const lamp = store.list("token").find(({ sceneId, name }) => sceneId === id && name === "Farol");
    expect(ship?.id).not.toBe("ship");
    expect(lamp?.attachedTo).toBe(ship?.id);
    expect(store.list("layer").find(({ sceneId }) => sceneId === id)?.attachedTo).toBe(ship?.id);
    expect(store.get("scene", id)?.walls.find(({ attachedTo }) => attachedTo)?.attachedTo).toBe(ship?.id);
  });

  it("is only for the GM to decide, and players are not told", () => {
    const { attach, table, ana, gm } = createShip();
    attach({ area: { x: 4, y: 4, width: 2, height: 2 } });
    gm({ type: "entity.create", kind: "token", data: { id: "eye", sceneId: "cave", name: "x", position: { x: 4, y: 5 } } });
    const things = [{ kind: "token" as const, id: "t-aria" }];
    expect(() => table.execute(ana, { type: "token.detach", things })).toThrow();
    expect(() => table.execute(ana, { type: "token.attach", carrierId: "t-aria", things })).toThrow();
    expect(JSON.stringify([...buildView(table, ana)])).not.toContain("attachedTo");
    expect(JSON.stringify([...buildView(table, GM)])).toContain("attachedTo");
  });

  it("does not set off what it passes over", () => {
    const { attach, move, make, store, place, at } = createShip();
    make("region", {
      id: "whirl",
      name: "Remolino",
      once: true,
      stops: true,
      areas: [{ x: 9, y: 0, columns: 1, rows: 20 }],
      does: [{ type: "message", text: "Gira" }],
    });
    attach();
    move("ship", 12, 4);
    expect(place("t-aria")).toEqual(at(13, 5));
    expect(store.get("region", "whirl")?.off).toBeUndefined();
  });

  it("keeps the shape of the crew on hexagons", () => {
    const { attach, move, place, at, gm } = createShip();
    gm({ type: "entity.update", kind: "scene", id: "cave", patch: { grid: { shape: "hex" } } });
    attach({ things: [{ kind: "token", id: "t-aria" }, { kind: "token", id: "rock" }] });
    // On an odd row, everything stands half a hexagon to the right.
    move("ship", 4, 5);
    expect([place("t-aria"), place("rock")]).toEqual([at(6, 6), at(10, 10)]);
    move("ship", 4, 4);
    expect([place("t-aria"), place("rock")]).toEqual([at(5, 5), at(9, 9)]);
  });
});

describe("a ship on its way", () => {
  afterEach(() => vi.useRealTimers());

  it("is seen with everything it carries at each step", () => {
    vi.useFakeTimers();
    const table = new Table(new Store(":memory:"), { pace: 100 });
    const gm = (command: Command) => table.execute(GM, command);
    gm({ type: "entity.create", kind: "scene", data: { id: "sea", name: "Mar", columns: 20, rows: 5 } });
    const token = (id: string, y: number) =>
      gm({
        type: "entity.create",
        kind: "token",
        data: { id, sceneId: "sea", name: id, position: { x: 0, y, elevation: 0 } },
      });
    token("ship", 0);
    token("mate", 1);
    const sails = { id: "sails", sceneId: "sea", assetId: PICTURE, x: 0, y: 0, width: 1, height: 1 };
    gm({ type: "entity.create", kind: "layer", data: sails });
    const things = [{ kind: "token", id: "mate" }, { kind: "layer", id: "sails" }] as const;
    gm({ type: "token.attach", carrierId: "ship", things: [...things] });
    gm({ type: "token.move", tokenId: "ship", path: [{ x: 5, y: 0, elevation: 0 }] });
    const xs = () => {
      const view = buildView(table, GM);
      const at = (id: string) => (view.get(`token:${id}`) as { position: { x: number } }).position.x;
      return [at("ship"), at("mate"), (view.get("layer:sails") as { x: number }).x];
    };
    expect(xs()).toEqual([1, 1, 1]);
    vi.advanceTimersByTime(200);
    expect(xs()).toEqual([3, 3, 3]);
    vi.advanceTimersByTime(1000);
    expect(xs()).toEqual([5, 5, 5]);
    table.walks.finish();
  });
});
