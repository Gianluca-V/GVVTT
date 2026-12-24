import { describe, expect, it } from "vitest";
import type { Actor, Command } from "../src/index";
import { createEncounter, GM } from "./helpers";

type Context = ReturnType<typeof createEncounter>;
type Kind = Extract<Command, { type: "entity.create" }>["kind"];

const as = ({ table }: Context, actor: Actor) => (command: Command) => table.execute(actor, command);
const create = ({ gm }: Context, kind: Kind, data: Record<string, unknown>) =>
  gm({ type: "entity.create", kind, data }) as { id: string };
const patch = ({ gm }: Context, kind: Kind, id: string, data: Record<string, unknown>) =>
  gm({ type: "entity.update", kind, id, patch: data });
const seen = ({ table }: Context, actor: Actor, key: string) =>
  table.view(actor).get(key) as Record<string, unknown> | undefined;
const go = (tokenId: string, x: number, y = 0): Command => ({
  type: "token.move",
  tokenId,
  path: [{ x, y, elevation: 0 }],
});
const placeOf = ({ store }: Context, id: string) => {
  const token = store.get("token", id);
  return token && [token.sceneId, token.position.x, token.position.y];
};
const wall = (x: number, more: Record<string, unknown> = {}) => ({
  from: { x, y: 0 },
  to: { x, y: 10 },
  ...more,
});

/** The cave from wall to wall, with Aria on the left. */
function withWall(more: Record<string, unknown> = {}, scene: Record<string, unknown> = {}) {
  const context = createEncounter();
  patch(context, "scene", "cave", {
    fog: true,
    autoVision: true,
    walls: [wall(3, more)],
    ...scene,
  });
  return context;
}

describe("walls", () => {
  it("stop players, and never the GM", () => {
    const context = withWall();
    expect(() => as(context, context.ana)(go("t-aria", 5))).toThrow(
      expect.objectContaining({ code: "blocked" }),
    );
    expect(placeOf(context, "t-aria")).toEqual(["cave", 0, 0]);
    as(context, context.ana)(go("t-aria", 2));
    as(context, GM)(go("t-aria", 5));
    expect(placeOf(context, "t-aria")).toEqual(["cave", 5, 0]);
  });

  it("let players through where the GM says so, or where they can go around", () => {
    const ghostly = withWall({}, { passWalls: true });
    as(ghostly, ghostly.ana)(go("t-aria", 5));
    const curtain = withWall({ kind: "curtain" });
    as(curtain, curtain.ana)(go("t-aria", 5));
    const short = withWall();
    patch(short, "scene", "cave", { walls: [{ from: { x: 3, y: 0 }, to: { x: 3, y: 2 } }] });
    // Two squares down and two up again, instead of straight.
    expect(as(short, short.ana)(go("t-aria", 5))).toMatchObject({ distance: 25 });
    expect(placeOf(short, "t-aria")).toEqual(["cave", 5, 0]);
  });

  it("take most of a sound away", () => {
    const sound = { assetId: `${"a".repeat(64)}.mp3`, radius: 100, volume: 1 };
    const volumeWith = (more: Record<string, unknown>) => {
      const context = withWall(more);
      patch(context, "token", "t-goblin", { sound });
      const [noise] = [...context.table.view(context.ana)].filter(([key]) => key.startsWith("noise:"));
      return (noise?.[1] as { volume: number }).volume;
    };
    expect(volumeWith({ kind: "curtain" })).toBe(0.7);
    expect(volumeWith({})).toBe(0.21);
  });
});

