import { describe, expect, it } from "vitest";
import { type Actor, type Command, TableError } from "../src/index";
import { createEncounter, createTable, GM } from "./helpers";

const codeOf = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    if (error instanceof TableError) return error.code;
    throw error;
  }
  return "no-error";
};

describe("content", () => {
  it("creates an id from the name and avoids collisions", () => {
    const { gm } = createTable();
    const create = () =>
      gm({ type: "entity.create", kind: "journal", data: { title: "La Taberna Ñandú" } });
    expect(create()).toMatchObject({ id: "la-taberna-nandu" });
    expect(create()).toMatchObject({ id: "la-taberna-nandu-2" });
  });

  it("rejects invalid data and unknown references without saving anything", () => {
    const { gm, store } = createTable();
    const token = { sceneId: "nowhere", name: "X", position: { x: 0, y: 0, elevation: 0 } };
    expect(codeOf(() => gm({ type: "entity.create", kind: "token", data: token }))).toBe(
      "invalid",
    );
    expect(codeOf(() => gm({ type: "entity.create", kind: "npc", data: { name: "X" } }))).toBe(
      "invalid",
    );
    expect(store.list("token")).toHaveLength(0);
    expect(store.history(10)).toHaveLength(0);
  });

  it("warns about content that a character references but does not exist", () => {
    const { gm } = createTable();
    const data = { name: "Aria", species: "martian" };
    expect(gm({ type: "entity.create", kind: "character", data })).toMatchObject({
      warnings: ["species:martian"],
    });
  });

  it("uses custom items in the sheet as soon as they exist", () => {
    const { gm, table } = createTable();
    gm({
      type: "entity.create",
      kind: "item",
      data: {
        id: "ring",
        name: "Anillo",
        kind: "gear",
        effects: [{ target: "ac", bonus: "2" }],
      },
    });
    gm({
      type: "entity.create",
      kind: "character",
      data: { id: "aria", name: "Aria", inventory: [{ id: "r", itemId: "ring", equipped: true }] },
    });
    expect(table.characterSheet("aria").ac.total).toBe(12);
    gm({
      type: "entity.update",
      kind: "item",
      id: "ring",
      patch: { effects: [{ target: "ac", bonus: "3" }] },
    });
    expect(table.characterSheet("aria").ac.total).toBe(13);
  });

  it("creates several entities as one change", () => {
    const { gm, store } = createTable();
    const good = { kind: "journal" as const, data: { title: "A" } };
    const bad = { kind: "npc" as const, data: { name: "sin CA" } };
    expect(codeOf(() => gm({ type: "entity.create-many", entities: [good, bad] }))).toBe(
      "invalid",
    );
    expect(store.list("journal")).toHaveLength(0);
    gm({ type: "entity.create-many", entities: [good, good] });
    gm({ type: "history.undo" });
    expect(store.list("journal")).toHaveLength(0);
  });
});

describe("undo and trash", () => {
  it("undoes and redoes a change", () => {
    const { gm, store } = createTable();
    gm({ type: "entity.create", kind: "journal", data: { id: "a", title: "Uno" } });
    gm({ type: "entity.update", kind: "journal", id: "a", patch: { title: "Dos" } });
    const undone = gm({ type: "history.undo" }) as { changeId: number };
    expect(store.get("journal", "a")?.title).toBe("Uno");
    gm({ type: "history.undo", changeId: undone.changeId });
    expect(store.get("journal", "a")?.title).toBe("Dos");
  });

  it("walks back one change at a time", () => {
    const { gm, store } = createTable();
    gm({ type: "entity.create", kind: "journal", data: { id: "a", title: "Uno" } });
    gm({ type: "entity.update", kind: "journal", id: "a", patch: { title: "Dos" } });
    gm({ type: "history.undo" });
    gm({ type: "history.undo" });
    expect(store.get("journal", "a")).toBeUndefined();
    expect(codeOf(() => gm({ type: "history.undo" }))).toBe("nothing-to-undo");
  });

  it("refuses to undo a change that later edits depend on", () => {
    const { gm, store } = createTable();
    gm({ type: "entity.create", kind: "journal", data: { id: "a", title: "Uno" } });
    const update = (title: string) =>
      gm({ type: "entity.update", kind: "journal", id: "a", patch: { title } });
    const { changeId } = update("Dos") as { changeId: number };
    update("Tres");
    expect(codeOf(() => gm({ type: "history.undo", changeId }))).toBe("conflict");
    expect(store.get("journal", "a")?.title).toBe("Tres");
  });

  it("moves deletions to the trash and restores them", () => {
    const { gm, store } = createTable();
    gm({ type: "entity.create", kind: "journal", data: { id: "a", title: "Uno" } });
    gm({ type: "entity.delete", kind: "journal", id: "a" });
    expect(store.get("journal", "a")).toBeUndefined();
    expect(store.trash()).toMatchObject([{ kind: "journal", id: "a" }]);
    gm({ type: "entity.restore", kind: "journal", id: "a" });
    expect(store.get("journal", "a")?.title).toBe("Uno");
    expect(store.trash()).toEqual([]);
  });
});

