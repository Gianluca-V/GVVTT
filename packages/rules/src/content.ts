import { z } from "zod";
import { isFormula } from "./dice";
import {
  AbilitySchema,
  DamageTypeSchema,
  RolledDamageTypeSchema,
  SizeSchema,
  SkillSchema,
} from "./types";

/** Uploaded files are named by the hash of their content; nothing else can be shown. */
export const ImageFileSchema = z.string().regex(/^[0-9a-f]{64}\.(png|jpg|webp)$/);
export const ModelFileSchema = z.string().regex(/^[0-9a-f]{64}\.glb$/);
/** Still or moving. */
export const PictureFileSchema = z.string().regex(/^[0-9a-f]{64}\.(png|jpg|webp|mp4|webm)$/);
export const PdfFileSchema = z.string().regex(/^[0-9a-f]{64}\.pdf$/);
export const SoundFileSchema = z.string().regex(/^[0-9a-f]{64}\.(mp3|ogg|wav|m4a)$/);

/** A model that somebody uploaded for a creature. The page fits it to the squares of its token. */
export const FigureSchema = z.strictObject({
  assetId: ModelFileSchema,
  scale: z.number().min(0.1).max(10).default(1).describe("1 fills the squares of its token"),
  turn: z.int().min(0).max(359).default(0).describe("Degrees clockwise until its front looks south"),
});
export type Figure = z.infer<typeof FigureSchema>;

/** What a character or a creature looks like on the map, besides its portrait. */
export const lookShape = {
  model: z
    .string()
    .regex(/^[a-z0-9-]{1,60}$/)
    .optional()
    .describe(
      "Model that comes with the program, drawn in 2D and 3D: an id of search_props, or " +
        "`creature-` and the id of a creature of the manual",
    ),
  figure: FigureSchema.optional().describe("GLB file uploaded for it; it goes before `model`"),
};

export const IdSchema = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{0,63}$/, "Use lowercase letters, digits and hyphens");

export const FormulaSchema = z
  .string()
  .max(100)
  .refine(isFormula, "Expected a dice formula such as 2d6 + 3");

const TOKENS = "str|dex|con|int|wis|cha|prof|halfProf|level|classLevel";
// A token is a whole term: "1 + @cha" is valid, but "1d@prof" is not a dice formula.
const TOKEN = new RegExp(`(^|[+-])\\s*@(?:${TOKENS})\\s*(?=$|[+-])`, "g");

/** A formula that may also use @str...@cha, @prof, @halfProf, @level and @classLevel. */
export const BonusFormulaSchema = z
  .string()
  .max(100)
  .refine(
    (text) => isFormula(text.trim().replace(TOKEN, (_term, operator: string) => `${operator}1`)),
    "Expected a formula such as 1d6, 2 or 1 + @cha",
  );

/** A bonus that grows with the class level (or the total level outside a class). */
export const ScalingBonusSchema = z.union([
  BonusFormulaSchema,
  z.strictObject({
    byLevel: z
      .array(z.strictObject({ level: z.int().min(1).max(20), bonus: BonusFormulaSchema }))
      .min(1),
  }),
]);
export type ScalingBonus = z.infer<typeof ScalingBonusSchema>;

export const EFFECT_TARGETS = [
  "ability-score",
  "ac",
  "attack",
  "check",
  "d20",
  "damage",
  "immunity",
  "initiative",
  "max-hp",
  "off-hand-damage",
  "resistance",
  "save",
  "skill",
  "speed",
  "spell-attack",
  "spell-dc",
  "vulnerability",
] as const;

/** Every filter that is present must match for the effect to apply. */
export const EffectFilterSchema = z.strictObject({
  abilities: z.array(AbilitySchema).optional(),
  skills: z.array(SkillSchema).optional(),
  trained: z.boolean().optional(),
  weapon: z.enum(["melee", "ranged"]).optional(),
  /** Item ids of ordinary weapons; the magic ones made from them count too. */
  weapons: z.array(IdSchema).optional(),
  twoHanded: z.boolean().optional(),
  finesseOrRanged: z.boolean().optional(),
  armor: z.enum(["none", "worn", "not-heavy"]).optional(),
  shield: z.boolean().optional(),
});
export type EffectFilter = z.infer<typeof EffectFilterSchema>;