describe("doors", () => {
  const door = (more: Record<string, unknown> = {}) => ({
    from: { x: 3, y: 0 },
    to: { x: 3, y: 1 },
    door: "closed",
    ...more,
  });
  const withDoor = (more: Record<string, unknown> = {}) =>
    withWall({}, { walls: [door(more), { from: { x: 3, y: 1 }, to: { x: 3, y: 10 } }] });
  const open = (isOpen = true): Command => ({
    type: "door.set",
    sceneId: "cave",
    from: { x: 3, y: 0 },
    to: { x: 3, y: 1 },
    open: isOpen,
  });

  it("are opened by players who stand next to them", () => {
    const context = withDoor();
    const ana = as(context, context.ana);
    expect(seen(context, context.ana, "scene:cave")?.doors).toEqual([door()]);
    expect(() => ana(open())).toThrow(expect.objectContaining({ code: "far" }));
    ana(go("t-aria", 2));
    ana(open());
    expect(seen(context, context.ana, "scene:cave")?.doors).toEqual([door({ door: "open" })]);
    ana(go("t-aria", 5));
    expect(placeOf(context, "t-aria")).toEqual(["cave", 5, 0]);
  });

  it("keep quiet about locks until somebody tries them", () => {
    const context = withDoor({ locked: true });
    const ana = as(context, context.ana);
    ana(go("t-aria", 2));
    expect(seen(context, context.ana, "scene:cave")?.doors).toEqual([door()]);
    expect(() => ana(open())).toThrow(expect.objectContaining({ code: "locked" }));
    as(context, GM)(open());
    ana(open(false));
  });

  it("do not exist for players while they are secret or far from what they know", () => {
    const secret = withDoor({ secret: true });
    as(secret, secret.ana)(go("t-aria", 2));
    expect(seen(secret, secret.ana, "scene:cave")?.doors).toBeUndefined();
    expect(() => as(secret, secret.ana)(open())).toThrow(
      expect.objectContaining({ code: "not-found" }),
    );
    // Behind a wall, in a place where nobody of the party has been.
    const far = withWall({}, {
      walls: [wall(3), { from: { x: 9, y: 0 }, to: { x: 9, y: 1 }, door: "closed" }],
    });
    expect(seen(far, far.ana, "scene:cave")?.doors).toBeUndefined();
    expect(JSON.stringify(seen(far, far.ana, "scene:cave"))).not.toContain("walls");
  });
});

describe("what is not seen with the eyes", () => {
  const dark = { fog: true, autoVision: true, light: "bright" };
  const sees = (context: Context, id = "t-goblin") =>
    context.table.view(context.ana).has(`token:${id}`);

  it("takes a special sense to be found", () => {
    const context = createEncounter();
    patch(context, "npc", "goblin", { conditions: ["invisible"] });
    expect(sees(context)).toBe(false);
    patch(context, "character", "aria", { senses: "truesight 20 ft" });
    expect(sees(context)).toBe(false);
    patch(context, "character", "aria", { senses: "ver lo invisible" });
    expect(sees(context)).toBe(true);
  });

  it("is felt through walls when it walks on the same ground", () => {
    const context = withWall({}, dark);
    expect(sees(context)).toBe(false);
    patch(context, "character", "aria", { senses: "tremorsense 60 ft" });
    expect(sees(context)).toBe(true);
    patch(context, "token", "t-goblin", { position: { x: 6, y: 0, elevation: 10 } });
    expect(sees(context)).toBe(false);
    expect(sees(context, "t-assassin")).toBe(false);
  });
});

