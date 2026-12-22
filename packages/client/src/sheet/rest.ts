import type { Character } from "@gvvtt/rules";

/** What a character recovers. Hit points spent with hit dice are applied apart. */
export function restPatch(character: Character, kind: "short" | "long"): Partial<Character> {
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
