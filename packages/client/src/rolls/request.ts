import { isFormula, type Test } from "@gvvtt/rules";
import type { ActorRef, AttackSpec, Command } from "@gvvtt/server";

/** What the person chose for the next roll. */
export interface RollOptions {
  mode: "normal" | "advantage" | "disadvantage";
  bonus: string;
  secret: boolean;
  /** Ids of the features to use, such as Sneak Attack. */
  activate: string[];
}

export const PLAIN_OPTIONS: RollOptions = {
  mode: "normal",
  bonus: "",
  secret: false,
  activate: [],
};

/** An empty bonus is a good one. */
export function isBonus(text: string): boolean {
  return text.trim() === "" || isFormula(text.trim());
}

export type RollRequest = { actor: ActorRef } & (
  | { type: "roll.test"; test: Test }
  | { type: "roll.attack"; attack: AttackSpec }
  | { type: "roll.damage"; attack: AttackSpec; critical: boolean; requestId?: string }
  | { type: "roll.healing"; spellId: string; slotLevel?: number }
);

export interface RollContext {
  options: RollOptions;
  /** The token that rolls. */
  tokenId?: string | undefined;
  targetTokenId?: string | undefined;
}

export function buildRoll(
  request: RollRequest,
  { options, tokenId, targetTokenId }: RollContext,
): Command {
  const usesD20 = request.type === "roll.test" || request.type === "roll.attack";
  const hasTarget = request.type === "roll.attack" || request.type === "roll.damage";
  const bonus = options.bonus.trim();
  const chosen = {
    ...(usesD20 && options.mode !== "normal" ? { [options.mode]: true } : {}),
    ...(bonus ? { bonus } : {}),
  };
  return {
    ...request,
    ...(tokenId === undefined ? {} : { tokenId }),
    ...(hasTarget && targetTokenId !== undefined ? { targetTokenId } : {}),
    ...(options.secret ? { secret: true } : {}),
    ...(options.activate.length ? { activate: options.activate } : {}),
    ...(Object.keys(chosen).length ? { options: chosen } : {}),
  };
}
