import { describe, expect, it } from "vitest";
import { createContent, createSrdPack, EffectSchema, SPANISH_SRD } from "../src/index";

describe("SRD content", () => {
  const content = createContent(createSrdPack(SPANISH_SRD));

  it("contains the classes, species and backgrounds of the SRD", () => {
    expect(content.classes.size).toBe(12);
    expect(content.subclasses.size).toBe(12);
    expect(content.species.size).toBe(9);
    expect(content.backgrounds.size).toBe(4);
  });

  it("gives every class exactly one subclass", () => {
    const owners = [...content.subclasses.values()].map((subclass) => subclass.classId);
    expect(new Set(owners)).toEqual(new Set(content.classes.keys()));
  });

  it("shows Spanish names", () => {
    expect(content.classes.get("fighter")?.name).toBe("Guerrero");
    expect(content.items.get("longsword")?.name).toBe("Espada larga");
  });

  it("fails when a translation is missing", () => {
    const { "class.fighter": _, ...names } = SPANISH_SRD.names;
    expect(() => createSrdPack({ ...SPANISH_SRD, names })).toThrow("class.fighter");
    const { fireball: __, ...spells } = SPANISH_SRD.spells;
    expect(() => createSrdPack({ ...SPANISH_SRD, spells })).toThrow("spell.fireball");
  });

  it("contains every spell of the SRD with its text in feet", () => {
    const spells = [...content.spells.values()];
    expect(spells).toHaveLength(339);
    expect(spells.filter(({ level }) => level === 0)).toHaveLength(27);
    for (const { name, description, castingTime, duration, classes } of spells) {
      expect([name, description, castingTime, duration].every(Boolean), name).toBe(true);
      expect(classes.every((id) => content.classes.has(id)), name).toBe(true);
      expect(description, name).not.toMatch(/\d (m|km|cm|kg)(?!\p{L})/u);
    }
    expect(content.spells.get("fireball")).toMatchObject({
      name: "Bola de fuego",
      range: 150,
      castingTime: "Acción",
      duration: "Instantáneo",
    });
    expect(content.spells.get("fireball")?.description).toContain("esfera de 20 pies de radio");
    expect(content.spells.get("sending")).toMatchObject({ range: 0, rangeText: "Ilimitado" });
  });

  it("contains every magic item, and one for each weapon and armor it can be", () => {
    const items = [...content.items.values()];
    const magic = items.filter(({ rarity }) => rarity);
    for (const { name, description } of magic) {
      expect(description, name).not.toMatch(/\d (m|km|cm|kg)(?!\p{L})/u);
      expect(description.length, name).toBeGreaterThan(60);
    }
    expect(new Set(items.map(({ name }) => name)).size).toBe(items.length);
    expect(content.items.get("flame-tongue-greatsword")).toMatchObject({
      name: "Lengua de fuego (espadón)",
      rarity: "rare",
      attunement: true,
      base: "greatsword",
      weapon: { damage: "2d6", extraDamage: [{ formula: "2d6", type: "fire" }] },
    });
    expect(content.items.get("vicious-weapon-mace")?.weapon?.extraDamage).toEqual([
      { formula: "2d6", type: "bludgeoning" },
    ]);
    expect(content.items.get("sun-blade")).toMatchObject({
      name: "Espada solar",
      weapon: { damageType: "radiant", magicBonus: 2, properties: ["finesse"] },
    });
    expect(content.items.get("bag-of-holding")?.name).toBe("Bolsa de contención");
    expect(items.filter(({ base }) => base && !content.items.has(base))).toEqual([]);
  });

  it("contains the ordinary gear and tools, with weight, price and text", () => {
    const item = (id: string) => content.items.get(id);
    expect(item("rope")).toMatchObject({ name: "Cuerda", kind: "gear", weight: 5, cost: 1 });
    expect(item("rope")?.description).toContain("nudo");
    expect(item("spyglass")).toMatchObject({ name: "Catalejo", weight: 1, cost: 1000 });
    expect(item("smiths-tools")).toMatchObject({ kind: "tool", weight: 8, cost: 20 });
    expect(item("lute")).toMatchObject({ name: "Laúd", kind: "tool", weight: 2, cost: 35 });
    expect(item("explorers-pack")).toMatchObject({ weight: 55, cost: 10 });
    expect(item("sling-bullets")).toMatchObject({ weight: 1.5, cost: 0.04 });
    // A staff that channels magic is also a weapon.
    expect(item("arcane-staff")).toMatchObject({ base: "quarterstaff", cost: 5 });
    expect(item("arcane-staff")?.weapon).toEqual(item("quarterstaff")?.weapon);
    const ordinary = Object.keys(SPANISH_SRD.gear);
    expect(ordinary).toHaveLength(128);
    for (const id of ordinary) {
      const description = item(id)?.description ?? "";
      expect([id, description.length > 20]).toEqual([id, true]);
      expect(description).not.toMatch(/\d (m|km|kg|l|ml)(?!\p{L})|la tabla/u);
    }
  });

  it("describes everything a class gives, level by level", () => {
    for (const { name, features, progression } of content.classes.values()) {
      expect(features.length, name).toBeGreaterThan(7);
      expect(features.at(-1)?.level, name).toBeGreaterThan(18);
      expect(progression.length, name).toBeGreaterThan(0);
    }
    const barbarian = content.classes.get("barbarian");
    expect(barbarian?.features.find(({ id }) => id === "rage")).toMatchObject({
      name: "Furia",
      toggle: true,
      description: expect.stringContaining("Resistencia al daño."),
    });
    expect(barbarian?.progression[0]).toMatchObject({ name: "Furias" });
    expect(barbarian?.progression[0]?.values[2]).toBe("3");

    const owners = [content.species, content.classes, content.subclasses].flatMap((map) => [
      ...map.values(),
    ]);
    const features = owners.flatMap((owner) => owner.features);
    expect(new Set(features.map(({ id }) => id)).size).toBe(features.length);
    for (const { name, description } of [...features, ...content.feats.values()]) {
      expect(description.length, name).toBeGreaterThan(30);
      expect(description, name).not.toMatch(/\d (m|km|cm|kg)(?!\p{L})/u);
    }
  });

  it("offers the invocations and the metamagic as feats", () => {
    const count = (category: string) =>
      [...content.feats.values()].filter((feat) => feat.category === category).length;
    expect(["invocation", "metamagic", "epic-boon"].map(count)).toEqual([28, 10, 7]);
    expect(content.backgrounds.get("criminal")?.tool).toBe("Herramientas de ladrón");
  });

  it("reads each pack only once", () => {
    const pack = createSrdPack(SPANISH_SRD);
    expect(createContent(pack, {}).spells.get("fireball")).toBe(
      createContent(pack).spells.get("fireball"),
    );
  });

  it("lets a campaign pack replace a definition by id", () => {
    const custom = createContent(createSrdPack(SPANISH_SRD), {
      species: [{ id: "elf", name: "Elfo de la mesa", size: ["medium"], speed: 40 }],
    });
    expect(custom.species.get("elf")).toMatchObject({ name: "Elfo de la mesa", speed: 40 });
    expect(custom.species.size).toBe(9);
  });

  it("accepts tokens only as whole terms of a bonus", () => {
    const accepts = (bonus: string) =>
      EffectSchema.safeParse({ target: "attack", bonus }).success;
    expect(["@cha", "1 + @cha", "1d6 - @prof", " @level "].map(accepts)).toEqual([
      true,
      true,
      true,
      true,
    ]);
    expect(["1d@prof", "@profd6", "2@cha", "@cha 1", "@luck"].map(accepts)).toEqual([
      false,
      false,
      false,
      false,
      false,
    ]);
  });

  it("rejects malformed definitions", () => {
    expect(() =>
      createContent({
        items: [
          {
            id: "bad",
            name: "Bad",
            kind: "gear",
            effects: [{ target: "attack", bonus: "lots" }],
          },
        ],
      }),
    ).toThrow();
  });
});
