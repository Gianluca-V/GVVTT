import type { ActiveEffect } from "@gvvtt/rules";
import type { ActorRef, EntityOf } from "./entities";

type Bearer = Pick<EntityOf<"npc">, "activeEffects">;
export type Moment = "start" | "end";

export const isSame = (a: ActorRef | undefined, b: ActorRef | undefined): boolean =>
  a !== undefined && b !== undefined && a.kind === b.kind && a.id === b.id;

/** What is left on somebody once a moment of the turns that `counts` accepts goes by. */
export function passed(
  { activeEffects }: Bearer,
  bearer: ActorRef,
  counts: (clock: ActorRef) => boolean,
  moment: Moment | "both",
): ActiveEffect[] {
  return activeEffects.flatMap((effect) => {
    const { rounds, ends = "end", clock = bearer } = effect;
    if (rounds === undefined || !counts(clock)) return [effect];
    if (moment !== "both" && ends !== moment) return [effect];
    return rounds > 1 ? [{ ...effect, rounds: rounds - 1 }] : [];
  });
}

/** What is left once some rounds go by outside of a fight. */
export const later = (effects: readonly ActiveEffect[], rounds: number): ActiveEffect[] =>
  effects.flatMap((effect) => {
    if (effect.rounds === undefined) return [effect];
    return effect.rounds > rounds ? [{ ...effect, rounds: effect.rounds - rounds }] : [];
  });

/** Without what somebody kept going with their concentration. */
export const withoutThoseOf = ({ activeEffects }: Bearer, actor: ActorRef): ActiveEffect[] =>
  activeEffects.filter(({ source }) => !(source?.concentration && isSame(source.actor, actor)));
