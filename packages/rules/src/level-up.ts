import { type Character, totalLevel } from "./character";
import type { CharacterClass, Content, Feat, Feature, Spell, Subclass } from "./content";
import { deriveCharacter, proficiencyBonusAt } from "./derive";
import { ABILITIES, type Ability, type Skill, SKILLS } from "./types";

export const HIGHEST_LEVEL = 20;
const SUBCLASS_LEVEL = 3;
const EPIC_LEVEL = 19;

// What the texts of the classes say in words, so that a page can guide each choice.
const BOOST_LEVELS = [4, 8, 12, 16];
const EXTRA_BOOSTS: Record<string, readonly number[]> = { fighter: [6, 14], rogue: [10] };
const EXPERTISE: Record<string, Record<number, number>> = {
  bard: { 2: 2, 9: 2 },
  ranger: { 2: 1, 9: 2 },
  rogue: { 1: 2, 6: 2 },
  wizard: { 2: 1 },
};
const SCHOLAR: readonly Skill[] = [
  "arcana",
  "history",
  "investigation",
  "medicine",
  "nature",
  "religion",
];
const FIGHTING_STYLES: Record<string, number> = { fighter: 1, paladin: 2, ranger: 2 };
const METAMAGIC = { from: "sorcerer", levels: [2, 10, 17], each: 2 } as const;
/** Skills of the list of the class for whoever takes it after another one. */
const MULTICLASS_SKILLS: Record<string, number> = { bard: 1, ranger: 1, rogue: 1 };
const ARCANUM: Record<number, number> = { 11: 6, 13: 7, 15: 8, 17: 9 };
const MAGICAL_SECRETS = { level: 10, lists: ["bard", "cleric", "druid", "wizard"] } as const;

export interface SpellLimits {
  /** Classes whose lists it can choose from. */
  lists: readonly string[];
  /** The highest level of the spells that it can cast. */
  maxLevel: number;
  /** Missing when the class does not say. */
  cantrips?: number;
  prepared?: number;
  /** It writes down more spells than it prepares. */
  hasBook: boolean;
}

export interface SkillChoice {
  count: number;
  from: readonly Skill[];
}

/** Everything that a character gains and has to choose with its next level. */
export interface LevelPlan {
  classId: string;
  definition: CharacterClass;
  /** The new level in the class, and in all. */
  level: number;
  total: number;
  hitDie: number;
  /** What it gains without rolling the hit die, before its constitution. */
  averageDie: number;
  features: Feature[];
  /** Numbers of the class table that change. */
  table: { name: string; from: string; to: string }[];
  proficiency: { from: number; to: number };
  /** Empty when there is nothing to choose now. */
  subclasses: Subclass[];
  boost?: "general" | "epic-boon";
  skills?: SkillChoice;
  /** It counts those of `skills`, which only qualify once chosen. */
  expertise?: SkillChoice;
  masteries: number;
  /** Fighting styles, invocations and metamagic. */
  options: { category: Feat["category"]; count: number }[];
  /** Missing for a class without spells. */
  spells?: SpellLimits & { newCantrips: number; newSpells: number; arcanum?: number };
}

const at = (definition: CharacterClass, id: string, level: number): number | undefined => {
  const value = definition.progression.find((column) => column.id === id)?.values[level - 1];
  const number = Number(value);
  return value === undefined || Number.isNaN(number) ? undefined : number;
};

/** What a class lets a character of that level cast, or nothing if it casts no spells. */
export function spellLimits(definition: CharacterClass, level: number): SpellLimits | undefined {
  const { id, spellcasting } = definition;
  if (!spellcasting) return undefined;
  const { progression } = spellcasting;
  const casterLevel = progression === "half" ? Math.ceil(level / 2) : level;
  const cantrips = at(definition, "cantrips", level);
  const prepared = at(definition, "prepared-spells", level);
  return {
    lists: id === "bard" && level >= MAGICAL_SECRETS.level ? MAGICAL_SECRETS.lists : [id],
    maxLevel: Math.min(progression === "pact" ? 5 : 9, Math.ceil(casterLevel / 2)),
    ...(cantrips === undefined ? {} : { cantrips }),
    ...(prepared === undefined ? {} : { prepared }),
    hasBook: id === "wizard",
  };
}

/** The spells that a character knows through a class, or that could belong to it. */
export function spellsOfClass(character: Character, content: Content, classId: string): Spell[] {
  return character.spells.flatMap((entry) => {
    const spell = content.spells.get(entry.spellId);
    if (!spell) return [];
    // Without a class of its own, it belongs to the first one that has it in its list.
    const owner =
      entry.classId ??
      [...character.classes.map((one) => one.classId), classId].find((id) =>
        spell.classes.includes(id),
      );
    return owner === classId ? [spell] : [];
  });
}

