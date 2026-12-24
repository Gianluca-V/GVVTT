import { hitDiceOf, NpcSchema, rechargeOf } from "@gvvtt/rules";
import { SPANISH_BESTIARY } from "@gvvtt/rules/bestiary";
import { describe, expect, it } from "vitest";
import { type Actor, buildView, type Command, type SceneVision } from "../src/index";
import { waysBehind } from "../src/follow";
import { createEncounter, createTable, GM } from "./helpers";

const goblin = { kind: "npc", id: "goblin" } as const;
const BREATH = {
  id: "breath",
  name: "Aliento de fuego (recarga 5–6)",
  save: { ability: "dex", dc: 13, onSuccess: "half", damage: [{ formula: "4d6", type: "fire" }] },
} as const;

describe("actions that recharge", () => {
  function createBreath(face: number) {
    const context = createEncounter(face);
    const { gm, table } = context;
    gm({ type: "entity.update", kind: "npc", id: "goblin", patch: { actions: [BREATH] } });
    gm({ type: "combat.start", sceneId: "cave", tokenIds: ["t-goblin", "t-aria"] });
    gm({ type: "combat.turn", sceneId: "cave", tokenId: "t-aria" });
    const spent = () => table.store.get("npc", "goblin")?.rechargeSpent;
    return { ...context, spent };
  }

  it("tells the face from the field or from the printed name", () => {
    expect(rechargeOf({ name: "Aliento (recarga 5–6)" })).toBe(5);
    expect(rechargeOf({ name: "Fire Breath (Recharge 6)" })).toBe(6);
    expect(rechargeOf({ name: "Garra", recharge: 4 })).toBe(4);
    expect(rechargeOf({ name: "Garra (1/día)" })).toBeUndefined();
  });

  it("waits until a d6 of the start of its turn gives it back, which only the GM sees", () => {
    const { gm, table, spent, ana } = createBreath(5);
    gm({ type: "ability.use", actor: goblin, abilityId: "breath" });
    expect(spent()).toEqual(["breath"]);
    const before = table.store.list("npc").length;
    gm({ type: "combat.next", sceneId: "cave" });
    expect(spent()).toEqual([]);
    expect(table.store.list("npc")).toHaveLength(before);
    const rolls = (actor: Actor) =>
      [...buildView(table, actor)].filter(([key]) => key.startsWith("roll:")).map(([, roll]) => JSON.stringify(roll));
    expect(rolls(GM).some((roll) => roll.includes(BREATH.name))).toBe(true);
    expect(rolls(ana).some((roll) => roll.includes(BREATH.name))).toBe(false);
  });

  it("stays spent with a low roll, and undoing the turn brings that back", () => {
    const { gm, spent } = createBreath(4);
    gm({ type: "roll.damage", actor: goblin, attack: { kind: "action", actionId: "breath" } });
    expect(spent()).toEqual(["breath"]);
    gm({ type: "combat.next", sceneId: "cave" });
    expect(spent()).toEqual(["breath"]);
  });

  it("does not touch the other actions", () => {
    const { gm, table } = createEncounter();
    gm({ type: "roll.attack", actor: goblin, attack: { kind: "action", actionId: "bite" } });
    expect(table.store.get("npc", "goblin")?.rechargeSpent).toBeUndefined();
  });
});

describe("one initiative for equal creatures", () => {
  function createGang() {
    let x = 0;
    const context = createTable();
    const { gm, table } = context;
    gm({ type: "entity.create", kind: "scene", data: { id: "cave", name: "Cueva", columns: 9, rows: 9 } });
    for (const [id, name] of [["g1", "Goblin"], ["g2", "Goblin 2"], ["ogre", "Ogro"]] as const) {
      gm({ type: "entity.create", kind: "npc", data: { id, name, ac: 10, maxHp: 7 } });
      gm({
        type: "entity.create",
        kind: "token",
        data: { id: `t-${id}`, sceneId: "cave", name, actor: { kind: "npc", id }, position: { x: x++, y: 0, elevation: 0 } },
      });
    }
    const rolls = () => [...buildView(table, GM).keys()].filter((key) => key.startsWith("roll:")).length;
    return { ...context, rolls };
  }
  const tokenIds = ["t-g1", "t-ogre", "t-g2"];

  it("rolls once for each kind", () => {
    const { gm, table, rolls } = createGang();
    gm({ type: "combat.start", sceneId: "cave", tokenIds, together: true });
    expect(rolls()).toBe(2);
    expect(table.store.get("combat", "cave")?.entries).toHaveLength(3);
  });

  it("rolls for each one when nobody asks for that", () => {
    const { gm, rolls } = createGang();
    gm({ type: "combat.start", sceneId: "cave", tokenIds });
    expect(rolls()).toBe(3);
  });
});

