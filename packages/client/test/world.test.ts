import { describe, expect, it } from "vitest";
import { describeChange } from "../src/prep/history";
import { sliceOf } from "../src/story/Clocks";
import { questText } from "../src/story/Quest";
import type { HistoryItem } from "../src/table/model";

describe("clocks", () => {
  it("begins at the top and goes clockwise", () => {
    expect(sliceOf(0, 4)).toBe("M0 0L0.0000 -1.0000A1 1 0 0 1 1.0000 -0.0000Z");
    expect(sliceOf(1, 4)).toMatch(/^M0 0L1.0000 -0.0000A1 1 0 0 1 0.0000 1.0000Z$/);
  });
});

it("tells how a quest is going", () => {
  const goals = [
    { id: "a", text: "Uno", done: true },
    { id: "b", text: "Dos" },
  ];
  expect(questText({ status: "open", goals })).toBe("1 de 2 objetivos");
  expect(questText({ status: "open", goals: [] })).toBe("En curso");
  expect(questText({ status: "done", goals })).toBe("Cumplida");
});

it("names whoever rested", () => {
  const entries = new Map<string, object>([
    ["character:aria", { id: "aria", name: "Aria" }],
    ["character:bron", { id: "bron", name: "Bron" }],
  ]);
  const item = { label: "long rest of aria, bron", undoes: null } as HistoryItem;
  expect(describeChange(item, entries as never)).toBe("Descanso largo de Aria, Bron");
});
