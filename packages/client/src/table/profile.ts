import type { ActorRef, Command, EntityOf } from "@gvvtt/server";
import type { RollOptions } from "../rolls/request";
import { type Campaign, type Entries, listOf, type SeenPlayer } from "./model";

export type Macro = NonNullable<EntityOf<"player">["macros"]>[number];
export type Step = Macro["steps"][number];
export type DiceLook = NonNullable<EntityOf<"player">["dice"]>;

/** What this person arranged for themselves: the GM in the campaign, and a player in their own. */
export function profileOf(entries: Entries, isGm: boolean): { macros: Macro[]; dice?: DiceLook } {
  const own = isGm
    ? (entries.get("campaign:main") as Campaign | undefined)
    : listOf<SeenPlayer>(entries, "player").find(({ self }) => self);
  return { macros: own?.macros ?? [], ...(own?.dice ? { dice: own.dice } : {}) };
}

const STEPS = /^(roll\.(test|attack|damage|healing|formula)|ability\.use|spell\.cast)$/;

/** What a button repeats, or nothing. On whom and in secret are chosen again each time. */
export function stepOf(command: Command): Step | undefined {
  if (!STEPS.test(command.type)) return undefined;
  const { tokenId: _token, targetTokenId: _target, secret: _secret, ...step } = command as Step;
  return step;
}

export const actorOfStep = ({ actor, characterId }: Step): ActorRef | undefined =>
  (actor as ActorRef | undefined) ??
  (typeof characterId === "string" ? { kind: "character", id: characterId } : undefined);

/** The command of a step now, with whoever is on the map and in the sights. */
export function commandOf(
  step: Step,
  onMap: { tokenId?: string; targetTokenId?: string; secret?: true },
  { mode, bonus }: Pick<RollOptions, "mode" | "bonus">,
): Command {
  const { type } = step;
  const { tokenId, targetTokenId, secret } = onMap;
  const usesD20 = type === "roll.test" || type === "roll.attack";
  const hasTarget = !["roll.test", "roll.healing", "roll.formula"].includes(String(type));
  const options = {
    ...(step.options as object | undefined),
    ...(usesD20 && mode !== "normal" ? { [mode]: true } : {}),
    ...(bonus.trim() ? { bonus: bonus.trim() } : {}),
  };
  const canHaveOptions = String(type).startsWith("roll.") && type !== "roll.formula";
  return {
    ...step,
    ...(tokenId && type !== "roll.formula" ? { tokenId } : {}),
    ...(targetTokenId && hasTarget ? { targetTokenId } : {}),
    ...(secret ? { secret } : {}),
    ...(canHaveOptions && Object.keys(options).length ? { options } : {}),
  } as Command;
}