describe("regions", () => {
  const region = (context: Context, more: Record<string, unknown>) =>
    create(context, "region", {
      id: "pozo",
      sceneId: "cave",
      name: "SECRET-REGION",
      areas: [{ x: 3, y: 0, columns: 2, rows: 3 }],
      ...more,
    });

  it("are only for the GM, unless they are shown", () => {
    const context = createEncounter();
    region(context, { does: [{ type: "message", text: "Clic" }] });
    expect(seen(context, context.ana, "region:pozo")).toBeUndefined();
    patch(context, "region", "pozo", { shown: true, difficult: true });
    expect(seen(context, context.ana, "region:pozo")).toEqual({
      id: "pozo",
      sceneId: "cave",
      areas: [{ x: 3, y: 0, columns: 2, rows: 3 }],
      difficult: true,
      color: "#c9500f",
    });
    expect(JSON.stringify([...context.table.view(context.ana)])).not.toContain("SECRET-REGION");
  });

  it("stop whoever steps on them, once, and ask for a saving throw", () => {
    const context = createEncounter();
    region(context, {
      stops: true,
      once: true,
      does: [
        { type: "message", text: "Algo hace clic." },
        { type: "ask", test: { kind: "save", ability: "dex" }, dc: 13, label: "Trampa" },
        { type: "damage", formula: "2d6", damageType: "piercing", label: "Pinchos" },
      ],
    });
    as(context, context.ana)(go("t-aria", 10));
    expect(placeOf(context, "t-aria")).toEqual(["cave", 3, 0]);
    expect(context.table.requests()).toMatchObject([
      { label: "Trampa", dc: 13, entries: [{ tokenId: "t-aria" }] },
    ]);
    expect(context.table.messages().at(-1)?.data).toMatchObject({ text: "Algo hace clic." });
    expect(context.table.rolls().at(-1)?.data).toMatchObject({
      tokenId: "t-aria",
      result: { kind: "damage", name: "Pinchos" },
    });
    expect(context.store.get("character", "aria")?.damageTaken).toBe(0);
    as(context, context.ana)(go("t-aria", 10));
    as(context, context.ana)(go("t-aria", 0));
    expect(context.table.requests()).toHaveLength(1);
  });

  it("take whoever enters somewhere else, and one undo brings them back", () => {
    const context = createEncounter();
    create(context, "scene", { id: "abajo", name: "Abajo", columns: 5, rows: 5, visible: true });
    region(context, { does: [{ type: "teleport", sceneId: "abajo", x: 4, y: 2 }] });
    as(context, context.ana)(go("t-aria", 4, 1));
    expect(placeOf(context, "t-aria")).toEqual(["abajo", 4, 2]);
    as(context, GM)({ type: "history.undo" });
    expect(placeOf(context, "t-aria")).toEqual(["cave", 0, 0]);
  });

  it("change the light, open doors and take tokens out of hiding", () => {
    const context = withWall({}, {
      walls: [{ from: { x: 8, y: 0 }, to: { x: 8, y: 1 }, door: "closed" }],
    });
    region(context, {
      does: [
        { type: "light", light: "dim" },
        { type: "door", from: { x: 8, y: 0 }, to: { x: 8, y: 1 }, open: true },
        { type: "reveal", tokenId: "t-assassin" },
      ],
    });
    as(context, context.ana)(go("t-aria", 3));
    const scene = context.store.get("scene", "cave");
    expect(scene?.light).toBe("dim");
    expect(scene?.walls[0]?.door).toBe("open");
    expect(context.store.get("token", "t-assassin")?.hidden).toBe(false);
  });

  it("only care about who they are for, and about when", () => {
    const context = createEncounter();
    region(context, { does: [{ type: "message", text: "Paso" }] });
    const count = () => context.table.messages().length;
    as(context, GM)(go("t-goblin", 3));
    expect(count()).toBe(0);
    as(context, context.ana)(go("t-aria", 3, 2));
    as(context, context.ana)(go("t-aria", 4, 2));
    expect(count()).toBe(1);
    patch(context, "region", "pozo", { on: "leave", who: "all" });
    as(context, GM)(go("t-goblin", 9));
    expect(count()).toBe(2);
    patch(context, "region", "pozo", { off: true });
    as(context, context.ana)(go("t-aria", 9));
    expect(count()).toBe(2);
  });

  it("happen at the start of a turn when they say so", () => {
    const context = createEncounter();
    region(context, { on: "turn", who: "all", does: [{ type: "message", text: "Quema" }] });
    as(context, GM)(go("t-goblin", 3));
    const gm = as(context, GM);
    gm({ type: "combat.start", sceneId: "cave", tokenIds: ["t-aria", "t-goblin"] });
    const { entries, turn } = context.store.get("combat", "cave") ?? { entries: [], turn: 0 };
    const isGoblin = entries[turn]?.tokenId === "t-goblin";
    gm({ type: "combat.next", sceneId: "cave" });
    if (isGoblin) gm({ type: "combat.next", sceneId: "cave" });
    expect(context.table.messages().map(({ data }) => (data as { text: string }).text)).toEqual([
      "Quema",
    ]);
  });
});

