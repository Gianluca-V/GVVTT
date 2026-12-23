import { describe, expect, it } from "vitest";
import type { Actor, Command, EntityOf, Signal, Table } from "../src/index";
import { signalFor } from "../src/index";
import { createEncounter, GM } from "./helpers";

type Combat = EntityOf<"combat">;
const codeOf = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    return (error as { code: string }).code;
  }
  return undefined;
};

function signals(table: Table, run: () => void) {
  const sent: Signal[] = [];
  const stop = table.onSignal((signal) => sent.push(signal));
  run();
  stop();
  return (actor: Actor) => sent.flatMap((signal) => signalFor(table, actor, signal) ?? []);
}

describe("signals", () => {
  it("shows a ping to everybody who sees the scene, and saves nothing", () => {
    const { table, ana, beto, store } = createEncounter();
    const before = store.history(1)[0]?.id;
    const seen = signals(table, () =>
      table.execute(ana, { type: "signal.ping", sceneId: "cave", at: { x: 2.5, y: 3 } }),
    );
    const ping = { kind: "ping", sceneId: "cave", at: { x: 2.5, y: 3 }, by: { id: "ana", name: "Ana" } };
    for (const actor of [GM, ana, beto]) expect(seen(actor)).toEqual([ping]);
    expect(store.history(1)[0]?.id).toBe(before);
  });

  it("keeps the signals of a hidden scene from players, who cannot send them there either", () => {
    const { table, gm, ana } = createEncounter();
    gm({ type: "entity.update", kind: "scene", id: "cave", patch: { visible: false } });
    const ping = { type: "signal.ping", sceneId: "cave", at: { x: 1, y: 1 } } as const;
    const seen = signals(table, () => gm(ping));
    expect(seen(GM)).toHaveLength(1);
    expect(seen(ana)).toEqual([]);
    expect(codeOf(() => table.execute(ana, ping))).toBe("not-found");
  });

  it("only lets the GM bring everybody to a place", () => {
    const { table, gm, ana } = createEncounter();
    const pull = { type: "signal.ping", sceneId: "cave", at: { x: 1, y: 1 }, pull: true } as const;
    expect(signals(table, () => gm(pull))(ana)).toMatchObject([{ pull: true }]);
    expect(codeOf(() => table.execute(ana, pull))).toBe("forbidden");
  });

  it("shares a ruler with the others, not with whoever draws it", () => {
    const { table, ana, beto } = createEncounter();
    const points = [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 4 }];
    const seen = signals(table, () =>
      table.execute(ana, { type: "signal.ruler", sceneId: "cave", points }),
    );
    expect(seen(beto)).toMatchObject([{ kind: "ruler", points, by: { id: "ana" } }]);
    expect(seen(GM)).toHaveLength(1);
    expect(seen(ana)).toEqual([]);
  });
});

