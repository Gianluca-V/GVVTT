import {
  ABILITIES,
  type DamageComponent,
  type Sheet,
  SKILL_ABILITY,
  SKILLS,
} from "@gvvtt/rules";
import type { ActorRef, EditableKind } from "@gvvtt/server";
import { ChevronDown, Pencil, Printer, Sparkles } from "lucide-react";
import { type ReactNode, useState } from "react";
import { t } from "../i18n";
import { explainDamage, explainParts, explainStat, type RollLine, signed } from "../rolls/explain";
import { useTable } from "../table/session";
import { Box, Breakdown } from "../ui/Box";
import { HealthIcon } from "../ui/HealthIcon";
import { Button, IconButton, NumberField } from "../ui/controls";
import { type OwnStates, StatePicker } from "./States";

/** Besides darkvision, which has its own sum. */
const SENSES = ["blindsight", "tremorsense", "truesight", "seesInvisible"] as const;

/** A part of the sheet that folds. */
export function Section({
  title,
  extra,
  children,
  closed = false,
  onToggle,
}: {
  title: string;
  extra?: ReactNode;
  children: ReactNode;
  closed?: boolean;
  onToggle?(isOpen: boolean): void;
}) {
  return (
    <details
      className="section"
      open={!closed}
      onToggle={({ currentTarget, target }) => target === currentTarget && onToggle?.(currentTarget.open)}
    >
      <summary>
        <h3>{title}</h3>
        {extra ? <span className="section-extra">{extra}</span> : null}
        <ChevronDown aria-hidden />
      </summary>
      <div className="section-body">{children}</div>
    </details>
  );
}

/** A name that opens its text, which can be long. */
export function Described({
  name,
  description,
  children,
}: {
  name: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="described">
      {description ? (
        <details>
          <summary>{name}</summary>
          <p className="prose">{description}</p>
        </details>
      ) : (
        <strong>{name}</strong>
      )}
      {children}
    </div>
  );
}

export function SheetHead({
  name,
  lines,
  portrait,
  onEdit,
  onPrint,
}: {
  name: string;
  lines: string[];
  portrait: string | undefined;
  /** Missing for whoever only plays with it. */
  onEdit?: (() => void) | undefined;
  onPrint?: () => void;
}) {
  return (
    <header className="sheet-head">
      {portrait ? <img src={portrait} alt="" /> : null}
      <div>
        <h2>{name}</h2>
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      {onPrint ? (
        <IconButton label={t.sheet.print} onClick={onPrint}>
          <Printer aria-hidden />
        </IconButton>
      ) : null}
      {onEdit ? (
        <IconButton label={t.edit} onClick={onEdit}>
          <Pencil aria-hidden />
        </IconButton>
      ) : null}
    </header>
  );
}

/** Replaces some fields of a character or an NPC. */
export function useActorPatch({ kind, id }: ActorRef) {
  const { run } = useTable();
  return (patch: Record<string, unknown>) =>
    run({ type: "entity.update", kind: kind as EditableKind, id, patch });
}

