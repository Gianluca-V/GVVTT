import {
  ammunitionFor,
  type Character,
  type CharacterSheet,
  type Feature,
  HIGHEST_LEVEL,
  isFormula,
  LEVEL_EXPERIENCE,
  piecesOf,
  unarmedAttack,
  weaponAttack,
} from "@gvvtt/rules";
import type { ActorRef, AttackSpec } from "@gvvtt/server";
import { ChevronsUp } from "lucide-react";
import { useCallback, useState } from "react";
import { isPassive } from "../effects/passive";
import { t } from "../i18n";
import { explainStat, signed } from "../rolls/explain";
import { useTable } from "../table/session";
import { assetUrl, Button, CheckField } from "../ui/controls";
import { Body } from "./Bodies";
import { Effects } from "./Effects";
import { Inventory, NumberCell } from "./Inventory";
import { LevelUp } from "./LevelUp";
import {
  Abilities,
  AttackCard,
  Conditions,
  damageFacts,
  Described,
  HitPoints,
  Section,
  SheetHead,
  Skills,
  StatRow,
  Tally,
  useActorPatch,
  UseButton,
  Vitals,
} from "./parts";
import { CreatureActions, CreatureTraits } from "./Powers";
import { PrintSheet } from "./PrintSheet";
import { Spells } from "./Spells";

export function CharacterView({ actor, sheet }: { actor: ActorRef; sheet: CharacterSheet }) {
  const { entries, content, edit, roll } = useTable();
  const character = entries.get(`character:${actor.id}`) as Character;
  const patch = useActorPatch(actor);
  const [leveling, setLeveling] = useState(false);
  const [printing, setPrinting] = useState(false);
  const printed = useCallback(() => setPrinting(false), []);

  const classes = character.classes.map(({ classId, subclassId, level }) => {
    const name = content.classes.get(classId)?.name ?? classId;
    const subclass = subclassId && (content.subclasses.get(subclassId)?.name ?? subclassId);
    return `${name}${subclass ? ` (${subclass})` : ""} ${level}`;
  });
  const species = character.species ? content.species.get(character.species) : undefined;
  const origin = [
    species?.name,
    character.background && content.backgrounds.get(character.background)?.name,
  ].filter(Boolean);

  const lines = [classes.join(" · "), origin.join(" · ")].filter(Boolean);

  return (
    <div className="sheet">
      {printing ? (
        <PrintSheet character={character} sheet={sheet} lines={lines} onClose={printed} />
      ) : null}
      <SheetHead
        name={character.name}
        lines={lines}
        onPrint={() => setPrinting(true)}
        portrait={character.portrait && assetUrl(character.portrait)}
        onEdit={() => edit({ kind: "character", id: character.id })}
      />
      {sheet.level < HIGHEST_LEVEL ? (
        <div className="sheet-level">
          <Button kind="primary" onClick={() => setLeveling(true)}>
            <ChevronsUp aria-hidden />
            {t.level.up}
          </Button>
        </div>
      ) : null}
      <Experience character={character} level={sheet.level} />
      {leveling ? <LevelUp character={character} onClose={() => setLeveling(false)} /> : null}
      {sheet.missingContent.length ? (
        <p className="warning">
          {t.sheet.missing} {sheet.missingContent.join(", ")}
        </p>
      ) : null}
      <HitPoints actor={actor} sheet={sheet} />
      {sheet.currentHp <= 0 ? (
        <section className="death" aria-label={t.sheet.deathSaves}>
          <StatRow
            label={t.sheet.deathSaves}
            stat={explainStat(sheet.deathSave)}
            onRoll={() => roll({ type: "roll.test", actor, test: { kind: "death-save" } })}
          />
          {(["successes", "failures"] as const).map((field) => (
            <Tally
              key={field}
              label={t.sheet[field]}
              max={3}
              used={character.deathSaves[field]}
              onChange={(count) =>
                patch({ deathSaves: { ...character.deathSaves, [field]: count } })
              }
            />
          ))}
        </section>
      ) : null}
      <Vitals
        actor={actor}
        sheet={sheet}
        origin={{
          proficiency: t.sheet.level(sheet.level),
          darkvision: species?.name ?? t.sources.base,
        }}
      />
      <Body actor={actor} sheet={sheet} />
      {sheet.form ? (
        <>
          <CreatureActions actor={actor} sheet={{ ...sheet, actions: sheet.form.actions }} />
          <CreatureTraits actor={actor} traits={sheet.form.traits} />
        </>
      ) : null}
      <Attacks actor={actor} sheet={sheet} />
      {sheet.spells.length || sheet.spellcasting.length ? <Spells actor={actor} sheet={sheet} character={character} /> : null}
      <Conditions
        actor={actor}
        states={character}
      />
      <Effects actor={actor} states={character} />
      <Abilities actor={actor} sheet={sheet} />
      <Skills actor={actor} sheet={sheet} />
      <Resources character={character} sheet={sheet} />
      <Features character={character} sheet={sheet} />
      <Inventory character={character} sheet={sheet} />
      <Story character={character} />
    </div>
  );
}

