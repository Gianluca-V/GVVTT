import { describe, expect, it } from "vitest";
import { movedTogether, toggled, tokensIn } from "../src/map/group";
import { measure, withTurn } from "../src/map/ruler";
import { describeChange, latestRedoable, latestUndoable } from "../src/prep/history";
import { barOf } from "../src/map/TokenMark";
import { linkKey, linkPart, linkViewer } from "../src/table/link";
import { commandOf, stepOf } from "../src/table/profile";
import { inFolders } from "../src/ui/folders";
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

describe("a window with only a part of the table", () => {
  it("knows which part, and goes on being of the same person", () => {
    const link = "http://localhost:4000/#key=abc&as=ana&only=journal";
    expect([linkKey(link), linkViewer(link), linkPart(link)]).toEqual(["abc", "ana", "journal"]);
  });
});

describe("the quick bar", () => {
  const attack = {
    type: "roll.attack",
    actor: { kind: "character", id: "aria" },
    attack: { kind: "weapon", entryId: "bow" },
  } as const;

  it("repeats what was done, on whoever is the target now", () => {
    const step = stepOf({ ...attack, tokenId: "t-aria", targetTokenId: "t-old", secret: true });
    expect(step).toEqual(attack);
    const again = commandOf(
      step ?? {},
      { tokenId: "t-aria", targetTokenId: "t-goblin" },
      { mode: "advantage", bonus: "1d4" },
    );
    expect(again).toEqual({
      ...attack,
      tokenId: "t-aria",
      targetTokenId: "t-goblin",
      options: { advantage: true, bonus: "1d4" },
    });
  });

  it("sends each kind of step only what it accepts", () => {
    const onMap = { tokenId: "t-aria", targetTokenId: "t-goblin" };
    const options = { mode: "advantage", bonus: "2" } as const;
    expect(commandOf({ type: "roll.formula", formula: "1d6" }, onMap, options)).toEqual({
      type: "roll.formula",
      formula: "1d6",
    });
    expect(commandOf({ type: "roll.damage", critical: false }, onMap, options)).toEqual({
      ...{ type: "roll.damage", critical: false, options: { bonus: "2" } },
      ...onMap,
    });
  });

  it("does not repeat what changes the table by hand", () => {
    expect(stepOf({ type: "entity.delete", kind: "scene", id: "cave" })).toBeUndefined();
  });
});

describe("folders", () => {
  it("lists what is loose first, and the folders by their number", () => {
    const items = [
      { id: "a", folder: "Capítulo 10" },
      { id: "b", folder: "Capítulo 2" },
      { id: "c" },
      { id: "d", folder: "Capítulo 2" },
    ];
    expect(inFolders(items).map(({ folder, items: inside }) => [folder, inside.map(({ id }) => id)])).toEqual([
      [undefined, ["c"]],
      ["Capítulo 2", ["b", "d"]],
      ["Capítulo 10", ["a"]],
    ]);
  });
});

describe("the bars over the tokens", () => {
  const campaign = (bars?: string) => new Map([["campaign:main", { id: "main", bars }]]);
  const hurt = { hp: { current: 4, max: 10 } };

  it("shows them when hurt, unless the GM says something else", () => {
    expect(barOf(hurt, campaign(), false)).toMatchObject({ share: 0.4 });
    expect(barOf({ hp: { current: 10, max: 10 } }, campaign(), false)).toBeUndefined();
    expect(barOf({ hp: { current: 10, max: 10 } }, campaign("always"), false)).toBeDefined();
    expect(barOf({ ...hurt, bar: "never" }, campaign("always"), true)).toBeUndefined();
    expect(barOf(hurt, campaign("chosen"), false)).toBeUndefined();
    expect(barOf(hurt, campaign("chosen"), true)).toBeDefined();
  });

  it("never draws what this person does not know", () => {
    expect(barOf({}, campaign("always"), true)).toBeUndefined();
  });
});
