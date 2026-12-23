import { squaresOf } from "@gvvtt/rules";
import { PROPS } from "@gvvtt/rules/workshop";
import { isParticles, type SeenToken } from "../table/model";
import type { Kept } from "./Effects";
import { dyeEffect } from "./dye";
import { PROP_EFFECTS } from "./props";
import type { Effect, Spot } from "./types";

const usual = new Map(PROPS.map(({ id, color }) => [id, color.toLowerCase()]));
const dyed = new Map<string, Effect>();

/** The effect that a token is, in the color of the token. Always the same one for the same color. */
export function effectOf(id: string, color: string): Effect | undefined {
  const effect = PROP_EFFECTS[id];
  const tint = color.toLowerCase();
  if (!effect || tint === usual.get(id)) return effect;
  const key = `${id} ${tint}`;
  const known = dyed.get(key);
  if (known) return known;
  const made = dyeEffect(effect, tint);
  dyed.set(key, made);
  return made;
}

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
    const effect = isParticles(token.model) ? effectOf(token.model ?? "", token.color) : undefined;
    if (!effect) return [];
    const at = spotOf(token, heightOf(token));
    return [{ id: token.id, effect, at, isGhost: token.hidden }];
  });
}