describe("what lies on the map", () => {
  const layer = { id: "techo", sceneId: "cave", assetId: `${"b".repeat(64)}.webm`, x: 1, y: 1, width: 4, height: 3 };

  it("has layers that players see, except the hidden ones", () => {
    const context = createEncounter();
    create(context, "layer", { ...layer, name: "SECRET-ROOF", above: true });
    expect(seen(context, context.ana, "layer:techo")).toMatchObject({ above: true, width: 4 });
    expect(JSON.stringify(seen(context, context.ana, "layer:techo"))).not.toContain("SECRET");
    patch(context, "layer", "techo", { hidden: true });
    expect(seen(context, context.ana, "layer:techo")).toBeUndefined();
  });

  it("has pins that open an entry, for whoever reads it", () => {
    const context = createEncounter();
    create(context, "journal", { id: "posada", title: "La posada", visibility: "gm" });
    create(context, "pin", { id: "p", sceneId: "cave", x: 2.5, y: 3, name: "Posada", journalId: "posada" });
    expect(seen(context, context.ana, "pin:p")).toBeUndefined();
    patch(context, "journal", "posada", { visibility: "players" });
    expect(seen(context, context.ana, "pin:p")).toMatchObject({ name: "Posada", journalId: "posada" });
    patch(context, "scene", "cave", { fog: true });
    expect(seen(context, context.ana, "pin:p")).toBeUndefined();
  });

  it("has drawings, and each player only touches their own", () => {
    const context = createEncounter();
    const put = (more: object = {}): Command => ({
      type: "drawing.put",
      drawing: { sceneId: "cave", shape: "line", points: [{ x: 1, y: 1 }, { x: 2, y: 2.5 }], ...more },
    });
    const { id } = as(context, context.ana)(put()) as { id: string };
    expect(seen(context, context.beto, `drawing:${id}`)).toMatchObject({ shape: "line" });
    expect(seen(context, context.beto, `drawing:${id}`)).not.toHaveProperty("own");
    expect(seen(context, context.ana, `drawing:${id}`)).toMatchObject({ own: true });
    const forbidden = expect.objectContaining({ code: "forbidden" });
    expect(() => as(context, context.beto)({ type: "drawing.remove", drawingIds: [id] })).toThrow(forbidden);
    expect(() => as(context, context.ana)(put({ hidden: true }))).toThrow(forbidden);
    as(context, GM)(put({ hidden: true, shape: "text", points: [{ x: 1, y: 1 }], text: "SECRET" }));
    expect(JSON.stringify([...context.table.view(context.ana)])).not.toContain("SECRET\"");
    as(context, context.ana)({ type: "drawing.remove", drawingIds: [id] });
    expect(context.store.get("drawing", id)).toBeUndefined();
  });

  it("goes away with its scene, and into its copies", () => {
    const context = createEncounter();
    create(context, "layer", layer);
    create(context, "region", {
      id: "salto",
      sceneId: "cave",
      name: "Salto",
      areas: [{ x: 0, y: 5, columns: 1, rows: 1 }],
      does: [{ type: "teleport", sceneId: "cave", x: 3, y: 3 }],
    });
    const copy = as(context, GM)({ type: "entity.copy", kind: "scene", id: "cave", name: "Otra" }) as { id: string };
    const regions = context.store.list("region");
    expect(regions.map(({ sceneId, does }) => [sceneId, does[0]])).toEqual([
      ["cave", expect.objectContaining({ sceneId: "cave" })],
      [copy.id, expect.objectContaining({ sceneId: copy.id })],
    ]);
    expect(context.store.list("layer")).toHaveLength(2);
    as(context, GM)({ type: "entity.delete", kind: "scene", id: copy.id });
    expect(context.store.list("layer")).toHaveLength(1);
    expect(context.store.list("region")).toHaveLength(1);
  });
});

describe("grids", () => {
  it("measure by what each square is worth", () => {
    const context = createEncounter();
    patch(context, "scene", "cave", { grid: { shape: "hex", size: 10 } });
    expect(as(context, context.ana)(go("t-aria", 2, 4))).toMatchObject({ distance: 40 });
    expect(seen(context, context.ana, "scene:cave")?.grid).toMatchObject({ shape: "hex", size: 10 });
  });

  it("without squares let tokens stand anywhere, until there are squares again", () => {
    const context = createEncounter();
    expect(() => as(context, context.ana)(go("t-aria", 2.5))).toThrow(
      expect.objectContaining({ code: "invalid" }),
    );
    patch(context, "scene", "cave", { grid: { shape: "none" }, fog: true, autoVision: true });
    as(context, context.ana)(go("t-aria", 2.3, 1.75));
    expect(placeOf(context, "t-aria")).toEqual(["cave", 2.3, 1.75]);
    expect(context.table.view(context.ana).has("token:t-goblin")).toBe(true);
    patch(context, "scene", "cave", { grid: { shape: "square" } });
    expect(placeOf(context, "t-aria")).toEqual(["cave", 2, 2]);
  });
});

describe("floors", () => {
  it("tell everybody which scenes are the same building", () => {
    const context = createEncounter();
    patch(context, "scene", "cave", { floor: { building: "Torre", level: -1 }, transition: "iris" });
    expect(seen(context, context.ana, "scene:cave")).toMatchObject({
      floor: { building: "Torre", level: -1 },
      transition: "iris",
    });
  });
});
