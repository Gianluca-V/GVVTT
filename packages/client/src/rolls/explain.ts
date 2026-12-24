import {
  COVER_BONUS,
  type D20Roll,
  type D20Stat,
  type DamageComponent,
  diceText,
  type FlatPart,
  plainDice,
  type RolledDie,
  type RollPart,
  type Source,
  type Test,
} from "@gvvtt/rules";
import type { RollResult } from "@gvvtt/server";
import { t } from "../i18n";

export interface RollLine {
  label: string;
  value: string;
  /** Faces of the dice. */
  detail?: string;
}

export interface ExplainedRoll {
  title: string;
  total: number;
  lines: RollLine[];
  notes: string[];
  /** What the result means, when it comes from a table. */
  text?: string;
  /** Something that the GM has to decide about, such as an attack out of range. */
  warning?: string;
  mark?: "critical" | "miss";
}

/** The server has no words for a strike without a weapon. */
export const attackName = (name: string): string => (name === "unarmed" ? t.sheet.unarmed : name);

export function signed(value: number): string {
  return value < 0 ? `−${-value}` : `+${value}`;
}

export function sourceName(source: Source): string {
  switch (source.kind) {
    case "ability":
      return t.abilities[source.id];
    case "condition":
      return t.conditions[source.id];
    case "target-condition":
      return t.sources.target(t.conditions[source.id]);
    case "situation":
      return t.situations[source.id];
    case "custom":
      return source.name;
    default:
      return t.sources[source.kind];
  }
}

export function testName(test: Test): string {
  switch (test.kind) {
    case "ability":
      return t.rolls.test(t.abilities[test.ability]);
    case "save":
      return t.rolls.savingThrow(t.abilities[test.ability]);
    case "skill":
      return t.skills[test.skill];
    case "initiative":
      return t.rolls.initiative;
    case "death-save":
      return t.rolls.deathSave;
  }
}

const names = (sources: readonly Source[]) =>
  [...new Set(sources.map((source) => sourceName(source).toLowerCase()))].join(", ");

/** Between brackets, those that do not count. */
const facesText = (dice: readonly RolledDie[]) =>
  dice.map(({ face, counts }) => (counts ? String(face) : `(${face})`)).join(" · ");

