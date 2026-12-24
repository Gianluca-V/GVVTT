import { sortInitiative } from "@gvvtt/rules";
import type { EntityOf } from "./entities";

type Combat = EntityOf<"combat">;
type Entry = Combat["entries"][number];

/** Highest first. Whoever is already in order stays before whoever ties with them. */
export const inOrder = (entries: readonly Entry[]): Entry[] =>
  sortInitiative(entries.map(({ tokenId, ...rest }) => ({ id: tokenId, ...rest }))).map(
    ({ id, ...rest }) => ({ tokenId: id, ...rest }),
  );

/** Other participants, or in another order, while the same one goes on acting. */
export function withEntries(combat: Combat, entries: Entry[]): Combat {
  const acting = combat.entries[combat.turn]?.tokenId;
  const turn = entries.findIndex(({ tokenId }) => tokenId === acting);
  if (turn >= 0) return { ...combat, entries, turn };
  // Who was acting left, so it is the turn of whoever came after.
  const after = combat.entries.slice(combat.turn + 1).map(({ tokenId }) => tokenId);
  const next = entries.findIndex(({ tokenId }) => after.includes(tokenId));
  if (next >= 0) return { ...combat, entries, turn: next };
  const isOver = entries.length > 0 && combat.entries.length > 0;
  return { ...combat, entries, turn: 0, round: combat.round + (isOver ? 1 : 0) };
}

export function withPlace(
  combat: Combat,
  tokenId: string,
  { total, index }: { total?: number | undefined; index?: number | undefined },
): Combat {
  const entries = combat.entries.map((entry) =>
    entry.tokenId === tokenId && total !== undefined ? { ...entry, total } : entry,
  );
  if (index === undefined) return withEntries(combat, inOrder(entries));
  const [moved] = entries.filter((entry) => entry.tokenId === tokenId);
  const others = entries.filter((entry) => entry.tokenId !== tokenId);
  if (moved) others.splice(index, 0, moved);
  return withEntries(combat, others);
}
