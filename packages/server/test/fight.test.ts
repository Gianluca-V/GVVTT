import { describe, expect, it } from "vitest";
import { type Actor, buildView, type Command, type Table } from "../src/index";
import { createEncounter, GM } from "./helpers";

const goblin = { kind: "npc", id: "goblin" } as const;
const aria = { kind: "character", id: "aria" } as const;

/** Aria knows spells, and the goblin breathes fire. */
function createFight(face = 10) {
  const context = createEncounter(face);
  const { gm, table } = context;
  gm({
    type: "entity.update",
    kind: "character",
    id: "aria",
    patch: {
      classes: [{ classId: "cleric", level: 5 }],
      spells: [
        { spellId: "bless" },
        { spellId: "bane" },
        { spellId: "sacred-flame" },
        { spellId: "shield-of-faith" },
      ],
    },
  });
  const npc = table.store.get("npc", "goblin");
  gm({
    type: "entity.update",
    kind: "npc",
    id: "goblin",
    patch: {
      resistances: ["fire"],
      actions: [
        ...(npc?.actions ?? []),
        {
          id: "breath",
          name: "Aliento",
          save: { ability: "dex", dc: 13, onSuccess: "half", damage: [{ formula: "4d6", type: "fire" }] },
        },
      ],
    },
  });
  const seen = <T = Record<string, unknown>>(actor: Actor, key: string) =>
    buildView(table, actor).get(key) as T;
  const npcNow = () => table.store.get("npc", "goblin");
  const ariaNow = () => table.store.get("character", "aria");
  return { ...context, seen, npcNow, ariaNow };
}

const requests = (table: Table, actor: Actor) =>
  [...buildView(table, actor)].filter(([key]) => key.startsWith("request:")).map(([, value]) => value);

const requestId = (table: Table, actor: Actor) => (requests(table, actor)[0] as { id: string }).id;

describe("applying damage", () => {
  it("reaches several at once, each with its part and its resistances, as one change", () => {
    const { gm, npcNow, ariaNow, table } = createFight();
    const result = gm({
      type: "hp.apply",
      targets: [{ tokenId: "t-goblin" }, { tokenId: "t-aria", part: "half" }],
      damage: [{ amount: 9, type: "fire" }],
    }) as { changeId: number; targets: object[] };
    expect(result.targets).toMatchObject([
      { tokenId: "t-goblin", amount: 4 },
      { tokenId: "t-aria", amount: 4 },
    ]);
    expect([npcNow()?.damageTaken, ariaNow()?.damageTaken]).toEqual([4, 4]);
    table.execute(GM, { type: "history.undo", changeId: result.changeId });
    expect([npcNow()?.damageTaken, ariaNow()?.damageTaken]).toEqual([0, 0]);
  });

  it("heals too, and hurts once a creature with two tokens", () => {
    const { gm, npcNow } = createFight();
    gm({
      type: "entity.create",
      kind: "token",
      data: { id: "t-twin", sceneId: "cave", name: "Goblin", position: { x: 8, y: 0 }, actor: goblin },
    });
    const both = [{ tokenId: "t-goblin" }, { tokenId: "t-twin" }];
    gm({ type: "hp.apply", targets: both, damage: [{ amount: 6 }] });
    gm({ type: "hp.apply", targets: [{ tokenId: "t-goblin" }], healing: 4 });
    expect(npcNow()?.damageTaken).toBe(2);
  });

  it("players only touch their own", () => {
    const { table, ana, ariaNow } = createFight();
    const hurt = (tokenId: string) =>
      table.execute(ana, { type: "hp.apply", targets: [{ tokenId }], damage: [{ amount: 1 }] });
    hurt("t-aria");
    expect(ariaNow()?.damageTaken).toBe(1);
    expect(() => hurt("t-goblin")).toThrow(/cannot run/);
    expect(() => hurt("t-assassin")).toThrow(/There is no token/);
  });
});

