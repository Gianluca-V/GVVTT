import {
  type Caster,
  type CastingWay,
  castingWays,
  type CharacterSheet,
  type KnownSpell,
  type PreparedSpell,
  prepareSpell,
} from "@gvvtt/rules";
import type { ActorRef } from "@gvvtt/server";
import { useState } from "react";
import { t } from "../i18n";
import { explainParts, explainStat } from "../rolls/explain";
import { useTable } from "../table/session";

export type CastingSheet = Caster & { spellSlots: number[]; pactMagic?: CharacterSheet["pactMagic"] };

type Spent = { spellSlotsSpent?: number[]; pactSlotsSpent?: number };

const keyOf = ({ slotLevel, pact, free }: CastingWay): string =>
  free ? "free" : pact ? "pact" : String(slotLevel ?? "");

function labelOf({ slotLevel = 0, pact, free, left }: CastingWay): string {
  if (free) return t.sheet.ritual;
  const name = pact ? t.sheet.pactSlots(slotLevel) : t.sheet.spellLevel(slotLevel);
  return left === undefined ? name : t.actions.slots(name, left);
}

/** How somebody casts a spell: with the cheapest slot that is left, unless they choose another. */
export function useCasting(actor: ActorRef, sheet: CastingSheet, known: KnownSpell) {
  const { roll, run, onMap, entries } = useTable();
  const [chosen, choose] = useState<string>();
  const { spell } = known;
  const spent = (entries.get(`${actor.kind}:${actor.id}`) ?? {}) as Spent;
  const ways = castingWays(sheet, known, { ...spent, isCreature: actor.kind === "npc" }).map((one) => ({
    ...one,
    key: keyOf(one),
    label: labelOf(one),
  }));
  const way =
    ways.find(({ key }) => key === chosen) ??
    ways.find(({ left, free }) => !free && left !== 0) ??
    ways[0];
  const upcast = way?.slotLevel === undefined ? {} : { slotLevel: way.slotLevel };
  const prepared = tryPrepare(sheet, spell.id, upcast);
  const spec = { kind: "spell", spellId: spell.id, ...upcast } as const;
  const healing = prepared?.healing;

  const cast = () =>
    run({
      type: "spell.cast",
      ...(actor.kind === "npc" ? { npcId: actor.id } : { characterId: actor.id }),
      spellId: spell.id,
      ...upcast,
      ...(way?.pact ? { pact: true } : {}),
      ...(way?.free ? { free: true } : {}),
      ...onMap(actor),
    });
  /** What the buttons to roll it need. */
  const rolls = {
    name: spell.name,
    toHit: prepared?.attack && explainStat(prepared.attack.toHit),
    damage: prepared?.damage ?? [],
    healing: healing && {
      text: healing.formula,
      lines: [{ label: t.sheet.heal, value: healing.formula }, ...explainParts(healing.parts)],
    },
    onAttack: () => roll({ type: "roll.attack", actor, attack: spec }),
    onDamage: (critical: boolean) => roll({ type: "roll.damage", actor, attack: spec, critical }),
    onHeal: () => roll({ type: "roll.healing", actor, spellId: spell.id, ...upcast }),
  };
  const canCast = way !== undefined && way.left !== 0;
  return { ways, way, choose, cast, canCast, prepared, spec, rolls };
}

/** Somebody may know a spell without being able to cast it. */
function tryPrepare(
  sheet: Caster,
  spellId: string,
  options: { slotLevel?: number },
): PreparedSpell | undefined {
  try {
    return prepareSpell(sheet, spellId, options);
  } catch {
    return undefined;
  }
}
