import { describe, expect, it } from "vitest";
import { type Actor, buildView, type Command, type ReactionNotice } from "../src/index";
import { createEncounter, GM } from "./helpers";

const at = (x: number, y: number) => ({ x, y, elevation: 0 });

/** Aria, who is a wizard now, beside a goblin that fights her. */
function createDuel(face = 10) {
  const context = createEncounter(face);
  const { gm, table } = context;
  const update = (kind: string, id: string, patch: object) =>
    gm({ type: "entity.update", kind, id, patch } as Command);
  update("character", "aria", {
    classes: [{ classId: "wizard", level: 5 }],
    spells: ["shield", "counterspell", "fire-bolt"].map((spellId) => ({ spellId, prepared: true })),
  });
  update("token", "t-goblin", { position: at(1, 1) });
  update("token", "t-assassin", { position: at(10, 5) });
  gm({ type: "combat.start", sceneId: "cave", tokenIds: ["t-aria", "t-goblin"] });
  const turnOf = (tokenId: string) => gm({ type: "combat.turn", sceneId: "cave", tokenId });
  const notices = () => table.reactions.list();
  const bite = { kind: "action", actionId: "bite" } as const;
  const strike = () =>
    gm({
      ...{ type: "roll.attack", actor: { kind: "npc", id: "goblin" }, attack: bite },
      ...{ tokenId: "t-goblin", targetTokenId: "t-aria" },
    });
  const walk = (tokenId: string, ...path: [number, number][]) =>
    gm({ type: "token.move", tokenId, path: path.map(([x, y]) => at(x, y)) });
  const names = (notice: ReactionNotice | undefined) =>
    notice?.entries.map(({ tokenId, options }) => [tokenId, ...options.map(({ name }) => name)]);
  return { ...context, update, turnOf, notices, strike, walk, names };
}

describe("whoever walks away in a fight", () => {
  it("can be struck by those that they leave behind", () => {
    const { turnOf, walk, notices, names } = createDuel();
    turnOf("t-aria");
    walk("t-aria", [1, 0]);
    expect(notices()).toEqual([]);
    walk("t-aria", [5, 0]);
    expect(notices()).toMatchObject([{ trigger: "leaves", byTokenId: "t-aria", sceneId: "cave" }]);
    expect(names(notices()[0])).toEqual([["t-goblin", "Mordisco"]]);
    expect(notices()[0]?.entries[0]?.options).toEqual([
      { kind: "attack", name: "Mordisco", attack: { kind: "action", actionId: "bite" } },
    ]);
  });

  it("is seen on the way, also when they end beside the same enemy", () => {
    const { turnOf, walk, notices } = createDuel();
    turnOf("t-aria");
    walk("t-aria", [3, 0], [2, 0]);
    expect(notices()).toHaveLength(1);
  });

  it("is not struck in the turn of somebody else, nor by who cannot", () => {
    const { turnOf, walk, notices, gm, update } = createDuel();
    turnOf("t-goblin");
    walk("t-aria", [5, 0]);
    expect(notices()).toEqual([]);
    turnOf("t-aria");
    walk("t-aria", [0, 0]);
    gm({ type: "condition.set", actor: { kind: "npc", id: "goblin" }, add: ["stunned"] });
    walk("t-aria", [5, 0]);
    expect(notices()).toEqual([]);
    gm({ type: "condition.set", actor: { kind: "npc", id: "goblin" }, remove: ["stunned"] });
    walk("t-aria", [0, 0]);
    update("campaign", "main", { reactions: false });
    walk("t-aria", [5, 0]);
    expect(notices()).toEqual([]);
  });

  it("is struck only once in each round", () => {
    const { turnOf, walk, notices, gm, table } = createDuel();
    turnOf("t-aria");
    walk("t-aria", [5, 0]);
    gm({ type: "reaction.spend", sceneId: "cave", tokenId: "t-goblin" });
    expect([notices(), table.reactions.spentIn("cave")]).toEqual([[], ["t-goblin"]]);
    walk("t-aria", [0, 0]);
    walk("t-aria", [5, 0]);
    expect(notices()).toEqual([]);
    turnOf("t-goblin");
    expect(table.reactions.spentIn("cave")).toEqual([]);
    turnOf("t-aria");
    walk("t-aria", [0, 0]);
    walk("t-aria", [5, 0]);
    expect(notices()).toHaveLength(1);
    gm({ type: "combat.next", sceneId: "cave" });
    expect(notices()).toEqual([]);
  });

  it("does not leave a hidden enemy waiting for a hero, but the other way around", () => {
    const { turnOf, walk, notices, names, gm, update } = createDuel();
    const actions = [
      { id: "cut", name: "Tajo", attack: { type: "melee", bonus: 6, damage: [{ formula: "1d6", type: "slashing" }] } },
    ];
    update("npc", "assassin", { actions });
    update("token", "t-assassin", { position: at(0, 1) });
    gm({ type: "combat.join", sceneId: "cave", tokenIds: ["t-assassin"] });
    turnOf("t-assassin");
    walk("t-assassin", [0, 8]);
    expect(notices()).toEqual([]);
    walk("t-assassin", [0, 1]);
    turnOf("t-aria");
    walk("t-aria", [6, 0]);
    expect(names(notices()[0])?.map(([id]) => id)).toEqual(expect.arrayContaining(["t-goblin", "t-assassin"]));
  });
});

