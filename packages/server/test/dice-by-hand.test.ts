import { describe, expect, it } from "vitest";
import type { DiceStatistics, RollRecord } from "../src/index";
import { createEncounter, createTable, GM } from "./helpers";

const failure = (act: () => unknown): { code: string; message: string } => {
  try {
    act();
  } catch (error) {
    return error as { code: string; message: string };
  }
  throw new Error("It should have failed");
};
const ARIA = { kind: "character", id: "aria" } as const;

describe("real dice", () => {
  it("tells every die that it needs, and saves nothing until it has them", () => {
    const { table, gm } = createTable();
    const roll = { type: "roll.formula", formula: "1d20 + 2d6 + 1" } as const;
    expect(failure(() => gm({ ...roll, dice: [] }))).toMatchObject({ code: "dice", message: "20 6 6" });
    expect(failure(() => gm({ ...roll, dice: [17] }))).toMatchObject({ code: "dice", message: "20 6 6" });
    expect(table.rolls()).toHaveLength(0);

    const { roll: rolled } = gm({ ...roll, dice: [17, 2, 5] }) as { roll: { total: number } };
    expect(rolled.total).toBe(25);
    expect(table.rolls()[0]?.data).toMatchObject({ byHand: true });
    // The next one goes back to the dice of the table.
    expect(gm(roll)).toMatchObject({ roll: { total: 10 + 6 + 6 + 1 } });
    expect(table.rolls()[1]?.data).not.toHaveProperty("byHand");
  });

  it("asks again when a die brings another one", () => {
    const { gm } = createTable();
    const roll = { type: "roll.formula", formula: "1d6!" } as const;
    expect(failure(() => gm({ ...roll, dice: [] })).message).toBe("6");
    expect(failure(() => gm({ ...roll, dice: [6] })).message).toBe("6 6");
    expect(gm({ ...roll, dice: [6, 3] })).toMatchObject({ roll: { total: 9 } });
  });

  it("refuses a face that the die does not have", () => {
    const { gm } = createTable();
    const wrong = () => gm({ type: "roll.formula", formula: "1d6", dice: [7] });
    expect(failure(wrong).code).toBe("invalid");
  });

  it("does not spend an arrow while a die is missing", () => {
    const { table, ana, gm } = createEncounter();
    gm({
      type: "entity.update",
      kind: "character",
      id: "aria",
      patch: {
        inventory: [
          { id: "bow", itemId: "longbow", equipped: true },
          { id: "arrows", itemId: "arrows", quantity: 1 },
        ],
      },
    });
    const shoot = (dice: number[]) =>
      table.execute(ana, {
        ...{ type: "roll.attack", actor: ARIA, attack: { kind: "weapon", entryId: "bow" }, dice },
      });
    const arrows = () =>
      table.store.get("character", "aria")?.inventory.find(({ id }) => id === "arrows")?.opened ?? 0;
    expect(failure(() => shoot([])).code).toBe("dice");
    expect(arrows()).toBe(0);
    expect(shoot([13])).toMatchObject({ attack: { d20: { natural: 13 } } });
    expect(arrows()).toBe(1);
  });

  it("answers a request for one token, never for several at once", () => {
    const { table, gm } = createEncounter();
    const { id } = gm({
      ...{ type: "request.open", sceneId: "cave", tokenIds: ["t-aria", "t-goblin"], dc: 12 },
      test: { kind: "ability", ability: "dex" },
    }) as { id: string };
    expect(failure(() => gm({ type: "request.roll", requestId: id, dice: [10] })).code).toBe("invalid");
    gm({ type: "request.roll", requestId: id, tokenId: "t-aria", dice: [10] });
    expect(table.requests()[0]?.entries[0]).toMatchObject({ total: 12, success: true });
  });
});

describe("heroic inspiration", () => {
  const inspired = () => {
    const context = createEncounter();
    const { table, ana, gm } = context;
    gm({ type: "entity.update", kind: "character", id: "aria", patch: { heroicInspiration: true } });
    const { rollId } = table.execute(ana, {
      ...{ type: "roll.test", actor: ARIA, tokenId: "t-aria", dice: [3] },
      test: { kind: "ability", ability: "str" },
    }) as { rollId: number };
    return { ...context, rollId };
  };

  it("throws the d20 again, once, and is spent", () => {
    const { table, ana, rollId } = inspired();
    const again = table.execute(ana, { type: "roll.again", rollId, dice: [18] });
    expect(again).toMatchObject({ d20: { natural: 18, dice: [18], total: 21 } });
    expect(table.store.get("character", "aria")?.heroicInspiration).toBe(false);
    expect(table.rolls().at(-1)?.data).toMatchObject({ again: rollId } satisfies Partial<RollRecord>);
    table.execute(GM, {
      ...{ type: "entity.update", kind: "character", id: "aria", patch: { heroicInspiration: true } },
    });
    expect(failure(() => table.execute(ana, { type: "roll.again", rollId })).code).toBe("invalid");
  });

  it("needs inspiration, and only whoever rolled can use it", () => {
    const { table, ana, beto, gm, rollId } = inspired();
    expect(failure(() => table.execute(beto, { type: "roll.again", rollId })).code).toBe("forbidden");
    gm({ type: "entity.update", kind: "character", id: "aria", patch: { heroicInspiration: false } });
    expect(failure(() => table.execute(ana, { type: "roll.again", rollId })).code).toBe("no-inspiration");
  });

  it("changes what a request got", () => {
    const { table, ana, gm } = inspired();
    const { id } = gm({
      ...{ type: "request.open", sceneId: "cave", tokenIds: ["t-aria"], dc: 15, showsDc: true },
      test: { kind: "save", ability: "dex" },
    }) as { id: string };
    table.execute(ana, { type: "request.roll", requestId: id, tokenId: "t-aria", dice: [2] });
    expect(table.requests()[0]?.entries[0]).toMatchObject({ total: 4, success: false });
    const rollId = table.rolls().at(-1)?.id ?? 0;
    table.execute(ana, { type: "roll.again", rollId, dice: [16] });
    expect(table.requests()[0]?.entries[0]).toMatchObject({ total: 18, success: true });
  });
});

describe("the statistics of the dice", () => {
  it("counts the d20s of each one, and a player learns nothing secret", () => {
    const { table, ana, beto, gm } = createEncounter();
    const facesOf = (list: DiceStatistics[], id?: string) =>
      list.find(({ playerId }) => playerId === id)?.faces;
    table.execute(ana, { type: "roll.formula", formula: "2d20kh1", dice: [20, 4] });
    table.execute(ana, { type: "roll.formula", formula: "1d20", blind: true, dice: [1] });
    gm({ type: "roll.formula", formula: "1d20", secret: true, dice: [7] });
    const all = gm({ type: "dice.statistics" }) as { people: DiceStatistics[] };
    if (ana.role !== "player") throw new Error("Ana plays");
    expect(facesOf(all.people, ana.playerId)).toMatchObject({ 0: 1, 3: 1, 19: 1 });
    expect(facesOf(all.people)?.[6]).toBe(1);
    const seen = table.execute(beto, { type: "dice.statistics" }) as { people: DiceStatistics[] };
    expect(seen.people).toHaveLength(1);
    expect(facesOf(seen.people, ana.playerId)).toMatchObject({ 0: 0, 3: 1, 19: 1 });
  });
});
