import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Actor, type Command, Store, Table, TableError } from "../src/index";
import { createEncounter, GM } from "./helpers";

interface SeenVision {
  explored: string[];
  sight: string[];
}

const codeOf = (run: () => unknown) => {
  try {
    run();
    return undefined;
  } catch (error) {
    return error instanceof TableError ? error.code : error;
  }
};
const scenePatch = (patch: Record<string, unknown>): Command => ({
  type: "entity.update",
  kind: "scene",
  id: "cave",
  patch,
});
const move = (tokenId: string, x: number, y = 0): Command => ({
  type: "token.move",
  tokenId,
  path: [{ x, y, elevation: 0 }],
});
const between = (x: number, door?: "open" | "closed") => ({
  from: { x, y: 0 },
  to: { x, y: 10 },
  ...(door ? { door } : {}),
});
const visionOf = (table: Table, actor: Actor) => table.view(actor).get("vision:cave") as SeenVision;
const sees = (table: Table, actor: Actor, token: string) => table.view(actor).has(`token:${token}`);

/** Aria at 0,0 and a goblin at 6,0, with a closed door along column 3 of a 20 by 10 cave. */
function createDungeon(patch: Record<string, unknown> = {}) {
  const context = createEncounter();
  context.gm(scenePatch({ fog: true, autoVision: true, walls: [between(3, "closed")], ...patch }));
  return context;
}

const door = (open: boolean): Command => ({
  type: "door.set",
  sceneId: "cave",
  from: { x: 3, y: 0 },
  to: { x: 3, y: 10 },
  open,
});

describe("automatic vision", () => {
  it("shows a creature only while it is in sight", () => {
    const { table, gm, ana } = createDungeon();
    expect(sees(table, ana, "t-goblin")).toBe(false);
    gm(door(true));
    expect(sees(table, ana, "t-goblin")).toBe(true);
    gm(door(false));
    expect(sees(table, ana, "t-goblin")).toBe(false);
    expect(sees(table, ana, "t-aria")).toBe(true);
  });

  it("sends the look of the fog and the edges of the shadows, without the walls", () => {
    const { table, gm, ana } = createDungeon({
      walls: [{ from: { x: 3, y: 0 }, to: { x: 3, y: 2 } }],
      fogStyle: { color: "#dfe4e8" },
    });
    const { edges } = table.view(ana).get("vision:cave") as { edges: [number, number][] };
    expect(edges.length).toBeGreaterThan(0);
    expect(table.view(ana).get("scene:cave")).toMatchObject({ fogStyle: { color: "#dfe4e8" } });
    expect(table.view(ana).get("scene:cave")).not.toHaveProperty("walls");
    expect(codeOf(() => gm(scenePatch({ fogStyle: { color: "white" } })))).toBe("invalid");
  });

  it("does nothing until the scene chooses it", () => {
    const { table, gm, ana } = createEncounter();
    gm(scenePatch({ walls: [between(3)] }));
    expect(sees(table, ana, "t-goblin")).toBe(true);
    expect(visionOf(table, ana)).toBeUndefined();
    gm(scenePatch({ autoVision: true }));
    expect(sees(table, ana, "t-goblin")).toBe(true);
    // Manual fog ignores the walls and shows only what the GM reveals.
    gm(scenePatch({ fog: true, autoVision: false, walls: [] }));
    expect(sees(table, ana, "t-goblin")).toBe(false);
  });

  it("ignores what the GM reveals by hand to decide which creatures are seen", () => {
    const { table, gm, ana } = createDungeon();
    const area = { x: 0, y: 0, width: 20, height: 10 };
    gm({ type: "fog.set", sceneId: "cave", area, revealed: true });
    expect(sees(table, ana, "t-goblin")).toBe(false);
  });

  it("keeps hidden tokens hidden even in plain sight", () => {
    const { table, ana } = createDungeon({ walls: [] });
    expect(sees(table, ana, "t-goblin")).toBe(true);
    expect(sees(table, ana, "t-assassin")).toBe(false);
  });

  it("gives each player the sight of their own characters", () => {
    const { table, ana, beto } = createDungeon();
    expect(visionOf(table, ana).sight[0]).toBe(`222${"0".repeat(17)}`);
    expect(visionOf(table, beto).sight[0]).toBe("0".repeat(20));
    expect(sees(table, beto, "t-aria")).toBe(false);
    // The party shares what it has explored.
    expect(visionOf(table, beto).explored[0]).toBe(`111${"0".repeat(17)}`);
  });

  it("never tells players about walls, doors or the light of the scene", () => {
    const { table, ana } = createDungeon();
    const scene = table.view(ana).get("scene:cave") as object;
    expect(scene).toMatchObject({ fog: true, autoVision: true });
    expect(scene).not.toHaveProperty("walls");
    expect(scene).not.toHaveProperty("light");
  });

  it("answers the same for a target behind a wall and for one that does not exist", () => {
    const { table, ana } = createDungeon();
    const attack = (targetTokenId: string) =>
      codeOf(() =>
        table.execute(ana, {
          type: "roll.attack",
          actor: { kind: "character", id: "aria" },
          attack: { kind: "weapon", entryId: "bow" },
          tokenId: "t-aria",
          targetTokenId,
        }),
      );
    expect(attack("t-goblin")).toBe("not-found");
    expect(attack("t-nobody")).toBe("not-found");
  });

  it("leaves blind, unconscious and fallen characters with their own space", () => {
    for (const patch of [
      { conditions: ["blinded"] },
      { conditions: ["unconscious"] },
      { damageTaken: 1000 },
    ]) {
      const { table, gm, ana } = createDungeon({ walls: [] });
      gm({ type: "entity.update", kind: "character", id: "aria", patch });
      expect(visionOf(table, ana).sight[0], JSON.stringify(patch)).toBe(`1${"0".repeat(19)}`);
      expect(sees(table, ana, "t-goblin")).toBe(false);
    }
  });

  it("uses the darkvision of the sheet", () => {
    const { table, gm, ana } = createDungeon({ walls: [], light: "dark" });
    expect(visionOf(table, ana).sight[0]).toBe(`1${"0".repeat(19)}`);
    gm({ type: "entity.update", kind: "character", id: "aria", patch: { species: "dwarf" } });
    expect(visionOf(table, ana).sight[0]).toBe("1".repeat(20));
  });
});

