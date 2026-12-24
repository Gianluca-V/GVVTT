import { charged, chargesOf, createSrdPack, dawnsBetween, daylightAt, ItemSchema, SPANISH_SRD } from "@gvvtt/rules";
import { describe, expect, it } from "vitest";
import { type Actor, buildView, type Command, type SceneVision } from "../src/index";
import type { Signal } from "../src/signals";
import { createEncounter, GM } from "./helpers";

const HOUR = 60;
const seen = <T = Record<string, unknown>>(table: Parameters<typeof buildView>[0], actor: Actor, key: string) =>
  buildView(table, actor).get(key) as T;

describe("the light of the hour", () => {
  it("goes from dark to bright and back", () => {
    const lights = [4, 5, 7, 17.9, 18, 19.9, 20].map((hour) => daylightAt(3 * 24 * HOUR + hour * HOUR));
    expect(lights).toEqual(["dark", "dim", "bright", "bright", "dim", "dim", "dark"]);
  });

  it("changes what is seen outdoors while time goes by, and nowhere else", () => {
    const { gm, table, ana } = createEncounter();
    gm({ type: "entity.update", kind: "campaign", id: "main", patch: { time: 12 * HOUR } });
    const scene = (patch: object) => gm({ type: "entity.update", kind: "scene", id: "cave", patch } as Command);
    scene({ fog: true, autoVision: true, daylight: true });
    const vision = () => seen<SceneVision>(table, ana, "vision:cave");
    expect([vision().light, vision().sight[0]?.[6]]).toEqual(["bright", "2"]);
    gm({ type: "time.advance", minutes: 10 * HOUR });
    expect([vision().light, vision().sight[0]?.[6]]).toEqual(["dark", "0"]);
    scene({ daylight: false });
    expect(vision().light).toBe("bright");
  });
});

describe("taking everybody to a scene", () => {
  it("shows it, begins its music and calls them to its first square", () => {
    const { gm, table, ana } = createEncounter();
    const signals: Signal[] = [];
    table.onSignal((signal) => signals.push(signal));
    const tracks = [{ id: "one", name: "SECRET-TRACK", assetId: `${"0".repeat(64)}.mp3`, seconds: 60 }];
    gm({ type: "entity.create", kind: "playlist", data: { id: "calm", name: "Calma", tracks } });
    gm({
      type: "entity.create",
      kind: "scene",
      data: { id: "wood", name: "Bosque", columns: 10, rows: 10, playlistId: "calm", start: { x: 2, y: 3 } },
    });
    expect(() => table.execute(ana, { type: "scene.open", sceneId: "wood" })).toThrow();
    gm({ type: "scene.open", sceneId: "wood" });
    expect(signals).toMatchObject([{ kind: "ping", pull: true, sceneId: "wood", at: { x: 2.5, y: 3.5 } }]);
    expect(seen(table, ana, "scene:wood")).toMatchObject({ start: { x: 2, y: 3 } });
    expect(seen(table, ana, "scene:wood")).not.toHaveProperty("playlistId");
    expect([...buildView(table, ana).keys()].some((key) => key.startsWith("music:"))).toBe(true);
  });

  it("goes to where the characters are when the scene has no first square", () => {
    const { gm, table } = createEncounter();
    const signals: Signal[] = [];
    table.onSignal((signal) => signals.push(signal));
    gm({ type: "scene.open", sceneId: "cave" });
    expect(signals).toMatchObject([{ at: { x: 0.5, y: 0.5 } }]);
  });
});

it("shares what the party sees only when the campaign says so", () => {
  const { gm, table, ana, beto } = createEncounter();
  gm({ type: "entity.update", kind: "scene", id: "cave", patch: { fog: true, autoVision: true } });
  expect(seen(table, ana, "token:t-goblin")).toBeDefined();
  expect(seen(table, beto, "token:t-goblin")).toBeUndefined();
  gm({ type: "entity.update", kind: "campaign", id: "main", patch: { sharesSight: true } });
  expect(seen(table, beto, "token:t-goblin")).toBeDefined();
  expect(seen(table, beto, "token:t-assassin")).toBeUndefined();
});

describe("quests", () => {
  it("keep the goals that the GM hides, and only the GM changes them", () => {
    const { gm, table, ana } = createEncounter();
    const goals = [
      { id: "find", text: "Encontrar la cueva", done: true },
      { id: "twist", text: "SECRET-GOAL", hidden: true },
    ];
    gm({
      type: "entity.create",
      kind: "journal",
      data: { id: "quest", title: "La cueva", content: "", visibility: "players", writers: [], quest: { goals } },
    });
    expect(seen(table, ana, "journal:quest")).toMatchObject({ quest: { status: "open", goals: [goals[0]] } });
    expect(JSON.stringify([...buildView(table, ana)])).not.toContain("SECRET-GOAL");
    const own = { id: "note", title: "Nota", content: "" };
    table.execute(ana, { type: "entity.create", kind: "journal", data: own });
    const patch = { quest: { status: "done", goals: [] } };
    expect(() => table.execute(ana, { type: "entity.update", kind: "journal", id: "note", patch })).toThrow();
  });
});

