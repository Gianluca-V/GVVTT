import type { Command } from "@gvvtt/server";
import { describe, expect, it, vi } from "vitest";
import { CommandFailure } from "../src/live/connection";
import { isBefore } from "../src/map/eyes";
import { canUseRealDice, rollByHand } from "../src/rolls/real";
import { readFaces } from "../src/rolls/Statistics";
import { everything, find, type Found, MOST_FOUND } from "../src/table/find";
import type { SeenToken } from "../src/table/model";

const ROLL: Command = { type: "roll.formula", formula: "1d6!" };
const needs = (sides: string) => new CommandFailure("dice", sides);

describe("real dice", () => {
  it("asks only for the faces that are still missing", async () => {
    const execute = vi.fn(async (command: Command) => {
      const { dice = [] } = command as { dice?: number[] };
      if (dice.length < 1) throw needs("6");
      if (dice.length < 2) throw needs("6 6");
      return { total: dice.reduce((sum, face) => sum + face, 0) };
    });
    const ask = vi.fn().mockResolvedValueOnce([6]).mockResolvedValueOnce([4]);
    expect(await rollByHand(ROLL, execute, ask)).toEqual({ total: 10 });
    expect(ask.mock.calls).toEqual([[[6]], [[6]]]);
    expect(execute).toHaveBeenLastCalledWith({ ...ROLL, dice: [6, 4] });
  });

  it("does not roll when the person gives up, and tells any other failure", async () => {
    const giveUp = async () => undefined;
    expect(await rollByHand(ROLL, () => Promise.reject(needs("6")), giveUp)).toBeUndefined();
    const paused = new CommandFailure("paused", "");
    await expect(rollByHand(ROLL, () => Promise.reject(paused), giveUp)).rejects.toBe(paused);
  });

  it("is only for rolls, and for one token at a time", () => {
    expect(canUseRealDice(ROLL)).toBe(true);
    expect(canUseRealDice({ type: "request.roll", requestId: "r1" })).toBe(false);
    expect(canUseRealDice({ type: "request.roll", requestId: "r1", tokenId: "t" })).toBe(true);
    expect(canUseRealDice({ type: "combat.next", sceneId: "cave" })).toBe(false);
  });
});

it("reads the faces of a d20 together", () => {
  const faces = Array.from({ length: 20 }, (_, index) => ({ 0: 1, 19: 2 })[index] ?? 0);
  expect(readFaces(faces)).toEqual({ count: 3, average: 41 / 3, most: 2 });
  expect(readFaces(Array(20).fill(0))).toEqual({ count: 0, average: 0, most: 1 });
});

describe("the search of the whole table", () => {
  const entries = new Map<string, unknown>([
    ["scene:cave", { id: "cave", name: "Cueva" }],
    ["character:aria", { id: "aria", name: "Aria" }],
    ["character:bron", { id: "bron", name: "Bron" }],
    ["journal:rumor", { id: "rumor", title: "Rumores de la cueva" }],
    ["deck:fate", { id: "fate", name: "Destino" }],
    ["token:t", { id: "t", name: "Aria", sceneId: "cave" }],
  ]);
  const content = {
    spells: new Map([["fireball", { id: "fireball", name: "Bola de fuego" }]]),
    items: new Map(),
    feats: new Map(),
  } as unknown as Parameters<typeof everything>[1];
  const seen = (isGm: boolean) =>
    everything(entries, content, { isGm, controls: (id) => isGm || id === "aria", tabs: ["sheet"] });
  const keys = (found: Found[]) => found.map(({ key }) => key);

  it("puts first what begins with the text, whatever its accents and capitals", () => {
    expect(keys(find(seen(true), "cuéva"))).toEqual(["scene:cave", "journal:rumor"]);
    expect(keys(find(seen(true), "fuego"))).toEqual(["spell:fireball"]);
    expect(find(seen(true), "  ")).toEqual([]);
  });

  it("offers a player only the sheets that they can open, and nothing to edit", () => {
    expect(keys(seen(false))).toContain("character:aria");
    expect(keys(seen(false))).not.toContain("character:bron");
    expect(keys(seen(false))).not.toContain("deck:fate");
    expect(keys(seen(true))).toEqual(expect.arrayContaining(["character:bron", "deck:fate"]));
  });

  it("stops at some point", () => {
    const many = Array.from({ length: 40 }, (_, index) => ({ ...(seen(true)[0] as Found), key: `${index}` }));
    expect(find(many, many[0]?.name ?? "")).toHaveLength(MOST_FOUND);
  });
});

describe("looking through a token", () => {
  const token = (id: string, x: number, more: Partial<SeenToken> = {}): SeenToken => ({
    ...{ id, sceneId: "cave", name: id, size: "medium", color: "#888888", hidden: false, conditions: [] },
    position: { x, y: 0, elevation: 0 },
    ...more,
  });
  const vision = { sight: ["2010"] };
  const goblin = token("goblin", 0, { actor: { kind: "npc", id: "goblin" } });
  const aria = token("aria", 0, { actor: { kind: "character", id: "aria" } });

  it("shows what is in sight, itself and the place", () => {
    expect(isBefore(vision, goblin, token("a", 2))).toBe(true);
    expect(isBefore(vision, goblin, token("a", 1))).toBe(false);
    expect(isBefore(vision, goblin, token("a", 1, { size: "large" }))).toBe(true);
    expect(isBefore(vision, goblin, token("wall", 1, { fixed: true }))).toBe(true);
    expect(isBefore({ sight: [] }, goblin, goblin)).toBe(true);
  });

  it("keeps from a character what the GM hides", () => {
    expect(isBefore(vision, aria, token("trap", 2, { hidden: true }))).toBe(false);
    expect(isBefore(vision, goblin, token("ally", 2, { hidden: true }))).toBe(true);
  });
});