describe("whoever is hit", () => {
  it("could raise a shield, when it would help", () => {
    // Against an armor class of 12, a 10 and 4 more hit by 2.
    const { strike, notices, gm, table } = createDuel(10);
    strike();
    expect(notices()).toMatchObject([
      { trigger: "hit", byTokenId: "t-goblin", name: "Mordisco", total: 14, armorClass: 12 },
    ]);
    expect(notices()[0]?.entries).toEqual([
      { tokenId: "t-aria", options: [{ kind: "spell", name: "Escudo", spellId: "shield", slotLevel: 1 }] },
    ]);
    gm({ type: "spell.cast", characterId: "aria", spellId: "shield", slotLevel: 1, tokenId: "t-aria" });
    expect([notices(), table.reactions.spentIn("cave")]).toEqual([[], ["t-aria"]]);
    strike();
    expect(notices()).toEqual([]);
  });

  it("does not raise it for nothing", () => {
    const lucky = createDuel(20);
    lucky.strike();
    expect(lucky.notices()).toEqual([]);
    const clumsy = createDuel(2);
    clumsy.strike();
    expect(clumsy.notices()).toEqual([]);
    const spent = createDuel();
    spent.update("character", "aria", { spellSlotsSpent: [4, 3, 2, 0, 0, 0, 0, 0, 0] });
    spent.strike();
    expect(spent.notices()).toEqual([]);
  });

  it("answers with what its stat block says", () => {
    const { gm, update, notices, names } = createDuel(15);
    const action = (id: string, name: string, description: string) => ({ id, name, description, kind: "reaction" });
    update("npc", "goblin", {
      actions: [
        action("parry", "Parada", "Detonante: una tirada de ataque cuerpo a cuerpo acierta al goblin. Respuesta: suma 9 a su CA."),
        action("deflect", "Deflect", "Trigger: A ranged attack roll hits the goblin. Response: It catches it."),
        action("scream", "Chillar", "Detonante: una criatura se acerca a 30 pies. Respuesta: grita."),
      ],
    });
    const attack = (kind: "unarmed" | "spell") =>
      gm({
        ...{ type: "roll.attack", actor: { kind: "character", id: "aria" } },
        attack: kind === "spell" ? { kind, spellId: "fire-bolt" } : { kind },
        ...{ tokenId: "t-aria", targetTokenId: "t-goblin" },
      } as Command);
    attack("unarmed");
    expect(names(notices()[0])).toEqual([["t-goblin", "Parada"]]);
    attack("spell");
    expect(names(notices()[0])).toEqual([["t-goblin", "Deflect"]]);
    gm({ type: "ability.use", actor: { kind: "npc", id: "goblin" }, abilityId: "deflect", tokenId: "t-goblin" });
    expect(notices()).toEqual([]);
  });
});

describe("whoever casts a spell", () => {
  const cast = (gm: (command: Command) => unknown) =>
    gm({ type: "spell.cast", npcId: "goblin", spellId: "fire-bolt", tokenId: "t-goblin" });

  it("could be countered from close enough", () => {
    const { gm, update, notices, names } = createDuel();
    update("npc", "goblin", {
      spellcasting: { ability: "int", spells: [{ spellId: "fire-bolt" }, { spellId: "counterspell", uses: 1 }] },
    });
    cast(gm);
    expect(notices()).toMatchObject([{ trigger: "casts", byTokenId: "t-goblin" }]);
    expect(notices()[0]?.entries[0]?.options).toEqual([
      { kind: "spell", name: "Contrahechizo", spellId: "counterspell", slotLevel: 3 },
    ]);
    // And whoever counters it, too.
    gm({ type: "spell.cast", characterId: "aria", spellId: "counterspell", slotLevel: 3, tokenId: "t-aria" });
    expect(names(notices()[0])).toEqual([["t-goblin", "Contrahechizo"]]);
    update("token", "t-goblin", { position: at(19, 0) });
    gm({ type: "combat.next", sceneId: "cave" });
    gm({ type: "combat.next", sceneId: "cave" });
    cast(gm);
    expect(notices()).toHaveLength(0);
  });

  it("is not countered from behind a wall", () => {
    const { gm, update, notices } = createDuel();
    update("npc", "goblin", { spellcasting: { ability: "int", spells: [{ spellId: "fire-bolt" }] } });
    update("scene", "cave", { fog: true, autoVision: true });
    update("token", "t-goblin", { position: at(8, 0) });
    gm({ type: "wall.place", sceneId: "cave", walls: [{ from: { x: 4, y: 0 }, to: { x: 4, y: 10 } }] });
    cast(gm);
    expect(notices()).toEqual([]);
  });
});

it("tells nobody but the GM, who dismisses it", () => {
  const { strike, table, ana, notices, gm } = createDuel();
  strike();
  gm({ type: "reaction.spend", sceneId: "cave", tokenId: "t-goblin" });
  const seen = (actor: Actor) => [...buildView(table, actor).keys()].filter((key) => key.startsWith("react"));
  expect(seen(GM)).toEqual([`reaction:${notices()[0]?.id}`, "reacted:cave"]);
  expect(seen(ana)).toEqual([]);
  const { id: reactionId = "" } = notices()[0] ?? {};
  for (const command of [
    { type: "reaction.dismiss", reactionId },
    { type: "reaction.spend", sceneId: "cave", tokenId: "t-aria" },
  ] as Command[]) {
    expect(() => table.execute(ana, command)).toThrow(expect.objectContaining({ code: "forbidden" }));
  }
  gm({ type: "reaction.dismiss", reactionId });
  expect(notices()).toEqual([]);
  gm({ type: "reaction.spend", sceneId: "cave", tokenId: "t-goblin", spent: false });
  expect(seen(GM)).toEqual([]);
});
