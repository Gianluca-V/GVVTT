import { describe, expect, it, vi } from "vitest";
import type { Actor, Command, Cue, StagedCue, Table } from "../src/index";
import { cueFor } from "../src/view";
import { createEncounter, GM } from "./helpers";

/** What each person sees while something runs. */
function watch(table: Table, run: () => void) {
  const staged: StagedCue[] = [];
  const stop = table.onCue((cue) => staged.push(cue));
  run();
  stop();
  return (actor: Actor): Cue[] => staged.flatMap((cue) => cueFor(table, actor, cue) ?? []);
}

function setUp() {
  const context = createEncounter();
  const { table, gm, ana } = context;
  gm({
    type: "entity.update",
    kind: "character",
    id: "aria",
    patch: {
      classes: [
        { classId: "wizard", level: 5 },
        { classId: "barbarian", level: 1 },
      ],
      spells: ["fireball", "fire-bolt", "cure-wounds", "sacred-flame"].map((spellId) => ({
        spellId,
        classId: "wizard",
      })),
      resources: [{ id: "second-wind", name: "Tomar aliento", max: 2, used: 0 }],
    },
  });
  const seen = (actor: Actor, command: Command) => watch(table, () => table.execute(actor, command));
  return { ...context, seen, asAna: (command: Command) => seen(ana, command) };
}