export function Vitals({
  actor,
  sheet,
  origin,
}: {
  actor: ActorRef;
  sheet: Sheet;
  /** Where the proficiency bonus and the darkvision come from. */
  origin: { proficiency: string; darkvision: string };
}) {
  const { roll } = useTable();
  const initiative = explainStat(sheet.initiative);
  return (
    <div className="boxes boxes-3">
      <Box
        label={t.sheet.ac}
        value={sheet.ac.total}
        sum={{ lines: explainParts(sheet.ac.parts) }}
      />
      <Box
        label={t.sheet.initiative}
        value={initiative.text}
        sum={initiative}
        onRoll={() => roll({ type: "roll.test", actor, test: { kind: "initiative" } })}
      />
      <Box
        label={t.sheet.speed}
        value={t.feet(sheet.speed)}
        sum={{ lines: explainParts(sheet.speedParts) }}
      />
      <Box
        label={t.sheet.proficiency}
        value={signed(sheet.proficiencyBonus)}
        sum={{ lines: [{ label: origin.proficiency, value: signed(sheet.proficiencyBonus) }] }}
      />
      <Box
        label={t.sheet.passive}
        value={sheet.passivePerception}
        sum={{ lines: explainParts(sheet.passiveParts) }}
      />
      {sheet.darkvision ? (
        <Box
          label={t.sheet.darkvision}
          value={t.feet(sheet.darkvision)}
          sum={{ lines: [{ label: origin.darkvision, value: t.feet(sheet.darkvision) }] }}
        />
      ) : null}
      {SENSES.map((sense) =>
        sheet.senses[sense] ? (
          <Box key={sense} label={t.sheet.senses[sense]} value={t.feet(sheet.senses[sense] ?? 0)} />
        ) : null,
      )}
    </div>
  );
}

export function HitPoints({ actor, sheet }: { actor: ActorRef; sheet: Sheet }) {
  const { run } = useTable();
  const [amount, setAmount] = useState<number>();
  const { currentHp, temporaryHp, maxHp } = sheet;
  const state = currentHp <= 0 ? "down" : currentHp * 2 <= maxHp.total ? "bloodied" : "healthy";
  const adjust = async (field: "damage" | "healing" | "temporary") => {
    if (amount === undefined) return;
    if (await run({ type: "hp.adjust", actor, [field]: amount })) setAmount(undefined);
  };
  return (
    <Box
      className={`hp hp-${state}`}
      label={t.sheet.hp}
      value={
        <>
          <HealthIcon health={state} />
          {currentHp}
          <small> / {maxHp.total}</small>
          {temporaryHp ? (
            <small className="hp-temporary">
              +{temporaryHp} {t.sheet.temporary}
            </small>
          ) : null}
        </>
      }
      sum={{ lines: explainParts(maxHp.parts) }}
    >
      <form
        className="hp-form"
        onSubmit={(event) => {
          event.preventDefault();
          void adjust("damage");
        }}
      >
        <NumberField label={t.sheet.amount} value={amount} onChange={setAmount} min={0} max={9999} />
        <Button type="submit" disabled={amount === undefined}>
          {t.sheet.damage}
        </Button>
        <Button disabled={amount === undefined} onClick={() => adjust("healing")}>
          {t.sheet.heal}
        </Button>
        <Button disabled={amount === undefined} onClick={() => adjust("temporary")}>
          {t.sheet.gainTemporary}
        </Button>
      </form>
    </Box>
  );
}

export function Abilities({ actor, sheet }: { actor: ActorRef; sheet: Sheet }) {
  const { roll } = useTable();
  return (
    <Section title={t.sheet.abilities}>
      <div className="abilities">
        {ABILITIES.map((ability) => {
          const { score, modifier } = sheet.abilities[ability];
          return (
            <section key={ability} className="ability" aria-label={t.abilities[ability]}>
              <h4>
                <abbr title={t.abilities[ability]}>{t.abilityCodes[ability]}</abbr>
                <span className="ability-score">{score}</span>
              </h4>
              <span className="ability-modifier">{signed(modifier)}</span>
              {(["ability", "save"] as const).map((kind) => {
                const stat = explainStat(sheet[kind === "ability" ? "checks" : "saves"][ability]);
                return (
                  <StatRow
                    key={kind}
                    label={kind === "ability" ? t.sheet.check : t.sheet.save}
                    stat={stat}
                    onRoll={() => roll({ type: "roll.test", actor, test: { kind, ability } })}
                  />
                );
              })}
            </section>
          );
        })}
      </div>
    </Section>
  );
}

