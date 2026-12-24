import type { Character } from "./character";
import { charged, chargesOf } from "./charges";
import type { Item } from "./content";
import type { Rng } from "./dice";
import { MINUTES_PER_DAY } from "./story";

export type Rest = "short" | "long";
export const REST_MINUTES: Record<Rest, number> = { short: 60, long: 8 * 60 };

/** What a character recovers. Hit points spent with hit dice are applied apart. */
export function restPatch(character: Character, kind: Rest): Partial<Character> {
  const recovers = (recharge: Character["resources"][number]["recharge"]) =>
    recharge === "short-rest" || (kind === "long" && recharge === "long-rest");
  const patch: Partial<Character> = {
    pactSlotsSpent: 0,
    resources: character.resources.map((resource) =>
      recovers(resource.recharge) ? { ...resource, used: 0 } : resource,
    ),
  };
  if (kind === "short") return patch;
  return {
    ...patch,
    damageTaken: 0,
    temporaryHp: 0,
    spellSlotsSpent: character.spellSlotsSpent.map(() => 0),
    hitDiceSpent: {},
    exhaustion: Math.max(0, character.exhaustion - 1),
    deathSaves: { successes: 0, failures: 0 },
  };
}

/** What carries charges gets them back at some moments, as many as its dice say. */
export function rechargeInventory(
  inventory: Character["inventory"],
  items: ReadonlyMap<string, Item>,
  moments: ReadonlySet<string>,
  rng: Rng,
): Character["inventory"] {
  return inventory.map((entry) => {
    const item = items.get(entry.itemId);
    const charges = item && chargesOf(item);
    return entry.chargesSpent && charges && moments.has(charges.at) ? charged(entry, charges, rng) : entry;
  });
}

const DAWN = 6 * 60;
/** How many times the sun comes up between two moments of the campaign. */
export const dawnsBetween = (from: number, to: number): number =>
  Math.max(0, Math.floor((to - DAWN) / MINUTES_PER_DAY) - Math.floor((from - DAWN) / MINUTES_PER_DAY));

/** The light outdoors at an hour of the day. */
export function daylightAt(minutes: number): "bright" | "dim" | "dark" {
  const hour = (minutes % MINUTES_PER_DAY) / 60;
  if (hour >= 7 && hour < 18) return "bright";
  return hour >= 5 && hour < 20 ? "dim" : "dark";
}
