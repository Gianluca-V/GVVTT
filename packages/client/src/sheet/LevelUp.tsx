import {
  ABILITIES,
  type Ability,
  applyLevel,
  type Character,
  deriveCharacter,
  type Feat,
  type LevelPlan,
  planLevel,
  type Skill,
  totalLevel,
} from "@gvvtt/rules";
import type { RollResult } from "@gvvtt/server";
import { type ReactNode, useRef, useState } from "react";
import { t } from "../i18n";
import { useTable } from "../table/session";
import { Button, SelectField, ToggleSet } from "../ui/controls";
import { Dialog } from "../ui/Dialog";
import { Described, useActorPatch } from "./parts";
import { Count, SpellPicker } from "./SpellPicker";

const IMPROVEMENT = "ability-score-improvement";

interface Choices {
  hitDie?: number;
  subclassId?: string;
  /** The feat of the level; at first, a better score. */
  boost: string;
  abilities: Partial<Record<Ability, number>>;
  skills: Skill[];
  expertise: Skill[];
  options: string[];
  masteries: string[];
  spells: { spellId: string; prepared: boolean }[];
}
const NOTHING: Choices = {
  boost: IMPROVEMENT,
  abilities: {},
  skills: [],
  expertise: [],
  options: [],
  masteries: [],
  spells: [],
};

type StepId = keyof typeof t.level.steps;
interface Step {
  id: StepId;
  content: ReactNode;
  /** What is still to be chosen. It is a guide: the table can decide otherwise. */
  missing?: string | false | undefined;
}

