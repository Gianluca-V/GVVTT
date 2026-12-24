import type { NpcAction } from "./creature";
import type { Npc } from "./npc";
import type { Size } from "./types";

/** The lowest face of a d6 that gives an action back, or nothing when it does not recharge. */
export function rechargeOf({ recharge, name }: Pick<NpcAction, "recharge" | "name">): number | undefined {
  if (recharge !== undefined) return recharge;
  // Stat blocks say it in the name: "Aliento de fuego (recarga 5–6)", or "Fire Breath (Recharge 6)".
  const printed = /\((?:recarga|recharge) ([2-6])(?:\s*[–-]\s*6)?\)/i.exec(name);
  return printed ? Number(printed[1]) : undefined;
}

const HIT_DICE: Record<Size, number> = {
  tiny: 4,
  small: 6,
  medium: 8,
  large: 10,
  huge: 12,
  gargantuan: 20,
};
const MOST_DICE = 100;

/** The dice whose average are the hit points of a creature, such as "2d6" for a goblin with 7. */
export function hitDiceOf({ hitDice, size, maxHp, abilities }: Pick<Npc, "hitDice" | "size" | "maxHp" | "abilities">): string {
  if (hitDice) return hitDice;
  const sides = HIT_DICE[size];
  const constitution = Math.floor((abilities.con - 10) / 2);
  let best = { count: 1, apart: Number.POSITIVE_INFINITY };
  for (let count = 1; count <= MOST_DICE; count++) {
    const average = Math.floor((count * (sides + 1)) / 2) + count * constitution;
    const apart = Math.abs(average - maxHp);
    if (apart < best.apart) best = { count, apart };
  }
  const { count } = best;
  const bonus = count * constitution;
  return `${count}d${sides}${bonus > 0 ? ` + ${bonus}` : bonus < 0 ? ` - ${-bonus}` : ""}`;
}
