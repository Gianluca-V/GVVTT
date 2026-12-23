import { roundsIn, SPELL_BUFFS } from "@gvvtt/rules";
import type { ActorRef } from "@gvvtt/server";
import { useTable } from "../table/session";

/** Gives somebody what a spell leaves on them. Without tokens, it is for whoever casts it. */
export function useBuff() {
  const { run, content } = useTable();
  return ({ actor, spellId, tokenIds }: { actor: ActorRef; spellId: string; tokenIds: string[] }) => {
    const spell = content.spells.get(spellId);
    const rounds = roundsIn(spell?.duration ?? "");
    return run({
      type: "effect.apply",
      tokenIds,
      ...(tokenIds.length ? {} : { actors: [actor] }),
      spellId,
      effect: {
        name: spell?.name ?? spellId,
        effects: [],
        ...(rounds ? { rounds } : {}),
        ...SPELL_BUFFS[spellId],
        clock: actor,
        source: { actor, ...(spell?.concentration ? { concentration: true } : {}) },
      },
    });
  };
}