describe("permissions", () => {
  it("lets players do nothing that belongs to the GM", () => {
    const { table, ana } = createEncounter();
    const commands: Command[] = [
      { type: "entity.create", kind: "npc", data: { name: "X", ac: 1, maxHp: 1 } },
      { type: "entity.create-many", entities: [{ kind: "journal", data: { title: "X" } }] },
      { type: "entity.update", kind: "scene", id: "cave", patch: { name: "X" } },
      { type: "entity.delete", kind: "character", id: "aria" },
      { type: "entity.restore", kind: "journal", id: "a" },
      { type: "history.undo" },
      { type: "player.invite", name: "X" },
      { type: "player.new-key", playerId: "ana" },
      { type: "player.update", playerId: "ana", patch: { characterIds: ["aria"] } },
      { type: "player.remove", playerId: "beto" },
      { type: "fog.set", sceneId: "cave", area: { x: 0, y: 0, width: 1, height: 1 }, revealed: true },
      { type: "combat.start", sceneId: "cave", tokenIds: ["t-aria"] },
      { type: "combat.next", sceneId: "cave" },
      { type: "combat.end", sceneId: "cave" },
      { type: "hp.adjust", actor: { kind: "npc", id: "goblin" }, damage: 5 },
      { type: "token.move", tokenId: "t-goblin", path: [{ x: 5, y: 0, elevation: 0 }] },
      { type: "roll.test", actor: { kind: "npc", id: "goblin" }, test: { kind: "initiative" } },
    ];
    for (const command of commands) {
      expect(codeOf(() => table.execute(ana, command)), command.type).toBe("forbidden");
    }
  });

  it("lets players edit their own character only", () => {
    const { table, ana, beto, store } = createEncounter();
    const update: Command = {
      type: "entity.update",
      kind: "character",
      id: "aria",
      patch: { notes: "hola" },
    };
    expect(codeOf(() => table.execute(beto, update))).toBe("forbidden");
    table.execute(ana, update);
    expect(store.get("character", "aria")?.notes).toBe("hola");
  });

  it("does not let anyone change an id or edit players as content", () => {
    const { gm } = createEncounter();
    const patch = { id: "other" };
    expect(codeOf(() => gm({ type: "entity.update", kind: "npc", id: "goblin", patch }))).toBe(
      "invalid",
    );
    const command = { type: "entity.create", kind: "player", data: {} } as unknown as Command;
    expect(codeOf(() => gm(command))).toBe("invalid");
  });

  it("answers the same for a hidden target and for one that does not exist", () => {
    const { table, ana } = createEncounter();
    const messageFor = (targetTokenId: string) => {
      try {
        table.execute(ana, {
          type: "roll.attack",
          actor: { kind: "character", id: "aria" },
          attack: { kind: "weapon", entryId: "bow" },
          tokenId: "t-aria",
          targetTokenId,
        });
      } catch (error) {
        const { code, message } = error as TableError;
        return { code, message: message.replace(targetTokenId, "?") };
      }
      return "no-error";
    };
    expect(messageFor("t-assassin")).toEqual(messageFor("t-missing"));
    expect(messageFor("t-assassin")).toMatchObject({ code: "not-found" });
  });
});

