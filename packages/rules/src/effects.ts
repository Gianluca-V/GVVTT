import type { Effect, EffectFilter, Feature, ScalingBonus } from "./content";
import { parseFormula } from "./dice";
import type { Ability, Condition, Skill, Source } from "./types";

/** An effect whose bonus is already a number plus, optionally, dice to roll. */
export interface ResolvedEffect extends Omit<Effect, "bonus" | "atLeastBonus"> {
  source: Source;
  flat: number;
  dice?: string;
}

export interface BonusContext {
  modifiers: Record<Ability, number>;
  proficiencyBonus: number;
  level: number;
  classLevel: number;
}

export function resolveEffect(
  effect: Effect,
  source: Source,
  context: BonusContext,
): ResolvedEffect {
  const { bonus, atLeastBonus, ...rest } = effect;
  const formula = bonus === undefined ? undefined : resolveBonus(bonus, context);
  if (!formula) return { ...rest, source, flat: 0 };

  let flat = 0;
  const dice: string[] = [];
  for (const term of parseFormula(formula)) {
    if (term.kind === "flat") {
      flat += term.sign * term.value;
      continue;
    }
    const keep = term.keep ? `k${term.keep.which[0]}${term.keep.count}` : "";
    dice.push(`${term.sign < 0 ? "-" : "+"}${term.count}d${term.sides}${keep}`);
  }
  if (atLeastBonus !== undefined) flat = Math.max(flat, atLeastBonus);
  const resolved: ResolvedEffect = { ...rest, source, flat };
  if (dice.length > 0) resolved.dice = dice.join("").replace(/^\+/, "");
  return resolved;
}

/** Picks the step for the current level and replaces @tokens with numbers. */
export function resolveBonus(bonus: ScalingBonus, context: BonusContext): string | undefined {
  const formula =
    typeof bonus === "string"
      ? bonus
      : bonus.byLevel
          .filter((step) => step.level <= context.classLevel)
          .sort((a, b) => b.level - a.level)[0]?.bonus;

  return formula?.replace(/([+-]?)\s*@(\w+)/g, (_match, operator: string, token: string) => {
    const value = tokenValue(token, context) * (operator === "-" ? -1 : 1);
    return value < 0 ? String(value) : `+${value}`;
  });
}

function tokenValue(token: string, context: BonusContext): number {
  switch (token) {
    case "prof":
      return context.proficiencyBonus;
    case "halfProf":
      return Math.floor(context.proficiencyBonus / 2);
    case "level":
      return context.level;
    case "classLevel":
      return context.classLevel;
    default:
      return context.modifiers[token as Ability];
  }
}

export interface FilterFacts {
  ability?: Ability | undefined;
  skill?: Skill;
  trained?: boolean;
  weapon?: "melee" | "ranged" | undefined;
  /** The item id of the ordinary weapon. */
  weaponId?: string;
  twoHanded?: boolean;
  finesseOrRanged?: boolean;
  armor: "none" | "light" | "medium" | "heavy";
  shield: boolean;
}

export function filterMatches(filter: EffectFilter | undefined, facts: FilterFacts): boolean {
  if (!filter) return true;
  const { abilities, skills, trained, weapon, weapons } = filter;
  const { twoHanded, finesseOrRanged, armor, shield } = filter;
  if (abilities && !(facts.ability && abilities.includes(facts.ability))) return false;
  if (skills && !(facts.skill && skills.includes(facts.skill))) return false;
  if (trained !== undefined && trained !== facts.trained) return false;
  if (weapon && weapon !== facts.weapon) return false;
  if (weapons && !(facts.weaponId && weapons.includes(facts.weaponId))) return false;
  if (twoHanded !== undefined && twoHanded !== (facts.twoHanded ?? false)) return false;
  if (finesseOrRanged !== undefined && finesseOrRanged !== (facts.finesseOrRanged ?? false)) {
    return false;
  }
  if (armor === "none" && facts.armor !== "none") return false;
  if (armor === "worn" && facts.armor === "none") return false;
  if (armor === "not-heavy" && facts.armor === "heavy") return false;
  if (shield !== undefined && shield !== facts.shield) return false;
  return true;
}

export function isFeatureActive(feature: Feature, active: ReadonlySet<string>): boolean {
  return !feature.toggle || active.has(feature.id);
}

/** What a condition does to the creature that has it. */
const CONDITION_EFFECTS: Partial<Record<Condition, Effect[]>> = {
  blinded: [{ target: "attack", disadvantage: true }],
  // Applies while the source of fear is in line of sight; the GM can ignore it for a roll.
  frightened: [
    { target: "attack", disadvantage: true },
    { target: "check", disadvantage: true },
  ],
  incapacitated: [{ target: "initiative", disadvantage: true }],
  invisible: [
    { target: "attack", advantage: true },
    { target: "initiative", advantage: true },
  ],
  poisoned: [
    { target: "attack", disadvantage: true },
    { target: "check", disadvantage: true },
  ],
  prone: [{ target: "attack", disadvantage: true }],
  restrained: [
    { target: "attack", disadvantage: true },
    { target: "save", when: { abilities: ["dex"] }, disadvantage: true },
  ],
};

const IMPLIED: Partial<Record<Condition, Condition[]>> = {
  paralyzed: ["incapacitated"],
  petrified: ["incapacitated"],
  stunned: ["incapacitated"],
  unconscious: ["incapacitated", "prone"],
};

export const SPEED_ZERO: ReadonlySet<Condition> = new Set([
  "grappled",
  "paralyzed",
  "petrified",
  "restrained",
  "unconscious",
]);

/** Conditions that make STR and DEX saves fail automatically. */
export const FAILS_PHYSICAL_SAVES: ReadonlySet<Condition> = new Set([
  "paralyzed",
  "petrified",
  "stunned",
  "unconscious",
]);

/** Adds the conditions that others imply, without duplicates. */
export function expandConditions(conditions: readonly Condition[]): Condition[] {
  return [
    ...new Set(conditions.flatMap((condition) => [condition, ...(IMPLIED[condition] ?? [])])),
  ];
}

export function conditionEffects(
  conditions: readonly Condition[],
  exhaustion: number,
): ResolvedEffect[] {
  const effects = expandConditions(conditions).flatMap((id) =>
    (CONDITION_EFFECTS[id] ?? []).map(
      (effect): ResolvedEffect => ({ ...effect, source: { kind: "condition", id }, flat: 0 }),
    ),
  );
  if (exhaustion > 0) {
    effects.push({ target: "d20", source: { kind: "exhaustion" }, flat: -2 * exhaustion });
    effects.push({ target: "speed", source: { kind: "exhaustion" }, flat: -5 * exhaustion });
  }
  return effects;
}
