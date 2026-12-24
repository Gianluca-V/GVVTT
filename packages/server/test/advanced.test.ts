import { describe, expect, it } from "vitest";
import type { Actor, Command } from "../src/index";
import { createEncounter, GM } from "./helpers";

type Context = ReturnType<typeof createEncounter>;
type Seen = Record<string, unknown>;
type Saved = Record<string, any>;

const tableWith = (face = 10) => {
  const context = createEncounter(face);
  const { table, store } = context;
  const get = (kind: "character" | "npc" | "token" | "combat", id: string) =>
    store.get(kind, id) as unknown as Saved;
  const run = <T = Seen>(actor: Actor, command: Command) => table.execute(actor, command) as T;
  const seenBy = (actor: Actor, key: string) => table.view(actor).get(key) as Seen | undefined;
  return { ...context, get, run, seenBy };
};
const give = ({ gm }: Context, patch: object) =>
  gm({ type: "entity.update", kind: "character", id: "aria", patch } as Command);
const shot = {
  type: "roll.attack",
  actor: { kind: "character", id: "aria" },
  attack: { kind: "weapon", entryId: "bow" },
  tokenId: "t-aria",
  targetTokenId: "t-goblin",
} as const satisfies Command;

describe("ammunition", () => {
  const quiver = (quantity: number) => [
    { id: "bow", itemId: "longbow", equipped: true },
    { id: "quiver", itemId: "arrows", quantity },
  ];

  it("is not counted for whoever carries none", () => {
    const { run, ana } = tableWith();
    expect(run(ana, shot)).not.toHaveProperty("ammunition");
  });

  it("goes down with each shot, can be undone and gathered", () => {
    const context = tableWith();
    const { run, ana, gm, get } = context;
    give(context, { inventory: quiver(1) });
    expect(run(ana, shot)).toMatchObject({ kind: "attack", ammunition: { left: 19 } });
    expect(run(ana, shot)).toMatchObject({ ammunition: { left: 18 } });
    gm({ type: "history.undo" });
    expect(get("character", "aria").inventory[1]).toMatchObject({ opened: 1, fired: 1 });
    run(ana, shot);
    expect(run(ana, { type: "ammunition.recover", characterId: "aria" })).toMatchObject({ count: 1 });
    expect(get("character", "aria").inventory[1]).toMatchObject({ quantity: 1, opened: 1 });
  });

  it("does not shoot without any left", () => {
    const context = tableWith();
    give(context, { inventory: quiver(0) });
    expect(() => context.run(context.ana, shot)).toThrow(/nothing left/);
    expect(context.table.rolls()).toHaveLength(0);
  });

  it("belongs to its owner", () => {
    const { run, beto } = tableWith();
    expect(() => run(beto, { type: "ammunition.recover", characterId: "aria" })).toThrow(/cannot run/);
  });
});

describe("cover", () => {
  it("comes from the map, unless whoever rolls says something else", () => {
    const { run, gm } = tableWith();
    gm({ type: "entity.delete", kind: "token", id: "t-assassin" });
    // Walls only count where the scene works out what everybody sees.
    const patch = { fog: true, autoVision: true };
    gm({ type: "entity.update", kind: "scene", id: "cave", patch });
    expect(run(GM, shot)).not.toHaveProperty("attack.cover");
    gm({
      type: "wall.place",
      sceneId: "cave",
      walls: [{ from: { x: 6, y: 0.5 }, to: { x: 6, y: 3 } }],
    });
    expect(run(GM, shot)).toMatchObject({ attack: { cover: "half" } });
    expect(run(GM, { ...shot, options: { cover: "three-quarters" } })).toMatchObject({
      attack: { cover: "three-quarters" },
    });
  });

  it("never tells a player that somebody hides in between", () => {
    const { run, ana } = tableWith();
    // The assassin stands between both, out of sight.
    expect(run(GM, shot)).toMatchObject({ attack: { cover: "half" } });
    expect(run(ana, shot)).not.toHaveProperty("attack.cover");
  });
});