describe("turns", () => {
  function fight() {
    const context = createEncounter();
    const { gm, store } = context;
    gm({ type: "combat.start", sceneId: "cave", tokenIds: ["t-aria", "t-goblin"] });
    const combat = () => store.get("combat", "cave") as Combat;
    const order = () => combat().entries.map(({ tokenId }) => tokenId);
    const acting = () => combat().entries[combat().turn]?.tokenId;
    return { ...context, combat, order, acting };
  }

  it("goes back one turn, and not before the beginning", () => {
    const { gm, combat } = fight();
    gm({ type: "combat.next", sceneId: "cave" });
    gm({ type: "combat.next", sceneId: "cave" });
    expect(combat()).toMatchObject({ round: 2, turn: 0 });
    gm({ type: "combat.previous", sceneId: "cave" });
    expect(combat()).toMatchObject({ round: 1, turn: 1 });
    gm({ type: "combat.previous", sceneId: "cave" });
    gm({ type: "combat.previous", sceneId: "cave" });
    expect(combat()).toMatchObject({ round: 1, turn: 0 });
  });

  it("lets somebody join a fight that already began, without changing whose turn it is", () => {
    const { gm, order, acting } = fight();
    const before = acting();
    gm({ type: "combat.join", sceneId: "cave", tokenIds: ["t-assassin", "t-aria"] });
    expect(order()).toHaveLength(3);
    expect(acting()).toBe(before);
  });

  it("gives the turn to the next one when who was acting leaves", () => {
    const { gm, order, acting, combat } = fight();
    const [first = "", second = ""] = order();
    gm({ type: "combat.leave", sceneId: "cave", tokenId: first });
    expect(acting()).toBe(second);
    gm({ type: "combat.join", sceneId: "cave", tokenIds: [first] });
    gm({ type: "combat.turn", sceneId: "cave", tokenId: order()[1] ?? "" });
    gm({ type: "combat.leave", sceneId: "cave", tokenId: order()[1] ?? "" });
    expect(combat()).toMatchObject({ round: 2, turn: 0 });
  });

  it("changes a total and puts somebody in another place by hand", () => {
    const { gm, order, acting } = fight();
    const [first = "", second = ""] = order();
    gm({ type: "combat.place", sceneId: "cave", tokenId: second, total: 40 });
    expect(order()).toEqual([second, first]);
    expect(acting()).toBe(first);
    gm({ type: "combat.place", sceneId: "cave", tokenId: second, index: 1 });
    expect(order()).toEqual([first, second]);
  });

  it("skips creatures that fell, but not characters, who still roll against death", () => {
    const { gm, acting } = fight();
    gm({ type: "combat.end", sceneId: "cave" });
    gm({ type: "combat.start", sceneId: "cave", tokenIds: ["t-aria", "t-goblin"], skipsFallen: true });
    gm({ type: "hp.adjust", actor: { kind: "npc", id: "goblin" }, damage: 50 });
    gm({ type: "hp.adjust", actor: { kind: "character", id: "aria" }, damage: 50 });
    for (let turn = 0; turn < 3; turn++) {
      gm({ type: "combat.next", sceneId: "cave" });
      expect(acting()).toBe("t-aria");
    }
  });

  it("does not skip anybody unless it was asked for", () => {
    const { gm, order, acting } = fight();
    gm({ type: "hp.adjust", actor: { kind: "npc", id: "goblin" }, damage: 50 });
    const seen = new Set([acting()]);
    gm({ type: "combat.next", sceneId: "cave" });
    seen.add(acting());
    expect(seen).toEqual(new Set(order()));
  });

  it("lets players end their own turn and nobody else's", () => {
    const { table, gm, ana, beto, acting } = fight();
    gm({ type: "combat.turn", sceneId: "cave", tokenId: "t-aria" });
    const next = { type: "combat.next", sceneId: "cave" } as const;
    expect(codeOf(() => table.execute(beto, next))).toBe("forbidden");
    table.execute(ana, next);
    expect(acting()).toBe("t-goblin");
    expect(codeOf(() => table.execute(ana, next))).toBe("forbidden");
    expect(codeOf(() => table.execute(ana, { type: "combat.previous", sceneId: "cave" }))).toBe("forbidden");
  });
});