describe("rolled hit points", () => {
  it("finds the dice that the manual prints for every creature", () => {
    const wrong = SPANISH_BESTIARY.filter((creature) => {
      const npc = NpcSchema.parse({ ...creature });
      const printed = /\((\d+d\d+(?: [+-] \d+)?)\)/.exec(npc.gmNotes)?.[1];
      return printed !== undefined && printed !== hitDiceOf(npc);
    });
    expect(wrong.map(({ name }) => name)).toEqual([]);
  });

  it("keeps the dice, so that rolling again does not start from the last result", () => {
    const { gm, table } = createEncounter(1);
    const roll = () => gm({ type: "creature.roll-hit-points", npcIds: ["goblin", "goblin"] });
    expect(roll()).toMatchObject({ creatures: [{ npcId: "goblin", maxHp: 2 }] });
    expect(table.store.get("npc", "goblin")).toMatchObject({ maxHp: 2, hitDice: "2d8" });
    expect(roll()).toMatchObject({ creatures: [{ npcId: "goblin", maxHp: 2 }] });
  });

  it("is for the GM", () => {
    const { table, ana } = createEncounter();
    const command: Command = { type: "creature.roll-hit-points", npcIds: ["goblin"] };
    expect(() => table.execute(ana, command)).toThrow();
  });
});

describe("following", () => {
  const at = (x: number, y = 0) => ({ x, y, elevation: 0 });

  it("steps where the one ahead was", () => {
    const [near, far] = waysBehind([at(3), at(1)], at(5), [at(6), at(7)]);
    expect(near).toEqual([at(5), at(6)]);
    expect(far).toEqual([at(3), at(5)]);
  });

  it("walks in a line behind the leader, as one change", () => {
    const { gm, table } = createEncounter();
    const xOf = (id: string) => table.store.get("token", id)?.position.x;
    gm({ type: "token.follow", tokenIds: ["t-goblin", "t-assassin"], leaderId: "t-aria" });
    expect(table.store.get("token", "t-assassin")?.follows).toBe("t-goblin");
    const { changeId } = gm({ type: "token.move", tokenId: "t-aria", path: [at(4)] }) as { changeId: number };
    expect([xOf("t-aria"), xOf("t-goblin"), xOf("t-assassin")]).toEqual([4, 3, 2]);
    gm({ type: "history.undo", changeId });
    expect([xOf("t-aria"), xOf("t-goblin"), xOf("t-assassin")]).toEqual([0, 6, 1]);
  });

  it("stops during a fight, or when they are told to", () => {
    const { gm, table } = createEncounter();
    const xOf = (id: string) => table.store.get("token", id)?.position.x;
    gm({ type: "token.follow", tokenIds: ["t-goblin"], leaderId: "t-aria" });
    gm({ type: "combat.start", sceneId: "cave", tokenIds: ["t-aria", "t-goblin"] });
    gm({ type: "token.move", tokenId: "t-aria", path: [at(4)] });
    expect(xOf("t-goblin")).toBe(6);
    gm({ type: "combat.end", sceneId: "cave" });
    gm({ type: "token.follow", tokenIds: ["t-goblin"] });
    expect(table.store.get("token", "t-goblin")).not.toHaveProperty("follows");
    gm({ type: "token.move", tokenId: "t-aria", path: [at(8)] });
    expect(xOf("t-goblin")).toBe(6);
  });

  it("lets players choose only for their own tokens, behind somebody that they see", () => {
    const { table, ana } = createEncounter();
    const follow = (tokenId: string, leaderId: string) =>
      table.execute(ana, { type: "token.follow", tokenIds: [tokenId], leaderId });
    expect(() => follow("t-goblin", "t-aria")).toThrow();
    expect(() => follow("t-aria", "t-assassin")).toThrow();
    expect(() => follow("t-aria", "t-aria")).toThrow();
    follow("t-aria", "t-goblin");
    expect(buildView(table, ana).get("token:t-aria")).toMatchObject({ follows: "t-goblin" });
  });

  it("does not tell a player whom a creature follows", () => {
    const { gm, table, ana } = createEncounter();
    gm({ type: "token.follow", tokenIds: ["t-goblin"], leaderId: "t-assassin" });
    expect(buildView(table, ana).get("token:t-goblin")).not.toHaveProperty("follows");
  });

  it("ends even when two follow each other", () => {
    const { gm, table } = createEncounter();
    gm({ type: "token.follow", tokenIds: ["t-goblin"], leaderId: "t-aria" });
    gm({ type: "token.follow", tokenIds: ["t-aria"], leaderId: "t-goblin" });
    gm({ type: "token.move", tokenId: "t-aria", path: [at(3)] });
    expect(table.store.get("token", "t-goblin")?.position.x).toBe(2);
  });
});

describe("through the eyes of a token", () => {
  it("tells the GM what that creature sees, and nobody else", () => {
    const { gm, table, ana } = createEncounter();
    const look: Command = { type: "token.look", tokenId: "t-goblin" };
    expect(() => gm(look)).toThrow();
    gm({ type: "entity.update", kind: "scene", id: "cave", patch: { fog: true, autoVision: true } });
    const wall = [{ from: { x: 5, y: 0 }, to: { x: 5, y: 10 } }];
    gm({ type: "wall.place", sceneId: "cave", walls: wall });
    const { sight } = gm(look) as SceneVision;
    expect(sight[0]?.[8]).toBe("2");
    expect(sight[0]?.[2]).toBe("0");
    expect(() => table.execute(ana, look)).toThrow();
  });
});
