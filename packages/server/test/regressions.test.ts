import { describe, expect, it, vi } from "vitest";
import type { Command } from "../src/index";
import { createEncounter, createTable, GM } from "./helpers";

const aria = { kind: "character", id: "aria" } as const;
const bow = { kind: "weapon", entryId: "bow" } as const;

function failure(run: () => unknown): { code?: string; message?: string } | undefined {
  try {
    run();
    return undefined;
  } catch (error) {
    return error as { code?: string; message?: string };
  }
}

describe("content that cannot be computed (S8, S9)", () => {
  const features = [
    { id: "broken", name: "Rota", effects: [{ target: "attack", bonus: "1d@prof" }] },
  ];

  it("is rejected without saving anything or breaking the view of anyone", () => {
    const { table, store, gm, ana, beto } = createEncounter();
    const commands: [typeof GM, Command][] = [
      [ana, { type: "entity.update", kind: "character", id: "aria", patch: { features } }],
      [
        GM,
        {
          type: "entity.create-many",
          entities: [
            { kind: "journal", data: { id: "extra", title: "Extra" } },
            { kind: "character", data: { id: "zed", name: "Zed", features } },
          ],
        },
      ],
    ];
    for (const [actor, command] of commands) {
      const before = JSON.stringify([store.list("character"), store.history(100)]);
      expect(failure(() => table.execute(actor, command))).toMatchObject({ code: "invalid" });
      expect(JSON.stringify([store.list("character"), store.history(100)])).toBe(before);
    }
    for (const actor of [GM, ana, beto]) expect(() => table.view(actor)).not.toThrow();
    expect(() => gm({ type: "roll.formula", formula: "1d20" })).not.toThrow();
  });
});

describe("tokens whose NPC was deleted (S7, S10)", () => {
  it("do not stop attacks nor reveal the id of the NPC", () => {
    const { table, gm, ana } = createEncounter();
    gm({ type: "token.move", tokenId: "t-goblin", path: [{ x: 1, y: 1 }] });
    gm({ type: "entity.delete", kind: "npc", id: "goblin" });
    const shoot = (targetTokenId?: string) => () =>
      table.execute(ana, {
        type: "roll.attack",
        actor: aria,
        attack: bow,
        tokenId: "t-aria",
        ...(targetTokenId ? { targetTokenId } : {}),
      });
    expect(failure(shoot())).toBeUndefined();
    expect(failure(shoot("t-goblin"))).toBeUndefined();
  });
});

describe("undo after redo (S9)", () => {
  it("reverts the redone change, which is the latest in effect", () => {
    const { store, gm } = createTable();
    gm({ type: "entity.create", kind: "journal", data: { id: "one", title: "1" } });
    gm({ type: "entity.create", kind: "journal", data: { id: "two", title: "2" } });
    const { changeId } = gm({ type: "history.undo" }) as { changeId: number };
    gm({ type: "history.undo", changeId });
    gm({ type: "history.undo" });
    expect(store.list("journal").map(({ id }) => id)).toEqual(["one"]);
  });
});

describe("hidden tokens and scenes (S10)", () => {
  it("answers the same for a hidden token and a missing one in every roll", () => {
    const { table, gm, ana } = createEncounter();
    gm({
      type: "entity.update",
      kind: "character",
      id: "aria",
      patch: {
        classes: [{ classId: "cleric", level: 1 }],
        spells: [{ spellId: "cure-wounds" }],
      },
    });
    const rolls = (tokenId: string): Command[] => [
      { type: "roll.test", actor: aria, test: { kind: "initiative" }, tokenId },
      { type: "roll.healing", actor: aria, spellId: "cure-wounds", tokenId },
    ];
    const answers = (tokenId: string) =>
      rolls(tokenId).map((command) => {
        const error = failure(() => table.execute(ana, command));
        return [error?.code, error?.message?.replaceAll(tokenId, "ID")];
      });
    expect(answers("t-assassin")).toEqual(answers("t-missing"));
  });

  it("does not show players what a public roll of the GM knows about a hidden token", () => {
    const { table, gm, ana, beto } = createEncounter();
    gm({
      type: "roll.attack",
      actor: aria,
      attack: bow,
      tokenId: "t-aria",
      targetTokenId: "t-assassin",
    });
    for (const player of [ana, beto]) {
      const rolls = [...table.view(player)].filter(([key]) => key.startsWith("roll:"));
      expect(JSON.stringify(rolls)).not.toMatch(/"distance"|enemy-adjacent/);
    }
  });

  it("keeps an own token on an invisible scene unknown to players", () => {
    const { table, store, gm, ana, beto } = createEncounter();
    gm({
      type: "entity.create-many",
      entities: [
        { kind: "scene", data: { id: "vault", name: "Bóveda", columns: 7, rows: 5 } },
        {
          kind: "token",
          data: {
            id: "aria-2",
            sceneId: "vault",
            actor: aria,
            name: "SECRET-GHOST",
            position: { x: 0, y: 0 },
          },
        },
      ],
    });
    const move = (tokenId: string, x: number) =>
      failure(() => table.execute(ana, { type: "token.move", tokenId, path: [{ x, y: 0 }] }));
    const missing = move("t-missing", 3);
    for (const x of [3, 30]) {
      const error = move("aria-2", x);
      expect(error?.code).toBe(missing?.code);
      expect(error?.message).not.toContain("vault");
    }
    expect(store.get("token", "aria-2")?.position.x).toBe(0);

    failure(() =>
      table.execute(ana, {
        type: "roll.test",
        actor: aria,
        test: { kind: "initiative" },
        tokenId: "aria-2",
      }),
    );
    expect(JSON.stringify([...table.view(beto)])).not.toContain("SECRET-GHOST");
  });
});