describe("copies", () => {
  it("copies a token with its own creature, so that each one has its hit points", () => {
    const { gm, store } = createEncounter();
    gm({ type: "hp.adjust", actor: { kind: "npc", id: "goblin" }, damage: 4 });
    const { tokenIds } = gm({
      type: "token.copy",
      tokenIds: ["t-goblin", "t-aria"],
      sceneId: "cave",
      at: { x: 10, y: 5 },
    }) as { tokenIds: string[] };
    const [goblin, aria] = tokenIds.map((id) => store.get("token", id));
    // The group keeps its shape: Aria was six squares to the left.
    expect(aria?.position).toMatchObject({ x: 10, y: 5 });
    expect(goblin?.position).toMatchObject({ x: 16, y: 5 });
    expect(goblin?.name).toBe("goblin 2");
    expect(goblin?.actor?.id).not.toBe("goblin");
    expect(store.get("npc", goblin?.actor?.id ?? "")).toMatchObject({
      maxHp: 10,
      name: "Goblin 2",
      damageTaken: 0,
    });
    expect(aria).toMatchObject({ name: "aria", actor: { kind: "character", id: "aria" } });
    gm({ type: "history.undo" });
    expect(store.list("token")).toHaveLength(3);
  });

  it("keeps the copies inside the scene", () => {
    const { gm, store } = createEncounter();
    const { tokenIds } = gm({
      ...{ type: "token.copy", tokenIds: ["t-goblin"], sceneId: "cave", at: { x: 19, y: 199 } },
    } as Command) as { tokenIds: string[] };
    expect(store.get("token", tokenIds[0] ?? "")?.position).toMatchObject({ x: 19, y: 9 });
  });

  it("copies a scene with its creatures, out of sight and without the characters", () => {
    const { gm, store } = createEncounter();
    const { id } = gm({ type: "entity.copy", kind: "scene", id: "cave", name: "Cueva (copia)" }) as { id: string };
    expect(store.get("scene", id)).toMatchObject({ name: "Cueva (copia)", visible: false, columns: 20 });
    const copied = store.list("token").filter(({ sceneId }) => sceneId === id);
    expect(copied.map(({ name }) => name).sort()).toEqual(["SECRET-ASSASSIN", "goblin"]);
    expect(copied.every(({ actor }) => actor && !["goblin", "assassin"].includes(actor.id))).toBe(true);
  });

  it("copies a creature or an entry of the journal", () => {
    const { gm, store } = createEncounter();
    const { id } = gm({ type: "entity.copy", kind: "npc", id: "goblin" }) as { id: string };
    expect(id).toBe("goblin-2");
    expect(store.get("npc", id)).toMatchObject({ gmNotes: "SECRET-GOBLIN" });
    expect(codeOf(() => gm({ type: "entity.copy", kind: "campaign", id: "main" }))).toBe("invalid");
  });
});

describe("groups", () => {
  it("moves, changes and deletes several things as one change", () => {
    const { gm, store } = createEncounter();
    gm({
      type: "token.move-many",
      moves: [
        { tokenId: "t-goblin", path: [{ x: 7, y: 1 }] },
        { tokenId: "t-aria", path: [{ x: 1, y: 1 }] },
      ],
    });
    expect(store.get("token", "t-aria")?.position).toMatchObject({ x: 1, y: 1 });
    gm({ type: "history.undo" });
    expect(store.get("token", "t-goblin")?.position).toMatchObject({ x: 6, y: 0 });

    gm({
      type: "entity.update-many",
      updates: ["t-goblin", "t-aria"].map((id) => ({ kind: "token" as const, id, patch: { hidden: true } })),
    });
    expect(store.list("token").every(({ hidden }) => hidden)).toBe(true);

    gm({
      type: "entity.delete-many",
      related: true,
      entities: ["t-goblin", "t-assassin"].map((id) => ({ kind: "token" as const, id })),
    });
    expect(store.list("token").map(({ id }) => id)).toEqual(["t-aria"]);
    expect(store.list("npc")).toEqual([]);
    gm({ type: "history.undo" });
    expect(store.list("npc")).toHaveLength(2);
  });

  it("lets players move only their own", () => {
    const { table, ana } = createEncounter();
    const move = (ids: string[]) => () =>
      table.execute(ana, {
        type: "token.move-many",
        moves: ids.map((tokenId) => ({ tokenId, path: [{ x: 3, y: 3 }] })),
      });
    expect(codeOf(move(["t-aria"]))).toBeUndefined();
    expect(codeOf(move(["t-aria", "t-goblin"]))).toBe("forbidden");
    // One that they do not see must look the same as one that does not exist.
    expect(codeOf(move(["t-assassin"]))).toBe(codeOf(move(["nobody"])));
  });
});

describe("pause", () => {
  it("stops the players, not the GM, and everybody knows", () => {
    const { table, gm, ana } = createEncounter();
    gm({ type: "entity.update", kind: "campaign", id: "main", patch: { paused: true } });
    const move: Command = { type: "token.move", tokenId: "t-aria", path: [{ x: 2, y: 2 }] };
    expect(codeOf(() => table.execute(ana, move))).toBe("paused");
    expect(table.view(ana).get("campaign:main")).toMatchObject({ paused: true });
    gm(move);
    gm({ type: "entity.update", kind: "campaign", id: "main", patch: { paused: false } });
    expect(codeOf(() => table.execute(ana, move))).toBeUndefined();
  });
});
