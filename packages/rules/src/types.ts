import { z } from "zod";

export const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"] as const;
export const AbilitySchema = z.enum(ABILITIES);
export type Ability = z.infer<typeof AbilitySchema>;

export const SKILL_ABILITY = {
  acrobatics: "dex",
  "animal-handling": "wis",
  arcana: "int",
  athletics: "str",
  deception: "cha",
  history: "int",
  insight: "wis",
  intimidation: "cha",
  investigation: "int",
  medicine: "wis",
  nature: "int",
  perception: "wis",
  performance: "cha",
  persuasion: "cha",
  religion: "int",
  "sleight-of-hand": "dex",
  stealth: "dex",
  survival: "wis",
} as const satisfies Record<string, Ability>;
export type Skill = keyof typeof SKILL_ABILITY;
export const SKILLS = Object.keys(SKILL_ABILITY) as [Skill, ...Skill[]];
export const SkillSchema = z.enum(SKILLS);

export const DAMAGE_TYPES = [
  "acid",
  "bludgeoning",
  "cold",
  "fire",
  "force",
  "lightning",
  "necrotic",
  "piercing",
  "poison",
  "psychic",
  "radiant",
  "slashing",
  "thunder",
] as const;
export const DamageTypeSchema = z.enum(DAMAGE_TYPES);
export type DamageType = z.infer<typeof DamageTypeSchema>;

/** Some spells let the caster choose the type each time. */
export const RolledDamageTypeSchema = z.enum([...DAMAGE_TYPES, "chosen"]);
export type RolledDamageType = z.infer<typeof RolledDamageTypeSchema>;

export const CONDITIONS = [
  "blinded",
  /** In the manual it is a hazard, but it lasts like a condition. */
  "burning",
  "charmed",
  "deafened",
  "frightened",
  "grappled",
  "incapacitated",
  "invisible",
  "paralyzed",
  "petrified",
  "poisoned",
  "prone",
  "restrained",
  "stunned",
  "unconscious",
] as const;
export const ConditionSchema = z.enum(CONDITIONS);
export type Condition = z.infer<typeof ConditionSchema>;

export const SIZES = ["tiny", "small", "medium", "large", "huge", "gargantuan"] as const;
export const SizeSchema = z.enum(SIZES);
export type Size = z.infer<typeof SizeSchema>;

/**
 * Where a number or an advantage comes from. The UI translates the known kinds; `custom` carries
 * a name that belongs to the content (an item, a feature, a spell). The ones that are `hidden` come
 * from an item that players have not identified, so only the GM may know which one it is.
 */
export type Source =
  | { kind: "base" }
  | { kind: "ability"; id: Ability }
  | { kind: "proficiency" }
  | { kind: "expertise" }
  | { kind: "level" }
  | { kind: "exhaustion" }
  | { kind: "condition"; id: Condition }
  | { kind: "target-condition"; id: Condition }
  | { kind: "situation"; id: Situation; hidden?: true }
  | { kind: "custom"; name: string; hidden?: true };

export type Situation =
  | "manual"
  | "long-range"
  | "enemy-adjacent"
  | "heavy-weapon"
  | "heavy-armor"
  | "untrained-armor"
  | "noisy-armor"
  | "magic-weapon"
  | "unknown"
  | "minimum"
  | "statblock"
  | "cover";

export interface FlatPart {
  source: Source;
  value: number;
}

export interface DicePart {
  source: Source;
  formula: string;
}