export const EffectSchema = z.strictObject({
  target: z.enum(EFFECT_TARGETS),
  when: EffectFilterSchema.optional(),
  bonus: ScalingBonusSchema.optional(),
  /** Lowest value the flat part of `bonus` can take. */
  atLeastBonus: z.int().optional(),
  advantage: z.boolean().optional(),
  disadvantage: z.boolean().optional(),
  /**
   * Damage type for bonus dice; defaults to the type of the attack. A resistance, an immunity or a
   * vulnerability is to this type.
   */
  damageType: DamageTypeSchema.optional(),
  /** For `ability-score`: which score changes and the value it is raised to. */
  ability: AbilitySchema.optional(),
  atLeast: z.int().min(1).max(30).optional(),
  /** For `ability-score`: the bonus does not raise the score above this. */
  atMost: z.int().min(1).max(30).optional(),
  /** For `save`: adds the proficiency bonus when it is missing. */
  grantsProficiency: z.boolean().optional(),
  rerollOnes: z.boolean().optional(),
  minimumDie: z.int().min(2).max(20).optional(),
  minimumDamageFace: z.int().min(2).max(12).optional(),
  criticalFrom: z.int().min(2).max(20).optional(),
});
export type Effect = z.infer<typeof EffectSchema>;

export const FeatureSchema = z.strictObject({
  id: IdSchema,
  name: z.string().min(1).max(120),
  description: z.string().max(10_000).default(""),
  level: z.int().min(1).max(20).default(1),
  /** Toggled features only apply while active or when a roll asks for them. */
  toggle: z.boolean().default(false),
  effects: z.array(EffectSchema).default([]),
  /** Alternative armor class: 10 + DEX + these abilities while wearing no armor. */
  unarmoredDefense: z
    .strictObject({ abilities: z.array(AbilitySchema), shield: z.boolean() })
    .optional(),
  /** Unarmed strikes and monk weapons use this die and may use dexterity. */
  martialArtsDie: ScalingBonusSchema.optional(),
});
export type Feature = z.infer<typeof FeatureSchema>;

export const WEAPON_PROPERTIES = [
  "ammunition",
  "finesse",
  "heavy",
  "light",
  "loading",
  "reach",
  "thrown",
  "two-handed",
] as const;
export const WEAPON_MASTERIES = [
  "cleave",
  "graze",
  "nick",
  "push",
  "sap",
  "slow",
  "topple",
  "vex",
] as const;

export const WeaponSchema = z.strictObject({
  category: z.enum(["simple", "martial"]),
  type: z.enum(["melee", "ranged"]),
  damage: FormulaSchema,
  damageType: DamageTypeSchema,
  properties: z.array(z.enum(WEAPON_PROPERTIES)).default([]),
  versatileDamage: FormulaSchema.optional(),
  /** Normal and long range in feet, for ranged and thrown weapons. */
  range: z.strictObject({ normal: z.int().positive(), long: z.int().positive() }).optional(),
  mastery: z.enum(WEAPON_MASTERIES).optional(),
  /** Added to attack and damage rolls. */
  magicBonus: z.int().min(0).max(10).default(0),
  extraDamage: z
    .array(z.strictObject({ formula: FormulaSchema, type: DamageTypeSchema }))
    .default([]),
});
export type Weapon = z.infer<typeof WeaponSchema>;

export const ArmorSchema = z.strictObject({
  category: z.enum(["light", "medium", "heavy", "shield"]),
  /** Base armor class, or the bonus for a shield. */
  ac: z.int().min(0).max(30),
  strength: z.int().min(1).max(30).optional(),
  stealthDisadvantage: z.boolean().default(false),
  magicBonus: z.int().min(0).max(10).default(0),
});
export type Armor = z.infer<typeof ArmorSchema>;

/** What something lights up around it. */
export const LightRadiusSchema = z.strictObject({
  bright: z.int().min(0).max(1000).describe("Radius of the bright light in feet: 20 for a torch"),
  dim: z.int().min(0).max(1000).describe("Feet of dim light beyond the bright: 20 for a torch"),
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .optional()
    .describe("Color of the light; if missing, that of a flame"),
  angle: z
    .int()
    .min(10)
    .max(360)
    .optional()
    .describe("Degrees of a beam, which points where the token looks. Without it, all around"),
  animation: z
    .enum(["torch", "pulse", "storm", "none"])
    .optional()
    .describe("How it moves; without it, like its own model"),
  darkness: z
    .literal(true)
    .optional()
    .describe("Magical darkness instead of light, as far as its bright and its dim light reach"),
});
export type LightRadius = z.infer<typeof LightRadiusSchema>;