/** Skills that a character is trained in, counting those of its background. */
export function trainingOf(character: Character, content: Content): Character["skills"] {
  const background = character.background
    ? content.backgrounds.get(character.background)
    : undefined;
  const given = Object.fromEntries((background?.skills ?? []).map((skill) => [skill, "proficient"]));
  return { ...given, ...character.skills } as Character["skills"];
}

/** Nothing for a class that does not exist or that cannot go any higher. */
export function planLevel(
  character: Character,
  content: Content,
  classId: string,
  chosenSubclass?: string,
): LevelPlan | undefined {
  const definition = content.classes.get(classId);
  const entry = character.classes.find((one) => one.classId === classId);
  const before = totalLevel(character);
  if (!definition || before >= HIGHEST_LEVEL) return undefined;
  const level = (entry?.level ?? 0) + 1;
  const total = before + 1;

  const own = [...content.subclasses.values()].filter((subclass) => subclass.classId === classId);
  const needsSubclass = level >= SUBCLASS_LEVEL && !entry?.subclassId;
  const subclassId = entry?.subclassId ?? (needsSubclass ? chosenSubclass : undefined);
  const subclass = subclassId === undefined ? undefined : content.subclasses.get(subclassId);
  // A subclass that comes late brings everything that it should have given before.
  const isNew = (feature: Feature) =>
    feature.level === level || (needsSubclass && feature.level < level);

  const boost =
    level === EPIC_LEVEL
      ? "epic-boon"
      : BOOST_LEVELS.includes(level) || EXTRA_BOOSTS[classId]?.includes(level)
        ? "general"
        : undefined;

  const training = trainingOf(character, content);
  const free = (from: readonly Skill[]) => from.filter((skill) => training[skill] === undefined);
  const skills = skillsFor(definition, level, before === 0, subclassId, free);
  // What it learns with this very level can be mastered at once.
  const trained = SKILLS.filter(
    (skill) => training[skill] === "proficient" || skills?.from.includes(skill),
  );
  const expertise = EXPERTISE[classId]?.[level];

  const known = character.feats.flatMap((id) => content.feats.get(id) ?? []);
  const count = (category: Feat["category"]) =>
    known.filter((feat) => feat.category === category).length;
  const missing = (category: Feat["category"], target: number) => ({
    category,
    count: Math.max(0, target - count(category)),
  });
  const metamagic =
    classId === METAMAGIC.from
      ? METAMAGIC.levels.filter((from) => from <= level).length * METAMAGIC.each
      : 0;
  const style = FIGHTING_STYLES[classId] === level || (subclassId === "champion" && level === 7);
  const options = [
    { category: "fighting-style" as const, count: style ? 1 : 0 },
    missing("invocation", at(definition, "invocations", level) ?? 0),
    missing("metamagic", metamagic),
  ].filter((option) => option.count > 0);

  const masteriesOfOthers = character.classes.reduce((sum, other) => {
    const known = other.classId === classId ? undefined : content.classes.get(other.classId);
    return sum + ((known && at(known, "weapon-mastery", other.level)) ?? 0);
  }, 0);
  const spells = spellsFor(character, content, definition, level, subclassId);
  return {
    classId,
    definition,
    level,
    total,
    hitDie: definition.hitDie,
    averageDie: before === 0 ? definition.hitDie : definition.hitDie / 2 + 1,
    features: [
      ...definition.features.filter((feature) => feature.level === level),
      ...(subclass?.features ?? []).filter(isNew),
    ],
    table: definition.progression.flatMap(({ name, values }) => {
      const [from, to] = [level === 1 ? "—" : (values[level - 2] ?? "—"), values[level - 1] ?? "—"];
      return from === to ? [] : [{ name, from, to }];
    }),
    proficiency: { from: proficiencyBonusAt(before), to: proficiencyBonusAt(total) },
    subclasses: needsSubclass ? own : [],
    ...(boost ? { boost } : {}),
    ...(skills ? { skills } : {}),
    ...(expertise
      ? {
          expertise: {
            count: expertise,
            from: classId === "wizard" ? trained.filter((skill) => SCHOLAR.includes(skill)) : trained,
          },
        }
      : {}),
    masteries: Math.max(
      0,
      (at(definition, "weapon-mastery", level) ?? 0) +
        masteriesOfOthers -
        character.weaponMasteries.length,
    ),
    options,
    ...(spells ? { spells } : {}),
  };
}

function skillsFor(
  { id, skillChoices }: CharacterClass,
  level: number,
  isFirstClass: boolean,
  subclassId: string | undefined,
  free: (from: readonly Skill[]) => Skill[],
): SkillChoice | undefined {
  if (level === 1) {
    const count = isFirstClass ? skillChoices.count : (MULTICLASS_SKILLS[id] ?? 0);
    return count > 0 ? { count, from: free(skillChoices.from) } : undefined;
  }
  if (id === "barbarian" && level === 3) return { count: 1, from: free(skillChoices.from) };
  if (subclassId === "lore" && level === 3) return { count: 3, from: free(SKILLS) };
  return undefined;
}

