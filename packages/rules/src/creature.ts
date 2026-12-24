import { z } from "zod";
import { FormulaSchema, IdSchema, ImageFileSchema, lookShape } from "./content";
import {
  AbilitySchema,
  ConditionSchema,
  DamageTypeSchema,
  SizeSchema,
  SkillSchema,
} from "./types";

const score = z.int().min(1).max(30).default(10);
export const AbilityScoresSchema = z.strictObject({
  str: score,
  dex: score,
  con: score,
  int: score,
  wis: score,
  cha: score,
});

const DamageSchema = z.strictObject({ formula: FormulaSchema, type: DamageTypeSchema });

export const NpcActionSchema = z.strictObject({
  id: IdSchema,
  name: z.string().min(1).max(120),
  description: z.string().max(10_000).default(""),
  kind: z.enum(["action", "bonus-action", "reaction", "legendary"]).default("action"),
  cost: z.int().min(1).max(5).optional().describe("Uses that a legendary action spends; 1 if missing"),
  recharge: z
    .int()
    .min(2)
    .max(6)
    .optional()
    .describe("Lowest face of a d6 that gives it back; if missing, its name tells it"),
  attack: z
    .strictObject({
      type: z.enum(["melee", "ranged"]),
      /** Total attack bonus, as printed in the stat block. */
      bonus: z.int().min(-20).max(40),
      reach: z.int().positive().default(5),
      range: z.strictObject({ normal: z.int().positive(), long: z.int().positive() }).optional(),
      damage: z.array(DamageSchema).default([]),
    })
    .optional(),
  save: z
    .strictObject({
      ability: AbilitySchema,
      dc: z.int().min(1).max(40),
      onSuccess: z.enum(["half", "none"]),
      damage: z.array(DamageSchema).default([]),
    })
    .optional(),
});
export type NpcAction = z.infer<typeof NpcActionSchema>;

/** What the stat block of a creature prints, whoever has it. */
export const statBlockShape = {
  name: z.string().min(1).max(120),
  size: SizeSchema.default("medium"),
  creatureType: z.string().max(120).default(""),
  challengeRating: z.number().min(0).max(30).default(0),
  portrait: ImageFileSchema.optional(),
  ...lookShape,

  ac: z.int().min(0).max(40),
  speed: z.int().min(0).default(30),
  /** Other ways to move, such as "volar 60 pies". */
  movement: z.string().max(200).default(""),
  darkvision: z.int().min(0).default(0),
  /** Senses other than darkvision. */
  senses: z.string().max(500).default(""),
  abilities: AbilityScoresSchema.prefault({}),
  /** Total bonuses, as printed in the stat block. Missing ones use the ability modifier. */
  saves: z.partialRecord(AbilitySchema, z.int()).default({}),
  skills: z.partialRecord(SkillSchema, z.int()).default({}),
  resistances: z.array(DamageTypeSchema).default([]),
  immunities: z.array(DamageTypeSchema).default([]),
  vulnerabilities: z.array(DamageTypeSchema).default([]),
  conditionImmunities: z.array(ConditionSchema).default([]),
  traits: z
    .array(
      z.strictObject({
        id: IdSchema,
        name: z.string().min(1).max(120),
        description: z.string().max(10_000).default(""),
      }),
    )
    .default([]),
  actions: z.array(NpcActionSchema).default([]),
};

export const NpcCastingSchema = z.strictObject({
  ability: AbilitySchema,
  saveDc: z.int().min(1).max(40).optional().describe("As printed; if missing, from the ability"),
  attack: z.int().min(-20).max(40).optional().describe("As printed; if missing, from the ability"),
  slots: z.array(z.int().min(0).max(20)).max(9).default([]).describe("By level, from the first"),
  spells: z
    .array(
      z.strictObject({
        spellId: IdSchema,
        uses: z.int().min(1).max(20).optional().describe("Times a day; if missing, at will"),
        slotLevel: z.int().min(1).max(9).optional().describe("When it always casts a higher version"),
      }),
    )
    .max(200)
    .default([]),
});
export type NpcCasting = z.infer<typeof NpcCastingSchema>;

export const FORM_KINDS = ["wild-shape", "polymorph"] as const;

/** What somebody has turned into. It is a copy, since the creature may be gone by then. */
export const FormSchema = z.strictObject({
  kind: z
    .enum(FORM_KINDS)
    .describe("Wild shape keeps the mind, the features and the training. Polymorph keeps none"),
  ...statBlockShape,
});
export type Form = z.infer<typeof FormSchema>;