function Attacks({ actor, sheet }: { actor: ActorRef; sheet: CharacterSheet }) {
  return (
    <Section title={t.sheet.attacks}>
      <Weapons actor={actor} sheet={sheet} />
    </Section>
  );
}

/** What they add to their next roll, and each weapon that they hold. */
export function Weapons({ actor, sheet }: { actor: ActorRef; sheet: CharacterSheet }) {
  const { rollOptions, setRollOptions, entries } = useTable();
  const character = entries.get(`character:${actor.id}`) as Character;
  const optional = sheet.features.filter(
    ({ toggle, id }) => toggle && !character.activeFeatures.includes(id),
  );
  const { activate } = rollOptions;
  return (
    <>
      {optional.length ? (
        <fieldset className="check-row">
          <legend>{t.options.activate}</legend>
          {optional.map(({ id, name }) => (
            <CheckField
              key={id}
              label={name}
              checked={activate.includes(id)}
              onChange={(on) =>
                setRollOptions({
                  activate: on ? [...activate, id] : activate.filter((other) => other !== id),
                })
              }
            />
          ))}
        </fieldset>
      ) : null}
      {sheet.weapons.map(({ entryId }) => (
        <WeaponCard key={entryId} actor={actor} sheet={sheet} entryId={entryId} />
      ))}
      <WeaponCard actor={actor} sheet={sheet} />
    </>
  );
}

/** Without an entry it is an unarmed strike. */
function WeaponCard({
  actor,
  sheet,
  entryId,
}: {
  actor: ActorRef;
  sheet: CharacterSheet;
  entryId?: string;
}) {
  const { roll, entries, content } = useTable();
  const [ways, setWays] = useState({ twoHanded: false, offHand: false, thrown: false });
  const equipped = sheet.weapons.find((candidate) => candidate.entryId === entryId);
  const attack = equipped ? weaponAttack(sheet, equipped.entryId, ways) : unarmedAttack(sheet);
  const spec: AttackSpec = equipped
    ? { kind: "weapon", entryId: equipped.entryId, ...ways }
    : { kind: "unarmed" };
  const available = {
    twoHanded: equipped?.weapon.versatileDamage !== undefined,
    offHand: equipped?.weapon.properties.includes("light") ?? false,
    thrown:
      equipped?.weapon.type === "melee" && (equipped.weapon.properties.includes("thrown") ?? false),
  };
  const choices = (["twoHanded", "offHand", "thrown"] as const).filter((way) => available[way]);
  const { inventory } = entries.get(`character:${actor.id}`) as Character;
  const shot = equipped && ammunitionFor(equipped.item, inventory, content.items);
  const ammunition = shot && content.items.get(shot.itemId);

  return (
    <AttackCard
      name={equipped?.item.name ?? t.sheet.unarmed}
      facts={[
        attack.range
          ? t.sheet.range(attack.range.normal, attack.range.long)
          : t.sheet.reach(attack.reach),
        ...damageFacts(attack.damage),
        ...(attack.mastery ? [t.masteries[attack.mastery]] : []),
        ...(equipped && !equipped.trained ? [t.sheet.untrained] : []),
        ...(shot && ammunition ? [t.ammunition.left(ammunition.name, piecesOf(shot, ammunition))] : []),
      ]}
      toHit={explainStat(attack.toHit)}
      damage={attack.damage}
      onAttack={() => roll({ type: "roll.attack", actor, attack: spec })}
      onDamage={(critical) => roll({ type: "roll.damage", actor, attack: spec, critical })}
    >
      {choices.length ? (
        <div className="check-row">
          {choices.map((way) => (
            <CheckField
              key={way}
              label={t.sheet[way]}
              checked={ways[way]}
              onChange={(on) => setWays({ ...ways, [way]: on })}
            />
          ))}
        </div>
      ) : null}
    </AttackCard>
  );
}

function Resources({ character, sheet }: { character: Character; sheet: CharacterSheet }) {
  const { content, run } = useTable();
  const patch = useActorPatch({ kind: "character", id: character.id });
  const { resources, hitDiceSpent } = character;

  const rest = (kind: "short" | "long") =>
    run({ type: "party.rest", characterIds: [character.id], rest: kind });
  const spendDie = async (classId: string, die: number) => {
    const formula = `1d${die} ${signed(sheet.abilities.con.modifier).replace("−", "- ").replace("+", "+ ")}`;
    if (!isFormula(formula)) return;
    if (await run({ type: "roll.formula", formula, label: t.sheet.hitDie })) {
      await patch({ hitDiceSpent: { ...hitDiceSpent, [classId]: (hitDiceSpent[classId] ?? 0) + 1 } });
    }
  };

  return (
    <Section title={t.sheet.resources}>
      {character.classes.map(({ classId, level }) => {
        const die = content.classes.get(classId)?.hitDie;
        if (!die) return null;
        const spent = hitDiceSpent[classId] ?? 0;
        return (
          <div key={classId} className="resource-row">
            <span>
              {t.sheet.hitDice} d{die}: <span className="pencil">{level - spent}</span> / {level}
            </span>
            <Button disabled={spent >= level} onClick={() => spendDie(classId, die)}>
              {t.sheet.spendHitDie}
            </Button>
          </div>
        );
      })}
      {resources.map(({ id, name, max, used }) => (
        <Tally
          key={id}
          label={name}
          max={max}
          used={used}
          onChange={(next) =>
            patch({
              resources: resources.map((other) =>
                other.id === id ? { ...other, used: next } : other,
              ),
            })
          }
        />
      ))}
      <CheckField
        label={t.sheet.inspiration}
        checked={character.heroicInspiration}
        onChange={(heroicInspiration) => patch({ heroicInspiration })}
      />
      <div className="button-row">
        <Button onClick={() => rest("short")}>{t.sheet.shortRest}</Button>
        <Button onClick={() => rest("long")}>{t.sheet.longRest}</Button>
      </div>
    </Section>
  );
}

