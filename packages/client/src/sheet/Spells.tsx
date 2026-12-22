import {
  type Character,
  type CharacterSheet,
  type PreparedSpell,
  prepareSpell,
  type Spell,
} from "@gvvtt/rules";
import type { ActorRef } from "@gvvtt/server";
import { useState } from "react";
import { t } from "../i18n";
import { explainParts, explainStat } from "../rolls/explain";
import { useTable } from "../table/session";
import { Box } from "../ui/Box";
import { Button, SelectField } from "../ui/controls";
import { damageFacts, damageText, Section, Tally, useActorPatch } from "./parts";

export function Spells({
  actor,
  sheet,
  character,
}: {
  actor: ActorRef;
  sheet: CharacterSheet;
  character: Character;
}) {
  const patch = useActorPatch(actor);
  const levels = [...new Set(sheet.spells.map(({ spell }) => spell.level))].sort((a, b) => a - b);
  const { spellSlotsSpent, pactSlotsSpent } = character;
  return (
    <Section title={t.sheet.spells}>
      <div className="boxes">
        {sheet.spellcasting.map(({ classId, saveDc }) => (
          <Box
            key={classId}
            label={t.sheet.spellDc}
            value={saveDc.total}
            sum={{ lines: explainParts(saveDc.parts) }}
          />
        ))}
      </div>
      {sheet.spellSlots.map((max, index) =>
        max > 0 ? (
          <Tally
            key={index}
            label={t.sheet.spellLevel(index + 1)}
            max={max}
            used={spellSlotsSpent[index] ?? 0}
            onChange={(used) =>
              patch({
                spellSlotsSpent: spellSlotsSpent.map((spent, i) => (i === index ? used : spent)),
              })
            }
          />
        ) : null,
      )}
      {sheet.pactMagic ? (
        <Tally
          label={t.sheet.pactSlots(sheet.pactMagic.level)}
          max={sheet.pactMagic.slots}
          used={pactSlotsSpent}
          onChange={(used) => patch({ pactSlotsSpent: used })}
        />
      ) : null}
      {levels.map((level) => (
        <div key={level} className="spell-level">
          <h4>{level === 0 ? t.sheet.cantrips : t.sheet.spellLevel(level)}</h4>
          {sheet.spells
            .filter(({ spell }) => spell.level === level)
            .map(({ spell }) => (
              <SpellCard key={spell.id} actor={actor} sheet={sheet} spell={spell} />
            ))}
        </div>
      ))}
    </Section>
  );
}

function SpellCard({
  actor,
  sheet,
  spell,
}: {
  actor: ActorRef;
  sheet: CharacterSheet;
  spell: Spell;
}) {
  const { roll, run } = useTable();
  const pact = sheet.pactMagic;
  const slots = sheet.spellSlots.flatMap((max, index) =>
    max > 0 && index + 1 >= spell.level ? [index + 1] : [],
  );
  const choices = [
    ...slots.map((level) => [String(level), t.sheet.spellLevel(level)] as const),
    ...(pact && pact.level >= spell.level
      ? [["pact", t.sheet.pactSlots(pact.level)] as const]
      : []),
    ...(spell.ritual ? [["free", t.sheet.ritual] as const] : []),
  ];
  const [chosen, setChosen] = useState<string>();
  const slot = choices.find(([value]) => value === chosen)?.[0] ?? choices[0]?.[0];
  const slotLevel =
    slot === "pact" ? pact?.level : slot && slot !== "free" ? Number(slot) : undefined;
  const upcast = slotLevel === undefined ? {} : { slotLevel };
  const prepared = tryPrepare(sheet, spell.id, upcast);
  const spec = { kind: "spell", spellId: spell.id, ...upcast } as const;
  const toHit = prepared?.attack && explainStat(prepared.attack.toHit);

  const cast = () =>
    run({
      type: "spell.cast",
      characterId: actor.id,
      spellId: spell.id,
      ...upcast,
      ...(slot === "pact" ? { pact: true } : {}),
      ...(slot === "free" ? { free: true } : {}),
    });

  return (
    <details className="spell">
      <summary>
        <span>{spell.name}</span>
        {spell.concentration ? <small>{t.sheet.concentration}</small> : null}
        {spell.ritual ? <small>{t.sheet.ritual}</small> : null}
      </summary>
      <p className="facts">
        {[
          spell.castingTime,
          spell.range ? t.feet(spell.range) : "",
          spell.components,
          spell.duration,
          prepared?.save
            ? t.sheet.dc(prepared.save.dc.total, t.abilities[prepared.save.ability])
            : "",
          ...damageFacts(prepared?.damage ?? []),
          prepared && prepared.projectiles > 1 ? `×${prepared.projectiles}` : "",
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {spell.description ? <p className="prose">{spell.description}</p> : null}
      {spell.level > 0 ? (
        <div className="inline-form">
          <SelectField
            label={t.sheet.castWith}
            value={slot}
            choices={choices}
            onChange={setChosen}
          />
          <Button kind="primary" disabled={!slot} onClick={cast}>
            {t.sheet.cast}
          </Button>
        </div>
      ) : null}
      <div className="attack-actions">
        {toHit ? (
          <Button
            kind="primary"
            onClick={() => roll({ type: "roll.attack", actor, attack: spec })}
          >
            {t.sheet.attack} <span className="pencil">{toHit.text}</span>
          </Button>
        ) : null}
        {prepared?.damage.length ? (
          <Button
            onClick={() => roll({ type: "roll.damage", actor, attack: spec, critical: false })}
          >
            {t.sheet.damage} <span className="pencil">{damageText(prepared.damage)}</span>
          </Button>
        ) : null}
        {toHit && prepared?.damage.length ? (
          <Button onClick={() => roll({ type: "roll.damage", actor, attack: spec, critical: true })}>
            {t.sheet.critical}
          </Button>
        ) : null}
        {prepared?.healing ? (
          <Button
            onClick={() => roll({ type: "roll.healing", actor, spellId: spell.id, ...upcast })}
          >
            {t.sheet.heal} <span className="pencil">{prepared.healing.formula}</span>
          </Button>
        ) : null}
      </div>
    </details>
  );
}

/** A character may know a spell without being able to cast it. */
function tryPrepare(
  sheet: CharacterSheet,
  spellId: string,
  options: { slotLevel?: number },
): PreparedSpell | undefined {
  try {
    return prepareSpell(sheet, spellId, options);
  } catch {
    return undefined;
  }
}
