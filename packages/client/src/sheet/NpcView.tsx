import { hitDiceOf, type Npc, type NpcSheet } from "@gvvtt/rules";
import type { ActorRef } from "@gvvtt/server";
import { DoorOpen, HeartPulse, PackageOpen } from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import { LegendaryActions } from "../map/LegendaryBar";
import { useTable } from "../table/session";
import { assetUrl, Button } from "../ui/controls";
import { SummonButton, Summoner } from "./Bodies";
import { challengeText } from "./challenge";
import { Effects } from "./Effects";
import {
  Abilities,
  Conditions,
  HitPoints,
  Section,
  SheetHead,
  Skills,
  Vitals,
} from "./parts";
import { CreatureActions, CreatureTraits } from "./Powers";
import { CreatureSpells } from "./Spells";

export function NpcView({ actor, sheet }: { actor: ActorRef; sheet: NpcSheet }) {
  const { entries, edit, run, isGm } = useTable();
  const [summoning, setSummoning] = useState(false);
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

  const master = npc.master && (entries.get(`character:${npc.master}`) as { name: string } | undefined);

  return (
    <div className={isGm ? "sheet sheet-gm" : "sheet"}>
      <SheetHead
        name={npc.name}
        lines={[facts.filter(Boolean).join(" · "), master ? t.bodies.of(master.name) : ""].filter(Boolean)}
        portrait={npc.portrait && assetUrl(npc.portrait)}
        onEdit={isGm ? () => edit({ kind: "npc", id: npc.id }) : undefined}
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
      {isGm && sheet.legendary ? (
        <Section title={t.legendary.title}>
          <LegendaryActions npcId={npc.id} />
        </Section>
      ) : null}
      <CreatureActions actor={actor} sheet={sheet} />
      {sheet.spells.length ? <CreatureSpells actor={actor} sheet={sheet} npc={npc} /> : null}
      <div className="section button-row">
        {isGm ? <SummonButton onClick={() => setSummoning(true)} /> : null}
        {isGm ? (
          <Button
            kind="gm"
            title={t.npc.hitDiceAre(hitDiceOf(npc))}
            onClick={() => run({ type: "creature.roll-hit-points", npcIds: [npc.id] })}
          >
            <HeartPulse aria-hidden />
            {t.npc.rollHitPoints}
          </Button>
        ) : null}
        {npc.master || npc.keptBy ? (
          <Button onClick={() => run({ type: "creature.dismiss", npcIds: [npc.id] })}>
            <DoorOpen aria-hidden />
            {t.bodies.dismiss}
          </Button>
        ) : null}
        {isGm && npc.inventory.length ? (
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
        ) : null}
      </div>
      {summoning ? <Summoner by={actor} onClose={() => setSummoning(false)} /> : null}
      <Conditions actor={actor} states={npc} />
      <Effects actor={actor} states={npc} />
      <CreatureTraits actor={actor} traits={sheet.traits} />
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