const definition = {
  id: IdSchema,
  name: z.string().min(1).max(120),
  description: z.string().max(20_000).default(""),
  image: ImageFileSchema.optional(),
  /** Never shown to players. */
  gmNotes: z.string().max(20_000).optional(),
};

/** From the most common to the rarest. The last one is not in the manual. */
export const RARITIES = [
  "common",
  "uncommon",
  "rare",
  "very-rare",
  "legendary",
  "artifact",
  "mythic",
] as const;

export const ChargesSchema = z.strictObject({
  max: z.int().min(1).max(1000),
  regains: FormulaSchema.optional().describe("How many come back, such as 1d6 + 1; if missing, all"),
  at: z.enum(["dawn", "long-rest", "short-rest", "never"]).default("dawn"),
});
export type Charges = z.infer<typeof ChargesSchema>;

export const ItemSchema = z.strictObject({
  ...definition,
  kind: z.enum(["weapon", "armor", "gear", "consumable", "tool", "treasure"]),
  weight: z.number().min(0).default(0),
  /** Price in gold pieces. */
  cost: z.number().min(0).default(0),
  rarity: z
    .enum(RARITIES)
    .optional()
    .describe("Players never read it: they only see its color in the name"),
  nameColor: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .optional()
    .describe("Color of the name, instead of the one of the rarity"),
  hides: z
    .array(z.enum(["description", "price", "effects"]))
    .optional()
    .describe("What players do not know yet, as in an item that nobody has identified"),
  attunement: z.boolean().default(false),
  /** The ordinary weapon or armor that a magic one is made from; it needs the same training. */
  base: IdSchema.optional(),
  weapon: WeaponSchema.optional(),
  armor: ArmorSchema.optional(),
  light: LightRadiusSchema.optional().describe(
    "Light that it gives off on the map, or around whoever has it equipped",
  ),
  charges: ChargesSchema.optional().describe("If missing, its description tells them"),
  effects: z.array(EffectSchema).default([]),
});
export type Item = z.infer<typeof ItemSchema>;

export const SpellSchema = z.strictObject({
  ...definition,
  level: z.int().min(0).max(9),
  school: z.enum([
    "abjuration",
    "conjuration",
    "divination",
    "enchantment",
    "evocation",
    "illusion",
    "necromancy",
    "transmutation",
  ]),
  classes: z.array(IdSchema).default([]),
  castingTime: z.string().max(200).default(""),
  /** Range in feet; 0 means self and 5 means touch. */
  range: z.int().min(0).default(0),
  /** The range in words, when a number of feet does not tell all of it. */
  rangeText: z.string().max(200).optional(),
  components: z.string().max(500).default(""),
  duration: z.string().max(200).default(""),
  concentration: z.boolean().default(false),
  ritual: z.boolean().default(false),
  attack: z.enum(["melee", "ranged"]).optional(),
  save: z
    .strictObject({ ability: AbilitySchema, onSuccess: z.enum(["half", "none"]) })
    .optional(),
  damage: z
    .array(
      z.strictObject({
        formula: FormulaSchema,
        type: RolledDamageTypeSchema,
        /** Dice added per slot level above the spell level. */
        perSlot: FormulaSchema.optional(),
        addsAbility: z.boolean().default(false),
      }),
    )
    .default([]),
  healing: z
    .strictObject({
      formula: FormulaSchema,
      perSlot: FormulaSchema.optional(),
      addsAbility: z.boolean().default(true),
    })
    .optional(),
  /** Separate rays, darts or beams. Each one is rolled on its own. */
  projectiles: z
    .strictObject({
      count: z.int().min(1),
      perSlot: z.int().min(0).default(0),
      growsWithLevel: z.boolean().default(false),
    })
    .optional(),
  /** A cantrip whose damage dice multiply at levels 5, 11 and 17. */
  scalesWithLevel: z.boolean().default(false),
});
export type Spell = z.infer<typeof SpellSchema>;

export const SpeciesSchema = z.strictObject({
  ...definition,
  size: z.array(SizeSchema).min(1),
  speed: z.int().min(0).default(30),
  darkvision: z.int().min(0).default(0),
  features: z.array(FeatureSchema).default([]),
});
export type Species = z.infer<typeof SpeciesSchema>;

