import { z } from "zod";
import {
  ArmorTrainingSchema,
  EffectSchema,
  FeatureSchema,
  FormulaSchema,
  IdSchema,
  ImageFileSchema,
  lookShape,
  WeaponTrainingSchema,
} from "./content";
import { AbilityScoresSchema, FormSchema } from "./creature";
import { AbilitySchema, ConditionSchema, DamageTypeSchema, SizeSchema, SkillSchema } from "./types";

const longText = z.string().max(50_000).default("");
const shortText = z.string().max(500).default("");
const counter = z.int().min(0).default(0);

export const CreatureRefSchema = z.strictObject({
  kind: z.enum(["character", "npc"]),
  id: IdSchema,
});

export const SensesTextSchema = z
  .string()
  .max(300)
  .describe('Senses that it has, such as "truesight 120 feet, see invisible"');

/** Something that lasts for a while, such as Bless or being on fire. */
export const ActiveEffectSchema = z.strictObject({
  id: IdSchema,
  name: z.string().min(1).max(120),
  effects: z.array(EffectSchema).max(20).default([]),
  conditions: z.array(ConditionSchema).optional().describe("Conditions that it gives meanwhile"),
  senses: SensesTextSchema.optional(),
  rounds: z
    .int()
    .min(1)
    .max(1_000_000)
    .optional()
    .describe("Rounds left; without them, it lasts until somebody removes it"),
  ends: z
    .enum(["start", "end"])
    .optional()
    .describe("When a round of it passes: at the start or, if missing, at the end of the turn"),
  clock: CreatureRefSchema.optional().describe("Whose turns count; if missing, its own"),
  turnDamage: z
    .strictObject({
      formula: FormulaSchema,
      type: DamageTypeSchema,
      at: z.enum(["start", "end"]).default("start"),
    })
    .optional()
    .describe("Damage that is rolled each turn, and that the GM applies"),
  source: z
    .strictObject({
      actor: CreatureRefSchema,
      concentration: z.boolean().optional(),
    })
    .optional()
    .describe("Who caused it. With concentration, it ends when that creature loses it"),
});
export type ActiveEffect = z.infer<typeof ActiveEffectSchema>;

export const InventoryEntrySchema = z.strictObject({
  id: IdSchema,
  itemId: IdSchema,
  quantity: z.int().min(0).default(1),
  equipped: z.boolean().default(false),
  attuned: z.boolean().default(false),
  notes: shortText,
  opened: z.int().min(1).max(1000).optional().describe("Pieces already used of an open pack of ammunition"),
  chargesSpent: z.int().min(0).max(1000).optional(),
  fired: z.int().min(1).max(100_000).optional().describe("Shot since somebody last gathered them"),
});
export type InventoryEntry = z.infer<typeof InventoryEntrySchema>;

/** State that characters and NPCs share during play. */
export const vitalsShape = {
  damageTaken: counter,
  temporaryHp: counter,
  conditions: z.array(ConditionSchema).default([]),
  /** States that are not in the manual, such as "Marked". They have no automatic effect. */
  statuses: z.array(z.string().min(1).max(60)).max(20).optional(),
  exhaustion: z.int().min(0).max(6).default(0),
  activeEffects: z.array(ActiveEffectSchema).default([]),
  concentration: z
    .strictObject({ name: z.string().min(1).max(120), spellId: IdSchema.optional() })
    .optional()
    .describe("The spell that it keeps going"),
};

export const CharacterSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().min(1).max(120),

    species: IdSchema.optional(),
    background: IdSchema.optional(),
    classes: z
      .array(
        z.strictObject({
          classId: IdSchema,
          subclassId: IdSchema.optional(),
          level: z.int().min(1).max(20),
        }),
      )
      .default([]),
    size: SizeSchema.optional(),
    alignment: shortText,
    age: shortText,
    appearance: longText,
    personality: longText,
    ideals: longText,
    bonds: longText,
    flaws: longText,
    backstory: longText,
    notes: longText,
    /** Not even the owner of the character sees these. */
    gmNotes: z.string().max(50_000).optional(),
    portrait: ImageFileSchema.optional(),
    ...lookShape,

    /** Final scores, already including the background and level increases. */
    abilities: AbilityScoresSchema.prefault({}),
    skills: z.partialRecord(SkillSchema, z.enum(["proficient", "expertise"])).default({}),
    /** Training beyond what the classes and the background already give. */
    extraSaves: z.array(AbilitySchema).default([]),
    extraArmor: z.array(ArmorTrainingSchema).default([]),
    extraWeapons: z.array(WeaponTrainingSchema).default([]),
    weaponMasteries: z.array(IdSchema).default([]),
    tools: z.array(z.string().max(120)).default([]),
    languages: z.array(z.string().max(120)).default([]),
    /** Beyond the darkvision of its species. */
    senses: SensesTextSchema.optional(),

    feats: z.array(IdSchema).default([]),
    features: z.array(FeatureSchema).default([]),
    /** Ids of toggled features that are on right now, such as Rage. */
    activeFeatures: z.array(IdSchema).default([]),
    resources: z
      .array(
        z.strictObject({
          id: IdSchema,
          name: z.string().min(1).max(120),
          max: z.int().min(0),
          used: counter,
          recharge: z.enum(["short-rest", "long-rest", "manual"]).default("long-rest"),
        }),
      )
      .default([]),

    inventory: z.array(InventoryEntrySchema).default([]),
    currency: z
      .strictObject({ cp: counter, sp: counter, ep: counter, gp: counter, pp: counter })
      .prefault({}),

    spells: z
      .array(
        z.strictObject({
          spellId: IdSchema,
          classId: IdSchema.optional(),
          prepared: z.boolean().default(true),
        }),
      )
      .default([]),
    /** Spent slots by spell level, starting at level 1. */
    spellSlotsSpent: z.array(z.int().min(0)).length(9).default([0, 0, 0, 0, 0, 0, 0, 0, 0]),
    pactSlotsSpent: counter,

    ...vitalsShape,
    maxHpOverride: z.int().min(1).optional(),
    hitDiceSpent: z.record(IdSchema, z.int().min(0)).default({}),
    deathSaves: z
      .strictObject({
        successes: z.int().min(0).max(3).default(0),
        failures: z.int().min(0).max(3).default(0),
      })
      .prefault({}),
    heroicInspiration: z.boolean().default(false),
    form: FormSchema.extend({
      worn: z
        .array(
          z.strictObject({
            tokenId: IdSchema,
            size: SizeSchema,
            image: ImageFileSchema.optional(),
            ...lookShape,
          }),
        )
        .max(50)
        .default([])
        .describe("How its tokens looked before"),
      keptBy: CreatureRefSchema.optional().describe(
        "It ends when that creature loses its concentration",
      ),
    })
      .optional()
      .describe("What it has turned into, such as a bear. Its own numbers wait for it"),
    experience: counter,
  })
  .refine((character) => totalLevel(character) <= 20, {
    path: ["classes"],
    message: "The total level cannot exceed 20",
  });

export type Character = z.infer<typeof CharacterSchema>;
export type CharacterInput = z.input<typeof CharacterSchema>;

/** The conditions of a creature, with those that come from what lasts on it. */
export const conditionsOf = ({
  conditions,
  activeEffects,
}: Pick<Character, "conditions" | "activeEffects">): Character["conditions"] => [
  ...new Set([...conditions, ...activeEffects.flatMap(({ conditions: given = [] }) => given)]),
];

export function totalLevel(character: { classes: { level: number }[] }): number {
  return character.classes.reduce((sum, entry) => sum + entry.level, 0);
}