describe("requests of rolls", () => {
  it("the GM asks several people for the same, and sees who succeeds", () => {
    const { table, gm, ana, seen } = createFight(12);
    const { id } = gm({
      type: "request.open",
      sceneId: "cave",
      tokenIds: ["t-aria", "t-goblin", "t-assassin"],
      from: { actor: goblin, attack: { kind: "action", actionId: "breath" } },
    }) as { id: string };
    expect(seen(ana, `request:${id}`)).toMatchObject({
      label: "Aliento",
      test: { kind: "save", ability: "dex" },
      entries: [{ tokenId: "t-aria" }, { tokenId: "t-goblin" }],
    });
    table.execute(ana, { type: "request.roll", requestId: id, tokenId: "t-aria" });
    gm({ type: "request.roll", requestId: id });
    expect(seen(GM, `request:${id}`)).toMatchObject({
      dc: 13,
      onSuccess: "half",
      entries: [
        { tokenId: "t-aria", total: 14, success: true },
        { tokenId: "t-goblin", total: 12, success: false },
        { tokenId: "t-assassin", success: false },
      ],
    });
    const shown = JSON.stringify(seen(ana, `request:${id}`));
    expect(shown).not.toContain("success");
    expect(shown).not.toContain("dc");
    expect(shown).not.toContain("assassin");
  });

  it("nobody rolls twice, nor for somebody else", () => {
    const { table, gm, ana, beto } = createFight();
    const { id } = gm({
      type: "request.open",
      sceneId: "cave",
      tokenIds: ["t-aria", "t-goblin"],
      test: { kind: "skill", skill: "stealth" },
      dc: 12,
      showsDc: true,
    }) as { id: string };
    const roll = (actor: Actor, tokenId: string) => () =>
      table.execute(actor, { type: "request.roll", requestId: id, tokenId });
    expect(roll(beto, "t-aria")).toThrow(/cannot run/);
    expect(roll(ana, "t-goblin")).toThrow(/cannot run/);
    roll(ana, "t-aria")();
    expect(roll(ana, "t-aria")).toThrow(/already rolled/);
    expect(requests(table, ana)).toMatchObject([{ dc: 12, entries: [{ success: true }, {}] }]);
  });

  it("a player asks for the saving throw of a spell of theirs, and closes it", () => {
    const { table, ana, beto, gm } = createFight(2);
    const open = (from: object) =>
      table.execute(ana, {
        type: "request.open",
        sceneId: "cave",
        tokenIds: ["t-goblin"],
        from,
      } as Command) as { id: string };
    const { id } = open({ actor: aria, attack: { kind: "spell", spellId: "sacred-flame" } });
    gm({ type: "request.roll", requestId: id });
    expect(requests(table, ana)).toMatchObject([{ own: true, dc: 11, entries: [{ success: false }] }]);
    expect(JSON.stringify(requests(table, beto))).not.toContain("success");
    expect(() => table.execute(beto, { type: "request.close", requestId: id })).toThrow();
    table.execute(ana, { type: "request.close", requestId: id });
    expect(requests(table, GM)).toEqual([]);
    expect(() => open({ actor: goblin, attack: { kind: "action", actionId: "breath" } })).toThrow();
    expect(() =>
      table.execute(ana, {
        type: "request.open",
        sceneId: "cave",
        tokenIds: ["t-goblin"],
        test: { kind: "save", ability: "wis" },
        dc: 30,
      }),
    ).toThrow(/cannot run/);
  });
});