export function StatRow({
  label,
  stat,
  onRoll,
  mark,
}: {
  label: ReactNode;
  stat: ReturnType<typeof explainStat>;
  onRoll(): void;
  mark?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={open ? "stat stat-open" : "stat"}>
      <button type="button" className="stat-roll" onClick={onRoll}>
        {mark}
        <span className="stat-label">{label}</span>
        <span className="stat-value">{stat.text}</span>
      </button>
      <button
        type="button"
        className="box-more"
        aria-label={t.rolls.explain}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <ChevronDown aria-hidden />
      </button>
      {open ? <Breakdown {...stat} /> : null}
    </div>
  );
}

export function Skills({ actor, sheet }: { actor: ActorRef; sheet: Sheet }) {
  const { roll } = useTable();
  const sorted = [...SKILLS].sort((a, b) => t.skills[a].localeCompare(t.skills[b]));
  return (
    <Section title={t.sheet.skills}>
      <div className="stat-list">
        {sorted.map((skill) => {
          const stat = sheet.skills[skill];
          const kinds = stat.parts.map(({ source }) => source.kind);
          const training = kinds.includes("expertise")
            ? "expertise"
            : kinds.includes("proficiency")
              ? "trained"
              : "untrained";
          return (
            <StatRow
              key={skill}
              label={
                <>
                  {t.skills[skill]} <small>{t.abilityCodes[SKILL_ABILITY[skill]]}</small>
                </>
              }
              stat={explainStat(stat)}
              mark={
                <span
                  className={`training training-${training}`}
                  role="img"
                  aria-label={t.sheet[training]}
                  title={t.sheet[training]}
                />
              }
              onRoll={() => roll({ type: "roll.test", actor, test: { kind: "skill", skill } })}
            />
          );
        })}
      </div>
    </Section>
  );
}

export function Conditions({ actor, states }: { actor: ActorRef; states: OwnStates }) {
  const { conditions, statuses = [], exhaustion } = states;
  const active = [...conditions.map((condition) => t.conditions[condition]), ...statuses];
  if (exhaustion) active.push(`${t.sheet.exhaustion} ${exhaustion}`);
  return (
    <Section title={t.sheet.conditions} extra={active.join(", ")} closed>
      <StatePicker actor={actor} states={states} />
    </Section>
  );
}

/** Boxes that are struck out as something is spent. */
export function Tally({
  label,
  max,
  used,
  onChange,
}: {
  label: string;
  max: number;
  used: number;
  onChange(used: number): void;
}) {
  // Long counters, such as Lay on Hands, are easier to write than to tick.
  if (max > 12) {
    return (
      <div className="tally">
        <span className="tally-label">{label}</span>
        <input
          type="number"
          aria-label={label}
          min={0}
          max={max}
          value={used}
          onChange={({ target }) =>
            onChange(Math.min(max, Math.max(0, Math.trunc(target.valueAsNumber || 0))))
          }
        />
        <span>/ {max}</span>
      </div>
    );
  }
  return (
    <div className="tally" role="group" aria-label={`${label}: ${used} / ${max}`}>
      <span className="tally-label">{label}</span>
      <span className="tally-boxes">
        {Array.from({ length: max }, (_, index) => (
          <button
            key={index}
            type="button"
            className="tick"
            aria-label={`${label} ${index + 1}`}
            aria-pressed={index < used}
            // Pressing the last mark erases it.
            onClick={() => onChange(index + 1 === used ? index : index + 1)}
          />
        ))}
      </span>
    </div>
  );
}

/** The type of the damage, when there is only one. */
export function damageFacts(damage: readonly DamageComponent[]): string[] {
  const [only] = damage;
  return only && damage.length === 1 ? [t.rolledDamageTypes[only.type]] : [];
}

/** The dice of the damage, with their types only when they are different. */
export function damageText(damage: readonly DamageComponent[]): string {
  return damage
    .map(({ formula, parts, type }) => {
      const flat = parts.reduce((sum, { value }) => sum + value, 0);
      const sign = flat < 0 ? "−" : "+";
      const amount = [formula, flat ? String(Math.abs(flat)) : ""].filter(Boolean);
      const text = amount.join(` ${sign} `) || "0";
      return damage.length > 1 ? `${text} ${t.rolledDamageTypes[type]}` : text;
    })
    .join(" + ");
}

