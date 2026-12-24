import { expect, it } from "vitest";
import { createEncounter } from "./helpers";

it("keeps the secrets of a spell out of the sheet of who knows it", () => {
  const { table, gm, ana } = createEncounter();
  const data = { id: "zap", name: "Zap", level: 0, school: "evocation", gmNotes: "SECRET-ZAP" };
  gm({ type: "entity.create", kind: "spell", data });
  const patch = { spells: [{ spellId: "zap", prepared: true }] };
  gm({ type: "entity.update", kind: "character", id: "aria", patch });

  const sheet = table.view(ana).get("sheet:character:aria");
  expect(sheet).toMatchObject({ spells: [{ spell: { id: "zap" } }] });
  expect(JSON.stringify([...table.view(ana)])).not.toContain("SECRET-ZAP");
});

it("does not show the magic of an item with hidden effects", () => {
  const { table, gm, ana } = createEncounter();
  gm({
    type: "entity.create",
    kind: "item",
    data: {
      id: "blade",
      name: "Hoja",
      kind: "weapon",
      hides: ["effects"],
      weapon: {
        category: "martial",
        type: "melee",
        damage: "1d8",
        damageType: "slashing",
        magicBonus: 3,
        extraDamage: [{ formula: "2d6", type: "fire" }],
      },
    },
  });
  gm({
    type: "entity.create",
    kind: "item",
    data: {
      id: "mail",
      name: "Cota",
      kind: "armor",
      hides: ["effects"],
      armor: { category: "medium", ac: 14, magicBonus: 2 },
    },
  });
  const inventory = [
    { id: "b", itemId: "blade", equipped: true },
    { id: "m", itemId: "mail" },
  ];
  gm({ type: "entity.update", kind: "character", id: "aria", patch: { inventory } });

  const view = table.view(ana);
  expect(view.get("item:blade")).toMatchObject({ weapon: { magicBonus: 0, extraDamage: [] } });
  expect(view.get("item:mail")).toMatchObject({ armor: { ac: 14, magicBonus: 0 } });
  const { weapons } = view.get("sheet:character:aria") as { weapons: unknown[] };
  expect(weapons).toHaveLength(1);
  expect(JSON.stringify(weapons)).not.toMatch(/2d6|"magicBonus":3/);
});
