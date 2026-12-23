import { npcActionDamage, npcAttack, type Npc, type NpcSheet } from "@gvvtt/rules";
import type { ActorRef } from "@gvvtt/server";
import { PackageOpen } from "lucide-react";
import { t } from "../i18n";
import { LegendaryActions } from "../map/LegendaryBar";
import { explainStat } from "../rolls/explain";
import { useTable } from "../table/session";
import { assetUrl, Button } from "../ui/controls";
import { AreaButtons } from "./AreaButtons";
import { Effects } from "./Effects";
import {
  Abilities,
  AttackCard,
  Conditions,
  damageFacts,
  HitPoints,
  Section,
  SheetHead,
  Skills,
  UseButton,
  Vitals,
} from "./parts";

export function NpcView({ actor, sheet }: { actor: ActorRef; sheet: NpcSheet }) {
  const { entries, edit, roll } = useTable();
  const npc = entries.get(`npc:${actor.id}`) as Npc;
  const facts = [
    t.sizes[npc.size],
    npc.creatureType,
    npc.alignment,
    t.sheet.challenge(challengeText(npc.challengeRating)),
  ];

  const damage = (types: Npc["resistances"]) => types.map((type) => t.damageTypes[type]).join(", ");
  const known = (
    [
      [t.npc.movement, npc.movement],
      [t.npc.senses, npc.senses],
      [t.npc.languages, npc.languages],
      [t.npc.resistances, damage(npc.resistances)],
      [t.npc.immunities, damage(npc.immunities)],
      [t.npc.vulnerabilities, damage(npc.vulnerabilities)],
      [
        t.npc.conditionImmunities,
        npc.conditionImmunities.map((condition) => t.conditions[condition]).join(", "),
      ],
    ] as const
  ).filter(([, text]) => text);

  return (
    <div className="sheet sheet-gm">
      <SheetHead
        name={npc.name}
        lines={[facts.filter(Boolean).join(" · ")]}
        portrait={npc.portrait && assetUrl(npc.portrait)}
        onEdit={() => edit({ kind: "npc", id: npc.id })}
      />
      <HitPoints actor={actor} sheet={sheet} />
      <Vitals
        actor={actor}
        sheet={sheet}
        origin={{
          proficiency: t.sheet.challenge(challengeText(npc.challengeRating)),
          darkvision: t.situations.statblock,
        }}
      />
      {known.length ? (
        <dl className="known">
          {known.map(([label, text]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {sheet.legendary ? (
        <Section title={t.legendary.title}>
          <LegendaryActions npcId={npc.id} />
        </Section>
      ) : null}
      {sheet.actions.length ? (
        <Section title={t.sheet.actions}>
          {sheet.actions.map((action) => {
            const { id, name, description, kind, attack, save } = action;
            const damage = attack || save ? npcActionDamage(sheet, id) : [];
            const spec = { kind: "action", actionId: id } as const;
            return (
              <AttackCard
                key={id}
                name={name}
                facts={[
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
                {description ? <p className="prose">{description}</p> : null}
                {save ? <AreaButtons actor={actor} name={name} text={description} attack={spec} /> : null}
              </AttackCard>
            );
          })}
        </Section>
      ) : null}
      {npc.inventory.length ? (
        <div className="button-row">
          <Button
            onClick={() =>
              edit({
                kind: "container",
                template: {
                  name: t.story.lootOf(npc.name).slice(0, 120),
                  items: npc.inventory.map(({ id, itemId, quantity }) => ({
                    id,
                    itemId,
                    quantity: Math.max(1, quantity),
                  })),
                },
              })
            }
          >
            <PackageOpen aria-hidden />
            {t.story.makeLoot}
          </Button>
        </div>
      ) : null}
      <Conditions actor={actor} states={npc} />
      <Effects actor={actor} states={npc} />
      {sheet.traits.length ? (
        <Section title={t.sheet.traits}>
          {sheet.traits.map(({ id, name, description }) => (
            <article key={id} className="feature">
              <header>
                <h4>{name}</h4>
                <UseButton actor={actor} id={id} name={name} isSmall />
              </header>
              <p className="prose">{description}</p>
            </article>
          ))}
        </Section>
      ) : null}
      <Abilities actor={actor} sheet={sheet} />
      <Skills actor={actor} sheet={sheet} />
      {npc.description || npc.backstory || npc.gmNotes ? (
        <Section title={t.sheet.story} closed>
          {(
            [
              [t.npc.publicText, npc.description],
              [t.npc.backstory, npc.backstory],
              [t.npc.gmNotes, npc.gmNotes],
            ] as const
          ).map(([label, text]) =>
            text ? (
              <article key={label} className="feature">
                <h4>{label}</h4>
                <p className="prose">{text}</p>
              </article>
            ) : null,
          )}
        </Section>
      ) : null}
    </div>
  );
}

/** Creatures below 1 use fractions, as in the manual. */
export function challengeText(rating: number): string {
  return { 0.125: "1/8", 0.25: "1/4", 0.5: "1/2" }[rating] ?? String(rating);
}
