import {
  ABILITIES,
  type Character,
  type CharacterSheet,
  type KnownSpell,
  type NpcSheet,
  SKILLS,
  SPELL_BUFFS,
  type Test,
} from "@gvvtt/rules";
import type { ActorRef } from "@gvvtt/server";
import { Crosshair, Dices, Sparkles, Swords, WandSparkles } from "lucide-react";
import { useState } from "react";
import { isPassive } from "../effects/passive";
import { t } from "../i18n";
import { explainStat } from "../rolls/explain";
import { RollModes } from "../rolls/NextRoll";
import { AreaButtons } from "../sheet/AreaButtons";
import { FeatureRow, Weapons } from "../sheet/CharacterView";
import { useCasting } from "../sheet/casting";
import { damageFacts, Described, RollButtons, Tally, useActorPatch, UseButton } from "../sheet/parts";
import { ActionCard } from "../sheet/Powers";
import { isUsable, sheetOf } from "../table/model";
import { useTable } from "../table/session";
import { Button, SelectField } from "../ui/controls";
import { type ActionKind, castable, kindsOf } from "./actions";

const ICONS = { attacks: Swords, spells: WandSparkles, features: Sparkles, tests: Dices } as const;

/** What was open the last time, also for the next token. */
let kept: ActionKind | undefined;

/** What somebody can do with their token, without opening its sheet. */
export function ActionBar({ actor }: { actor: ActorRef }) {
  const { entries, targets } = useTable();
  const [open, setOpen] = useState(kept);
  const sheet = sheetOf(entries, actor);
  if (!isUsable(sheet)) return null;
  const kinds = kindsOf(sheet);
  const shown = kinds.find((kind) => kind === open);
  const toggle = (kind: ActionKind) => {
    kept = kind === shown ? undefined : kind;
    setOpen(kept);
  };
  return (
    <div className="actions-bar" role="group" aria-label={t.actions.title}>
      {shown ? (
        <>
          <div className="actions-next">
            <RollModes />
            {shown === "tests" || shown === "features" ? null : (
              <p>
                <Crosshair aria-hidden />
                {targets.length
                  ? t.actions.against(targets.map(({ name }) => name).join(", "))
                  : t.actions.aim}
              </p>
            )}
          </div>
          {/* Each token begins at the top, and with its own choices. */}
          <div key={`${shown}:${actor.id}`} className="actions-list">
            {shown === "attacks" ? (
              <AttackList actor={actor} sheet={sheet} />
            ) : shown === "spells" ? (
              <SpellList actor={actor} sheet={sheet} />
            ) : shown === "features" ? (
              <FeatureList actor={actor} sheet={sheet} />
            ) : (
              <TestList actor={actor} sheet={sheet} />
            )}
          </div>
        </>
      ) : null}
      <div className="actions-kinds">
        {kinds.map((kind) => {
          const Icon = ICONS[kind];
          return (
            <Button key={kind} aria-expanded={kind === shown} aria-pressed={kind === shown} onClick={() => toggle(kind)}>
              <Icon aria-hidden />
              {t.actions[kind]}
            </Button>
          );
        })}
      </div>
    </div>
  );
}

type Shown = { actor: ActorRef; sheet: CharacterSheet | NpcSheet };

function AttackList({ actor, sheet }: Shown) {
  const body = "actions" in sheet ? sheet : sheet.form && { ...sheet, actions: sheet.form.actions };
  return (
    <>
      {body?.actions
        // The legendary ones have a bar of their own.
        .filter(({ kind }) => kind !== "legendary")
        .map((action) => (
          <ActionCard key={action.id} {...{ actor, action }} sheet={body} isShort />
        ))}
      {"weapons" in sheet ? <Weapons actor={actor} sheet={sheet} /> : null}
    </>
  );
}

function SpellList({ actor, sheet }: Shown) {
  const levels = Map.groupBy(castable(sheet), ({ spell }) => spell.level);
  return [...levels]
    .sort(([a], [b]) => a - b)
    .map(([level, spells]) => (
      <section key={level}>
        <h4>{level === 0 ? t.sheet.cantrips : t.sheet.spellLevel(level)}</h4>
        {spells.map((known) => (
          <SpellRow key={known.spell.id} {...{ actor, sheet, known }} />
        ))}
      </section>
    ));
}