describe("speed", () => {
  const step = (x: number) => ({ x, y: 0, elevation: 0 });
  const fight = (context: ReturnType<typeof tableWith>) =>
    context.gm({ type: "combat.start", sceneId: "cave", tokenIds: ["t-aria", "t-goblin"] });

  it("counts what each one walked in their turn, twice over difficult terrain", () => {
    const context = tableWith();
    const { gm, run, ana, beto, get, seenBy } = context;
    gm({ type: "entity.create", kind: "region", data: {
      ...{ id: "mud", sceneId: "cave", name: "Barro", difficult: true },
      areas: [{ x: 2, y: 0, columns: 1, rows: 1 }],
    } });
    fight(context);
    run(ana, { type: "token.move", tokenId: "t-aria", path: [step(3)] });
    expect(get("combat", "cave").walked).toEqual({ "t-aria": 20 });
    expect(seenBy(ana, "combat:cave")).toMatchObject({ walked: { "t-aria": 20 } });
    expect(seenBy(beto, "combat:cave")).not.toHaveProperty("walked");
    gm({ type: "combat.next", sceneId: "cave" });
    gm({ type: "combat.next", sceneId: "cave" });
    expect(get("combat", "cave").walked).toBeUndefined();
  });

  it("does not count anything outside of a fight, and undoing gives it back", () => {
    const context = tableWith();
    const { gm, run, ana, get } = context;
    run(ana, { type: "token.move", tokenId: "t-aria", path: [step(1)] });
    fight(context);
    run(ana, { type: "token.move", tokenId: "t-aria", path: [step(2)] });
    gm({ type: "history.undo" });
    expect(get("combat", "cave").walked).toBeUndefined();
  });
});

describe("blind rolls", () => {
  it("only show the result to the GM", () => {
    const { run, ana, beto, seenBy } = tableWith();
    const result = run(ana, { type: "roll.formula", formula: "1d20 + 77", blind: true });
    expect(result).toEqual({ rollId: 1, blind: true });
    expect(seenBy(ana, "roll:1")).toMatchObject({ blind: true, kind: "formula" });
    expect(JSON.stringify({ ...(seenBy(ana, "roll:1") as object), at: "" })).not.toMatch(/87|total|result/);
    expect(seenBy(beto, "roll:1")).toBeUndefined();
    expect(seenBy(GM, "roll:1")).toMatchObject({ result: { roll: { total: 87 } } });
  });

  it("can be asked for, and nobody learns who made it", () => {
    const { run, gm, ana, beto, seenBy } = tableWith();
    const { id } = gm({
      ...{ type: "request.open", sceneId: "cave", tokenIds: ["t-aria"], dc: 10 },
      ...{ test: { kind: "skill", skill: "insight" }, showsDc: true, blind: true },
    } as Command) as { id: string };
    run(ana, { type: "request.roll", requestId: id, tokenId: "t-aria" });
    for (const player of [ana, beto]) {
      const { entries } = seenBy(player, `request:${id}`) as { entries: object[] };
      expect(entries).toEqual([{ tokenId: "t-aria", rolled: true }]);
    }
    expect(seenBy(GM, `request:${id}`)).toMatchObject({ entries: [{ total: 10, success: true }] });
    expect(JSON.stringify(seenBy(ana, "roll:1"))).not.toContain("result");
    expect(seenBy(ana, "roll:1")).toMatchObject({ test: { skill: "insight" } });
  });
});