type Stat = ReturnType<typeof explainStat>;

/** The buttons to roll an attack, its damage or its healing, and the sums behind them. */
export function RollButtons({
  name,
  toHit,
  damage = [],
  healing,
  onAttack,
  onDamage,
  onHeal,
  first,
}: {
  name: string;
  toHit?: Stat | undefined;
  damage?: readonly DamageComponent[];
  healing?: { text: string; lines: RollLine[] } | undefined;
  onAttack?: (() => void) | undefined;
  onDamage?(critical: boolean): void;
  onHeal?(): void;
  /** A button that comes before the rolls. */
  first?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const attacks = Boolean(toHit && onAttack);
  if (!attacks && !damage.length && !healing) return first ?? null;
  return (
    <>
      <div className="attack-actions">
        {first}
        {toHit && onAttack ? (
          <Button kind="primary" onClick={onAttack}>
            {t.sheet.attack} <span className="pencil">{toHit.text}</span>
          </Button>
        ) : null}
        {damage.length ? (
          <Button onClick={() => onDamage?.(false)}>
            {t.sheet.damage} <span className="pencil">{damageText(damage)}</span>
          </Button>
        ) : null}
        {attacks && damage.length ? (
          <Button onClick={() => onDamage?.(true)}>{t.sheet.critical}</Button>
        ) : null}
        {healing ? (
          <Button onClick={onHeal}>
            {t.sheet.heal} <span className="pencil">{healing.text}</span>
          </Button>
        ) : null}
        <button
          type="button"
          className="box-more"
          aria-label={`${t.rolls.explain}: ${name}`}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <ChevronDown aria-hidden />
        </button>
      </div>
      {open ? (
        <div className="attack-sums">
          {toHit ? <TitledSum title={t.sheet.attack} {...toHit} /> : null}
          {damage.length ? (
            <TitledSum title={t.sheet.damage} lines={explainDamage(damage)} />
          ) : null}
          {healing ? <TitledSum title={t.sheet.heal} lines={healing.lines} /> : null}
        </div>
      ) : null}
    </>
  );
}

function TitledSum({ title, lines, notes }: { title: string; lines: RollLine[]; notes?: string[] }) {
  return (
    <section>
      <h5>{title}</h5>
      <Breakdown lines={lines} {...(notes ? { notes } : {})} />
    </section>
  );
}

/** For whatever has no roll of its own: it is written in the log and shown on the map. */
export function UseButton({
  actor,
  id,
  name,
  isSmall,
}: {
  actor: ActorRef;
  id: string;
  name: string;
  /** Only the icon, for what is seldom used by hand. */
  isSmall?: boolean;
}) {
  const { run, onMap } = useTable();
  const use = () => run({ type: "ability.use", actor, abilityId: id, ...onMap(actor) });
  const label = `${t.sheet.use}: ${name}`;
  if (isSmall) {
    return (
      <IconButton label={label} onClick={use}>
        <Sparkles aria-hidden />
      </IconButton>
    );
  }
  return (
    <div className="use">
      <Button aria-label={label} onClick={use}>
        <Sparkles aria-hidden />
        {t.sheet.use}
      </Button>
    </div>
  );
}

/** One way to attack: what it is and the buttons to roll it. */
export function AttackCard({
  name,
  facts,
  children,
  ...rolls
}: {
  name: string;
  facts: string[];
  children?: ReactNode;
} & Parameters<typeof RollButtons>[0]) {
  return (
    <article className="attack">
      <header>
        <h4>{name}</h4>
        {facts.length ? <p>{facts.join(" · ")}</p> : null}
      </header>
      {children}
      <RollButtons name={name} {...rolls} />
    </article>
  );
}