function SpellRow({ actor, sheet, known }: Shown & { known: KnownSpell }) {
  const { ways, way, choose, cast, canCast, prepared, spec, rolls } = useCasting(actor, sheet, known);
  const { spell } = known;
  const facts = [
    spell.concentration ? t.sheet.concentration : "",
    prepared?.save ? t.sheet.dc(prepared.save.dc.total, t.abilities[prepared.save.ability]) : "",
    ...damageFacts(prepared?.damage ?? []),
    known.uses === undefined ? "" : t.casting.left(known.left ?? 0, known.uses),
  ].filter(Boolean);
  return (
    <article className="attack">
      <header title={spell.description}>
        <h4>{spell.name}</h4>
        {facts.length ? <p>{facts.join(" · ")}</p> : null}
      </header>
      {ways.length > 1 || (spell.level > 0 && known.uses === undefined && way?.left !== undefined) ? (
        <SelectField
          label={t.sheet.castWith}
          value={way?.key}
          choices={ways.map(({ key, label }) => [key, label] as const)}
          onChange={choose}
        />
      ) : null}
      <RollButtons
        {...rolls}
        first={
          <Button disabled={!canCast} onClick={cast}>
            <WandSparkles aria-hidden />
            {t.sheet.cast}
          </Button>
        }
      />
      <AreaButtons
        actor={actor}
        name={spell.name}
        text={spell.description}
        {...(prepared?.save ? { attack: spec } : {})}
        {...(SPELL_BUFFS[spell.id] ? { spellId: spell.id } : {})}
      />
    </article>
  );
}

function FeatureList({ actor, sheet }: Shown) {
  const { entries } = useTable();
  if (!("features" in sheet)) {
    return sheet.traits.map(({ id, name, description }) => (
      <Described key={id} name={name} description={description}>
        <UseButton actor={actor} id={id} name={name} />
      </Described>
    ));
  }
  const character = entries.get(`character:${actor.id}`) as Character;
  return (
    <>
      <Resources character={character} />
      {sheet.features
        .filter(({ id, toggle }) => toggle || !isPassive(id))
        .map((feature) => (
          <FeatureRow key={feature.id} character={character} feature={feature} />
        ))}
    </>
  );
}

function Resources({ character: { id: characterId, resources } }: { character: Character }) {
  const patch = useActorPatch({ kind: "character", id: characterId });
  return resources.map(({ id, name, max, used }) => (
    <Tally
      key={id}
      label={name}
      max={max}
      used={used}
      onChange={(next) =>
        patch({ resources: resources.map((one) => (one.id === id ? { ...one, used: next } : one)) })
      }
    />
  ));
}

function TestList({ actor, sheet }: Shown) {
  const { roll } = useTable();
  const button = (name: string, stat: Parameters<typeof explainStat>[0], test: Test) => (
    <Button key={name} onClick={() => roll({ type: "roll.test", actor, test })}>
      {name} <span className="pencil">{explainStat(stat).text}</span>
    </Button>
  );
  const skills = [...SKILLS].sort((a, b) => t.skills[a].localeCompare(t.skills[b]));
  return (
    <>
      <div className="actions-chips">
        {button(t.sheet.initiative, sheet.initiative, { kind: "initiative" })}
        {actor.kind === "character" && sheet.currentHp <= 0
          ? button(t.sheet.deathSaves, sheet.deathSave, { kind: "death-save" })
          : null}
      </div>
      {(["save", "ability", "skill"] as const).map((kind) => (
        <section key={kind}>
          <h4>{kind === "save" ? t.sheet.saves : kind === "ability" ? t.sheet.abilities : t.sheet.skills}</h4>
          <div className="actions-chips">
            {kind === "skill"
              ? skills.map((skill) => button(t.skills[skill], sheet.skills[skill], { kind, skill }))
              : ABILITIES.map((ability) =>
                  button(t.abilities[ability], sheet[kind === "save" ? "saves" : "checks"][ability], { kind, ability }),
                )}
          </div>
        </section>
      ))}
    </>
  );
}