describe("creatures that cast", () => {
  const withMage = () => {
    const context = tableWith();
    context.gm({ type: "entity.create", kind: "npc", data: {
      ...{ id: "mage", name: "Maga", ac: 12, maxHp: 30, abilities: { int: 16 } },
      spellcasting: { ability: "int", slots: [1], spells: [
        { spellId: "fire-bolt" }, { spellId: "fireball", uses: 1 }, { spellId: "magic-missile" },
      ] },
    } });
    return context;
  };
  const cast = (spellId: string) => ({ type: "spell.cast", npcId: "mage", spellId }) as const;

  it("spend their uses and their slots, and nothing at will", () => {
    const { run, get } = withMage();
    expect(run(GM, cast("fireball"))).toMatchObject({ save: { ability: "dex", dc: { total: 13 } } });
    expect(() => run(GM, cast("fireball"))).toThrow(/today/);
    run(GM, cast("magic-missile"));
    expect(() => run(GM, cast("magic-missile"))).toThrow(/slots left/);
    run(GM, cast("fire-bolt"));
    run(GM, cast("fire-bolt"));
    expect(get("npc", "mage")).toMatchObject({ spellUses: { fireball: 1 }, spellSlotsSpent: [1] });
  });

  it("roll the attack and the damage of their spells", () => {
    const { run } = withMage();
    const roll = { actor: { kind: "npc", id: "mage" }, attack: { kind: "spell", spellId: "fire-bolt" } } as const;
    expect(run(GM, { type: "roll.attack", ...roll })).toMatchObject({ attack: { d20: { total: 15 } } });
    expect(run(GM, { type: "roll.damage", ...roll })).toMatchObject({ kind: "damage" });
  });

  it("need somebody to cast", () => {
    const { run } = withMage();
    expect(() => run(GM, { type: "spell.cast", spellId: "fireball" })).toThrow(/needs a character/);
    expect(() => run(GM, { ...cast("fireball"), characterId: "aria" })).toThrow(/needs a character/);
  });
});

describe("other bodies", () => {
  const take = (kind: "wild-shape" | "polymorph", more: object = {}) =>
    ({ type: "form.take", characterId: "aria", kind, creatureId: "brown-bear", ...more }) as Command;

  it("changes the token, fights as a creature and goes back to its looks", () => {
    const { run, ana, get, seenBy, table } = tableWith();
    const before = get("token", "t-aria");
    run(ana, take("wild-shape"));
    expect(get("token", "t-aria")).toMatchObject({ size: "large", model: "creature-brown-bear" });
    const sheet = seenBy(ana, "sheet:character:aria") as { form: { actions: { id: string; attack?: object }[] } };
    const bite = sheet.form.actions.find(({ attack }) => attack)?.id ?? "";
    expect(
      run(ana, {
        type: "roll.attack",
        actor: { kind: "character", id: "aria" },
        attack: { kind: "action", actionId: bite },
      }),
    ).toMatchObject({ kind: "attack" });
    // From one body to another, it still remembers the first one.
    run(ana, take("wild-shape", { creatureId: "wolf" }));
    run(ana, { type: "form.leave", characterId: "aria" });
    expect(get("token", "t-aria")).toEqual(before);
    expect(table.characterSheet("aria").form).toBeUndefined();
    expect(() => run(ana, { type: "form.leave", characterId: "aria" })).toThrow(/own body/);
  });

  it("ends a polymorph with its hit points, and what is left hurts", () => {
    const { run, ana, get } = tableWith();
    const { temporaryHp } = run<{ temporaryHp: number }>(ana, take("polymorph"));
    expect(get("character", "aria").temporaryHp).toBe(temporaryHp);
    run(GM, { type: "hp.adjust", actor: { kind: "character", id: "aria" }, damage: temporaryHp + 2 });
    expect(get("character", "aria")).toMatchObject({ damageTaken: 2, temporaryHp: 0 });
    expect(get("character", "aria")).not.toHaveProperty("form");
    expect(get("token", "t-aria").size).not.toBe("large");
  });

  it("ends with the concentration of whoever keeps it", () => {
    const { run, gm, get } = tableWith();
    const goblin = { kind: "npc", id: "goblin" } as const;
    gm({ type: "concentration.set", actor: goblin, on: { name: "Polimorfar" } });
    run(GM, take("polymorph", { keptBy: goblin }));
    gm({ type: "concentration.set", actor: goblin });
    expect(get("character", "aria")).not.toHaveProperty("form");
  });

  it("does not let players look into the creatures of the GM, nor change others", () => {
    const { run, ana, beto } = tableWith();
    expect(() => run(ana, take("polymorph", { creatureId: undefined, npcId: "goblin" }))).toThrow(/cannot run/);
    expect(() => run(beto, take("wild-shape"))).toThrow(/cannot run/);
  });
});

