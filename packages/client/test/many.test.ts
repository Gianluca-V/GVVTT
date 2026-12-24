import { describe, expect, it } from "vitest";
import { alike, updatesFor } from "../src/prep/many";
import type { SeenToken } from "../src/table/model";

const token = (id: string, more: Partial<SeenToken> = {}): SeenToken =>
  ({ id, name: id, size: "medium", position: { x: 1, y: 2, elevation: 0 }, ...more }) as SeenToken;
const npc = (id: string) => ({ actor: { kind: "npc" as const, id } });

describe("a change for many tokens", () => {
  it("only carries what was touched, and nothing when nothing was", () => {
    expect(updatesFor([token("a"), token("b")], {})).toEqual([]);
    expect(updatesFor([token("a"), token("b")], { hidden: false, elevation: 10 })).toEqual([
      { kind: "token", id: "a", patch: { hidden: false, position: { x: 1, y: 2, elevation: 10 } } },
      { kind: "token", id: "b", patch: { hidden: false, position: { x: 1, y: 2, elevation: 10 } } },
    ]);
  });

  it("puts out lights and forgets the bar of each one", () => {
    expect(updatesFor([token("a")], { light: null, bar: "same", fixed: false })).toEqual([
      { kind: "token", id: "a", patch: {}, unset: ["bar", "light", "fixed"] },
    ]);
    const light = { bright: 20, dim: 20 };
    expect(updatesFor([token("a")], { light })[0]?.patch).toEqual({ light });
  });

  it("leaves alone those for whom it means nothing", () => {
    const floor = token("floor", { model: "floor-stone" });
    const goblin = token("goblin", npc("goblin"));
    expect(updatesFor([floor, goblin], { size: "large" }).map(({ id }) => id)).toEqual(["goblin"]);
    expect(updatesFor([floor, goblin], { bar: "never" }).map(({ id }) => id)).toEqual(["goblin"]);
    expect(updatesFor([floor, goblin], { fixed: true }).map(({ id }) => id)).toEqual(["floor"]);
  });
});

it("finds the copies of a creature and of a thing", () => {
  const entries = new Map<string, unknown>([
    ["npc:goblin", { name: "Goblin" }],
    ["npc:goblin-2", { name: "Goblin 2" }],
    ["npc:orc", { name: "Orco" }],
  ]);
  const all = [
    token("g1", npc("goblin")),
    token("g2", npc("goblin-2")),
    token("o", npc("orc")),
    token("barrel1", { model: "barrel" }),
    token("barrel2", { model: "barrel" }),
    token("hero", { actor: { kind: "character", id: "aria" }, image: "x" }),
    token("mark"),
    token("mark2"),
  ];
  const of = (...ids: string[]) =>
    alike(all.filter(({ id }) => ids.includes(id)), all, entries).map(({ id }) => id);
  expect(of("g2")).toEqual(["g1", "g2"]);
  expect(of("barrel1", "o")).toEqual(["o", "barrel1", "barrel2"]);
  expect(of("hero")).toEqual(["hero"]);
  expect(of("mark")).toEqual(["mark"]);
});
