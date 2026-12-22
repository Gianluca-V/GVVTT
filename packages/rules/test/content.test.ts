import { describe, expect, it } from "vitest";
import { createContent, createSrdPack, EffectSchema, SPANISH_NAMES } from "../src/index";

describe("SRD content", () => {
  const content = createContent(createSrdPack(SPANISH_NAMES));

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
    const { "class.fighter": _, ...incomplete } = SPANISH_NAMES;
    expect(() => createSrdPack(incomplete)).toThrow("class.fighter");
  });

  it("lets a campaign pack replace a definition by id", () => {
    const custom = createContent(createSrdPack(SPANISH_NAMES), {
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
