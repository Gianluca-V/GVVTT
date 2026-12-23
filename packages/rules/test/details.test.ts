import { describe, expect, it } from "vitest";
import {
  createSrdPack,
  deriveNpc,
  ItemSchema,
  legendaryOf,
  nameColorOf,
  NpcSchema,
  publicItem,
  RARITY_COLORS,
  SPANISH_SRD,
  withoutRarity,
} from "../src/index";
import { npcFromMonster, SPANISH_BESTIARY } from "../src/srd/bestiary";

const RARITY = /\b(infrecuentes?|muy rar[oa]s?|rar[oa]s?|legendari[oa]s?|artefacto)\b/i;

describe("rarity", () => {
  it("colors a name, unless it has a color of its own", () => {
    const item = ItemSchema.parse({ id: "a", name: "A", kind: "gear", rarity: "mythic" });
    expect(nameColorOf(item)).toBe(RARITY_COLORS.mythic);
    expect(nameColorOf({ ...item, nameColor: "#123456" })).toBe("#123456");
    expect(nameColorOf({})).toBeUndefined();
  });

  it("is only a color for players", () => {
    const item = ItemSchema.parse({
      id: "a",
      name: "A",
      kind: "weapon",
      rarity: "rare",
      gmNotes: "SECRET",
      cost: 500,
      description: "Arma (cualquiera), rara (requiere sintonización)\n\nBrilla.",
      effects: [{ target: "ac", bonus: "1" }],
    });
    const shown = publicItem(item);
    expect(shown).not.toHaveProperty("rarity");
    expect(JSON.stringify(shown)).not.toMatch(/SECRET|rar[ae]/);
    expect(shown.nameColor).toBe(RARITY_COLORS.rare);
    expect(shown.description).toBe("Arma (cualquiera) (requiere sintonización)\n\nBrilla.");
    const hidden = publicItem({ ...item, hides: ["description", "price", "effects"] });
    expect(hidden).toMatchObject({ description: "", cost: 0, effects: [] });
  });

  it("is in no heading or table of the manual once removed", () => {
    const magic = (createSrdPack(SPANISH_SRD).items ?? []).filter(({ rarity }) => rarity);
    expect(magic.length).toBeGreaterThan(200);
    const leaks = magic.filter(({ description = "" }) => {
      const [heading = "", ...body] = withoutRarity(description).split("\n");
      return (
        RARITY.test(heading) ||
        body.some((line) => / · Rareza|\((muy )?(raro|rara|raras|infrecuente|legendaria)\)/.test(line))
      );
    });
    expect(leaks.map(({ id }) => id)).toEqual([]);
    // Everything else stays.
    expect(withoutRarity("Una espada.\n\nCorta.")).toBe("Una espada.\n\nCorta.");
  });
});

describe("legendary creatures", () => {
  const monster = (id: string) => {
    const found = SPANISH_BESTIARY.find((other) => other.id === id);
    if (!found) throw new Error(id);
    return NpcSchema.parse({ id, ...npcFromMonster(found) });
  };

  it("reads the uses from the stat block, more of them in the lair", () => {
    const dragon = monster("ancient-red-dragon");
    expect(legendaryOf(dragon)).toEqual({ uses: 3, spent: 0, resistances: 4, resistancesSpent: 0 });
    expect(legendaryOf({ ...dragon, inLair: true, legendarySpent: 2 })).toEqual({
      uses: 4,
      spent: 2,
      resistances: 5,
      resistancesSpent: 0,
    });
    expect(legendaryOf(monster("tarrasque"))).toMatchObject({ uses: 3, resistances: 6 });
    expect(legendaryOf(monster("balor"))).toMatchObject({ uses: 0, resistances: 3 });
    expect(legendaryOf(monster("goblin-warrior"))).toBeUndefined();
  });

  it("can be decided by hand, and shows in the sheet", () => {
    const npc = NpcSchema.parse({
      id: "boss",
      name: "Jefe",
      ac: 15,
      maxHp: 50,
      legendary: { uses: 2, resistances: 1 },
    });
    expect(deriveNpc(npc).legendary).toMatchObject({ uses: 2, resistances: 1 });
  });
});
