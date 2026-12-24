import type { CharacterSheet, KnownSpell, NpcSheet } from "@gvvtt/rules";
import { isPassive } from "../effects/passive";

export type ActionKind = "attacks" | "spells" | "features" | "tests";

/** The spells that somebody can cast now: those that they have prepared, and every cantrip. */
export const castable = (sheet: CharacterSheet | NpcSheet): KnownSpell[] =>
  sheet.spells.filter(({ spell, prepared }) => prepared || spell.level === 0);

/** The lists of the bar that have something for this body. */
export function kindsOf(sheet: CharacterSheet | NpcSheet): ActionKind[] {
  const attacks = !("actions" in sheet) || sheet.actions.some(({ kind }) => kind !== "legendary");
  const features =
    "features" in sheet
      ? sheet.features.some(({ id, toggle }) => toggle || !isPassive(id))
      : sheet.traits.length > 0;
  return [
    ...(attacks ? (["attacks"] as const) : []),
    ...(castable(sheet).length > 0 ? (["spells"] as const) : []),
    ...(features ? (["features"] as const) : []),
    "tests",
  ];
}
