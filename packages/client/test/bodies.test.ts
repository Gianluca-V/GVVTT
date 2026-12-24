import type { RollResult } from "@gvvtt/server";
import { describe, expect, it } from "vitest";
import { t } from "../src/i18n";
import { describeChange } from "../src/prep/history";
import { diceOf } from "../src/rolls/dice";
import { explainRoll } from "../src/rolls/explain";
import { totalText } from "../src/rolls/RollEntry";
import { wildLimit } from "../src/sheet/Bodies";
import { type Entries, type HistoryItem, type SeenRoll, speedOf, tokensOf } from "../src/table/model";

const roll = (result: unknown, more: object = {}) =>
  ({ id: 1, at: "", actorName: "Ana", result: result as RollResult, ...more }) as SeenRoll;

describe("dice that explode, repeat and count", () => {
  const term = { kind: "dice", sign: 1, count: 2, sides: 6, explodes: true };
  const dice = [
    { sides: 6, face: 6, counts: true },
    { sides: 6, face: 4, counts: true },
    { sides: 6, face: 1, counts: false },
  ];
  const result = { kind: "formula", roll: { total: 10, terms: [{ term, rolls: [6, 4, 1], value: 10, dice }] } };

  it("are drawn as they fell", () => {
    expect(diceOf(roll(result)).map(({ face, dropped }) => [face, dropped])).toEqual([
      [6, false],
      [4, false],
      [1, true],
    ]);
  });

  it("say which ones do not count", () => {
    expect(JSON.stringify(explainRoll(result as RollResult))).toContain("6 · 4 · (1)");
  });
});

it("tells nobody but the GM what came out of a blind roll", () => {
  const blind = { id: 1, at: "", actorName: "Ana", kind: "test", blind: true } as SeenRoll;
  expect(totalText(blind, 0)).toBe("?");
  expect(diceOf(blind)).toEqual([]);
  expect(totalText(roll({ kind: "test" }, { blind: true }), 14)).toBe("14");
});

it("knows the feet of somebody only with their sheet", () => {
  const entries: Entries = new Map([["sheet:npc:eagle", { speed: 10, movement: "volar 60 pies" }]]);
  const at = (elevation: number) => ({ position: { x: 0, y: 0, elevation } });
  expect(speedOf(entries, { actor: { kind: "npc", id: "eagle" }, ...at(0) })).toBe(10);
  expect(speedOf(entries, { actor: { kind: "npc", id: "eagle" }, ...at(20) })).toBe(60);
  expect(speedOf(entries, { actor: { kind: "npc", id: "other" }, ...at(0) })).toBeUndefined();
  expect(speedOf(entries, at(0))).toBeUndefined();
});

it("follows the challenge that druids reach", () => {
  expect([2, 4, 8].map(wildLimit)).toEqual([0.25, 0.5, 1]);
});

it("gives a player the creatures that obey them", () => {
  const token = { id: "t", sceneId: "s", name: "Lobo", position: { x: 0, y: 0, elevation: 0 }, npcId: "wolf" };
  const [seen] = tokensOf(new Map([["token:t", token]]), "s");
  expect(seen?.actor).toEqual({ kind: "npc", id: "wolf" });
  expect(seen).not.toHaveProperty("npcId");
});

it("tells the changes of the new actions with names", () => {
  const entries: Entries = new Map([["character:ivy", { id: "ivy", name: "Ivy" }]]);
  const told = (label: string) => describeChange({ label, undoes: null } as HistoryItem, entries);
  expect(told("take form of Oso pardo ivy")).toBe(t.history.takeForm("Ivy", "Oso pardo"));
  expect(told("leave form ivy")).toBe(t.history.leaveForm("Ivy"));
  expect(told("summon 2 Lobo")).toBe(t.history.summon("2", "Lobo"));
  expect(told("shoot ivy")).toBe(t.history.shoot("Ivy"));
  expect(told("gather ammunition ivy")).toBe(t.history.gather("Ivy"));
});
