import { describe, expect, it } from "vitest";
import {
  type Area,
  areaIn,
  concentrationDc,
  createSrdPack,
  damageTaken,
  deriveNpc,
  NpcSchema,
  reaches,
  roundsIn,
  SPANISH_SRD,
  SPELL_BUFFS,
} from "../src/index";

const at = (x: number, y: number, size: "medium" | "large" = "medium") => ({
  position: { x, y, elevation: 0 },
  size,
});
const NONE = { resistances: [], immunities: [], vulnerabilities: [] };

describe("areas", () => {
  const hit = (area: Area, ...places: [number, number][]) =>
    places.map(([x, y]) => reaches(area, at(x, y)));

  it("a sphere covers what is inside its radius", () => {
    const sphere: Area = { shape: "sphere", origin: { x: 10, y: 10 }, size: 20 };
    expect(hit(sphere, [10, 10], [13, 10], [14, 10], [13, 13])).toEqual([true, true, false, false]);
  });

  it("a cone is as wide as far it is", () => {
    const cone: Area = { shape: "cone", origin: { x: 5, y: 5.5 }, size: 15, angle: 0 };
    expect(hit(cone, [5, 5], [7, 5], [7, 6], [5, 6], [4, 5], [8, 5])).toEqual([
      true,
      true,
      true,
      false,
      false,
      false,
    ]);
  });

  it("a line and a cube go where they point", () => {
    const line: Area = { shape: "line", origin: { x: 5.5, y: 5 }, size: 30, width: 5, angle: 270 };
    expect(hit(line, [5, 4], [5, 0], [6, 4], [5, 5])).toEqual([true, true, false, false]);
    const cube: Area = { shape: "cube", origin: { x: 5, y: 5 }, size: 10, angle: 0 };
    expect(hit(cube, [5, 4], [6, 5], [7, 5])).toEqual([true, true, false]);
  });

  it("an emanation begins at the edges of whoever holds it", () => {
    const aura: Area = { shape: "emanation", origin: { x: 0, y: 0 }, size: 10 };
    const giant = at(4, 4, "large");
    expect([at(2, 2), at(7, 7), at(8, 5), at(1, 4)].map((one) => reaches(aura, one, giant))).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });

  it("reads the area that a spell tells", () => {
    const spells = new Map(createSrdPack(SPANISH_SRD).spells?.map((spell) => [spell.id, spell]));
    const area = (id: string) => areaIn(spells.get(id)?.description ?? "");
    expect(area("fireball")).toEqual({ shape: "sphere", size: 20 });
    expect(area("burning-hands")).toEqual({ shape: "cone", size: 15 });
    expect(area("lightning-bolt")).toEqual({ shape: "line", size: 100, width: 5 });
    expect(area("thunderwave")).toEqual({ shape: "cube", size: 15 });
    expect(area("fire-bolt")).toBeUndefined();
  });
});

describe("damage", () => {
  it("halves first, then resists, then doubles", () => {
    const damage = [{ amount: 13, type: "fire" }] as const;
    const defenses = { ...NONE, resistances: ["fire" as const] };
    expect(damageTaken(damage, NONE, "half").total).toBe(6);
    expect(damageTaken(damage, defenses).total).toBe(6);
    expect(damageTaken(damage, defenses, "half").total).toBe(3);
    expect(damageTaken(damage, { ...NONE, vulnerabilities: ["fire"] }, "half").total).toBe(12);
    expect(damageTaken(damage, { ...NONE, immunities: ["fire"] }).total).toBe(0);
  });

  it("looks at each type on its own, but halves the whole", () => {
    const damage = [
      { amount: 5, type: "slashing" },
      { amount: 5, type: "fire" },
    ] as const;
    expect(damageTaken(damage, NONE, "half").total).toBe(5);
    expect(damageTaken(damage, { ...NONE, immunities: ["fire"] })).toMatchObject({
      total: 5,
      parts: [{ taken: 5 }, { taken: 0, because: "immunity" }],
    });
  });

  it("whoever is petrified resists everything", () => {
    expect(damageTaken([{ amount: 9 }], NONE, "full", ["petrified"]).total).toBe(4);
  });

  it("keeps the concentration with a DC of 10, or half the damage", () => {
    expect([1, 22, 90].map(concentrationDc)).toEqual([10, 11, 30]);
  });
});

describe("effects that last", () => {
  const goblin = NpcSchema.parse({ id: "goblin", name: "Goblin", ac: 15, maxHp: 10 });

  it("give conditions and defenses while they last", () => {
    const held = deriveNpc({
      ...goblin,
      resistances: ["cold"],
      activeEffects: [
        { id: "a", name: "Paralizado", effects: [], conditions: ["paralyzed"] },
        { id: "b", name: "Piel", effects: SPELL_BUFFS.stoneskin?.effects ?? [] },
      ],
    });
    expect(held.conditions).toEqual(["paralyzed", "incapacitated"]);
    expect(held.speed).toBe(0);
    expect(held.saves.dex.automaticFailure).toHaveLength(1);
    expect(held.defenses.resistances).toEqual(["cold", "bludgeoning", "piercing", "slashing"]);
  });

  it("know how long a spell lasts", () => {
    expect(["Concentración, hasta 1 minuto", "8 horas", "1 asalto", "Instantánea"].map(roundsIn)).toEqual([
      10,
      4800,
      1,
      undefined,
    ]);
  });

  it("only name spells of the manual", () => {
    const known = new Set(createSrdPack(SPANISH_SRD).spells?.map(({ id }) => id));
    expect(Object.keys(SPELL_BUFFS).filter((id) => !known.has(id))).toEqual([]);
  });
});