function partLine({ source, value, formula, rolls, dice }: RollPart): RollLine {
  const label = capitalize(sourceName(source));
  return {
    label,
    value: source.kind === "base" && value >= 0 ? String(value) : signed(value),
    ...(rolls?.length ? { detail: `${formula ?? ""}: ${dice ? facesText(dice) : rolls.join(" · ")}` } : {}),
  };
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function explainD20(d20: D20Roll): Pick<ExplainedRoll, "total" | "lines" | "notes"> {
  const mode = {
    normal: "",
    advantage: ` (${t.rolls.withAdvantage})`,
    disadvantage: ` (${t.rolls.withDisadvantage})`,
  }[d20.mode];
  // A minimum can raise the die, so the counted value comes from the total.
  const counted = d20.total - d20.parts.reduce((sum, { value }) => sum + value, 0);
  const faces = d20.dice.join(" · ");
  return {
    total: d20.total,
    lines: [
      {
        label: `d20${mode}`,
        value: String(counted),
        ...(faces === String(counted) ? {} : { detail: faces }),
      },
      ...d20.parts.map(partLine),
    ],
    notes: [
      ...(d20.advantage.length ? [t.rolls.advantageFrom(names(d20.advantage))] : []),
      ...(d20.disadvantage.length ? [t.rolls.disadvantageFrom(names(d20.disadvantage))] : []),
      ...(d20.rerolled ? [t.rolls.rerolled(d20.rerolled)] : []),
    ],
  };
}

export function explainRoll(result: RollResult): ExplainedRoll {
  switch (result.kind) {
    case "test": {
      const base = explainD20(result.d20);
      const failure = result.automaticFailure;
      return {
        ...base,
        title: testName(result.test),
        notes: [
          ...(failure.length ? [t.rolls.automaticFailure(names(failure))] : []),
          ...base.notes,
        ],
      };
    }
    case "attack": {
      const { attack, distance } = result;
      const base = explainD20(attack.d20);
      return {
        ...base,
        title: t.rolls.attack(attackName(result.name)),
        notes: [
          ...(attack.criticalOnHit && !attack.critical ? [t.rolls.criticalOnHit] : []),
          ...(distance === undefined ? [] : [t.rolls.distance(distance)]),
          ...(attack.cover ? [t.covers.note(t.covers.names[attack.cover], COVER_BONUS[attack.cover])] : []),
          ...base.notes,
        ],
        ...(attack.warnings.length
          ? { warning: attack.warnings.map((one) => t.rolls.warnings[one]).join(" · ") }
          : {}),
        ...(attack.critical ? { mark: "critical" as const } : {}),
        ...(attack.automaticMiss ? { mark: "miss" as const } : {}),
      };
    }
    case "damage": {
      // What burns by itself has no name, only where it comes from.
      const [first] = result.damage.components[0]?.parts ?? [];
      const cause = first?.source.kind === "condition" ? sourceName(first.source) : "";
      return {
        title: t.rolls.damage(attackName(result.name) || cause),
        total: result.damage.total,
        lines: result.damage.components.flatMap(({ type, parts, total }) => [
          ...parts.map((part) => {
            const line = partLine(part);
            return part.source.kind === "base" ? { ...line, label: capitalize(t.rolledDamageTypes[type]) } : line;
          }),
          ...(result.damage.components.length > 1
            ? [{ label: `= ${capitalize(t.rolledDamageTypes[type])}`, value: String(total) }]
            : []),
        ]),
        notes:
          result.damage.components.length === 1
            ? result.damage.components.map(({ type }) => capitalize(t.rolledDamageTypes[type]))
            : [],
        ...(result.damage.critical ? { mark: "critical" as const } : {}),
      };
    }
    case "healing":
      return {
        title: t.rolls.healing(result.name),
        total: result.healing.total,
        lines: result.healing.parts.map(partLine),
        notes: [],
      };
    case "table":
    case "formula":
      return {
        title: result.name || t.rolls.free,
        total: result.roll.total,
        lines: result.roll.terms.map((rolled) => ({
          label: rolled.term.kind === "dice" ? diceText(rolled.term) : t.sources.base,
          value: signed(rolled.value),
          ...(rolled.rolls.length > 1 ? { detail: facesText(rolled.dice ?? plainDice(rolled)) } : {}),
        })),
        notes: [],
        ...(result.kind === "table" ? { text: result.text || t.story.noResult } : {}),
      };
  }
}

/** The whole sum in one line, to read it next to the total. */
export function shortSum(lines: readonly RollLine[]): string {
  return lines.map(({ label, value }) => `${label} ${value}`).join(" · ");
}

/** What the damage is made of, before rolling it. */
export function explainDamage(damage: readonly DamageComponent[]): RollLine[] {
  return damage.flatMap(({ source, type, formula, parts }, index) => [
    ...(formula
      ? [
          {
            label: t.rolls.damageOf(t.rolledDamageTypes[type]),
            value: formula,
            // The first one is the attack itself.
            ...(index === 0 || source.kind === "base"
              ? {}
              : { detail: capitalize(sourceName(source)) }),
          },
        ]
      : []),
    ...parts.map(partLine),
  ]);
}

/** What a number of the sheet is made of, before rolling it. */
export function explainStat(stat: D20Stat): { text: string } & Pick<ExplainedRoll, "lines" | "notes"> {
  const flat = signed(stat.parts.reduce((sum, { value }) => sum + value, 0));
  return {
    text: [flat, ...stat.dice.map(({ formula }) => formula)].join(" + "),
    lines: [
      ...stat.parts.map(partLine),
      ...stat.dice.map(({ source, formula }) => ({
        label: capitalize(sourceName(source)),
        value: formula,
      })),
    ],
    notes: [
      ...(stat.automaticFailure.length
        ? [t.rolls.automaticFailure(names(stat.automaticFailure))]
        : []),
      ...(stat.advantage.length ? [t.rolls.advantageFrom(names(stat.advantage))] : []),
      ...(stat.disadvantage.length ? [t.rolls.disadvantageFrom(names(stat.disadvantage))] : []),
    ],
  };
}

export function explainParts(parts: readonly FlatPart[]): RollLine[] {
  return parts.map(partLine);
}
