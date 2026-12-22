import { describe, expect, it } from "vitest";
import { SPANISH_BESTIARY } from "../src/srd/bestiary";
import { deriveNpc, npcActionDamage, npcAttack, NpcSchema } from "../src/index";

describe("SRD bestiary", () => {
  const creature = (id: string) =>
    NpcSchema.parse(SPANISH_BESTIARY.find((monster) => monster.id === id));

  it("contains every creature of the SRD, ready to become an NPC", () => {
    expect(new Set(SPANISH_BESTIARY.map(({ id }) => id)).size).toBe(330);
    for (const monster of SPANISH_BESTIARY) {
      expect(NpcSchema.safeParse(monster).error?.issues, monster.name).toBeUndefined();
      const texts = JSON.stringify(monster);
      expect(texts, monster.name).not.toMatch(/\d (m|km|cm|kg)(?!\p{L})/u);
    }
  });

  it("keeps the totals of the stat block", () => {
    const dragon = creature("adult-red-dragon");
    expect(dragon).toMatchObject({
      name: "Dragón rojo adulto",
      size: "huge",
      challengeRating: 17,
      ac: 19,
      maxHp: 256,
      speed: 40,
      movement: "trepar 40 pies, volar 80 pies",
      darkvision: 120,
      senses: "visión ciega 60 pies",
      languages: "común, dracónico",
      immunities: ["fire"],
    });
    const sheet = deriveNpc(dragon);
    const total = ({ parts }: { parts: { value: number }[] }) =>
      parts.reduce((sum, { value }) => sum + value, 0);
    expect(total(sheet.saves.wis)).toBe(7);
    expect(total(sheet.saves.str)).toBe(8);
    expect(total(sheet.initiative)).toBe(12);
    const rend = npcAttack(sheet, "desgarro");
    expect(rend.reach).toBe(10);
    expect(total(rend.toHit)).toBe(14);
    expect(rend.damage).toMatchObject([
      { formula: "1d10 + 8", type: "slashing" },
      { formula: "2d4", type: "fire" },
    ]);
  });

  it("rolls the damage of the actions with a saving throw", () => {
    const sheet = deriveNpc(creature("adult-red-dragon"));
    const breath = sheet.actions.find(({ name }) => name.startsWith("Aliento de fuego"));
    expect(breath?.save).toMatchObject({ ability: "dex", dc: 21, onSuccess: "half" });
    expect(breath && npcActionDamage(sheet, breath.id)).toMatchObject([
      { formula: "17d6", type: "fire" },
    ]);
  });
});