describe("concentration", () => {
  const cast = (spellId: string): Command => ({ type: "spell.cast", characterId: "aria", spellId });
  const bless = (concentration = true) => ({
    type: "effect.apply" as const,
    tokenIds: ["t-aria"],
    spellId: "bless",
    effect: {
      name: "Bendición",
      effects: [{ target: "save" as const, bonus: "1d4" }],
      rounds: 10,
      source: { actor: aria, concentration },
    },
  });

  it("begins with the spell, and another one takes its place with its effects", () => {
    const { table, ana, ariaNow } = createFight();
    table.execute(ana, cast("bless"));
    table.execute(ana, bless());
    expect(ariaNow()).toMatchObject({
      concentration: { name: "Bendición", spellId: "bless" },
      activeEffects: [{ name: "Bendición" }],
    });
    table.execute(ana, cast("shield-of-faith"));
    expect(ariaNow()).toMatchObject({ concentration: { spellId: "shield-of-faith" }, activeEffects: [] });
  });

  it("asks for a saving throw when it is hurt, and ends at once when it falls", () => {
    const { table, gm, ana, ariaNow } = createFight();
    table.execute(ana, cast("bless"));
    gm({ type: "hp.adjust", actor: aria, damage: 24 });
    expect(requests(table, ana)).toMatchObject([
      { concentration: true, dc: 12, test: { ability: "con" }, entries: [{ tokenId: "t-aria" }] },
    ]);
    table.execute(ana, { type: "request.roll", requestId: requestId(table, ana), tokenId: "t-aria" });
    // It failed, and waits until somebody ends it.
    expect(requests(table, ana)).toMatchObject([{ entries: [{ success: false }] }]);
    table.execute(ana, { type: "concentration.set", actor: aria });
    expect(requests(table, ana)).toEqual([]);
    table.execute(ana, cast("bless"));
    gm({ type: "hp.adjust", actor: aria, damage: 200 });
    expect(ariaNow()?.concentration).toBeUndefined();
  });

  it("somebody ends it by hand", () => {
    const { table, ana, beto, ariaNow } = createFight();
    table.execute(ana, cast("bless"));
    table.execute(ana, bless());
    const end: Command = { type: "concentration.set", actor: aria };
    expect(() => table.execute(beto, end)).toThrow(/cannot run/);
    table.execute(ana, end);
    expect(ariaNow()).toMatchObject({ activeEffects: [] });
    expect(ariaNow()).not.toHaveProperty("concentration");
  });
});

describe("effects that last", () => {
  it("end by themselves when their turns are over", () => {
    const { gm, npcNow } = createFight();
    gm({ type: "combat.start", sceneId: "cave", tokenIds: ["t-aria", "t-goblin"] });
    gm({
      type: "effect.apply",
      tokenIds: ["t-goblin"],
      effect: { name: "Aturdido", conditions: ["stunned"], rounds: 2, clock: aria },
    });
    const next = () => gm({ type: "combat.next", sceneId: "cave" });
    next();
    expect(npcNow()?.activeEffects).toMatchObject([{ rounds: 1 }]);
    next();
    next();
    expect(npcNow()?.activeEffects).toEqual([]);
  });

  it("pass with the rounds when whoever counts does not fight", () => {
    const { gm, npcNow } = createFight();
    gm({ type: "combat.start", sceneId: "cave", tokenIds: ["t-aria"] });
    gm({ type: "effect.apply", tokenIds: ["t-goblin"], effect: { name: "X", rounds: 2 } });
    gm({ type: "combat.next", sceneId: "cave" });
    expect(npcNow()?.activeEffects).toMatchObject([{ rounds: 1 }]);
  });

  it("roll the damage of who is on fire, and leave it for the GM to apply", () => {
    const { table, gm, npcNow } = createFight(3);
    gm({ type: "combat.start", sceneId: "cave", tokenIds: ["t-aria", "t-goblin"] });
    gm({
      type: "effect.apply",
      tokenIds: ["t-goblin"],
      effect: { name: "En llamas", turnDamage: { formula: "1d4", type: "fire" } },
    });
    gm({ type: "combat.next", sceneId: "cave" });
    expect(table.rolls().at(-1)?.data).toMatchObject({
      targetTokenId: "t-goblin",
      result: { kind: "damage", name: "En llamas", damage: { total: 3 } },
    });
    expect(npcNow()?.damageTaken).toBe(0);
  });

  it("whoever is on fire burns, without anything else", () => {
    const { table, gm } = createFight(4);
    gm({ type: "combat.start", sceneId: "cave", tokenIds: ["t-aria", "t-goblin"] });
    gm({ type: "condition.set", actor: goblin, add: ["burning"] });
    gm({ type: "combat.next", sceneId: "cave" });
    expect(table.rolls().at(-1)?.data).toMatchObject({
      targetTokenId: "t-goblin",
      result: { kind: "damage", damage: { total: 4, components: [{ type: "fire" }] } },
    });
  });

  it("a player only reaches others with a spell that they know, as the manual says", () => {
    const { table, gm, ana, beto } = createFight();
    gm({ type: "entity.create", kind: "character", data: { id: "bruno", name: "Bruno" } });
    gm({
      type: "entity.create",
      kind: "token",
      data: { id: "t-bruno", sceneId: "cave", name: "Bruno", position: { x: 3, y: 3 }, actor: { kind: "character", id: "bruno" } },
    });
    const give = (spellId?: string) => () =>
      table.execute(ana, {
        type: "effect.apply",
        tokenIds: ["t-bruno"],
        ...(spellId ? { spellId } : {}),
        effect: { name: "Trampa", effects: [{ target: "ac", bonus: "30" }], source: { actor: aria } },
      });
    expect(give()).toThrow(/cannot run/);
    expect(give("haste")).toThrow(/cannot run/);
    give("bless")();
    expect(table.store.get("character", "bruno")?.activeEffects).toMatchObject([
      { name: "Bendición", effects: [{ target: "attack", bonus: "1d4" }, { target: "save" }], rounds: 10 },
    ]);
    expect(buildView(table, beto).get("token:t-bruno")).toMatchObject({ name: "Bruno" });
    const [effect] = table.store.get("character", "bruno")?.activeEffects ?? [];
    const remove = { type: "effect.remove", actor: { kind: "character", id: "bruno" }, effectId: effect?.id ?? "" } as const;
    expect(() => table.execute(beto, remove)).toThrow(/cannot run/);
    // Whoever cast it can take it back.
    table.execute(ana, remove);
    expect(table.store.get("character", "bruno")?.activeEffects).toEqual([]);
  });

  it("do not tell a player which creature caused them", () => {
    const { table, gm, ana, seen } = createFight();
    gm({ type: "entity.update", kind: "npc", id: "assassin", patch: { name: "Sombra" } });
    gm({
      type: "effect.apply",
      tokenIds: ["t-aria"],
      effect: {
        name: "Marca",
        rounds: 3,
        clock: { kind: "npc", id: "assassin" },
        source: { actor: { kind: "npc", id: "assassin" } },
      },
    });
    expect(seen(ana, "character:aria")).toMatchObject({ activeEffects: [{ name: "Marca", rounds: 3 }] });
    expect(JSON.stringify([...buildView(table, ana)])).not.toContain("assassin");
  });
});

