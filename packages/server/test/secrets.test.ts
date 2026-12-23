import { RARITY_COLORS } from "@gvvtt/rules";
import { describe, expect, it } from "vitest";
import type { Command } from "../src/index";
import { createEncounter } from "./helpers";

/** Ana may read SECRET-ARIA, the backstory of her own character. */
const SECRET = /SECRET-(?!ARIA)/;

const codeOf = (run: () => unknown) => {
  try {
    run();
    return undefined;
  } catch (error) {
    return (error as { code: string }).code;
  }
};
const update = (kind: string, id: string, patch: object) =>
  ({ type: "entity.update", kind, id, patch }) as Command;

describe("details of a token", () => {
  it("shows players the public text and never the secret one", () => {
    const { table, gm, ana } = createEncounter();
    gm(update("token", "t-goblin", { description: "Huele a humo.", gmNotes: "SECRET-TOKEN" }));
    gm(update("npc", "goblin", { conditions: ["prone"], statuses: ["Marcado"] }));
    const token = table.view(ana).get("token:t-goblin");
    expect(token).toMatchObject({
      details: { description: "Huele a humo." },
      conditions: ["prone"],
      statuses: ["Marcado"],
      health: "healthy",
    });
    expect(JSON.stringify([...table.view(ana)])).not.toMatch(SECRET);
  });

  it("falls back to the public text of the creature", () => {
    const { table, gm, ana } = createEncounter();
    gm(update("npc", "goblin", { description: "Pequeño y verde." }));
    expect(table.view(ana).get("token:t-goblin")).toMatchObject({
      details: { description: "Pequeño y verde." },
    });
  });

  it("shows exactly what the GM chose, for a token or for the whole campaign", () => {
    const { table, gm, ana } = createEncounter();
    const seen = () => table.view(ana).get("token:t-goblin") as Record<string, unknown>;
    gm(update("token", "t-goblin", { description: "Verde.", shows: [] }));
    expect(seen()).not.toHaveProperty("health");
    expect(seen()).not.toHaveProperty("conditions");
    expect(seen()).not.toHaveProperty("details");
    gm(update("token", "t-goblin", { shows: ["armor-class", "hit-points", "actions"] }));
    expect(seen().details).toMatchObject({
      armorClass: 15,
      hitPoints: { current: 10, max: 10 },
      actions: [{ name: "Mordisco" }],
    });
    gm({ ...update("token", "t-goblin", {}), unset: ["shows"] } as Command);
    gm(update("campaign", "main", { shows: ["armor-class"] }));
    expect(seen().details).toEqual({ armorClass: 15 });
    // The hidden assassin stays hidden whatever its token shows.
    gm(update("token", "t-assassin", { shows: ["armor-class"] }));
    expect(table.view(ana).has("token:t-assassin")).toBe(false);
  });

  it("does not let a roll reveal conditions that are not shown", () => {
    const { gm, table, ana } = createEncounter();
    gm(update("npc", "goblin", { conditions: ["restrained"] }));
    const attack = {
      type: "roll.attack",
      actor: { kind: "character", id: "aria" },
      tokenId: "t-aria",
      attack: { kind: "weapon", entryId: "bow" },
      targetTokenId: "t-goblin",
    } as const;
    expect(JSON.stringify(table.execute(ana, attack))).toContain("restrained");
    gm(update("token", "t-goblin", { shows: ["health"] }));
    expect(JSON.stringify(table.execute(ana, attack))).not.toContain("restrained");
  });
});

describe("secrets about characters", () => {
  it("keeps the notes of the GM from the owner, who cannot write them either", () => {
    const { table, gm, ana } = createEncounter();
    gm(update("character", "aria", { gmNotes: "SECRET-HEIR" }));
    expect(JSON.stringify([...table.view(ana)])).not.toContain("SECRET-HEIR");
    expect(codeOf(() => table.execute(ana, update("character", "aria", { gmNotes: "x" })))).toBe(
      "forbidden",
    );
    const unset = { ...update("character", "aria", {}), unset: ["gmNotes"] } as Command;
    expect(codeOf(() => table.execute(ana, unset))).toBe("forbidden");
    const created = { type: "entity.create", kind: "character", data: { name: "B", gmNotes: "x" } };
    expect(codeOf(() => table.execute(ana, created as Command))).toBe("forbidden");
    // Their own changes do not erase them.
    table.execute(ana, update("character", "aria", { age: "20" }));
    expect(table.store.get("character", "aria")).toMatchObject({ gmNotes: "SECRET-HEIR", age: "20" });
  });

  it("lets the GM edit any character, and players only their own", () => {
    const { table, gm, beto } = createEncounter();
    expect(codeOf(() => gm(update("character", "aria", { age: "30" })))).toBeUndefined();
    expect(codeOf(() => table.execute(beto, update("character", "aria", { age: "1" })))).toBe(
      "forbidden",
    );
  });
});

describe("content for players", () => {
  it("sends the color of an item and not its rarity, also inside the sheet", () => {
    const { table, gm, ana } = createEncounter();
    gm({
      type: "entity.create",
      kind: "item",
      data: {
        id: "fang",
        name: "Colmillo",
        kind: "weapon",
        rarity: "legendary",
        gmNotes: "SECRET-CURSE",
        weapon: { category: "simple", type: "melee", damage: "1d4", damageType: "piercing" },
      },
    });
    gm(update("character", "aria", { inventory: [{ id: "f", itemId: "fang", equipped: true }] }));
    expect(table.view(ana).get("item:fang")).toMatchObject({
      nameColor: RARITY_COLORS.legendary,
    });
    const all = JSON.stringify([...table.view(ana)]);
    expect(all).toContain("Colmillo");
    expect(all).not.toMatch(/SECRET-(?!ARIA)|legendary|"rarity"/);
  });

  it("removes the notes of the GM from public options", () => {
    const { table, gm, ana } = createEncounter();
    const data = { id: "zap", name: "Zap", level: 0, school: "evocation", gmNotes: "SECRET-ZAP" };
    gm({ type: "entity.create", kind: "spell", data });
    expect(table.view(ana).get("spell:zap")).toMatchObject({ name: "Zap" });
    expect(JSON.stringify([...table.view(ana)])).not.toMatch(SECRET);
  });
});
