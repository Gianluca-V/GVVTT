import {
  type ActingSheet,
  type Npc,
  type NpcAction,
  npcActionDamage,
  npcAttack,
  type NpcSheet,
  rechargeOf,
} from "@gvvtt/rules";
import type { ActorRef } from "@gvvtt/server";
import { RotateCcw } from "lucide-react";
import { t } from "../i18n";
import { explainStat } from "../rolls/explain";
import { useTable } from "../table/session";
import { Button } from "../ui/controls";
import { AreaButtons } from "./AreaButtons";
import { AttackCard, damageFacts, Section, UseButton } from "./parts";

/** What a creature does, or whoever has the body of one. */
export function CreatureActions({ actor, sheet }: { actor: ActorRef; sheet: ActingSheet }) {
  if (sheet.actions.length === 0) return null;
  return (
    <Section title={t.sheet.actions}>
      {sheet.actions.map((action) => (
        <ActionCard key={action.id} {...{ actor, sheet, action }} />
      ))}
    </Section>
  );
}

/** One of its actions, without its text when it is short. */
export function ActionCard({
  actor,
  sheet,
  action,
  isShort,
}: {
  actor: ActorRef;
  sheet: ActingSheet;
  action: NpcAction;
  isShort?: boolean;
}) {
  const { roll, run, entries } = useTable();
  const npc = actor.kind === "npc" ? (entries.get(`npc:${actor.id}`) as Npc | undefined) : undefined;
  const spent = npc?.rechargeSpent ?? [];
  const { id, name, description, kind, attack, save } = action;
  const damage = attack || save ? npcActionDamage(sheet, id) : [];
  const isSpent = spent.includes(id);
  const spec = { kind: "action", actionId: id } as const;
  return (
    <AttackCard
      name={name}
      facts={[
        ...(isSpent ? [t.recharge.spent(rechargeOf(action) ?? 6)] : []),
        ...(kind === "action" ? [] : [t.sheet.actionKinds[kind]]),
        ...(attack
          ? [
              attack.type === "ranged" && attack.range
                ? t.sheet.range(attack.range.normal, attack.range.long)
                : t.sheet.reach(attack.reach),
            ]
          : []),
        ...(save ? [t.sheet.dc(save.dc, t.abilities[save.ability])] : []),
        ...damageFacts(damage),
      ]}
      damage={damage}
      {...(attack
        ? {
            toHit: explainStat(npcAttack(sheet, id).toHit),
            onAttack: () => roll({ type: "roll.attack", actor, attack: spec }),
          }
        : {})}
      onDamage={(critical) => roll({ type: "roll.damage", actor, attack: spec, critical })}
      first={
        attack || kind === "legendary" ? undefined : (
          <UseButton actor={actor} id={id} name={name} />
        )
      }
    >
      {isSpent ? (
        <Button
          onClick={() =>
            run({
              type: "entity.update",
              kind: "npc",
              id: actor.id,
              patch: { rechargeSpent: spent.filter((other) => other !== id) },
            })
          }
        >
          <RotateCcw aria-hidden />
          {t.recharge.recover}
        </Button>
      ) : null}
      {description && !isShort ? <p className="prose">{description}</p> : null}
      {save ? <AreaButtons actor={actor} name={name} text={description} attack={spec} /> : null}
    </AttackCard>
  );
}

export function CreatureTraits({ actor, traits }: { actor: ActorRef; traits: NpcSheet["traits"] }) {
  if (traits.length === 0) return null;
  return (
    <Section title={t.sheet.traits}>
      {traits.map(({ id, name, description }) => (
        <article key={id} className="feature">
          <header>
            <h4>{name}</h4>
            <UseButton actor={actor} id={id} name={name} isSmall />
          </header>
          <p className="prose">{description}</p>
        </article>
      ))}
    </Section>
  );
}
