import type { RollRecord, RollResult } from "./table";

/** How the d20s of somebody have fallen since the campaign began. */
export interface DiceStatistics {
  /** Missing for the GM. */
  playerId?: string;
  /** How many times each face came up, from 1 to 20. */
  faces: number[];
}

/** Every d20 on the table, also those that did not count. */
function d20sOf(result: RollResult): readonly number[] {
  switch (result.kind) {
    case "test":
      return result.d20.dice;
    case "attack":
      return result.attack.d20.dice;
    case "formula":
    case "table":
      return result.roll.terms.flatMap(({ term, rolls }) =>
        term.kind === "dice" && term.sides === 20 ? rolls : [],
      );
    default:
      return [];
  }
}

/** For a player, only what the players rolled in sight, besides what they know of their own. */
export function statisticsOf(
  records: Iterable<RollRecord>,
  viewer: { playerId?: string },
): DiceStatistics[] {
  const people = new Map<string | undefined, number[]>();
  for (const { playerId, secret, blind, result } of records) {
    const isTheirs = playerId !== undefined && playerId === viewer.playerId && !blind;
    const isSeen = viewer.playerId === undefined || isTheirs || (playerId !== undefined && !secret);
    if (!isSeen) continue;
    for (const face of d20sOf(result)) {
      const faces = people.get(playerId) ?? Array.from({ length: 20 }, () => 0);
      people.set(playerId, faces);
      if (faces[face - 1] !== undefined) faces[face - 1]! += 1;
    }
  }
  return [...people].map(([playerId, faces]) => ({
    ...(playerId === undefined ? {} : { playerId }),
    faces,
  }));
}