export const ArmorTrainingSchema = z.enum(["light", "medium", "heavy", "shield"]);
export type ArmorTraining = z.infer<typeof ArmorTrainingSchema>;

/** A weapon category, a restricted martial group, or the id of a single weapon. */
export const WeaponTrainingSchema = z.union([
  z.enum(["simple", "martial", "martial-light", "martial-finesse-or-light"]),
  IdSchema,
]);

export const ClassSchema = z.strictObject({
  ...definition,
  hitDie: z.union([z.literal(6), z.literal(8), z.literal(10), z.literal(12)]),
  saves: z.array(AbilitySchema),
  armor: z.array(ArmorTrainingSchema).default([]),
  weapons: z.array(WeaponTrainingSchema).default([]),
  multiclassArmor: z.array(ArmorTrainingSchema).default([]),
  multiclassWeapons: z.array(WeaponTrainingSchema).default([]),
  skillChoices: z.strictObject({ count: z.int().min(0), from: z.array(SkillSchema) }),
  spellcasting: z
    .strictObject({ ability: AbilitySchema, progression: z.enum(["full", "half", "pact"]) })
    .optional(),
  features: z.array(FeatureSchema).default([]),
  /** The columns of the class table, such as the number of rages, with a value for each level. */
  progression: z
    .array(
      z.strictObject({
        /** Those with a known id, such as `cantrips`, guide the choices of each level. */
        id: IdSchema.optional(),
        name: z.string().min(1).max(120),
        values: z.array(z.string().max(20)).length(20),
      }),
    )
    .default([]),
});
export type CharacterClass = z.infer<typeof ClassSchema>;

export const SubclassSchema = z.strictObject({
  ...definition,
  classId: IdSchema,
  features: z.array(FeatureSchema).default([]),
});
export type Subclass = z.infer<typeof SubclassSchema>;

export const BackgroundSchema = z.strictObject({
  ...definition,
  abilities: z.array(AbilitySchema).default([]),
  skills: z.array(SkillSchema).default([]),
  tool: z.string().max(120).default(""),
  feat: IdSchema.optional(),
});
export type Background = z.infer<typeof BackgroundSchema>;

export const FeatSchema = z.strictObject({
  ...definition,
  /** Invocations and metamagic are options of a class, chosen in the same way as a feat. */
  category: z.enum([
    "origin",
    "general",
    "fighting-style",
    "epic-boon",
    "invocation",
    "metamagic",
  ]),
  effects: z.array(EffectSchema).default([]),
});
export type Feat = z.infer<typeof FeatSchema>;

export const ContentPackSchema = z.strictObject({
  species: z.array(SpeciesSchema).default([]),
  classes: z.array(ClassSchema).default([]),
  subclasses: z.array(SubclassSchema).default([]),
  backgrounds: z.array(BackgroundSchema).default([]),
  feats: z.array(FeatSchema).default([]),
  items: z.array(ItemSchema).default([]),
  spells: z.array(SpellSchema).default([]),
});
export type ContentPackInput = z.input<typeof ContentPackSchema>;
export type ContentPack = z.infer<typeof ContentPackSchema>;

export type Content = {
  [Kind in keyof ContentPack]: ReadonlyMap<string, ContentPack[Kind][number]>;
};

/** The manual is long and never changes, so each pack is read only once. */
const parsedPacks = new WeakMap<ContentPackInput, ContentPack>();

function parsePack(pack: ContentPackInput): ContentPack {
  const known = parsedPacks.get(pack);
  if (known) return known;
  const parsed = ContentPackSchema.parse(pack);
  parsedPacks.set(pack, parsed);
  return parsed;
}

/** Merges packs in order; a later definition replaces an earlier one with the same id. */
export function createContent(...packs: ContentPackInput[]): Content {
  const parsed = packs.map(parsePack);
  const index = <Kind extends keyof ContentPack>(kind: Kind) =>
    new Map(
      parsed.flatMap((pack) =>
        (pack[kind] as ContentPack[Kind][number][]).map((entry) => [entry.id, entry] as const),
      ),
    );
  return {
    species: index("species"),
    classes: index("classes"),
    subclasses: index("subclasses"),
    backgrounds: index("backgrounds"),
    feats: index("feats"),
    items: index("items"),
    spells: index("spells"),
  };
}

