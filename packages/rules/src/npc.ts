import { z } from "zod";
import { AbilityScoresSchema, conditionsOf, InventoryEntrySchema, vitalsShape } from "./character";
import { FormulaSchema, IdSchema, ImageFileSchema, lookShape } from "./content";
import {
  defensesOf,
  deriveShared,
  fixed,
  fixedParts,
  modifiersOf,
  passiveScore,
  proficiencyBonusAt,
  resolveAbilities,
  sensesOf,
  type Sheet,
  speedOf,
} from "./derive";
import { conditionEffects, expandConditions, resolveEffect } from "./effects";
import {
  type Ability,
  AbilitySchema,
  ConditionSchema,
  DamageTypeSchema,
  type FlatPart,
  SKILL_ABILITY,
  SizeSchema,
  type Skill,
  SkillSchema,
} from "./types";

const DamageSchema = z.strictObject({ formula: FormulaSchema, type: DamageTypeSchema });

export const NpcActionSchema = z.strictObject({
  id: IdSchema,
  name: z.string().min(1).max(120),
  description: z.string().max(10_000).default(""),
  kind: z.enum(["action", "bonus-action", "reaction", "legendary"]).default("action"),
  cost: z.int().min(1).max(5).optional().describe("Uses that a legendary action spends; 1 if missing"),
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

export const NpcSchema = z.strictObject({
  id: IdSchema,
  name: z.string().min(1).max(120),
  size: SizeSchema.default("medium"),
  creatureType: z.string().max(120).default(""),
  alignment: z.string().max(120).default(""),
  challengeRating: z.number().min(0).max(30).default(0),
  portrait: ImageFileSchema.optional(),
  ...lookShape,
  /** What players may read. */
  description: z.string().max(50_000).default(""),
  /** Only the GM sees these. */
  backstory: z.string().max(50_000).default(""),
  gmNotes: z.string().max(50_000).default(""),
  folder: z.string().trim().min(1).max(60).optional(),

  ac: z.int().min(0).max(40),
  maxHp: z.int().min(1),
  speed: z.int().min(0).default(30),
  /** Other ways to move, such as "volar 60 pies". */
  movement: z.string().max(200).default(""),
  darkvision: z.int().min(0).default(0),
  /** Senses other than darkvision. */
  senses: z.string().max(500).default(""),
  languages: z.string().max(500).default(""),
  abilities: AbilityScoresSchema.prefault({}),
  /** Total bonuses, as printed in the stat block. Missing ones use the ability modifier. */
  saves: z.partialRecord(AbilitySchema, z.int()).default({}),
  skills: z.partialRecord(SkillSchema, z.int()).default({}),
  initiative: z.int().optional(),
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
  inventory: z.array(InventoryEntrySchema).default([]),
  legendary: z
    .strictObject({
      uses: z.int().min(0).max(10).default(3),
      lairUses: z.int().min(0).max(10).optional(),
      resistances: z.int().min(0).max(10).default(0),
      lairResistances: z.int().min(0).max(10).optional(),
    })
    .optional()
    .describe("Uses of legendary actions and resistances; if missing, its traits tell them"),
  /** In its lair, a legendary creature has more uses. */
  inLair: z.boolean().optional(),
  legendarySpent: z.int().min(0).optional(),
  resistancesSpent: z.int().min(0).optional(),
  ...vitalsShape,
});
export type Npc = z.infer<typeof NpcSchema>;
export type NpcInput = z.input<typeof NpcSchema>;

/** Every creature that comes with the program has a model, whose id comes from its own. */
export function withModel<T extends { id: string }>(creature: T): T & { model: string } {
  return { ...creature, model: `creature-${creature.id}` };
}

export interface Legendary {
  uses: number;
  spent: number;
  resistances: number;
  resistancesSpent: number;
}

/** The legendary actions and resistances of a creature, or nothing when it has neither. */
export function legendaryOf(
  npc: Pick<
    Npc,
    "legendary" | "traits" | "actions" | "inLair" | "legendarySpent" | "resistancesSpent"
  >,
): Legendary | undefined {
  const { uses, lairUses, resistances, lairResistances } = npc.legendary ?? printedLegendary(npc);
  const legendary = {
    uses: npc.inLair ? (lairUses ?? uses) : uses,
    spent: npc.legendarySpent ?? 0,
    resistances: npc.inLair ? (lairResistances ?? resistances) : resistances,
    resistancesSpent: npc.resistancesSpent ?? 0,
  };
  return legendary.uses || legendary.resistances ? legendary : undefined;
}

/** Stat blocks say it in words: "Usos ...: 3 (4 en la guarida)" and "(3/día o 4/día ...)". */
function printedLegendary({
  traits,
  actions,
}: Pick<Npc, "traits" | "actions">): NonNullable<Npc["legendary"]> {
  let uses = actions.some(({ kind }) => kind === "legendary") ? 3 : 0;
  let resistances = 0;
  let lairUses: number | undefined;
  let lairResistances: number | undefined;
  for (const { name, description } of traits) {
    const printed = /^Usos de acciones legendarias: (\d+)(?: \((\d+) en la guarida\))?/.exec(
      description,
    );
    if (printed) [uses, lairUses] = [Number(printed[1]), numberOr(printed[2])];
    const daily = /^Resistencia legendaria \((\d+)\/día(?: o (\d+)\/día en la guarida)?\)/.exec(name);
    if (daily) [resistances, lairResistances] = [Number(daily[1]), numberOr(daily[2])];
  }
  return { uses, lairUses, resistances, lairResistances };
}

const numberOr = (text: string | undefined) => (text === undefined ? undefined : Number(text));

export interface NpcSheet extends Sheet {
  challengeRating: number;
  actions: NpcAction[];
  traits: Npc["traits"];
  legendary?: Legendary;
}

export function deriveNpc(npc: Npc): NpcSheet {
  const rawEffects = npc.activeEffects.flatMap(({ name, effects }) =>
    effects.map((effect) => ({ effect, name })),
  );
  const abilities = resolveAbilities(
    npc.abilities,
    rawEffects.map(({ effect }) => effect),
  );
  const level = Math.max(1, Math.ceil(npc.challengeRating));
  const proficiencyBonus = proficiencyBonusAt(level);
  const context = {
    modifiers: modifiersOf(abilities),
    proficiencyBonus,
    level,
    classLevel: level,
  };
  const facts: Sheet["facts"] = { armor: "none", shield: false };
  const conditions = conditionsOf(npc);
  const effects = [
    ...rawEffects.map(({ effect, name }) =>
      resolveEffect(effect, { kind: "custom", name }, context),
    ),
    ...conditionEffects(conditions, npc.exhaustion),
  ];

  const shared = deriveShared({
    abilities,
    proficiencyBonus,
    effects,
    facts,
    conditions,
    saveProficiencies: new Set(),
    skillTraining: {},
  });

  // The stat block prints totals, so the part beyond the ability modifier is shown apart.
  const beyond = (total: number, ability: Ability): FlatPart[] => {
    const value = total - abilities[ability].modifier;
    return value === 0 ? [] : [{ source: { kind: "situation", id: "statblock" }, value }];
  };
  for (const [ability, total] of entriesOf<Ability, number>(npc.saves)) {
    shared.saves[ability].parts.push(...beyond(total, ability));
  }
  for (const [skill, total] of entriesOf<Skill, number>(npc.skills)) {
    const extra = beyond(total, SKILL_ABILITY[skill]);
    shared.skills[skill].parts.push(...extra);
  }
  const passive = passiveScore(shared.skills.perception);
  if (npc.initiative !== undefined) shared.initiative.parts.push(...beyond(npc.initiative, "dex"));

  const base = (value: number): FlatPart => ({ source: { kind: "base" }, value });
  const rawMaxHp = fixed([base(npc.maxHp), ...fixedParts(effects, "max-hp", facts)]);
  const maxHp = { ...rawMaxHp, total: Math.max(1, rawMaxHp.total) };
  const speed = speedOf(
    [base(npc.speed), ...fixedParts(effects, "speed", facts)],
    conditions,
  );

  const legendary = legendaryOf(npc);
  return {
    id: npc.id,
    name: npc.name,
    size: npc.size,
    level,
    proficiencyBonus,
    abilities,
    ...shared,
    ac: fixed([base(npc.ac), ...fixedParts(effects, "ac", facts)]),
    maxHp,
    currentHp: Math.max(0, maxHp.total - npc.damageTaken),
    temporaryHp: npc.temporaryHp,
    speed: speed.total,
    speedParts: speed.parts,
    passivePerception: passive.total,
    passiveParts: passive.parts,
    ...sensesOf(npc, npc.darkvision),
    conditions: expandConditions(conditions),
    defenses: defensesOf(effects, npc),
    effects,
    facts,
    challengeRating: npc.challengeRating,
    actions: npc.actions,
    traits: npc.traits,
    ...(legendary ? { legendary } : {}),
  };
}

function entriesOf<Key extends string, Value>(record: Partial<Record<Key, Value>>) {
  return Object.entries(record) as [Key, Value][];
}