describe("rolls of others", () => {
  const attack = (table: Table, ana: Actor) =>
    table.execute(ana, {
      type: "roll.attack",
      actor: { kind: "character", id: "aria" },
      attack: { kind: "weapon", entryId: "bow" },
      tokenId: "t-aria",
      targetTokenId: "t-goblin",
    });
  const rollOf = (table: Table, actor: Actor) =>
    [...table.view(actor)].find(([key]) => key.startsWith("roll:"))?.[1] as object;

  it("tell only the total when the target is out of sight", () => {
    const { table, ana, beto } = createDungeon({ walls: [] });
    attack(table, ana);
    expect(rollOf(table, ana)).toHaveProperty("result");
    expect(rollOf(table, beto)).toMatchObject({ kind: "attack", total: expect.any(Number) });
    expect(rollOf(table, beto)).not.toHaveProperty("result");
  });

  it("stay complete when the target is in sight or is no longer there", () => {
    const { table, gm, ana, beto } = createEncounter();
    attack(table, ana);
    expect(rollOf(table, beto)).toHaveProperty("result");
    gm({ type: "entity.delete", kind: "token", id: "t-goblin" });
    expect(rollOf(table, beto)).toHaveProperty("result");
  });

  it("stay reduced when a target that was out of sight is deleted", () => {
    const { table, gm, ana, beto } = createDungeon({ walls: [] });
    attack(table, ana);
    gm({ type: "entity.delete", kind: "token", id: "t-goblin" });
    expect(rollOf(table, ana)).toHaveProperty("result");
    expect(rollOf(table, beto)).toMatchObject({ kind: "attack", total: expect.any(Number) });
    expect(rollOf(table, beto)).not.toHaveProperty("result");
  });

  it("do not name a token that is out of sight, even without its character", () => {
    const { table, gm, ana, beto } = createDungeon({ walls: [] });
    gm({ type: "entity.update", kind: "token", id: "t-aria", patch: { name: "SECRET-NAME" } });
    attack(table, ana);
    gm({ type: "entity.delete", kind: "character", id: "aria" });
    expect(JSON.stringify(rollOf(table, beto))).not.toContain("SECRET-NAME");
    expect(rollOf(table, beto)).toMatchObject({ actorName: "Ana" });
  });
});