describe("what happens on the map", () => {
  it("shows a spell without an attack when it is cast, and its damage only where it arrives", () => {
    const { asAna, beto } = setUp();
    const cast = asAna({
      ...{ type: "spell.cast", characterId: "aria", spellId: "fireball", slotLevel: 3 },
      ...{ tokenId: "t-aria", targetTokenId: "t-goblin" },
    })(beto);
    expect(cast).toEqual([
      {
        happening: {
          ...{ kind: "spell", spellId: "fireball", school: "evocation", level: 3 },
          ...{ damage: "fire", moment: "full" },
        },
        tokenId: "t-aria",
        targetTokenId: "t-goblin",
      },
    ]);
    const attack = { kind: "spell", spellId: "fireball" } as const;
    const actor = { kind: "character", id: "aria" } as const;
    const roll = { type: "roll.damage", actor, attack } as const;
    expect(asAna({ ...roll, targetTokenId: "t-goblin" })(beto)[0]?.happening).toMatchObject({
      moment: "hit",
    });
    expect(asAna(roll)(beto)).toEqual([]);
  });

  it("shows the whole spell with its damage when nobody cast it before", () => {
    const { asAna, beto } = setUp();
    const actor = { kind: "character", id: "aria" } as const;
    const [cue] = asAna({
      type: "roll.damage",
      actor,
      attack: { kind: "spell", spellId: "sacred-flame" },
    })(beto);
    expect(cue?.happening).toMatchObject({ spellId: "sacred-flame", moment: "full" });
  });

  it("forgets a casting after a while", () => {
    const { asAna, beto } = setUp();
    vi.useFakeTimers();
    asAna({ type: "spell.cast", characterId: "aria", spellId: "cure-wounds", slotLevel: 1 });
    const actor = { kind: "character", id: "aria" } as const;
    const heal = { type: "roll.healing", actor, spellId: "cure-wounds", slotLevel: 1 } as const;
    expect(asAna(heal)(beto)).toEqual([]);
    vi.advanceTimersByTime(61_000);
    expect(asAna(heal)(beto)[0]?.happening).toMatchObject({ heals: true, moment: "full" });
    vi.useRealTimers();
  });

  it("prepares an attack with a circle and lets it fly with its roll", () => {
    const { asAna, beto } = setUp();
    const cast = asAna({ type: "spell.cast", characterId: "aria", spellId: "fire-bolt" })(beto);
    expect(cast[0]?.happening).toMatchObject({ moment: "circle" });
    const actor = { kind: "character", id: "aria" } as const;
    const attack = { kind: "spell", spellId: "fire-bolt" } as const;
    expect(asAna({ type: "roll.attack", actor, attack })(beto)[0]?.happening).toMatchObject({
      spellId: "fire-bolt",
      moment: "full",
    });
  });

  it("shows weapons, blows of creatures and where they arrive", () => {
    const { asAna, seen, beto } = setUp();
    const actor = { kind: "character", id: "aria" } as const;
    const bow = { kind: "weapon", entryId: "bow" } as const;
    expect(asAna({ type: "roll.attack", actor, attack: bow })(beto)[0]?.happening).toEqual({
      ...{ kind: "strike", strike: "shot", damage: ["piercing"] },
    });
    const goblin = { kind: "npc", id: "goblin" } as const;
    const bite = {
      ...{ actor: goblin, tokenId: "t-goblin", targetTokenId: "t-aria" },
      attack: { kind: "action", actionId: "bite" },
    } as const;
    expect(seen(GM, { type: "roll.attack", ...bite })(beto)[0]).toEqual({
      happening: { kind: "strike", strike: "bite", damage: ["piercing"] },
      ...{ tokenId: "t-goblin", targetTokenId: "t-aria" },
    });
    const hit = seen(GM, { type: "roll.damage", ...bite, critical: true })(beto);
    expect(hit[0]?.happening).toEqual({ kind: "hit", damage: ["piercing"], critical: true });
  });

  it("shows what a character starts using, once", () => {
    const { asAna, beto } = setUp();
    const update = { type: "entity.update", kind: "character", id: "aria" } as const;
    const rage = { ...update, patch: { activeFeatures: ["rage"] } };
    expect(asAna(rage)(beto)[0]?.happening).toEqual({ kind: "feature", featureId: "rage" });
    expect(asAna({ ...update, patch: { appearance: "Alta" } })(beto)).toEqual([]);
    const spend = (used: number) =>
      asAna({
        ...update,
        patch: { resources: [{ id: "second-wind", name: "Tomar aliento", max: 2, used }] },
      })(beto);
    expect(spend(1)[0]?.happening).toEqual({ kind: "feature", featureId: "second-wind" });
    expect(spend(0)).toEqual([]);
  });

  it("uses whatever has no roll, and writes it down", () => {
    const { asAna, seen, beto, gm } = setUp();
    const actor = { kind: "character", id: "aria" } as const;
    const use = { type: "ability.use", actor, abilityId: "arcane-recovery" } as const;
    expect(asAna(use)(beto)[0]?.happening).toEqual({
      ...{ kind: "feature", featureId: "arcane-recovery" },
    });
    const { entries } = gm({ type: "log.query" }) as { entries: { label: string }[] };
    expect(entries[0]?.label).toMatch(/^use /);
    expect(() => asAna({ ...use, abilityId: "wild-shape" })).toThrow(/ability/);
    const goblin = { kind: "npc", id: "goblin" } as const;
    expect(() => asAna({ ...use, actor: goblin, abilityId: "bite" })).toThrow();
    const bite = { ...use, actor: goblin, abilityId: "bite", tokenId: "t-goblin" };
    expect(seen(GM, bite)(beto)[0]?.happening).toMatchObject({ kind: "power" });
  });

  it("tells when somebody is hurt, healed or falls", () => {
    const { seen, beto } = setUp();
    const actor = { kind: "npc", id: "goblin" } as const;
    const change = (more: { damage?: number; healing?: number; temporary?: number }) =>
      seen(GM, { type: "hp.adjust", actor, ...more })(beto).map(({ happening }) => happening);
    expect(change({ damage: 3 })).toEqual([{ kind: "health", change: "damage" }]);
    expect(change({ damage: 50 })).toEqual([{ kind: "health", change: "fall" }]);
    expect(change({ healing: 5 })).toEqual([{ kind: "health", change: "healing" }]);
    expect(change({ temporary: 5 })).toEqual([{ kind: "health", change: "temporary" }]);
    expect(change({ damage: 2 })).toEqual([{ kind: "health", change: "damage" }]);
  });
});