describe("summons", () => {
  const aria = { kind: "character", id: "aria" } as const;
  const call = (context: ReturnType<typeof tableWith>, more: object = {}) =>
    context.gm({
      ...{ type: "creature.summon", creatureId: "wolf", count: 2, by: aria },
      ...{ sceneId: "cave", at: { x: 0, y: 0 }, ...more },
    } as Command) as { npcIds: string[]; tokenIds: string[] };

  it("obey the player of whoever called them, on free squares", () => {
    const context = tableWith();
    const { run, ana, beto, get, seenBy } = context;
    const { npcIds, tokenIds } = call(context);
    const [wolf = "", other = ""] = npcIds;
    const spots = tokenIds.map((id) => JSON.stringify(get("token", id).position));
    expect(new Set([...spots, JSON.stringify(get("token", "t-aria").position)]).size).toBe(3);
    expect(get("npc", other).name).toMatch(/ 2$/);
    expect(seenBy(ana, `npc:${wolf}`)).toMatchObject({ id: wolf, master: "aria" });
    expect(seenBy(ana, `sheet:npc:${wolf}`)).toHaveProperty("actions");
    expect(seenBy(ana, `token:${tokenIds[0]}`)).toMatchObject({ npcId: wolf });
    expect(seenBy(beto, `npc:${wolf}`)).toBeUndefined();
    expect(seenBy(beto, `token:${tokenIds[0]}`)).not.toHaveProperty("npcId");
    run(ana, { type: "hp.adjust", actor: { kind: "npc", id: wolf }, damage: 1 });
    expect(() => run(beto, { type: "hp.adjust", actor: { kind: "npc", id: wolf }, damage: 1 })).toThrow();
    expect(() => run(ana, { type: "creature.dismiss", npcIds: ["goblin"] })).toThrow(/cannot run/);
    run(ana, { type: "creature.dismiss", npcIds });
    expect(context.store.get("npc", wolf)).toBeUndefined();
    expect(context.store.get("token", tokenIds[0] ?? "")).toBeUndefined();
  });

  it("keeps to the GM what the GM wrote about them", () => {
    const context = tableWith();
    context.gm({ type: "entity.update", kind: "npc", id: "goblin", patch: { backstory: "SECRET-PAST" } });
    const { npcIds } = call(context, { creatureId: undefined, npcId: "goblin", count: 1 });
    const seen = JSON.stringify([...context.table.view(context.ana).values()]);
    expect(seen).toContain(npcIds[0]);
    expect(seen).not.toMatch(/SECRET-PAST|SECRET-GOBLIN/);
  });

  it("joins the fight after the caller and leaves with their concentration, in one change", () => {
    const context = tableWith();
    const { gm, get, store } = context;
    gm({ type: "combat.start", sceneId: "cave", tokenIds: ["t-aria", "t-goblin"] });
    const { npcIds, tokenIds } = call(context, { concentration: true });
    const order = () => get("combat", "cave").entries.map(({ tokenId }: { tokenId: string }) => tokenId);
    expect(order()).toEqual(["t-aria", ...tokenIds, "t-goblin"]);
    gm({ type: "concentration.set", actor: aria });
    expect(order()).toEqual(["t-aria", "t-goblin"]);
    expect(store.get("npc", npcIds[0] ?? "")).toBeUndefined();
    gm({ type: "history.undo" });
    expect(order()).toHaveLength(4);
  });

  it("is only for the GM", () => {
    const { run, ana } = tableWith();
    expect(() =>
      run(ana, { type: "creature.summon", creatureId: "wolf", by: aria, sceneId: "cave", at: { x: 0, y: 0 } }),
    ).toThrow(/cannot run/);
  });
});