describe("light of the tokens", () => {
  const torch = { bright: 20, dim: 20 };

  it("lets players light and put out their own torch", () => {
    const { table, ana, beto } = createDungeon({ walls: [], light: "dark" });
    expect(sees(table, ana, "t-goblin")).toBe(false);
    table.execute(ana, { type: "token.light", tokenId: "t-aria", light: torch });
    expect(visionOf(table, ana).sight[0]).toBe(`222221111${"0".repeat(11)}`);
    expect(sees(table, ana, "t-goblin")).toBe(true);
    expect(codeOf(() => table.execute(beto, { type: "token.light", tokenId: "t-aria" }))).toBe(
      "not-found",
    );
    table.execute(ana, { type: "token.light", tokenId: "t-aria" });
    expect(sees(table, ana, "t-goblin")).toBe(false);
    expect(codeOf(() => table.execute(ana, { type: "token.light", tokenId: "t-assassin" }))).toBe(
      "not-found",
    );
  });

  it("tells players which of the tokens they see give off light", () => {
    const { table, gm, ana } = createDungeon({ walls: [] });
    table.execute(ana, { type: "token.light", tokenId: "t-aria", light: torch });
    expect(table.view(ana).get("token:t-aria")).toMatchObject({ light: torch });
    expect(table.view(ana).get("token:t-goblin")).not.toHaveProperty("light");
    gm({ type: "token.light", tokenId: "t-goblin", light: torch });
    expect(table.view(ana).get("token:t-goblin")).toMatchObject({ light: torch });
  });

  it("does not let players light the torch of somebody they see", () => {
    const { table, ana } = createDungeon({ walls: [] });
    const command: Command = { type: "token.light", tokenId: "t-goblin", light: torch };
    expect(codeOf(() => table.execute(ana, command))).toBe("forbidden");
  });

  it("lights the scene from a hidden marker without showing it", () => {
    const { table, gm, ana } = createDungeon({ walls: [], light: "dark" });
    gm({
      type: "entity.create",
      kind: "token",
      data: {
        id: "brazier",
        sceneId: "cave",
        name: "Luz",
        position: { x: 7, y: 0 },
        hidden: true,
        light: { bright: 5, dim: 0 },
      },
    });
    expect(sees(table, ana, "t-goblin")).toBe(true);
    expect(sees(table, ana, "brazier")).toBe(false);
  });
});