function spellsFor(
  character: Character,
  content: Content,
  definition: CharacterClass,
  level: number,
  subclassId: string | undefined,
): LevelPlan["spells"] {
  const limits = spellLimits(definition, level);
  if (!limits) return undefined;
  const known = spellsOfClass(character, content, definition.id);
  const cantrips = known.filter((spell) => spell.level === 0).length;
  // The arcana of a warlock are apart from the spells that it prepares.
  const leveled = known.filter((spell) => spell.level > 0 && spell.level <= limits.maxLevel).length;
  const arcanum = definition.id === "warlock" ? ARCANUM[level] : undefined;
  const isEvoker = subclassId === "evoker";
  const written =
    level === 1 ? 6 : 2 + (!isEvoker || level < 3 ? 0 : level === 3 ? 2 : level % 2 && level < 18 ? 1 : 0);
  return {
    ...limits,
    newCantrips: Math.max(0, (limits.cantrips ?? 0) - cantrips),
    newSpells: limits.hasBook ? written : Math.max(0, (limits.prepared ?? 0) - leveled),
    ...(arcanum === undefined ? {} : { arcanum }),
  };
}

export interface LevelChoices {
  /** The face of the hit die; without it, the average. */
  hitDie?: number | undefined;
  subclassId?: string | undefined;
  /** How much each score goes up. */
  abilities?: Partial<Record<Ability, number>>;
  /** Feats, fighting styles, invocations and metamagic. */
  feats?: readonly string[];
  skills?: readonly Skill[];
  expertise?: readonly Skill[];
  masteries?: readonly string[];
  spells?: readonly { spellId: string; prepared: boolean }[];
}

/** The fields of the character that change with its new level. */
export function applyLevel(
  character: Character,
  content: Content,
  { classId, level, table, averageDie, boost }: LevelPlan,
  choices: LevelChoices,
): Partial<Character> {
  const { subclassId, abilities = {}, hitDie } = choices;
  const isNew = !character.classes.some((one) => one.classId === classId);
  const next = (entry: Partial<Character["classes"][number]>) => ({
    ...entry,
    classId,
    level,
    ...(subclassId ? { subclassId } : {}),
  });
  const highest = boost === "epic-boon" ? 30 : 20;
  const training = trainingOf(character, content);
  const skills = { ...character.skills };
  for (const skill of choices.skills ?? []) skills[skill] ??= "proficient";
  for (const skill of choices.expertise ?? []) {
    if (training[skill] ?? skills[skill]) skills[skill] = "expertise";
  }
  const joined = (before: readonly string[], more: readonly string[] = []) => [
    ...new Set([...before, ...more]),
  ];
  const known = new Set(character.spells.map(({ spellId }) => spellId));
  const learned = (choices.spells ?? []).filter(({ spellId }) => !known.has(spellId));

  const patch: Partial<Character> = {
    classes: isNew
      ? [...character.classes, next({})]
      : character.classes.map((one) => (one.classId === classId ? next(one) : one)),
    abilities: Object.fromEntries(
      ABILITIES.map((ability) => {
        const score = character.abilities[ability];
        // Something else may have raised it above what a feat can reach.
        return [ability, Math.max(score, Math.min(highest, score + (abilities[ability] ?? 0)))];
      }),
    ) as Character["abilities"],
    skills,
    feats: joined(character.feats, choices.feats),
    weaponMasteries: joined(character.weaponMasteries, choices.masteries),
    spells: [
      ...character.spells,
      ...learned.map(({ spellId, prepared }) => ({ spellId, prepared, classId })),
    ],
    // A counter with the name of a column of the class follows it.
    resources: character.resources.map((resource) => {
      const max = Number(table.find(({ name }) => name === resource.name)?.to);
      return max > resource.max ? { ...resource, max } : resource;
    }),
  };

  // The sheet counts the average of each level; a rolled die needs the total written down.
  if (character.maxHpOverride === undefined && hitDie === undefined) return patch;
  const { maxHpOverride: _, ...plain } = character;
  const totalOf = (one: Character) => deriveCharacter(one, content).maxHp.total;
  const [before, after] = [totalOf(plain), totalOf({ ...plain, ...patch })];
  const start = character.maxHpOverride ?? (isNew && !character.classes.length ? 0 : before);
  const gained = after - (start === 0 ? 0 : before) - averageDie + (hitDie ?? averageDie);
  return { ...patch, maxHpOverride: start + Math.max(1, gained) };
}
