import { z } from "zod";
import { conditionsOf, CreatureRefSchema, InventoryEntrySchema, vitalsShape } from "./character";
import { castingOf } from "./casting";
import { type NpcAction, type NpcCasting, NpcCastingSchema, statBlockShape } from "./creature";
import { type Content, FormulaSchema, IdSchema } from "./content";
import {
  type CharacterSheet,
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
  type Spellcasting,
  spellcastingFor,
  speedOf,
} from "./derive";
import { conditionEffects, expandConditions, resolveEffect } from "./effects";
import {
  type Ability,
  AbilitySchema,
  type FlatPart,
  SKILL_ABILITY,
  type Skill,
  SkillSchema,
} from "./types";

/** The "class" that the spells of a creature belong to. */
const CREATURE_CASTING = "creature";

export const NpcSchema = z.strictObject({
  id: IdSchema,
  ...statBlockShape,
  alignment: z.string().max(120).default(""),
  /** What players may read. */
  description: z.string().max(50_000).default(""),
  /** Only the GM sees these. */
  backstory: z.string().max(50_000).default(""),
  gmNotes: z.string().max(50_000).default(""),
  folder: z.string().trim().min(1).max(60).optional(),

  maxHp: z.int().min(1),
  hitDice: FormulaSchema.optional().describe("If missing, from its size and its constitution"),
  languages: z.string().max(500).default(""),
  initiative: z.int().optional(),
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
  rechargeSpent: z
    .array(IdSchema)
    .optional()
    .describe("Actions that wait for a d6 at the start of its turn"),
  spellcasting: NpcCastingSchema.optional().describe("If missing, its actions and traits tell it"),
  spellUses: z.record(IdSchema, z.int().min(0)).optional().describe("Uses that it spent today"),
  spellSlotsSpent: z.array(z.int().min(0)).max(9).optional(),
  master: IdSchema.optional().describe(
    "The character that it obeys, such as whoever summoned it. Its player controls it too",
  ),
  keptBy: CreatureRefSchema.optional().describe(
    "It leaves when that creature loses its concentration",
  ),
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

export interface NpcSheet extends Sheet, Pick<CharacterSheet, "spells" | "spellcasting" | "spellSlots"> {
  challengeRating: number;
  actions: NpcAction[];
  traits: Npc["traits"];
  legendary?: Legendary;
}

/** Without the content of the table, nobody knows its spells. */
export function deriveNpc(npc: Npc, content?: Pick<Content, "spells">): NpcSheet {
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

  const casting = content && castingOf(npc, content.spells);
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
    spellSlots: casting?.slots ?? [],
    spells: (casting?.spells ?? []).flatMap(({ spellId, uses, slotLevel }) => {
      const spell = content?.spells.get(spellId);
      if (!spell) return [];
      const left = uses === undefined ? {} : { left: Math.max(0, uses - (npc.spellUses?.[spellId] ?? 0)) };
      return [
        {
          ...{ spell, prepared: true, classId: CREATURE_CASTING },
          ...(slotLevel === undefined ? {} : { slotLevel }),
          ...(uses === undefined ? {} : { uses, ...left }),
        },
      ];
    }),
    spellcasting: casting ? [printedCasting(casting, { abilities, proficiencyBonus, effects, facts })] : [],
    ...(legendary ? { legendary } : {}),
  };
}

/** The stat block prints totals, so whatever its ability does not explain is shown apart. */
function printedCasting(
  { ability, saveDc, attack }: NpcCasting,
  { abilities, proficiencyBonus, effects, facts }: Pick<Sheet, "abilities" | "proficiencyBonus" | "effects" | "facts">,
): Spellcasting {
  const casting = spellcastingFor(CREATURE_CASTING, ability, abilities, proficiencyBonus, effects, facts);
  const usual = abilities[ability].modifier + proficiencyBonus;
  const beyond = (printed: number | undefined, expected: number): FlatPart[] =>
    printed === undefined || printed === expected
      ? []
      : [{ source: { kind: "situation", id: "statblock" }, value: printed - expected }];
  return {
    ...casting,
    saveDc: fixed([...casting.saveDc.parts, ...beyond(saveDc, 8 + usual)]),
    attack: { ...casting.attack, parts: [...casting.attack.parts, ...beyond(attack, usual)] },
  };
}

function entriesOf<Key extends string, Value>(record: Partial<Record<Key, Value>>) {
  return Object.entries(record) as [Key, Value][];
}