function Features({ character, sheet }: { character: Character; sheet: CharacterSheet }) {
  const { content } = useTable();
  const actor = { kind: "character", id: character.id } as const;
  const background = character.background && content.backgrounds.get(character.background);
  const featIds = new Set([
    ...(background && background.feat ? [background.feat] : []),
    ...character.feats,
  ]);
  const feats = [...featIds].flatMap((id) => content.feats.get(id) ?? []);
  const progress = character.classes.flatMap(({ classId, level }) => {
    const definition = content.classes.get(classId);
    const columns = (definition?.progression ?? [])
      .map(({ name, values }) => ({ name, value: values[level - 1] ?? "—" }))
      .filter(({ value }) => value !== "—");
    return definition && columns.length ? [{ id: classId, name: definition.name, columns }] : [];
  });
  if (!sheet.features.length && !feats.length && !background) return null;
  return (
    <Section title={t.sheet.features} closed>
      {progress.map(({ id, name, columns }) => (
        <p key={id} className="facts">
          {name}: {columns.map((column) => `${column.name} ${column.value}`).join(" · ")}
        </p>
      ))}
      <div className="features">
        {sheet.features.map((feature) => (
          <FeatureRow key={feature.id} character={character} feature={feature} />
        ))}
        {feats.map(({ id, name, description }) => (
          <Described key={`feat-${id}`} name={name} description={description}>
            {isPassive(id) ? null : <UseButton actor={actor} id={id} name={name} />}
          </Described>
        ))}
        {background ? (
          <Described
            name={background.name}
            description={[
              background.description,
              background.tool && t.sheet.backgroundTool(background.tool),
            ]
              .filter(Boolean)
              .join("\n\n")}
          />
        ) : null}
      </div>
    </Section>
  );
}

/** What it has, and what it takes to go up. Tables that count milestones leave it alone. */
/** What a feature says, and the button to use it or to have it active. */
export function FeatureRow({ character, feature }: { character: Character; feature: Feature }) {
  const actor = { kind: "character", id: character.id } as const;
  const patch = useActorPatch(actor);
  const { id, name, description, toggle } = feature;
  return (
    <Described name={name} description={description}>
      {toggle ? (
        <CheckField
          label={t.sheet.active}
          checked={character.activeFeatures.includes(id)}
          onChange={(on) =>
            patch({
              activeFeatures: on
                ? [...character.activeFeatures, id]
                : character.activeFeatures.filter((other) => other !== id),
            })
          }
        />
      ) : isPassive(id) ? null : (
        <UseButton actor={actor} id={id} name={name} />
      )}
    </Described>
  );
}

function Experience({ character, level }: { character: Character; level: number }) {
  const patch = useActorPatch({ kind: "character", id: character.id });
  const { experience } = character;
  const next = LEVEL_EXPERIENCE[level];
  return (
    <div className="experience">
      <span>{t.sheet.experience}</span>
      <NumberCell
        label={t.sheet.experience}
        value={experience}
        onSave={(value) => patch({ experience: value })}
      />
      {next === undefined ? null : (
        <>
          <progress value={Math.min(experience, next)} max={next} aria-hidden />
          <small>{experience >= next ? t.sheet.canRise : t.sheet.nextLevel(next)}</small>
        </>
      )}
    </div>
  );
}

function Story({ character }: { character: Character }) {
  const texts = [
    [t.character.alignment, character.alignment],
    [t.character.age, character.age],
    [t.character.languages, character.languages.join(", ")],
    [t.character.tools, character.tools.join(", ")],
    [t.character.appearance, character.appearance],
    [t.character.personality, character.personality],
    [t.character.ideals, character.ideals],
    [t.character.bonds, character.bonds],
    [t.character.flaws, character.flaws],
    [t.character.backstory, character.backstory],
    [t.character.notes, character.notes],
    [t.details.secret, character.gmNotes],
  ].filter(([, text]) => text);
  if (!texts.length) return null;
  return (
    <Section title={t.sheet.story} closed>
      {texts.map(([label, text]) => (
        <article key={label} className="feature">
          <h4>{label}</h4>
          <p className="prose">{text}</p>
        </article>
      ))}
    </Section>
  );
}