describe("what players can see", () => {
  const textFor = (table: ReturnType<typeof createEncounter>["table"], actor: Actor) =>
    JSON.stringify([...table.view(actor)]);

  it("never includes secrets, hidden tokens or stat blocks", () => {
    const { table, ana, beto } = createEncounter();
    expect(textFor(table, GM)).toContain("SECRET-GOBLIN");
    expect(textFor(table, ana)).not.toMatch(/SECRET-(?!ARIA)/);
    expect(textFor(table, ana)).toContain("SECRET-ARIA");
    expect(textFor(table, beto)).not.toContain("SECRET");
    expect(table.view(ana).has("npc:goblin")).toBe(false);
    expect(table.view(ana).get("token:t-goblin")).toMatchObject({ health: "healthy" });
    expect(textFor(table, ana)).not.toContain("maxHp\":10");
  });

  it("hides tokens under the fog until the GM reveals them", () => {
    const { table, gm, ana } = createEncounter();
    gm({ type: "entity.update", kind: "scene", id: "cave", patch: { fog: true } });
    expect(table.view(ana).has("token:t-goblin")).toBe(false);
    expect(table.view(ana).has("token:t-aria")).toBe(true);
    const area = { x: 5, y: 0, width: 3, height: 2 };
    gm({ type: "fog.set", sceneId: "cave", area, revealed: true });
    expect(table.view(ana).has("token:t-goblin")).toBe(true);
    gm({ type: "fog.set", sceneId: "cave", area, revealed: false });
    expect(table.view(ana).has("token:t-goblin")).toBe(false);
  });

  it("hides whole scenes and GM journal entries", () => {
    const { table, gm, ana } = createEncounter();
    gm({ type: "entity.create", kind: "journal", data: { id: "a", title: "Trama" } });
    gm({
      type: "entity.create",
      kind: "journal",
      data: { id: "b", title: "Rumores", visibility: "players" },
    });
    expect(table.view(ana).has("journal:a")).toBe(false);
    expect(table.view(ana).has("journal:b")).toBe(true);
    gm({ type: "entity.update", kind: "scene", id: "cave", patch: { visible: false } });
    expect([...table.view(ana).keys()].filter((key) => /^(scene|token)/.test(key))).toEqual([]);
  });

  it("shows custom items only when an own character carries them", () => {
    const { table, gm, ana } = createEncounter();
    const item = { id: "relic", name: "Reliquia", kind: "treasure" };
    gm({ type: "entity.create", kind: "item", data: item });
    expect(table.view(ana).has("item:relic")).toBe(false);
    gm({
      type: "entity.update",
      kind: "character",
      id: "aria",
      patch: { inventory: [{ id: "r", itemId: "relic" }] },
    });
    expect(table.view(ana).has("item:relic")).toBe(true);
  });
});

describe("secret items", () => {
  const relic: Command = {
    type: "entity.create",
    kind: "item",
    data: { id: "relic", name: "Reliquia", kind: "treasure" },
  };
  const carry = (...itemIds: string[]): Command => ({
    type: "entity.update",
    kind: "character",
    id: "aria",
    patch: { inventory: itemIds.map((itemId, index) => ({ id: `i${index}`, itemId })) },
  });

  it("cannot be discovered by guessing ids", () => {
    const { table, gm, ana } = createEncounter();
    gm(relic);
    const errorFor = (itemId: string) => {
      try {
        table.execute(ana, carry(itemId));
      } catch (error) {
        return (error as TableError).message.replace(itemId, "?");
      }
      return "no-error";
    };
    expect(errorFor("relic")).toBe(errorFor("nothing"));
    expect(errorFor("relic")).not.toBe("no-error");
    const create: Command = {
      type: "entity.create",
      kind: "character",
      data: { name: "Otra", inventory: [{ id: "r", itemId: "relic" }] },
    };
    expect(codeOf(() => table.execute(ana, create))).toBe("not-found");
    expect(errorFor("rope")).toBe("no-error");
  });

  it("stay editable once the GM hands them over", () => {
    const { table, gm, ana, store } = createEncounter();
    gm(relic);
    gm(carry("relic"));
    table.execute(ana, carry("relic", "rope"));
    expect(store.get("character", "aria")?.inventory).toHaveLength(2);
  });
});