describe("what players do not see happen", () => {
  it("keeps who is hidden hidden", () => {
    const { seen, ana, beto } = setUp();
    const actor = { kind: "npc", id: "assassin" } as const;
    const command: Command = { type: "hp.adjust", actor, damage: 5 };
    const sees = seen(GM, command);
    expect(sees(GM)).toHaveLength(1);
    expect(sees(ana)).toEqual([]);
    const roll = seen(GM, {
      ...{ type: "roll.attack", tokenId: "t-goblin", targetTokenId: "t-assassin" },
      actor: { kind: "npc", id: "goblin" },
      attack: { kind: "action", actionId: "bite" },
    });
    expect(roll(GM)[0]?.targetTokenId).toBe("t-assassin");
    expect(roll(beto)[0]).toMatchObject({ tokenId: "t-goblin" });
    expect(roll(beto)[0]).not.toHaveProperty("targetTokenId");
  });

  it("keeps secret what is done in secret, except for whoever does it", () => {
    const { asAna, seen, ana, beto } = setUp();
    const cast = { type: "spell.cast", characterId: "aria", spellId: "fire-bolt" } as const;
    const sees = asAna({ ...cast, secret: true });
    expect([sees(GM), sees(ana), sees(beto)].map((list) => list.length)).toEqual([1, 1, 0]);
    // Without a token, whatever a creature rolls is only for the GM.
    const test = { kind: "ability", ability: "str" } as const;
    const goblin = { kind: "npc", id: "goblin" } as const;
    expect(seen(GM, { type: "roll.test", actor: goblin, test })(ana)).toEqual([]);
  });

  it("does not tell what a creature rolls for", () => {
    const { seen, ana } = setUp();
    const sees = seen(GM, {
      ...{ type: "roll.test", tokenId: "t-goblin" },
      actor: { kind: "npc", id: "goblin" },
      test: { kind: "skill", skill: "stealth" },
    });
    expect(sees(GM)[0]?.happening).toMatchObject({ test: { skill: "stealth" } });
    expect(sees(ana)[0]?.happening).toEqual({ kind: "test" });
  });

  it("does not tell the states and wounds that the GM does not show", () => {
    const { seen, gm, ana, beto } = setUp();
    const actor = { kind: "npc", id: "goblin" } as const;
    const change: Command = {
      ...{ type: "condition.set", actor, add: ["poisoned"], addStatuses: ["SECRET-CURSE"] },
    };
    const shown = seen(GM, change)(ana);
    expect(shown.map(({ happening }) => happening)).toEqual([
      { kind: "condition", condition: "poisoned" },
      { kind: "condition" },
    ]);
    gm({ type: "entity.update", kind: "token", id: "t-goblin", patch: { shows: ["description"] } });
    expect(seen(GM, { type: "condition.set", actor, add: ["prone"] })(ana)).toEqual([]);
    expect(seen(GM, { type: "hp.adjust", actor, damage: 1 })(ana)).toEqual([]);
    gm({ type: "entity.update", kind: "token", id: "t-aria", patch: { shows: [] } });
    const aria = { kind: "character", id: "aria" } as const;
    const hurt = seen(GM, { type: "hp.adjust", actor: aria, damage: 1 });
    expect([hurt(ana).length, hurt(beto).length]).toEqual([1, 0]);
  });

  it("never sends the ids or words of what the table made up", () => {
    const { gm, asAna, seen, beto } = setUp();
    gm({
      type: "entity.create",
      kind: "spell",
      data: { id: "secret-spell", name: "SECRET", level: 0, school: "necromancy", classes: ["wizard"] },
    });
    gm({
      type: "entity.update",
      kind: "character",
      id: "aria",
      patch: {
        spells: [{ spellId: "secret-spell", classId: "wizard" }],
        features: [{ id: "secret-pact", name: "SECRET" }],
      },
    });
    const actor = { kind: "character", id: "aria" } as const;
    const seenByBeto = [
      ...asAna({ type: "spell.cast", characterId: "aria", spellId: "secret-spell" })(beto),
      ...asAna({ type: "ability.use", actor, abilityId: "secret-pact" })(beto),
      ...seen(GM, {
        ...{ type: "ability.use", abilityId: "bite", tokenId: "t-goblin" },
        actor: { kind: "npc", id: "goblin" },
      })(beto),
    ];
    expect(seenByBeto).toHaveLength(3);
    expect(JSON.stringify(seenByBeto)).not.toMatch(/secret|Mordisco/i);
  });

  it("shows nothing when the command fails", () => {
    const { table, ana } = setUp();
    const staged: StagedCue[] = [];
    table.onCue((cue) => staged.push(cue));
    const cast = { type: "spell.cast", characterId: "aria", spellId: "fireball", slotLevel: 3 };
    for (const more of [{ targetTokenId: "t-assassin" }, { tokenId: "t-goblin" }]) {
      expect(() => table.execute(ana, { ...cast, ...more } as Command)).toThrow();
    }
    expect(staged).toEqual([]);
  });
});

describe("the weather", () => {
  it("falls on everybody, although its token stands in the fog", () => {
    const { table, gm, ana } = createEncounter();
    gm({ type: "entity.update", kind: "scene", id: "cave", patch: { fog: true } });
    const token = (id: string, model: string, hidden = false) =>
      gm({
        type: "entity.create",
        kind: "token",
        data: {
          ...{ id, model, hidden, sceneId: "cave", name: id },
          position: { x: 15, y: 5, elevation: 0 },
        },
      });
    token("rain", "fx-sky-rain");
    token("fire", "fx-bonfire");
    token("storm", "fx-sky-storm", true);
    const view = table.view(ana);
    expect(["rain", "fire", "storm"].map((id) => view.has(`token:${id}`))).toEqual([
      ...[true, false, false],
    ]);
  });
});
