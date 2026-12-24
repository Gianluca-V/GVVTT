import { deriveNpc, NpcSchema } from "@gvvtt/rules";
import { describe, expect, it } from "vitest";
import { angleTo, cornersOf, insideOf, placed, type SeenTemplate, snapped } from "../src/map/areas";
import { applicableOf, lossOf, reachOf } from "../src/rolls/apply";
import type { SeenRoll, SeenToken } from "../src/table/model";
import { tokensOf } from "../src/table/model";
import { describeChange } from "../src/prep/history";


const token = (id: string, x: number, y: number, rest: Partial<SeenToken> = {}): SeenToken => ({
  ...{ id, sceneId: "cave", name: id, size: "medium", color: "#fff", hidden: false },
  ...{ conditions: [], position: { x, y, elevation: 0 }, ...rest },
});
const area = (rest: Partial<SeenTemplate>): SeenTemplate => ({
  ...{ id: "a", sceneId: "cave", name: "", shape: "sphere", origin: { x: 5, y: 5 } },
  ...{ size: 10, color: "#ff8a3c", ...rest },
});

describe("areas on the map", () => {
  const tokens = [token("near", 5, 5), token("far", 9, 9), token("wall", 5, 4, { fixed: true })];

  it("tell who is inside, but not what is part of the place", () => {
    expect(insideOf(area({}), tokens).map(({ id }) => id)).toEqual(["near"]);
  });

  it("go wherever their token goes, and an emanation leaves out whoever holds it", () => {
    const aura = area({ shape: "emanation", tokenId: "far", size: 25 });
    expect(placed(aura, tokens).origin).toEqual({ x: 9.5, y: 9.5 });
    expect(insideOf(aura, tokens).map(({ id }) => id)).toEqual(["near"]);
    // Five squares on each side of its own.
    expect(cornersOf(aura, tokens)[0]).toEqual({ x: 4, y: 4 });
  });

  it("fall on the middle or the edge of a square, and turn five degrees at a time", () => {
    expect(snapped({ x: 3.4, y: 7.8 })).toEqual({ x: 3.5, y: 8 });
    expect(angleTo({ x: 0, y: 0 }, { x: 0, y: -3 })).toBe(270);
    expect(angleTo({ x: 0, y: 0 }, { x: 5, y: 0.2 })).toBe(0);
    expect(angleTo({ x: 0, y: 0 }, { x: 0.1, y: 0.1 })).toBeUndefined();
  });
});

describe("applying a roll", () => {
  const npc = NpcSchema.parse({ id: "imp", name: "Imp", ac: 12, maxHp: 20, resistances: ["fire"] });
  const actor = { kind: "npc", id: "imp" } as const;
  const entries = new Map<string, unknown>([
    ["npc:imp", npc],
    ["sheet:npc:imp", deriveNpc({ ...npc, activeEffects: [{ id: "e", name: "Bendición", effects: [] }] })],
    [
      "request:r1",
      { id: "r1", onSuccess: "half", entries: [{ tokenId: "x", success: true }, { tokenId: "y", success: false }] },
    ],
    ["token:t", token("t", 0, 0, { actor })],
  ]);
  const fire = {
    ...{ id: 1, at: "", actorName: "Aria" },
    result: {
      kind: "damage",
      name: "Bola",
      damage: { total: 11, critical: false, components: [{ type: "fire", total: 11, parts: [] }] },
    },
  } as unknown as SeenRoll;

  it("takes the damage by its types, and a test has nothing to apply", () => {
    expect(applicableOf(fire)).toEqual({ damage: [{ amount: 11, type: "fire" }], healing: 0 });
    expect(applicableOf({ id: 2, at: "", actorName: "", total: 4, kind: "damage" })).toBeUndefined();
  });

  it("begins with what the saving throws said, then the target, then whom somebody aims at", () => {
    const aimed = [token("z", 0, 0)];
    expect([...reachOf({ ...fire, requestId: "r1" }, entries, aimed)]).toEqual([
      ["x", "half"],
      ["y", "full"],
    ]);
    expect([...reachOf({ ...fire, targetTokenId: "w" }, entries, aimed)]).toEqual([["w", "full"]]);
    expect([...reachOf(fire, entries, aimed)]).toEqual([["z", "full"]]);
  });

  it("tells beforehand what each one loses", () => {
    const damage = applicableOf(fire)?.damage ?? [];
    expect(lossOf(entries, token("t", 0, 0, { actor }), damage, "full")).toMatchObject({
      total: 5,
      reasons: ["resistance"],
      current: 20,
    });
    expect(lossOf(entries, token("t", 0, 0), damage, "full")).toBeUndefined();
  });

  it("the names of what lasts on somebody show with their states", () => {
    const blessed = new Map(entries).set("npc:imp", {
      ...npc,
      statuses: ["Marcado"],
      activeEffects: [{ id: "e", name: "Bendición", effects: [] }],
    });
    expect(tokensOf(blessed, "cave")[0]?.statuses).toEqual(["Marcado", "Bendición"]);
  });

  it("the history tells it in the language of the page", () => {
    const told = (label: string) =>
      describeChange({ id: 1, at: "", author: "", label, undoes: null, undone: false }, entries);
    expect(told("adjust hit points of 3 creatures")).toBe("Cambió los PG de 3 criaturas");
    expect(told("give Bendición to imp")).toBe("Le dio Bendición a Imp");
    expect(told("remove effect of imp")).toBe("Le quitó un efecto a Imp");
    expect(told("change concentration of imp")).toBe("Cambió la concentración de Imp");
    expect(told("place template")).toBe("Puso un área en el mapa");
  });
});