it("shows a clock to players only once it is open", () => {
  const { gm, table, ana } = createEncounter();
  gm({ type: "entity.create", kind: "clock", data: { id: "ritual", name: "Ritual", segments: 4, filled: 1 } });
  expect(seen(table, ana, "clock:ritual")).toBeUndefined();
  gm({ type: "entity.update", kind: "clock", id: "ritual", patch: { open: true, folder: "SECRET" } });
  expect(seen(table, ana, "clock:ritual")).toEqual({ id: "ritual", name: "Ritual", segments: 4, filled: 1 });
});

describe("charges", () => {
  it("come from what the manual says", () => {
    const item = (id: string) => ItemSchema.parse(createSrdPack(SPANISH_SRD).items?.find((one) => one.id === id));
    expect(chargesOf(item("wand-of-fireballs"))).toEqual({ max: 7, regains: "1d6 + 1", at: "dawn" });
    expect(chargesOf(item("dragon-orb"))).toEqual({ max: 7, regains: "1d4 + 3", at: "dawn" });
    expect(chargesOf(item("eyes-of-charming"))).toEqual({ max: 3, at: "dawn" });
    expect(chargesOf(item("rod-of-resurrection"))).toEqual({ max: 5, regains: "1", at: "dawn" });
    expect(chargesOf(item("gem-of-brightness"))).toEqual({ max: 50, at: "never" });
    expect(chargesOf(item("ring-of-three-wishes"))).toEqual({ max: 3, at: "never" });
    expect(chargesOf(item("figurine-of-wondrous-power"))).toBeUndefined();
    expect(chargesOf(item("longsword"))).toBeUndefined();
  });

  it("never go beyond the most", () => {
    const entry = { id: "wand", itemId: "wand", quantity: 1, equipped: false, attuned: false, notes: "", chargesSpent: 2 };
    expect(charged(entry, { max: 7, regains: "1d6 + 1", at: "dawn" }, () => 6)).not.toHaveProperty("chargesSpent");
    expect(charged({ ...entry, chargesSpent: 5 }, { max: 7, regains: "1", at: "dawn" }, () => 1).chargesSpent).toBe(4);
  });

  it("counts the dawns between two moments", () => {
    expect(dawnsBetween(5 * HOUR, 6 * HOUR)).toBe(1);
    expect(dawnsBetween(6 * HOUR, 29 * HOUR)).toBe(0);
    expect(dawnsBetween(0, 72 * HOUR)).toBe(3);
    expect(dawnsBetween(30 * HOUR, 0)).toBe(0);
  });
});

describe("resting", () => {
  function createTired(time?: number) {
    const context = createEncounter(1);
    const { gm, table } = context;
    const inventory = [{ id: "wand", itemId: "wand-of-fireballs", chargesSpent: 5 }];
    gm({ type: "entity.update", kind: "character", id: "aria", patch: { damageTaken: 6, inventory } });
    if (time !== undefined) gm({ type: "entity.update", kind: "campaign", id: "main", patch: { time } });
    const aria = () => table.store.get("character", "aria");
    const spent = () => aria()?.inventory[0]?.chargesSpent;
    return { ...context, aria, spent };
  }

  it("heals with a long rest and, where nobody counts the hours, brings the dawn too", () => {
    const { table, ana, aria, spent } = createTired();
    table.execute(ana, { type: "party.rest", characterIds: ["aria"], rest: "long" });
    // A face of 1 gives back 1d6 + 1 = 2.
    expect([aria()?.damageTaken, spent()]).toEqual([0, 3]);
  });

  it("takes its hours for the GM, as one change", () => {
    const { gm, table, aria, spent } = createTired(23 * HOUR);
    const rest: Command = { type: "party.rest", characterIds: ["aria"], rest: "long", takesTime: true };
    const { changeId } = gm(rest) as { changeId: number };
    expect(table.store.get("campaign", "main")?.time).toBe(31 * HOUR);
    expect([aria()?.damageTaken, spent()]).toEqual([0, 3]);
    gm({ type: "history.undo", changeId });
    expect(table.store.get("campaign", "main")?.time).toBe(23 * HOUR);
    expect([aria()?.damageTaken, spent()]).toEqual([6, 5]);
  });

  it("does not bring the dawn at midday, nor heal with a short rest", () => {
    const { gm, aria, spent } = createTired(8 * HOUR);
    gm({ type: "party.rest", characterIds: ["aria"], rest: "long", takesTime: true });
    expect(spent()).toBe(5);
    const { gm: other, aria: tired } = createTired();
    other({ type: "party.rest", characterIds: ["aria"], rest: "short" });
    expect([aria()?.damageTaken, tired()?.damageTaken]).toEqual([0, 6]);
  });

  it("lets nobody make time go by or rest for others", () => {
    const { table, ana, beto } = createTired(0);
    const rest: Command = { type: "party.rest", characterIds: ["aria"], rest: "long" };
    expect(() => table.execute(beto, rest)).toThrow();
    expect(() => table.execute(ana, { ...rest, takesTime: true })).toThrow();
    expect(() => table.execute(GM, { ...rest, characterIds: ["nobody"] })).toThrow();
  });
});
