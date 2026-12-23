import { describe, expect, it } from "vitest";
import { movedTogether, toggled, tokensIn } from "../src/map/group";
import { measure, withTurn } from "../src/map/ruler";
import { describeChange, latestRedoable, latestUndoable } from "../src/prep/history";
import { linkKey, linkViewer } from "../src/table/link";
import type { HistoryItem, SeenToken } from "../src/table/model";

const token = (id: string, x: number, y: number, more: Partial<SeenToken> = {}): SeenToken => ({
  ...{ id, sceneId: "cave", name: id, size: "medium", color: "#888888", hidden: false, conditions: [] },
  position: { x, y, elevation: 0 },
  ...more,
});

describe("a ruler with turns", () => {
  it("adds up every stretch", () => {
    const { legs, feet } = measure([{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 4 }], () => 0);
    expect(legs.map((leg) => leg.feet)).toEqual([15, 20]);
    expect(feet).toBe(35);
  });

  it("counts the height of whoever stands there", () => {
    const high = ({ x }: { x: number }) => (x === 1 ? 30 : 0);
    expect(measure([{ x: 0, y: 0 }, { x: 1, y: 0 }], high).feet).toBe(30);
  });

  it("ends when the same square is touched again", () => {
    const route = withTurn([{ x: 0, y: 0 }], { x: 2, y: 0 });
    expect(route).toHaveLength(2);
    expect(withTurn(route ?? [], { x: 2, y: 0 })).toBeUndefined();
  });
});

describe("a group of tokens", () => {
  it("takes what the box touches, except the place itself", () => {
    const tokens = [token("a", 0, 0), token("ogre", 1, 1, { size: "large" }), token("wall", 2, 2, { fixed: true }), token("far", 9, 9)];
    expect(tokensIn(tokens, { x: 2, y: 2, width: 3, height: 3 }).map(({ id }) => id)).toEqual(["ogre"]);
  });

  it("keeps its shape at the edge of the scene", () => {
    const moved = movedTogether({ columns: 10, rows: 10 }, [token("a", 1, 1), token("b", 4, 1)], { x: -5, y: 2 });
    expect(moved.map(({ to }) => [to.x, to.y])).toEqual([[0, 3], [3, 3]]);
  });

  it("adds and takes out", () => {
    expect(toggled(toggled(["a"], "b"), "a")).toEqual(["b"]);
  });
});

describe("undoing with the keyboard", () => {
  const item = (id: number, undoes: number | null = null, undone = false): HistoryItem => ({
    ...{ id, at: "", author: "GM", label: "next turn", undoes, undone },
  });
  const entriesOf = (...items: HistoryItem[]) => new Map(items.map((one) => [`history:${one.id}`, one]));

  it("can do again only what was undone last", () => {
    expect(latestRedoable(entriesOf(item(1, null, true), item(2, 1)))?.id).toBe(2);
    expect(latestRedoable(entriesOf(item(1, null, true), item(2, 1), item(3)))).toBeUndefined();
    expect(latestRedoable(entriesOf(item(1)))).toBeUndefined();
  });

  it("goes on with the one before after undoing", () => {
    expect(latestUndoable(entriesOf(item(1), item(2, null, true), item(3, 2)))?.id).toBe(1);
  });

  it("tells in words what the new changes did", () => {
    const say = (label: string) => describeChange({ ...item(1), label }, new Map());
    expect(say("move 3 tokens")).toBe("Movió 3 tokens");
    expect(say("copy 2 tokens")).toBe("Copió 2 tokens");
    expect(say("delete 4 entities")).toBe("Borró 4 elementos");
    expect(say("previous turn")).toBe("Volvió al turno anterior");
  });
});

describe("the link to look as a player", () => {
  it("carries the key and the player", () => {
    const link = "http://localhost:4000/#key=abc&as=ana";
    expect([linkKey(link), linkViewer(link)]).toEqual(["abc", "ana"]);
    expect(linkViewer("http://localhost:4000/#key=abc")).toBeUndefined();
  });
});
