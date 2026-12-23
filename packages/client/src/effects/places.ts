import { squaresOf } from "@gvvtt/rules";
import { isParticles, type SeenToken } from "../table/model";
import type { Kept } from "./Effects";
import { PROP_EFFECTS } from "./props";
import type { Spot } from "./types";

/** Where a token is, for an effect on it. */
export function spotOf(token: Pick<SeenToken, "position" | "size" | "rotation">, z = 0): Spot {
  const side = squaresOf(token.size);
  const { x, y } = token.position;
  const turn = ((token.rotation ?? 0) * Math.PI) / 180;
  return { x: x + side / 2, y: y + side / 2, z, side, turn };
}

/** The effects that the tokens of a scene are. */
export function keptOf(
  tokens: readonly SeenToken[],
  heightOf: (token: SeenToken) => number = () => 0,
): Kept[] {
  return tokens.flatMap((token) => {
    const effect = isParticles(token.model) ? PROP_EFFECTS[token.model ?? ""] : undefined;
    if (!effect) return [];
    const at = spotOf(token, heightOf(token));
    return [{ id: token.id, effect, at, isGhost: token.hidden }];
  });
}
