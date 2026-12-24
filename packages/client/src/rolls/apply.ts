import { type DamageAmount, type DamagePart, damageTaken } from "@gvvtt/rules";
import type { SeenRequest } from "@gvvtt/server";
import { type Entries, isUsable, type SeenRoll, type SeenToken, sheetOf } from "../table/model";

/** What a roll leaves to apply: damage of some types, or hit points to heal. */
export interface Applicable {
  damage: DamageAmount[];
  healing: number;
}

/** Nothing when a roll changes no hit points. */
export function applicableOf({ result }: SeenRoll): Applicable | undefined {
  if (result?.kind === "damage") {
    const damage = result.damage.components
      .filter(({ total }) => total > 0)
      .map(({ total, type }) => ({ amount: total, type }));
    return damage.length ? { damage, healing: 0 } : undefined;
  }
  if (result?.kind === "healing") {
    return result.healing.total > 0 ? { damage: [], healing: result.healing.total } : undefined;
  }
  // A free roll can be the damage of anything, and has no type.
  if (result?.kind === "formula" && result.roll.total > 0) {
    return { damage: [{ amount: result.roll.total }], healing: 0 };
  }
  return undefined;
}

/** Whom a roll reaches, and how much of it: what a request says, or whom somebody aims at. */
export function reachOf(
  roll: SeenRoll,
  entries: Entries,
  aimed: readonly SeenToken[],
): Map<string, DamagePart> {
  const request = roll.requestId
    ? (entries.get(`request:${roll.requestId}`) as SeenRequest | undefined)
    : undefined;
  if (request) {
    const saved = request.onSuccess === "half" ? "half" : "none";
    return new Map(
      request.entries.map(({ tokenId, success }) => [tokenId, success ? saved : "full"] as const),
    );
  }
  if (roll.targetTokenId) return new Map([[roll.targetTokenId, "full"]]);
  return new Map(aimed.map(({ id }) => [id, "full"]));
}

/** What somebody will lose, when this person knows their sheet. */
export function lossOf(
  entries: Entries,
  { actor }: SeenToken,
  damage: readonly DamageAmount[],
  part: DamagePart,
) {
  const sheet = actor && sheetOf(entries, actor);
  if (!isUsable(sheet)) return undefined;
  const { total, parts } = damageTaken(damage, sheet.defenses, part, sheet.conditions);
  const reasons = [...new Set(parts.flatMap(({ because }) => (because ? [because] : [])))];
  return { total, reasons, current: sheet.currentHp, temporary: sheet.temporaryHp };
}
