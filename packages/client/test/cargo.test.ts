import { describe, expect, it } from "vitest";
import { t } from "../src/i18n";
import { cargoOf } from "../src/map/cargo";
import { describeChange } from "../src/prep/history";
import { turnCommand } from "../src/prep/place";
import type { Entries, HistoryItem, SeenToken } from "../src/table/model";

describe("what goes along with a token", () => {
  it("counts things of every kind and walls", () => {
    const entries: Entries = new Map<string, unknown>([
      ["token:ship", { id: "ship" }],
      ["token:aria", { id: "aria", attachedTo: "ship" }],
      ["layer:sails", { id: "sails", attachedTo: "ship" }],
      ["pin:helm", { id: "helm", attachedTo: "cart" }],
      ["scene:sea", { id: "sea", walls: [{ attachedTo: "ship" }, {}] }],
    ]);
    expect([cargoOf(entries, "ship"), cargoOf(entries, "cart"), cargoOf(entries, "aria")]).toEqual([3, 1, 0]);
  });

  it("is told in the history", () => {
    const told = (label: string) => describeChange({ id: 1, label, undoes: null } as HistoryItem, new Map());
    expect(told("attach 7 things to El Lucero")).toBe(t.history.attach("7", "El Lucero"));
    expect(told("detach from El Lucero")).toBe(t.history.detachAll("El Lucero"));
    expect(told("detach Farol, Aria")).toBe(t.history.detach("Farol, Aria"));
  });

  it("turns by quarters, so that what stands on squares can follow", () => {
    const turned = (rotation: number, carries: boolean) =>
      (turnCommand({ id: "ship", rotation } as SeenToken, carries) as { patch: object }).patch;
    expect([turned(0, false), turned(0, true), turned(45, true), turned(270, true)]).toEqual([
      { rotation: 45 },
      { rotation: 90 },
      { rotation: 90 },
      { rotation: 0 },
    ]);
  });
});