/** Goes through everything that a character gains and chooses with its next level. */
export function LevelUp({ character, onClose }: { character: Character; onClose(): void }) {
  const { content, run, ask, failure } = useTable();
  const patch = useActorPatch({ kind: "character", id: character.id });
  const [classId, setClassId] = useState(character.classes[0]?.classId);
  const [choices, setChoices] = useState<Choices>(NOTHING);
  const [at, setAt] = useState(0);
  const [busy, setBusy] = useState(false);
  // The level that this guide gives, even if somebody else changes the character meanwhile.
  const start = useRef(totalLevel(character)).current;
  const set = (change: Partial<Choices>) => setChoices((now) => ({ ...now, ...change }));

  const plan = classId ? planLevel(character, content, classId, choices.subclassId) : undefined;
  const steps = stepsOf();
  const step = steps[Math.min(at, steps.length - 1)];
  const isLast = at >= steps.length - 1;

  const close = async () => {
    const isUntouched = choices === NOTHING;
    if (isUntouched || (await ask({ title: t.level.leave, action: t.level.leaveAction }))) onClose();
  };
  const finish = async () => {
    if (!plan || busy) return;
    if (totalLevel(character) !== start) return onClose();
    setBusy(true);
    const boost = choices.boost !== IMPROVEMENT && plan.boost ? [choices.boost] : [];
    const change = applyLevel(character, content, plan, {
      ...choices,
      feats: [...boost, ...choices.options],
    });
    const saved = await patch(change);
    setBusy(false);
    if (saved) onClose();
  };

  return (
    <Dialog title={t.level.title(character.name, start + 1)} onClose={close}>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          if (isLast) void finish();
          else setAt(at + 1);
        }}
      >
        <div className="form-body level-body" key={step?.id}>
          <ol className="level-steps">
            {steps.map(({ id, missing }, index) => (
              <li key={id}>
                <button
                  type="button"
                  className="level-step"
                  aria-current={index === at ? "step" : undefined}
                  onClick={() => setAt(index)}
                >
                  {t.level.steps[id]}
                  {missing && index < at ? <b> !</b> : null}
                </button>
              </li>
            ))}
          </ol>
          {step?.content}
        </div>
        {failure ? (
          <p className="form-failure" role="alert">
            {failure}
          </p>
        ) : null}
        <footer className="form-foot">
          {step?.missing && !isLast ? <p className="level-missing">{step.missing}</p> : null}
          <Button onClick={at === 0 ? close : () => setAt(at - 1)}>
            {at === 0 ? t.cancel : t.level.back}
          </Button>
          <Button type="submit" kind="primary" disabled={!plan || busy}>
            {isLast ? t.level.finish(start + 1) : t.level.next}
          </Button>
        </footer>
      </form>
    </Dialog>
  );

  function stepsOf(): Step[] {
    const first: Step = { id: "class", content: classStep() };
    if (!plan) return [first];
    const { boost, subclasses, spells, skills, expertise, masteries, options } = plan;
    const training = [
      skills && choices.skills.length < skills.count && t.level.missing.skills,
      expertise &&
        choices.expertise.length < Math.min(expertise.count, masterable(plan).length) &&
        t.level.missing.expertise,
      choices.masteries.length < masteries && t.level.missing.masteries,
      options.some(({ category, count }) => chosenOf(category).length < count) &&
        t.level.missing.options,
    ].filter(Boolean);
    const [cantrips, leveled] = chosenSpells();
    const found: Step[] = [
      first,
      { id: "hp", content: hitPointsStep(plan) },
      ...(subclasses.length
        ? [
            {
              id: "subclass" as const,
              content: subclassStep(plan),
              missing: !choices.subclassId && t.level.missing.subclass,
            },
          ]
        : []),
      ...(boost
        ? [
            {
              id: "boost" as const,
              content: boostStep(plan),
              missing: pointsUsed() < pointsOf() && t.level.missing.boost,
            },
          ]
        : []),
      ...(skills || expertise || masteries || options.length
        ? [
            {
              id: "training" as const,
              content: trainingStep(plan),
              missing: training.join(" "),
            },
          ]
        : []),
      ...(spells
        ? [
            {
              id: "spells" as const,
              content: spellStep(spells),
              missing:
                (cantrips < spells.newCantrips || leveled < spells.newSpells + (spells.arcanum ? 1 : 0)) &&
                t.level.missing.spells,
            },
          ]
        : []),
    ];
    const pending = found.flatMap(({ missing }) => missing || []);
    return [...found, { id: "summary", content: summary(plan, pending) }];
  }

  function chosenOf(category: Feat["category"]): string[] {
    return choices.options.filter((id) => content.feats.get(id)?.category === category);
  }
  function chosenSpells(): [cantrips: number, leveled: number] {
    const cantrips = choices.spells.filter(
      ({ spellId }) => content.spells.get(spellId)?.level === 0,
    ).length;
    return [cantrips, choices.spells.length - cantrips];
  }
  function masterable({ skills, expertise }: LevelPlan): Skill[] {
    return (expertise?.from ?? []).filter(
      (skill) => !skills?.from.includes(skill) || choices.skills.includes(skill),
    );
  }
  /** A better score gives two points, and any other feat may give one. */
  function pointsOf(): number {
    return choices.boost === IMPROVEMENT ? 2 : 1;
  }
  function pointsUsed(): number {
    return Object.values(choices.abilities).reduce((sum, points) => sum + points, 0);
  }

  function classStep() {
    const own = character.classes.map((one) => one.classId);
    const others = [...content.classes.values()].filter(({ id }) => !own.includes(id));
    const choose = (id: string | undefined) => {
      setClassId(id);
      setChoices(NOTHING);
    };
    return (
      <>
        <p>{own.length ? t.level.classHint : t.level.firstClass}</p>
        {own.length ? (
          <div className="level-options">
            {character.classes.map(({ classId: id, level }) => (
              <Button
                key={id}
                aria-pressed={classId === id}
                className="level-option"
                onClick={() => choose(id)}
              >
                {content.classes.get(id)?.name ?? id} {level} → {level + 1}
              </Button>
            ))}
          </div>
        ) : null}
        <SelectField
          label={own.length ? t.level.otherClass : t.character.class}
          {...(own.length ? { hint: t.level.otherClassHint } : {})}
          value={classId && !own.includes(classId) ? classId : undefined}
          onChange={(id) => choose(id ?? own[0])}
          choices={others.map(({ id, name }) => [id, name] as const)}
          empty="—"
        />
        {plan ? <Gains plan={plan} /> : null}
      </>
    );
  }

  function hitPointsStep({ hitDie, averageDie, level }: LevelPlan) {
    const constitution = deriveCharacter(character, content).abilities.con.modifier;
    const total = Math.max(1, (choices.hitDie ?? averageDie) + constitution);
    const roll = async () => {
      setBusy(true);
      const result = await run<RollResult>({
        type: "roll.formula",
        formula: `1d${hitDie}`,
        label: t.sheet.hitDie,
      });
      setBusy(false);
      if (result?.kind === "formula") set({ hitDie: result.roll.total });
    };
    const isFirst = level === 1 && start === 0;
    return (
      <>
        <p>{isFirst ? t.level.hpFirst(hitDie) : t.level.hpHint(hitDie, averageDie)}</p>
        {isFirst ? null : (
          <div className="level-options">
            <Button
              className="level-option"
              aria-pressed={choices.hitDie === undefined}
              // A die that was rolled counts: the whole table saw it.
              disabled={choices.hitDie !== undefined}
            >
              {t.level.average(averageDie)}
            </Button>
            <Button
              className="level-option"
              aria-pressed={choices.hitDie !== undefined}
              disabled={busy || choices.hitDie !== undefined}
              onClick={roll}
            >
              {choices.hitDie === undefined ? t.level.roll(hitDie) : t.level.rolled(choices.hitDie)}
            </Button>
          </div>
        )}
        <p className="level-total">{t.level.gainsHp(total, constitution)}</p>
      </>
    );
  }

  function subclassStep({ subclasses }: LevelPlan) {
    return (
      <>
        <p>{t.level.subclassHint}</p>
        <div className="level-options">
          {subclasses.map(({ id, name }) => (
            <Button
              key={id}
              className="level-option"
              aria-pressed={choices.subclassId === id}
              onClick={() => set({ subclassId: id, options: [], skills: [], spells: [] })}
            >
              {name}
            </Button>
          ))}
        </div>
        {subclasses
          .filter(({ id }) => subclasses.length === 1 || id === choices.subclassId)
          .map(({ id, description, features }) => (
            <div key={id} className="features">
              {description ? <p className="prose">{description}</p> : null}
              {features.map((feature) => (
                <Described
                  key={feature.id}
                  name={`${t.sheet.level(feature.level)}: ${feature.name}`}
                  description={feature.description}
                />
              ))}
            </div>
          ))}
      </>
    );
  }

  function boostStep({ boost }: LevelPlan) {
    const isEpic = boost === "epic-boon";
    const feats = [...content.feats.values()].filter(
      ({ id, category }) =>
        id === IMPROVEMENT ||
        ((category === "general" || (isEpic && category === "epic-boon")) &&
          !character.feats.includes(id)),
    );
    const feat = content.feats.get(choices.boost);
    const most = isEpic && choices.boost !== IMPROVEMENT ? 30 : 20;
    const left = pointsOf() - pointsUsed();
    return (
      <>
        <SelectField
          label={t.level.boost}
          hint={isEpic ? t.level.epicHint : t.level.boostHint}
          value={choices.boost}
          onChange={(id) => id && set({ boost: id, abilities: {} })}
          choices={feats.map(({ id, name }) => [id, name] as const)}
        />
        <p role="status">{t.level.points(left)}</p>
        <div className="level-scores">
          {ABILITIES.map((ability) => {
            const [score, more] = [character.abilities[ability], choices.abilities[ability] ?? 0];
            const change = (next: number) =>
              set({ abilities: { ...choices.abilities, [ability]: next } });
            return (
              <div key={ability} className="level-score" role="group" aria-label={t.abilities[ability]}>
                <span>{t.abilities[ability]}</span>
                <Button
                  aria-label={`${t.abilities[ability]} −1`}
                  disabled={more === 0}
                  onClick={() => change(more - 1)}
                >
                  −
                </Button>
                <output className={more ? "pencil" : ""}>{score + more}</output>
                <Button
                  aria-label={`${t.abilities[ability]} +1`}
                  disabled={left <= 0 || score + more >= most}
                  onClick={() => change(more + 1)}
                >
                  +
                </Button>
              </div>
            );
          })}
        </div>
        {feat?.description ? <p className="prose">{feat.description}</p> : null}
      </>
    );
  }

  function trainingStep(plan: LevelPlan) {
    const { skills, expertise, masteries, options } = plan;
    const skillChoices = (from: readonly Skill[]) =>
      from.map((skill) => [skill, t.skills[skill]] as const);
    const weapons = [...content.items.values()].filter(
      ({ id, base, weapon }) => weapon?.mastery && !base && !character.weaponMasteries.includes(id),
    );
    return (
      <>
        {skills ? (
          <ToggleSet
            label={`${t.level.newSkills} (${t.level.count(choices.skills.length, skills.count)})`}
            choices={skillChoices(skills.from)}
            chosen={choices.skills}
            onChange={(next) => 
              next.length <= skills.count &&
              set({
                skills: next,
                expertise: choices.expertise.filter(
                  (skill) => next.includes(skill) || !skills.from.includes(skill),
                ),
              })
            }
          />
        ) : null}
        {expertise ? (
          <ToggleSet
            label={`${t.character.expertise} (${t.level.count(choices.expertise.length, expertise.count)})`}
            choices={skillChoices(masterable(plan))}
            chosen={choices.expertise}
            onChange={(next) => next.length <= expertise.count && set({ expertise: next })}
          />
        ) : null}
        {options.map(({ category, count }) => {
          const chosen = chosenOf(category);
          const offered = [...content.feats.values()].filter(
            (feat) => feat.category === category && !character.feats.includes(feat.id),
          );
          return (
            <section key={category} className="level-list">
              <h3>
                <Count label={t.level.options[category] ?? category} count={chosen.length} of={count} />
              </h3>
              <div className="features">
                {offered.map(({ id, name, description }) => {
                  const on = chosen.includes(id);
                  return (
                    <Described key={id} name={name} description={description}>
                      <Button
                        aria-pressed={on}
                        className="level-option"
                        disabled={!on && chosen.length >= count}
                        onClick={() =>
                          set({
                            options: on
                              ? choices.options.filter((other) => other !== id)
                              : [...choices.options, id],
                          })
                        }
                      >
                        {on ? t.level.chosen : t.level.choose}
                      </Button>
                    </Described>
                  );
                })}
              </div>
            </section>
          );
        })}
        {masteries ? (
          <ToggleSet
            label={`${t.character.masteries} (${t.level.count(choices.masteries.length, masteries)})`}
            choices={weapons.map(
              ({ id, name, weapon }) =>
                [id, `${name}${weapon?.mastery ? ` (${t.masteries[weapon.mastery]})` : ""}`] as const,
            )}
            chosen={choices.masteries}
            onChange={(next) => next.length <= masteries && set({ masteries: next })}
          />
        ) : null}
      </>
    );
  }

  function spellStep(spells: NonNullable<LevelPlan["spells"]>) {
    const { lists, maxLevel, arcanum, newCantrips, newSpells, hasBook, prepared = 0 } = spells;
    const known = new Set(character.spells.map(({ spellId }) => spellId));
    const offered = [...content.spells.values()].filter(
      ({ id, level, classes }) =>
        !known.has(id) &&
        (level === 0 ? newCantrips : newSpells + (arcanum ?? 0)) > 0 &&
        (level <= maxLevel || level === arcanum) &&
        classes.some((one) => lists.includes(one)),
    );
    const [cantrips, leveled] = chosenSpells();
    const isLeveled = (spellId: string) => (content.spells.get(spellId)?.level ?? 0) > 0;
    const ready = [...character.spells, ...choices.spells].filter(
      (one) => one.prepared && isLeveled(one.spellId),
    ).length;
    return (
      <>
        <p className="counts" role="status">
          <Count label={t.sheet.cantrips} count={cantrips} of={newCantrips} />
          <Count label={t.sheet.spells} count={leveled} of={newSpells + (arcanum ? 1 : 0)} />
        </p>
        <p className="field-hint">
          {hasBook ? t.level.bookHint(prepared) : t.level.spellHint}
          {arcanum ? ` ${t.level.arcanum(arcanum)}` : ""}
        </p>
        <SpellPicker
          spells={offered}
          isChosen={(id) => choices.spells.some(({ spellId }) => spellId === id)}
          onToggle={({ id, level }, on) =>
            set({
              spells: on
                ? [
                    ...choices.spells,
                    { spellId: id, prepared: level === 0 || !hasBook || ready < prepared },
                  ]
                : choices.spells.filter(({ spellId }) => spellId !== id),
            })
          }
        />
      </>
    );
  }

  function summary(chosen: LevelPlan, pending: readonly string[]) {
    const names = [
      ...(choices.subclassId ? [content.subclasses.get(choices.subclassId)?.name] : []),
      ...(chosen.boost && choices.boost !== IMPROVEMENT
        ? [content.feats.get(choices.boost)?.name]
        : []),
      ...ABILITIES.flatMap((ability) =>
        choices.abilities[ability] ? [`${t.abilities[ability]} +${choices.abilities[ability]}`] : [],
      ),
      ...choices.skills.map((skill) => t.skills[skill]),
      ...choices.expertise.map((skill) => `${t.character.expertise}: ${t.skills[skill]}`),
      ...choices.options.map((id) => content.feats.get(id)?.name),
      ...choices.masteries.map((id) => content.items.get(id)?.name),
      ...choices.spells.map(({ spellId }) => content.spells.get(spellId)?.name),
    ].filter(Boolean);
    return (
      <>
        {pending.length ? (
          <p className="warning" role="status">
            {t.level.pending} {pending.join(" ")}
          </p>
        ) : null}
        {names.length ? (
          <section>
            <h3>{t.level.yourChoices}</h3>
            <p>{names.join(" · ")}</p>
          </section>
        ) : null}
        <Gains plan={chosen} />
      </>
    );
  }
}

/** What comes with the level without choosing anything. */
function Gains({ plan: { table, proficiency, features } }: { plan: LevelPlan }) {
  const changes = [
    ...(proficiency.from !== proficiency.to
      ? [{ name: t.sheet.proficiency, from: `+${proficiency.from}`, to: `+${proficiency.to}` }]
      : []),
    ...table,
  ];
  return (
    <section className="level-gains">
      <h3>{t.level.gains}</h3>
      {changes.length ? (
        <ul>
          {changes.map(({ name, from, to }) => (
            <li key={name}>
              {name}: {from} → <b>{to}</b>
            </li>
          ))}
        </ul>
      ) : null}
      {features.length ? (
        <div className="features">
          {features.map(({ id, name, description }) => (
            <Described key={id} name={name} description={description} />
          ))}
        </div>
      ) : null}
      {!changes.length && !features.length ? <p>{t.level.nothingNew}</p> : null}
    </section>
  );
}
