import {
  type Caster,
  type Character,
  type CharacterSheet,
  type KnownSpell,
  type Npc,
  type NpcSheet,
  SPELL_BUFFS,
} from "@gvvtt/rules";
import type { ActorRef } from "@gvvtt/server";
import { BookOpen, RotateCcw } from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import { explainParts } from "../rolls/explain";
import { useTable } from "../table/session";
import { Box } from "../ui/Box";
import { Button, SelectField } from "../ui/controls";
import { AreaButtons } from "./AreaButtons";
import { Spellbook } from "./Spellbook";
import { useCasting } from "./casting";
import { damageFacts, RollButtons, Section, Tally, useActorPatch } from "./parts";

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
  const [choosing, setChoosing] = useState(false);
  const levels = [...new Set(sheet.spells.map(({ spell }) => spell.level))].sort((a, b) => a - b);
  const { spellSlotsSpent, pactSlotsSpent } = character;
  return (
    <Section title={t.sheet.spells}>
      <div>
        <Button onClick={() => setChoosing(true)}>
          <BookOpen aria-hidden />
          {t.spellbook.open}
        </Button>
      </div>
      {choosing ? <Spellbook character={character} onClose={() => setChoosing(false)} /> : null}
      {sheet.spells.length ? null : <p className="empty">{t.spellbook.empty}</p>}
      <Difficulties sheet={sheet} />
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
            .map((known) => (
              <SpellCard key={known.spell.id} {...{ actor, sheet, known }} />
            ))}
        </div>
      ))}
    </Section>
  );
}

/** Those of a creature, by how many times a day it casts them. */
export function CreatureSpells({ actor, sheet, npc }: { actor: ActorRef; sheet: NpcSheet; npc: Npc }) {
  const { isGm } = useTable();
  const patch = useActorPatch(actor);
  const groups = Map.groupBy(sheet.spells, ({ uses }) => uses);
  const hasSpent =
    Object.values(npc.spellUses ?? {}).some(Boolean) || npc.spellSlotsSpent?.some(Boolean) === true;
  return (
    <Section title={t.sheet.spells}>
      <Difficulties sheet={sheet} />
      {sheet.spellSlots.map((max, index) => {
        const spent = Array.from(sheet.spellSlots, (_, level) => npc.spellSlotsSpent?.[level] ?? 0);
        // Its player spends them by casting, and only the GM changes a creature.
        return max > 0 ? (
          isGm ? (
            <Tally
              key={index}
              label={t.sheet.spellLevel(index + 1)}
              max={max}
              used={spent[index] ?? 0}
              onChange={(used) =>
                patch({ spellSlotsSpent: spent.map((one, i) => (i === index ? used : one)) })
              }
            />
          ) : (
            <p key={index} className="facts">
              {t.sheet.spellLevel(index + 1)}: {max - (spent[index] ?? 0)} / {max}
            </p>
          )
        ) : null;
      })}
      {[...groups].map(([uses, spells]) => (
        <div key={uses ?? 0} className="spell-level">
          <h4>{uses === undefined ? t.casting.atWill(sheet.spellSlots.some(Boolean)) : t.casting.daily(uses)}</h4>
          {spells.map((known) => (
            <SpellCard key={known.spell.id} {...{ actor, sheet, known }} />
          ))}
        </div>
      ))}
      {isGm && hasSpent ? (
        <Button kind="gm" onClick={() => patch({ spellUses: {}, spellSlotsSpent: [] })}>
          <RotateCcw aria-hidden />
          {t.casting.recover}
        </Button>
      ) : null}
    </Section>
  );
}

function Difficulties({ sheet }: { sheet: Caster }) {
  return (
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
  );
}

function SpellCard({
  actor,
  sheet,
  known,
}: {
  actor: ActorRef;
  sheet: Caster & { spellSlots: number[]; pactMagic?: CharacterSheet["pactMagic"] };
  known: KnownSpell;
}) {
  const { spell, prepared: isPrepared, uses, left, slotLevel: usual } = known;
  const { ways, way, choose, cast, canCast, prepared, rolls, spec } = useCasting(actor, sheet, known);

  return (
    <details className="spell">
      <summary>
        <span>{spell.name}</span>
        {isPrepared || spell.level === 0 ? null : <small>{t.spellbook.notPrepared}</small>}
        {spell.concentration ? <small>{t.sheet.concentration}</small> : null}
        {spell.ritual ? <small>{t.sheet.ritual}</small> : null}
        {usual ? <small>{t.sheet.spellLevel(usual)}</small> : null}
        {uses === undefined ? null : <small>{t.casting.left(left ?? 0, uses)}</small>}
      </summary>
      <p className="facts">
        {[
          spell.castingTime,
          spell.rangeText ?? (spell.range ? t.feet(spell.range) : ""),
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
      {spell.level > 0 && (ways.length !== 1 || way?.left !== undefined) && uses === undefined ? (
        <div className="inline-form">
          <SelectField
            label={t.sheet.castWith}
            value={way?.key}
            choices={ways.map(({ key, label }) => [key, label] as const)}
            onChange={choose}
          />
          <Button kind="primary" disabled={!canCast} onClick={cast}>
            {t.sheet.cast}
          </Button>
        </div>
      ) : (
        <div>
          <Button kind="primary" disabled={!canCast} onClick={cast}>
            {t.sheet.cast}
          </Button>
        </div>
      )}
      <RollButtons {...rolls} />
      <AreaButtons
        actor={actor}
        name={spell.name}
        text={spell.description}
        {...(prepared?.save ? { attack: spec } : {})}
        {...(SPELL_BUFFS[spell.id] ? { spellId: spell.id } : {})}
      />
    </details>
  );
}
