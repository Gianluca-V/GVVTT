import { describe, expect, it } from "vitest";
import { type Command, buildView } from "../src/index";
import { createEncounter, GM } from "./helpers";

const bite: Command = { type: "roll.formula", formula: "1d6+2", label: "Mordisco" };

describe("the quick bar and the dice of each person", () => {
  it("keeps the macros of a player, and only they see them", () => {
    const { table, ana, beto } = createEncounter();
    const macros = [{ id: "m1", name: "Mordisco", steps: [bite] }];
    table.execute(ana, { type: "profile.set", macros });
    const id = ana.role === "player" ? ana.playerId : "";
    expect(buildView(table, ana).get(`player:${id}`)).toMatchObject({
      macros: [{ id: "m1", name: "Mordisco", steps: [{ formula: "1d6+2" }] }],
    });
    expect(buildView(table, beto).get(`player:${id}`)).not.toHaveProperty("macros");
  });

  it("keeps those of the GM in the campaign, out of sight of the players", () => {
    const { table, gm, ana } = createEncounter();
    gm({ type: "profile.set", macros: [{ id: "m1", name: "SECRET-MACRO", steps: [bite] }] });
    expect(buildView(table, GM).get("campaign:main")).toMatchObject({ macros: [{ id: "m1" }] });
    expect(JSON.stringify([...buildView(table, ana)])).not.toContain("SECRET-MACRO");
  });

  it("only accepts steps that roll or use something", () => {
    const { gm } = createEncounter();
    const save = (steps: object[]) => () =>
      gm({ type: "profile.set", macros: [{ id: "m1", name: "X", steps }] } as Command);
    expect(save([{ type: "entity.delete", kind: "scene", id: "cave" }])).toThrow(/macro/i);
    expect(save([{ type: "roll.formula", formula: "nada" }])).toThrow();
    expect(save([])).toThrow();
  });

  it("everybody sees the dice of whoever rolls in their colors", () => {
    const { table, ana, beto } = createEncounter();
    const dice = { body: "#112233", ink: "#ffffff" };
    table.execute(ana, { type: "profile.set", dice });
    table.execute(ana, { type: "roll.formula", formula: "1d20" });
    const rolls = [...buildView(table, beto)].filter(([key]) => key.startsWith("roll:"));
    expect(rolls.at(-1)?.[1]).toMatchObject({ dice });
  });

  it("clears the dice without losing the macros", () => {
    const { table, ana } = createEncounter();
    table.execute(ana, { type: "profile.set", macros: [{ id: "m1", name: "X", steps: [bite] }] });
    table.execute(ana, { type: "profile.set", dice: { body: "#112233", ink: "#ffffff" } });
    table.execute(ana, { type: "profile.set", dice: null });
    const id = ana.role === "player" ? ana.playerId : "";
    const player = buildView(table, ana).get(`player:${id}`);
    expect(player).toMatchObject({ macros: [{ id: "m1" }] });
    expect(player).not.toHaveProperty("dice");
  });
});

describe("folders", () => {
  it("groups scenes, creatures and entries, and players only know those of what they read", () => {
    const { table, gm, ana } = createEncounter();
    gm({ type: "entity.update", kind: "scene", id: "cave", patch: { folder: "SECRET-FOLDER" } });
    gm({ type: "entity.update", kind: "npc", id: "goblin", patch: { folder: "SECRET-FOLDER" } });
    gm({
      type: "entity.create",
      kind: "journal",
      data: { id: "rumor", title: "Rumor", visibility: "players", folder: "Pueblo" },
    });
    expect(buildView(table, ana).get("journal:rumor")).toMatchObject({ folder: "Pueblo" });
    expect(JSON.stringify([...buildView(table, ana)])).not.toContain("SECRET-FOLDER");
  });
});

describe("the bars over the tokens", () => {
  it("tells players when to draw them, for all and for one", () => {
    const { table, gm, ana } = createEncounter();
    gm({ type: "entity.update", kind: "campaign", id: "main", patch: { bars: "always" } });
    gm({ type: "entity.update", kind: "token", id: "t-goblin", patch: { bar: "never" } });
    expect(buildView(table, ana).get("campaign:main")).toMatchObject({ bars: "always" });
    expect(buildView(table, ana).get("token:t-goblin")).toMatchObject({ bar: "never" });
  });

  it("players know the hit points of their own characters, and nobody else's", () => {
    const { table, ana, beto } = createEncounter();
    const own = buildView(table, ana).get("token:t-aria") as { details?: object };
    expect(own.details).toHaveProperty("hitPoints");
    const others = buildView(table, beto).get("token:t-aria") as { details?: object };
    expect(others.details ?? {}).not.toHaveProperty("hitPoints");
  });
});