describe("templates", () => {
  const cone = { sceneId: "cave", shape: "cone", origin: { x: 1, y: 0.5 }, size: 15, angle: 0 } as const;

  it("everybody places and moves their own, and the GM all of them", () => {
    const { table, gm, ana, beto } = createFight();
    const { id } = table.execute(ana, { type: "template.put", template: cone }) as { id: string };
    const move = (actor: Actor, angle: number) => () =>
      table.execute(actor, { type: "template.put", template: { ...cone, id, angle } });
    expect(buildView(table, beto).get(`template:${id}`)).toMatchObject({ shape: "cone" });
    expect(move(beto, 90)).toThrow(/cannot run/);
    move(ana, 90)();
    move(GM, 180)();
    expect(table.store.get("template", id)).toMatchObject({
      angle: 180,
      playerId: ana.role === "player" ? ana.playerId : "",
    });
    expect(() => table.execute(beto, { type: "template.remove", templateId: id })).toThrow();
    gm({ type: "template.remove", templateId: id });
    expect(buildView(table, ana).has(`template:${id}`)).toBe(false);
  });

  it("follow a token, and leave with it", () => {
    const { table, gm, ana } = createFight();
    const aura = { ...cone, shape: "emanation", tokenId: "t-assassin" } as const;
    const { id } = gm({ type: "template.put", template: aura }) as { id: string };
    // It would tell that somebody is hiding there.
    expect(buildView(table, ana).has(`template:${id}`)).toBe(false);
    gm({ type: "entity.update", kind: "token", id: "t-assassin", patch: { hidden: false } });
    expect(buildView(table, ana).get(`template:${id}`)).toMatchObject({ tokenId: "t-assassin" });
    gm({ type: "entity.delete", kind: "token", id: "t-assassin" });
    expect(table.store.get("template", id)).toBeUndefined();
  });

  it("the GM keeps some hidden, and players do not place them where they do not see", () => {
    const { table, gm, ana } = createFight();
    const { id } = gm({ type: "template.put", template: { ...cone, hidden: true } }) as { id: string };
    expect(buildView(table, ana).has(`template:${id}`)).toBe(false);
    gm({ type: "entity.update", kind: "scene", id: "cave", patch: { visible: false } });
    expect(() => table.execute(ana, { type: "template.put", template: cone })).toThrow(/no scene/);
  });
});