describe("isolation", () => {
  it("keeps the view and the commands working when one sheet cannot be computed", () => {
    const { table, gm, ana } = createEncounter();
    const compute = table.npcSheet.bind(table);
    table.npcSheet = (id) => {
      if (id === "goblin") throw new Error("broken");
      return compute(id);
    };
    const silence = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(table.view(GM).get("sheet:npc:goblin")).toEqual({ unavailable: true });
    expect(table.view(GM).has("sheet:npc:assassin")).toBe(true);
    expect(table.view(ana).get("token:t-goblin")).toMatchObject({ name: "goblin" });
    table.subscribe(() => {
      throw new Error("listener");
    });
    expect(() => gm({ type: "roll.formula", formula: "1d20" })).not.toThrow();
    silence.mockRestore();
  });

  it("rejects custom content that would break a character that uses it", () => {
    const { gm } = createEncounter();
    const effects = [{ target: "ac" as const, bonus: "1d@level" }];
    const data = { id: "bad", name: "Bad", kind: "gear", effects };
    expect(failure(() => gm({ type: "entity.create", kind: "item", data }))).toMatchObject({
      code: "invalid",
    });
  });
});

describe("players and their characters", () => {
  it("lets the GM assign a character that someone else created", () => {
    const { table, gm, beto } = createEncounter();
    gm({ type: "entity.create", kind: "character", data: { id: "zed", name: "Zed" } });
    const edit: Command = {
      type: "entity.update",
      kind: "character",
      id: "zed",
      patch: { notes: "x" },
    };
    expect(failure(() => table.execute(beto, edit))).toMatchObject({ code: "forbidden" });
    gm({ type: "player.update", playerId: "beto", patch: { characterIds: ["zed"] } });
    expect(failure(() => table.execute(beto, edit))).toBeUndefined();
    const unknown: Command = {
      type: "player.update",
      playerId: "beto",
      patch: { characterIds: ["nobody"] },
    };
    expect(failure(() => gm(unknown))).toMatchObject({ code: "invalid" });
    expect(failure(() => table.execute(beto, unknown))).toMatchObject({ code: "forbidden" });
  });

  it("removes a player, whose key stops working", () => {
    const { table, gm, invite } = createEncounter();
    expect(table.authenticate(invite.key)).toBeDefined();
    gm({ type: "player.remove", playerId: invite.playerId });
    expect(table.authenticate(invite.key)).toBeUndefined();
  });
});

describe("other reported cases", () => {
  it("lets the GM hide a token whose NPC was deleted", () => {
    const { store, gm } = createEncounter();
    gm({ type: "entity.delete", kind: "npc", id: "goblin" });
    gm({ type: "entity.update", kind: "token", id: "t-goblin", patch: { hidden: true } });
    expect(store.get("token", "t-goblin")?.hidden).toBe(true);
  });

  it("does not reveal a custom item that replaces an SRD item", () => {
    const { table, gm, ana } = createEncounter();
    const data = { id: "rope", name: "SECRET-ROPE", kind: "gear" };
    gm({ type: "entity.create", kind: "item", data });
    const command: Command = {
      type: "entity.update",
      kind: "character",
      id: "aria",
      patch: { inventory: [{ id: "r", itemId: "rope" }] },
    };
    expect(failure(() => table.execute(ana, command))).toMatchObject({ code: "not-found" });
  });

  it("rolls the damage of an NPC action that only asks for a save", () => {
    const { gm } = createEncounter();
    const breath = {
      id: "breath",
      name: "Aliento",
      save: {
        ability: "dex",
        dc: 13,
        onSuccess: "half",
        damage: [{ formula: "2d6", type: "fire" }],
      },
    };
    gm({ type: "entity.update", kind: "npc", id: "goblin", patch: { actions: [breath] } });
    expect(
      gm({
        type: "roll.damage",
        actor: { kind: "npc", id: "goblin" },
        attack: { kind: "action", actionId: "breath" },
      }),
    ).toMatchObject({ damage: { total: 12 } });
  });

  it("walks undo and redo as many times as needed", () => {
    const { store, gm } = createTable();
    const title = () => store.get("journal", "a")?.title;
    const undo = (changeId?: number) =>
      (
        gm({ type: "history.undo", ...(changeId ? { changeId } : {}) }) as { changeId: number }
      ).changeId;
    gm({ type: "entity.create", kind: "journal", data: { id: "a", title: "1" } });
    gm({ type: "entity.update", kind: "journal", id: "a", patch: { title: "2" } });
    const redo = undo(undo());
    expect(title()).toBe("2");
    undo(redo);
    expect(title()).toBe("1");
    undo();
    expect(title()).toBeUndefined();
  });
});

describe("roll log after the map changes", () => {
  it("keeps the rolls of players and forgets those the GM made on a hidden scene", () => {
    const { table, gm, ana, beto } = createEncounter();
    const test = { kind: "initiative" } as const;
    const roll = (actor: typeof GM) =>
      table.execute(actor, { type: "roll.test", actor: aria, test, tokenId: "t-aria" }) as {
        rollId: number;
      };
    const own = `roll:${roll(ana).rollId}`;
    const byGm = `roll:${roll(GM).rollId}`;
    const patch = { visible: false };
    gm({ type: "entity.update", kind: "token", id: "t-aria", patch: { name: "SECRET-ALIAS" } });
    gm({ type: "entity.update", kind: "scene", id: "cave", patch });
    for (const player of [ana, beto]) {
      expect(table.view(player).get(own)).toMatchObject({ actorName: "Aria", result: {} });
      expect(table.view(player).has(byGm)).toBe(false);
      expect(JSON.stringify([...table.view(player)])).not.toContain("SECRET-ALIAS");
    }
  });
});