describe("explored terrain", () => {
  it("remembers what was seen, without the creatures that are there", () => {
    const { table, gm, ana } = createDungeon();
    gm(door(true));
    gm(door(false));
    const { sight, explored } = visionOf(table, ana);
    expect(sight[0]?.[6]).toBe("0");
    expect(explored[0]).toBe("1".repeat(20));
    expect(sees(table, ana, "t-goblin")).toBe(false);
  });

  it("does not get in the way of undoing earlier changes", () => {
    const { table, gm } = createDungeon();
    const edit = gm(scenePatch({ description: "Una cueva" })) as { changeId: number };
    gm(move("t-aria", 5));
    gm({ type: "history.undo", changeId: edit.changeId });
    expect(table.store.get("scene", "cave")?.description).toBe("");
  });

  it("forgets the area that the GM covers, except what is in sight", () => {
    const { table, gm, ana } = createDungeon();
    gm(move("t-aria", 5));
    gm(move("t-aria", 0));
    expect(visionOf(table, ana).explored[0]).toBe("1".repeat(20));
    const area = { x: 0, y: 0, width: 10, height: 10 };
    gm({ type: "fog.set", sceneId: "cave", area, revealed: false });
    expect(visionOf(table, ana).explored[0]).toBe(`111${"0".repeat(7)}${"1".repeat(10)}`);
  });

  it("keeps what is outside while the scene is smaller", () => {
    const { table, gm, ana } = createDungeon();
    gm(move("t-aria", 5));
    gm(move("t-aria", 0));
    gm(scenePatch({ columns: 12 }));
    expect(visionOf(table, ana).explored[0]).toBe("1".repeat(12));
    gm({
      type: "fog.set",
      sceneId: "cave",
      area: { x: 10, y: 0, width: 2, height: 10 },
      revealed: false,
    });
    gm(move("t-aria", 11));
    gm(move("t-aria", 0));
    gm(scenePatch({ columns: 20 }));
    expect(visionOf(table, ana).explored[0]).toBe("1".repeat(20));
  });

  it("reports a saved cover as done, and tells everybody, when the memory fails", () => {
    const { store, table, gm } = createDungeon();
    const listener = vi.fn();
    table.subscribe(listener);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(store, "explore").mockImplementation(() => {
      throw new Error("disk full");
    });
    const area = { x: 0, y: 0, width: 20, height: 10 };
    expect(() => gm({ type: "fog.set", sceneId: "cave", area, revealed: false })).not.toThrow();
    expect(listener).toHaveBeenCalled();
    expect(log).toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("starts when the scene is shown to the players", () => {
    const { table, gm, ana } = createDungeon({ visible: false });
    gm(move("t-aria", 5));
    gm(move("t-aria", 0));
    gm(scenePatch({ visible: true }));
    expect(visionOf(table, ana).explored[0]).toBe(`111${"0".repeat(17)}`);
  });

  it("lets the GM see what the party sees and has explored", () => {
    const { table, gm } = createDungeon();
    gm(move("t-aria", 5));
    const { sight, explored } = visionOf(table, GM);
    expect(sight[0]).toBe(`000${"2".repeat(17)}`);
    expect(explored[0]).toBe("1".repeat(20));
  });

  describe("on disk", () => {
    const folder = mkdtempSync(join(tmpdir(), "gvvtt-vision-"));
    afterEach(() => rmSync(folder, { recursive: true, force: true }));

    it("is still there after a restart", () => {
      const path = join(folder, "campaign.sqlite");
      const store = new Store(path);
      store.explore("cave", ["011"]);
      store.close();
      const again = new Store(path);
      expect(again.explored("cave")).toEqual(["011"]);
      again.close();
    });
  });
});

describe("walls", () => {
  const line = (x: number, y1: number, y2: number) => ({ from: { x, y: y1 }, to: { x, y: y2 } });

  it("adds walls, puts doors in them and erases them", () => {
    const { store, gm } = createDungeon({ walls: [] });
    const walls = () => store.get("scene", "cave")?.walls;
    gm({ type: "wall.place", sceneId: "cave", walls: [line(3, 0, 5)] });
    gm({ type: "wall.place", sceneId: "cave", walls: [{ ...line(3, 2, 3), door: "closed" }] });
    expect(walls()).toEqual([
      line(3, 0, 2),
      line(3, 3, 5),
      { ...line(3, 2, 3), door: "closed" },
    ]);
    gm({ type: "door.set", sceneId: "cave", ...line(3, 3, 2), open: true });
    expect(walls()?.[2]).toEqual({ ...line(3, 2, 3), door: "open" });
    gm({ type: "wall.erase", sceneId: "cave", ...line(3, 0, 2) });
    expect(walls()).toHaveLength(2);
    gm({ type: "history.undo" });
    expect(walls()).toHaveLength(3);
  });

  it("makes doors work when the walls come as data, in any order", () => {
    const { store, table, gm, ana } = createDungeon();
    const shut = { ...line(3, 0, 1), door: "closed" as const };
    for (const walls of [
      [line(3, 0, 10), shut],
      [shut, line(3, 0, 10)],
      [shut, line(3, 0, 1), line(3, 1, 10)],
    ]) {
      gm(scenePatch({ walls }));
      expect(store.get("scene", "cave")?.walls).toEqual([line(3, 1, 10), shut]);
      expect(sees(table, ana, "t-goblin")).toBe(false);
      gm({ type: "door.set", sceneId: "cave", ...line(3, 0, 1), open: true });
      expect(sees(table, ana, "t-goblin")).toBe(true);
    }
    gm({
      type: "entity.create",
      kind: "scene",
      data: { id: "hall", name: "Salón", walls: [line(3, 0, 10), shut] },
    });
    expect(store.get("scene", "hall")?.walls).toEqual([line(3, 1, 10), shut]);
  });

  it("rejects walls without length, outside the scene, and doors that are not there", () => {
    const { gm } = createDungeon();
    const place = (wall: ReturnType<typeof line>) =>
      codeOf(() => gm({ type: "wall.place", sceneId: "cave", walls: [wall] }));
    expect(place(line(1, 1, 1))).toBe("invalid");
    expect(place(line(21, 0, 1))).toBe("invalid");
    expect(place(line(20, 0, 10))).toBeUndefined();
    const other = { type: "door.set", sceneId: "cave", ...line(20, 0, 10), open: true } as const;
    expect(codeOf(() => gm(other))).toBe("invalid");
    expect(codeOf(() => gm({ type: "wall.erase", sceneId: "cave", ...line(9, 0, 1) }))).toBe(
      "not-found",
    );
  });

  it("can be added to a scene saved before walls existed", () => {
    const folder = mkdtempSync(join(tmpdir(), "gvvtt-old-"));
    const path = join(folder, "campaign.sqlite");
    new Store(path).close();
    const db = new DatabaseSync(path);
    const old = { id: "cave", name: "Cueva", columns: 20, rows: 10, visible: true, fog: true };
    db.prepare("INSERT INTO entities (kind, id, data) VALUES ('scene', 'cave', ?)").run(
      JSON.stringify({ ...old, description: "", gmNotes: "", revealed: [] }),
    );
    db.close();
    const store = new Store(path);
    const table = new Table(store);
    expect(table.view(GM).has("vision:cave")).toBe(false);
    table.execute(GM, { type: "wall.place", sceneId: "cave", walls: [line(3, 0, 5)] });
    expect(store.get("scene", "cave")).toMatchObject({ walls: [line(3, 0, 5)], autoVision: false });
    store.close();
    rmSync(folder, { recursive: true, force: true });
  });

  it("belongs to the GM", () => {
    const { table, ana } = createDungeon();
    const commands: Command[] = [
      door(true),
      { type: "wall.place", sceneId: "cave", walls: [line(1, 0, 1)] },
      { type: "wall.erase", sceneId: "cave", ...line(3, 0, 10) },
    ];
    for (const command of commands) {
      expect(codeOf(() => table.execute(ana, command)), command.type).toBe("forbidden");
    }
  });
});
