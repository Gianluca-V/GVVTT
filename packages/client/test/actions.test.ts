import type { CharacterSheet, NpcSheet } from "@gvvtt/rules";
import { expect, it } from "vitest";
import { t } from "../src/i18n";
import { castable, kindsOf } from "../src/map/actions";
import { attackName } from "../src/rolls/explain";

const spell = (id: string, level: number, prepared: boolean) => ({ spell: { id, level }, prepared });

it("shows only what a body has", () => {
  const beast = { spells: [], traits: [], actions: [{ kind: "legendary" }] } as unknown as NpcSheet;
  expect(kindsOf(beast)).toEqual(["tests"]);
  const mage = {
    ...{ traits: [{ id: "ward" }], actions: [{ kind: "action" }] },
    spells: [spell("light", 0, true)],
  } as unknown as NpcSheet;
  expect(kindsOf(mage)).toEqual(["attacks", "spells", "features", "tests"]);
});

it("leaves out the spells that nobody prepared", () => {
  const spells = [spell("light", 0, false), spell("sleep", 1, false), spell("shield", 1, true)];
  const wizard = { spells, weapons: [], features: [] } as unknown as CharacterSheet;
  expect(castable(wizard).map(({ spell: { id } }) => id)).toEqual(["light", "shield"]);
  expect(kindsOf(wizard)).toEqual(["attacks", "spells", "tests"]);
  const apprentice = { ...wizard, spells: [spell("sleep", 1, false)] } as unknown as CharacterSheet;
  expect(kindsOf(apprentice)).toEqual(["attacks", "tests"]);
});

it("names a strike without a weapon in the words of the table", () => {
  expect(attackName("unarmed")).toBe(t.sheet.unarmed);
  expect(attackName("Cimitarra")).toBe("Cimitarra");
});
