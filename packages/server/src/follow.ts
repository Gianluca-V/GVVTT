import type { Position } from "@gvvtt/rules";
import type { Token } from "./entities";

/** Those who walk behind a token: first the ones that follow it, and then the ones behind them. */
export function lineBehind(tokens: readonly Token[], leader: Token, apart: ReadonlySet<string>): Token[] {
  const line: Token[] = [];
  const known = new Set([leader.id, ...apart]);
  for (let head: Token | undefined = leader, at = 0; head; head = line[at++]) {
    for (const token of tokens) {
      if (token.follows !== head.id || token.sceneId !== leader.sceneId || known.has(token.id)) continue;
      known.add(token.id);
      line.push(token);
    }
  }
  return line;
}

/**
 * The way of each one behind a leader, who steps where the one ahead was. Nobody climbs or digs
 * because their leader does.
 */
export function waysBehind(
  line: readonly Position[],
  from: Position,
  way: readonly Position[],
): Position[][] {
  const trail = [...[...line].reverse(), from, ...way];
  return line.map(({ elevation }, index) => {
    const start = line.length - 1 - index;
    return trail
      .slice(start + 1, trail.length - 1 - index)
      .map(({ x, y }) => ({ x, y, elevation }));
  });
}
