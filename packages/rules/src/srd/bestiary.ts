import { type NpcInput, withModel } from "../npc";
import monsters from "./data/es/monsters.json" with { type: "json" };

/** Loaded apart from the other rules, because only the GM needs it and it is long. */
export type Monster = NpcInput & { creatureType: string; challengeRating: number };

/** Every creature of the SRD in Spanish. Each one is a template: the campaign keeps copies. */
export const SPANISH_BESTIARY: readonly Monster[] = (monsters as readonly Monster[]).map(withModel);

/** The data for a new NPC. Its id comes from the name, so that there can be several. */
export function npcFromMonster({ id: _, ...monster }: Monster, name?: string): Omit<NpcInput, "id"> {
  return { ...monster, ...(name ? { name } : {}) };
}