describe("content cache", () => {
  it("survives changes that do not touch content", () => {
    const { table, gm } = createEncounter();
    const before = table.content();
    gm({ type: "token.move", tokenId: "t-goblin", path: [{ x: 7, y: 0, elevation: 0 }] });
    expect(table.content()).toBe(before);
    gm({ type: "entity.create", kind: "feat", data: { name: "Duro", category: "general" } });
    expect(table.content()).not.toBe(before);
    gm({ type: "history.undo" });
    expect(table.content().feats.has("duro")).toBe(false);
  });
});

describe("play", () => {
  const bowAttack = {
    actor: { kind: "character", id: "aria" },
    attack: { kind: "weapon", entryId: "bow" },
    tokenId: "t-aria",
    targetTokenId: "t-goblin",
  } as const;

  it("rolls an attack with the distance on the map", () => {
    const { table, ana } = createEncounter();
    const near = table.execute(ana, { type: "roll.attack", ...bowAttack });
    // 10 on the die + 2 DEX + 2 proficiency, at 30 feet.
    expect(near).toMatchObject({ distance: 30, attack: { d20: { total: 14, mode: "normal" } } });
  });

  it("does not reveal a hidden enemy through disadvantage", () => {
    const { table, gm, ana } = createEncounter();
    const mode = (actor: Actor) =>
      (
        table.execute(actor, { type: "roll.attack", ...bowAttack }) as {
          attack: { d20: { mode: string } };
        }
      ).attack.d20.mode;
    expect(mode(ana)).toBe("normal");
    gm({ type: "entity.update", kind: "token", id: "t-assassin", patch: { hidden: false } });
    expect(mode(ana)).toBe("disadvantage");
  });

  it("tells the GM and the player who the target of a roll was", () => {
    const { table, ana } = createEncounter();
    table.execute(ana, { type: "roll.attack", ...bowAttack });
    for (const actor of [GM, ana]) {
      const rolls = [...table.view(actor)].filter(([key]) => key.startsWith("roll:"));
      expect(rolls.map(([, roll]) => roll)).toMatchObject([{ targetName: "goblin" }]);
    }
  });

  it("never applies damage by itself", () => {
    const { table, gm, ana, store } = createEncounter();
    table.execute(ana, { type: "roll.damage", ...bowAttack, critical: false });
    expect(store.get("npc", "goblin")?.damageTaken).toBe(0);
    gm({ type: "hp.adjust", actor: { kind: "npc", id: "goblin" }, damage: 6 });
    expect(store.get("npc", "goblin")?.damageTaken).toBe(6);
    expect(table.view(ana).get("token:t-goblin")).toMatchObject({ health: "bloodied" });
  });

  it("adds a manual bonus to damage and healing and rejects options that do not apply", () => {
    const { table, gm, ana } = createEncounter(4);
    const total = (options?: object) => {
      const command = { type: "roll.damage", ...bowAttack, ...(options ? { options } : {}) };
      const { damage } = table.execute(ana, command as Command) as {
        damage: { total: number; components: { parts: object[] }[] };
      };
      return damage;
    };
    const base = total().total;
    expect(total({ bonus: "1d4+1" }).total).toBe(base + 5);
    expect(total({ bonus: "-2" }).total).toBe(base - 2);
    expect(total({ bonus: "2" }).components[0]?.parts.at(-1)).toMatchObject({
      source: { kind: "situation", id: "manual" },
      value: 2,
    });
    expect(() => total({ advantage: true })).toThrow(TableError);

    const cleric = { id: "cleric", name: "Clérigo", classes: [{ classId: "cleric", level: 1 }] };
    const spells = [{ spellId: "cure-wounds", classId: "cleric" }];
    gm({ type: "entity.create", kind: "character", data: { ...cleric, spells } });
    const heal = (options?: object) => {
      const actor = { kind: "character", id: "cleric" };
      const command = { type: "roll.healing", actor, spellId: "cure-wounds" };
      const { healing } = gm({ ...command, ...(options ? { options } : {}) } as Command) as {
        healing: { total: number };
      };
      return healing.total;
    };
    expect(heal({ bonus: "3" })).toBe(heal() + 3);
    expect(() => heal({ disadvantage: true })).toThrow(TableError);
  });

  it("shows NPC rolls to players without their breakdown, and secret rolls never", () => {
    const { table, gm, ana } = createEncounter();
    const roll = (secret: boolean) =>
      gm({
        type: "roll.attack",
        actor: { kind: "npc", id: "goblin" },
        attack: { kind: "action", actionId: "bite" },
        tokenId: "t-goblin",
        secret,
      }) as { rollId: number };
    const openId = roll(false).rollId;
    const open = table.view(ana).get(`roll:${openId}`);
    expect(open).toMatchObject({ actorName: "goblin", total: 14 });
    expect(JSON.stringify(open)).not.toContain("statblock");
    const { rollId } = roll(true);
    expect(table.view(ana).has(`roll:${rollId}`)).toBe(false);
    expect(table.view(GM).has(`roll:${rollId}`)).toBe(true);
  });

  it("moves a token along a path and reports the distance", () => {
    const { table, ana, store } = createEncounter();
    const at = (x: number, y: number) => ({ x, y, elevation: 0 });
    const move = (path: { x: number; y: number; elevation: number }[]): Command => ({
      type: "token.move",
      tokenId: "t-aria",
      path,
    });
    expect(table.execute(ana, move([at(1, 1), at(2, 1)]))).toMatchObject({ distance: 10 });
    expect(store.get("token", "t-aria")?.position).toEqual(at(2, 1));
    expect(codeOf(() => table.execute(ana, move([at(20, 0)])))).toBe("invalid");
  });

  it("runs initiative and skips nobody", () => {
    const { table, gm, ana, store } = createEncounter();
    gm({ type: "combat.start", sceneId: "cave", tokenIds: ["t-aria", "t-goblin", "t-assassin"] });
    expect(store.get("combat", "cave")).toMatchObject({ round: 1, turn: 0 });
    expect(store.get("combat", "cave")?.entries).toHaveLength(3);
    const seen = table.view(ana).get("combat:cave") as { entries: { tokenId: string }[] };
    expect(seen.entries.map(({ tokenId }) => tokenId).sort()).toEqual(["t-aria", "t-goblin"]);
    for (let turn = 0; turn < 3; turn++) gm({ type: "combat.next", sceneId: "cave" });
    expect(store.get("combat", "cave")).toMatchObject({ round: 2, turn: 0 });
    gm({ type: "combat.end", sceneId: "cave" });
    expect(store.get("combat", "cave")).toBeUndefined();
  });

  it("spends spell slots until none are left", () => {
    const { table, gm, ana } = createEncounter();
    gm({
      type: "entity.update",
      kind: "character",
      id: "aria",
      patch: {
        classes: [{ classId: "wizard", level: 1 }],
        spells: [{ spellId: "magic-missile" }, { spellId: "fire-bolt" }],
      },
    });
    const cast = (spellId: string) =>
      table.execute(ana, { type: "spell.cast", characterId: "aria", spellId });
    expect(cast("magic-missile")).toMatchObject({ projectiles: 3 });
    cast("magic-missile");
    expect(codeOf(() => cast("magic-missile"))).toBe("no-spell-slots");
    expect(codeOf(() => cast("fire-bolt"))).toBe("no-error");
  });

  it("spends pact slots only at their own level", () => {
    const { gm, store } = createTable();
    const classes = [{ classId: "warlock", level: 5 }];
    const spells = [{ spellId: "magic-missile" }];
    gm({ type: "entity.create", kind: "character", data: { id: "w", name: "W", classes, spells } });
    const cast = (slotLevel?: number) =>
      gm({
        type: "spell.cast",
        characterId: "w",
        spellId: "magic-missile",
        pact: true,
        ...(slotLevel === undefined ? {} : { slotLevel }),
      });
    expect(codeOf(() => cast(1))).toBe("invalid");
    expect(store.get("character", "w")?.pactSlotsSpent).toBe(0);
    expect(cast()).toMatchObject({ slotLevel: 3, projectiles: 5 });
    expect(cast(3)).toMatchObject({ slotLevel: 3 });
    expect(codeOf(() => cast())).toBe("no-spell-slots");
  });
});
