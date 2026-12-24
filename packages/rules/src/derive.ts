import { type Character, conditionsOf, type InventoryEntry, totalLevel } from "./character";
import type { Form } from "./creature";
import type {
  Armor,
  ArmorTraining,
  Content,
  Effect,
  Feature,
  Item,
  LightRadius,
  Spell,
  Weapon,
} from "./content";
import { hiddenMark } from "./details";
import { bestSenses, type Senses, sensesIn } from "./senses";
import { brighterOf } from "./vision";
import { sumOf } from "./dice";
import {
  type BonusContext,
  conditionEffects,
  expandConditions,
  FAILS_PHYSICAL_SAVES,
  type FilterFacts,
  filterMatches,
  isFeatureActive,
  type ResolvedEffect,
  resolveBonus,
  resolveEffect,
  SPEED_ZERO,
} from "./effects";
import {
  ABILITIES,
  type Ability,
  type Condition,
  type DamageType,
  type DicePart,
  type FlatPart,
  SKILL_ABILITY,
  SKILLS,
  type Size,
  type Skill,
  type Source,
} from "./types";

/** Everything needed to roll a d20 test, with the origin of each number. */
export interface D20Stat {
  parts: FlatPart[];
  dice: DicePart[];
  advantage: Source[];
  disadvantage: Source[];
  rerollOnes: boolean;
  minimumDie?: number;
  /** Conditions that make the test fail without rolling. */
  automaticFailure: Source[];
}

export interface FixedStat {
  total: number;
  parts: FlatPart[];
}

export interface Spellcasting {
  classId: string;
  ability: Ability;
  saveDc: FixedStat;
  attack: D20Stat;
}

export interface EquippedWeapon {
  entryId: string;
  item: Item;
  weapon: Weapon;
  trained: boolean;
  hasMastery: boolean;
}

/** The numbers that rolls need, shared by characters and NPCs. */
export interface Sheet {
  id: string;
  name: string;
  size: Size;
  level: number;
  proficiencyBonus: number;
  abilities: Record<Ability, { score: number; modifier: number }>;
  checks: Record<Ability, D20Stat>;
  saves: Record<Ability, D20Stat>;
  skills: Record<Skill, D20Stat>;
  deathSave: D20Stat;
  initiative: D20Stat;
  ac: FixedStat;
  maxHp: FixedStat;
  currentHp: number;
  temporaryHp: number;
  speed: number;
  /** What the speed is made of. It adds up to `speed`. */
  speedParts: FlatPart[];
  passivePerception: number;
  passiveParts: FlatPart[];
  darkvision: number;
  /** The other ones, in feet. */
  senses: Omit<Senses, "darkvision">;
  /** The brightest light among what it has equipped. */
  light?: LightRadius;
  conditions: Condition[];
  defenses: { resistances: DamageType[]; immunities: DamageType[]; vulnerabilities: DamageType[] };
  effects: ResolvedEffect[];
  facts: Pick<FilterFacts, "armor" | "shield">;
}

export interface KnownSpell {
  spell: Spell;
  classId?: string;
  prepared: boolean;
  /** Only for creatures: the version that they always cast. */
  slotLevel?: number;
  /** Only for creatures: times a day, and those that are left today. */
  uses?: number;
  left?: number;
}

export interface CharacterSheet extends Sheet {
  features: Feature[];
  weapons: EquippedWeapon[];
  martialArtsDie?: string;
  spellcasting: Spellcasting[];
  spells: KnownSpell[];
  /** Maximum slots by spell level, starting at level 1. */
  spellSlots: number[];
  pactMagic?: { slots: number; level: number };
  carriedWeight: number;
  carryingCapacity: number;
  attunedItems: number;
  /** What it has turned into: it attacks with the actions of that creature. */
  form?: Pick<Form, "kind" | "name" | "movement" | "actions" | "traits">;
  /** References to content that no longer exists, as `kind:id`. */
  missingContent: string[];
}

/** Those of its body, and those that something gives it for a while. */
export function sensesOf(
  { senses, activeEffects }: { senses?: string | undefined; activeEffects: Character["activeEffects"] },
  darkvision = 0,
): Pick<Sheet, "darkvision" | "senses"> {
  const { darkvision: best = 0, ...others } = bestSenses(
    { darkvision },
    ...[senses, ...activeEffects.map((effect) => effect.senses)].map((text = "") => sensesIn(text)),
  );
  return { darkvision: best, senses: others };
}

export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function proficiencyBonusAt(level: number): number {
  return 2 + Math.floor((Math.max(level, 1) - 1) / 4);
}

export interface DeriveOptions {
  /** Toggled features to treat as active, besides those already on. */
  activate?: readonly string[];
}

/** The numbers of a character with its own body. */
export function deriveOwnShape(
  character: Character,
  content: Content,
  options: DeriveOptions = {},
): CharacterSheet {
  const missingContent: string[] = [];
  function lookup<T>(kind: string, map: ReadonlyMap<string, T>, id: string | undefined) {
    if (id === undefined) return undefined;
    const found = map.get(id);
    if (!found) missingContent.push(`${kind}:${id}`);
    return found;
  }

  const species = lookup("species", content.species, character.species);
  const background = lookup("background", content.backgrounds, character.background);
  const classes = character.classes.flatMap((entry) => {
    const definition = lookup("class", content.classes, entry.classId);
    const subclass = lookup("subclass", content.subclasses, entry.subclassId);
    return definition ? [{ ...entry, definition, subclass }] : [];
  });
  const featIds = new Set([...(background?.feat ? [background.feat] : []), ...character.feats]);
  const feats = [...featIds].flatMap((id) => lookup("feat", content.feats, id) ?? []);
  const inventory = character.inventory.flatMap((entry) => {
    const item = lookup("item", content.items, entry.itemId);
    return item ? [{ entry, item }] : [];
  });
  const spells = character.spells.flatMap(({ spellId, classId, prepared }) => {
    const spell = lookup("spell", content.spells, spellId);
    return spell ? [{ spell, prepared, ...(classId === undefined ? {} : { classId }) }] : [];
  });

  const level = totalLevel(character);
  const proficiencyBonus = proficiencyBonusAt(level);

  const leveled = [
    ...[...(species?.features ?? []), ...character.features].map((feature) => ({
      feature,
      classLevel: level,
    })),
    ...classes.flatMap(({ definition, subclass, level: classLevel }) =>
      [...definition.features, ...(subclass?.features ?? [])].map((feature) => ({
        feature,
        classLevel,
      })),
    ),
  ].filter(({ feature, classLevel }) => feature.level <= Math.max(classLevel, 1));

  const active = new Set([...character.activeFeatures, ...(options.activate ?? [])]);
  const named = (name: string): Source => ({ kind: "custom", name });
  const raw: { effect: Effect; source: Source; classLevel: number }[] = [
    ...leveled
      .filter(({ feature }) => isFeatureActive(feature, active))
      .flatMap(({ feature, classLevel }) =>
        feature.effects.map((effect) => ({ effect, source: named(feature.name), classLevel })),
      ),
    ...[
      ...feats,
      ...character.activeEffects,
    ].flatMap(({ name, effects }) =>
      effects.map((effect) => ({ effect, source: named(name), classLevel: level })),
    ),
    ...inventory
      .filter(({ entry, item }) => isItemActive(entry, item))
      .flatMap(({ item }) =>
        item.effects.map((effect) => ({
          effect,
          source: { ...named(item.name), ...hiddenMark(item) },
          classLevel: level,
        })),
      ),
  ];

  const abilities = resolveAbilities(
    character.abilities,
    raw.map(({ effect }) => effect),
  );
  const contextFor = (classLevel: number): BonusContext => ({
    modifiers: modifiersOf(abilities),
    proficiencyBonus,
    level,
    classLevel,
  });

  // Training: the first class gives everything, later ones only their multiclass entries.
  const armorTraining = new Set<ArmorTraining>(character.extraArmor);
  const weaponTraining = new Set<string>(character.extraWeapons);
  classes.forEach(({ definition }, index) => {
    const armor = index === 0 ? definition.armor : definition.multiclassArmor;
    const weapons = index === 0 ? definition.weapons : definition.multiclassWeapons;
    for (const training of armor) armorTraining.add(training);
    for (const training of weapons) weaponTraining.add(training);
  });

  const worn = inventory.filter(({ entry, item }) => entry.equipped && item.armor);
  const body = worn.find(({ item }) => item.armor?.category !== "shield")?.item;
  const shield = worn.find(({ item }) => item.armor?.category === "shield")?.item;
  const bodyCategory = body?.armor?.category;
  const facts: Sheet["facts"] = {
    armor: bodyCategory && bodyCategory !== "shield" ? bodyCategory : "none",
    shield: shield !== undefined,
  };
  const untrained =
    (bodyCategory !== undefined && !armorTraining.has(bodyCategory)) ||
    (shield !== undefined && !armorTraining.has("shield"));

  const conditions = conditionsOf(character);
  const effects = [
    ...raw.map(({ effect, source, classLevel }) =>
      resolveEffect(effect, source, contextFor(classLevel)),
    ),
    ...conditionEffects(conditions, character.exhaustion),
    ...(untrained ? untrainedArmorEffects() : []),
    ...(body?.armor?.stealthDisadvantage ? [noisyArmorEffect()] : []),
  ];

  const saveProficiencies = new Set<Ability>([
    ...(classes[0]?.definition.saves ?? []),
    ...character.extraSaves,
  ]);
  const skillTraining: Character["skills"] = { ...character.skills };
  for (const skill of background?.skills ?? []) skillTraining[skill] ??= "proficient";

  const shared = deriveShared({
    abilities,
    proficiencyBonus,
    effects,
    facts,
    conditions,
    saveProficiencies,
    skillTraining,
  });

  const unarmored = leveled.flatMap(({ feature }) => feature.unarmoredDefense ?? []);
  const ac = armorClass({
    modifiers: modifiersOf(abilities),
    body,
    shield: armorTraining.has("shield") ? shield : undefined,
    wearsShield: shield !== undefined,
    unarmored,
    bonuses: fixedParts(effects, "ac", facts),
  });

  const con = abilities.con.modifier;
  const rawMaxHp = character.maxHpOverride
    ? fixed([{ source: { kind: "base" }, value: character.maxHpOverride }])
    : maximumHp(classes, con, fixedParts(effects, "max-hp", facts));

  const maxHp = { ...rawMaxHp, total: Math.max(1, rawMaxHp.total) };

  const tooWeak = (body?.armor?.strength ?? 0) > abilities.str.score;
  const speed = speedOf(
    [
      { source: { kind: "base" }, value: species?.speed ?? 30 },
      ...fixedParts(effects, "speed", facts),
      ...(tooWeak
        ? [{ source: { kind: "situation", id: "heavy-armor" } as const, value: -10 }]
        : []),
    ],
    conditions,
  );

  const light = brighterOf(
    ...inventory.map(({ entry, item }) => (isItemActive(entry, item) ? item.light : undefined)),
  );

  const martialArts = leveled.find(({ feature }) => feature.martialArtsDie);
  const martialArtsDie =
    martialArts?.feature.martialArtsDie && facts.armor === "none" && !facts.shield
      ? resolveBonus(martialArts.feature.martialArtsDie, contextFor(martialArts.classLevel))
      : undefined;

  const pact = classes.find(
    ({ definition }) => definition.spellcasting?.progression === "pact",
  );

  return {
    id: character.id,
    name: character.name,
    size: character.size ?? species?.size[0] ?? "medium",
    level,
    proficiencyBonus,
    abilities,
    ...shared,
    ac,
    maxHp,
    currentHp: Math.max(0, maxHp.total - character.damageTaken),
    temporaryHp: character.temporaryHp,
    speed: speed.total,
    speedParts: speed.parts,
    ...sensesOf(character, species?.darkvision),
    ...(light ? { light } : {}),
    conditions: expandConditions(conditions),
    defenses: defensesOf(effects),
    effects,
    facts,
    features: leveled.map(({ feature }) => feature),
    weapons: inventory.flatMap(({ entry, item }) =>
      entry.equipped && item.weapon
        ? [
            {
              entryId: entry.id,
              item,
              weapon: item.weapon,
              trained: isTrained(item.base ?? item.id, item.weapon, weaponTraining),
              hasMastery: character.weaponMasteries.includes(item.base ?? item.id),
            },
          ]
        : [],
    ),
    ...(martialArtsDie === undefined ? {} : { martialArtsDie }),
    spellcasting: classes.flatMap(({ classId, definition }) =>
      definition.spellcasting
        ? [
            spellcastingFor(
              classId,
              definition.spellcasting.ability,
              abilities,
              proficiencyBonus,
              effects,
              facts,
            ),
          ]
        : [],
    ),
    spells,
    spellSlots: spellSlots(classes),
    ...(pact ? { pactMagic: pactMagic(pact.level) } : {}),
    carriedWeight: sumOf(inventory.map(({ entry, item }) => entry.quantity * item.weight)),
    carryingCapacity: abilities.str.score * 15,
    attunedItems: character.inventory.filter((entry) => entry.attuned).length,
    missingContent,
  };
}

/** The parts always add up to the total, so whatever stops a creature is one more part. */
export function speedOf(parts: FlatPart[], conditions: readonly Condition[]): FixedStat {
  const { total } = fixed(parts);
  const stopping = conditions.find((condition) => SPEED_ZERO.has(condition));
  if (stopping && total > 0) {
    return fixed([...parts, { source: { kind: "condition", id: stopping }, value: -total }]);
  }
  if (total < 0) {
    return fixed([...parts, { source: { kind: "situation", id: "minimum" }, value: -total }]);
  }
  return { total, parts };
}

/** The score of a skill that is used without rolling. */
export function passiveScore({ parts, advantage, disadvantage }: D20Stat): FixedStat {
  const [helping, hindering] = [advantage[0], disadvantage[0]];
  return fixed([
    { source: { kind: "base" }, value: 10 },
    ...parts,
    ...(helping && !hindering ? [{ source: helping, value: 5 }] : []),
    ...(hindering && !helping ? [{ source: hindering, value: -5 }] : []),
  ]);
}

function isItemActive(entry: InventoryEntry, item: Item): boolean {
  return entry.equipped && (!item.attunement || entry.attuned);
}

export function modifiersOf(abilities: Sheet["abilities"]): Record<Ability, number> {
  return mapKeys(ABILITIES, (ability) => abilities[ability].modifier);
}

export function mapKeys<Key extends string, Value>(
  keys: readonly Key[],
  value: (key: Key) => Value,
): Record<Key, Value> {
  return Object.fromEntries(keys.map((key) => [key, value(key)])) as Record<Key, Value>;
}

export function resolveAbilities(
  scores: Record<Ability, number>,
  effects: Effect[],
): Sheet["abilities"] {
  const zero: BonusContext = {
    modifiers: mapKeys(ABILITIES, () => 0),
    proficiencyBonus: 0,
    level: 0,
    classLevel: 0,
  };
  return mapKeys(ABILITIES, (ability) => {
    const relevant = effects.filter(
      (effect) => effect.target === "ability-score" && effect.ability === ability,
    );
    const raised = relevant.reduce((score, effect) => {
      const { flat } = resolveEffect(effect, { kind: "base" }, zero);
      return Math.max(score, Math.min(score + flat, effect.atMost ?? 30));
    }, scores[ability]);
    const lowered = sumOf(
      relevant.map((effect) => Math.min(0, resolveEffect(effect, { kind: "base" }, zero).flat)),
    );
    const floor = Math.max(0, ...relevant.map((effect) => effect.atLeast ?? 0));
    const score = Math.min(30, Math.max(raised + lowered, floor));
    return { score, modifier: abilityModifier(score) };
  });
}

interface SharedInput {
  abilities: Sheet["abilities"];
  proficiencyBonus: number;
  effects: ResolvedEffect[];
  facts: Sheet["facts"];
  conditions: readonly Condition[];
  saveProficiencies: ReadonlySet<Ability>;
  skillTraining: Partial<Record<Skill, "proficient" | "expertise">>;
}

/** The types of damage that a creature takes in another way, its own and those of its effects. */
export function defensesOf(
  effects: readonly ResolvedEffect[],
  own: Partial<Sheet["defenses"]> = {},
): Sheet["defenses"] {
  const from = (target: ResolvedEffect["target"], known: readonly DamageType[] = []) => [
    ...new Set([
      ...known,
      ...effects.flatMap((effect) =>
        effect.target === target && effect.damageType ? [effect.damageType] : [],
      ),
    ]),
  ];
  return {
    resistances: from("resistance", own.resistances),
    immunities: from("immunity", own.immunities),
    vulnerabilities: from("vulnerability", own.vulnerabilities),
  };
}

/** Checks, saves, skills and initiative, which work the same for everyone. */
export function deriveShared(input: SharedInput) {
  const { abilities, proficiencyBonus, effects, facts } = input;
  const abilityPart = (ability: Ability): FlatPart => ({
    source: { kind: "ability", id: ability },
    value: abilities[ability].modifier,
  });
  const proficiency: FlatPart = { source: { kind: "proficiency" }, value: proficiencyBonus };

  const checks = mapKeys(ABILITIES, (ability) =>
    d20Stat([abilityPart(ability)], effects, ["d20", "check"], { ...facts, ability }),
  );

  const failing: Source[] = input.conditions
    .filter((condition) => FAILS_PHYSICAL_SAVES.has(condition))
    .map((id) => ({ kind: "condition", id }));
  const saves = mapKeys(ABILITIES, (ability) => {
    const saveFacts = { ...facts, ability };
    const proficient =
      input.saveProficiencies.has(ability) ||
      effects.some(
        (effect) =>
          effect.target === "save" &&
          effect.grantsProficiency &&
          filterMatches(effect.when, saveFacts),
      );
    const parts = [abilityPart(ability), ...(proficient ? [proficiency] : [])];
    const stat = d20Stat(parts, effects, ["d20", "save"], saveFacts);
    if (ability === "str" || ability === "dex") stat.automaticFailure = failing;
    return stat;
  });

  const skills = mapKeys(SKILLS, (skill) => {
    const ability = SKILL_ABILITY[skill];
    const training = input.skillTraining[skill];
    const parts = [abilityPart(ability)];
    if (training) parts.push(proficiency);
    if (training === "expertise") {
      parts.push({ source: { kind: "expertise" }, value: proficiencyBonus });
    }
    return d20Stat(parts, effects, ["d20", "check", "skill"], {
      ...facts,
      ability,
      skill,
      trained: training !== undefined,
    });
  });

  const initiative = d20Stat([abilityPart("dex")], effects, ["d20", "check", "initiative"], {
    ...facts,
    ability: "dex",
  });
  const deathSave = d20Stat([], effects, ["d20", "save"], facts);

  const passive = passiveScore(skills.perception);

  return {
    checks,
    saves,
    skills,
    initiative,
    deathSave,
    passivePerception: passive.total,
    passiveParts: passive.parts,
  };
}

export function d20Stat(
  parts: FlatPart[],
  effects: ResolvedEffect[],
  targets: Effect["target"][],
  facts: FilterFacts,
): D20Stat {
  const matching = effects.filter(
    (effect) => targets.includes(effect.target) && filterMatches(effect.when, facts),
  );
  const minimumDie = Math.max(0, ...matching.map((effect) => effect.minimumDie ?? 0));
  return {
    parts: [
      ...parts,
      ...matching
        .filter((effect) => effect.flat !== 0)
        .map(({ source, flat }) => ({ source, value: flat })),
    ],
    dice: matching.flatMap(({ source, dice }) => (dice ? [{ source, formula: dice }] : [])),
    advantage: matching.filter((effect) => effect.advantage).map((effect) => effect.source),
    disadvantage: matching.filter((effect) => effect.disadvantage).map((effect) => effect.source),
    rerollOnes: matching.some((effect) => effect.rerollOnes),
    ...(minimumDie > 0 ? { minimumDie } : {}),
    automaticFailure: [],
  };
}

export function fixed(parts: FlatPart[]): FixedStat {
  return { total: sumOf(parts.map((part) => part.value)), parts };
}

export function fixedParts(
  effects: ResolvedEffect[],
  target: Effect["target"],
  facts: FilterFacts,
): FlatPart[] {
  return effects
    .filter(
      (effect) =>
        effect.target === target && effect.flat !== 0 && filterMatches(effect.when, facts),
    )
    .map(({ source, flat }) => ({ source, value: flat }));
}

function untrainedArmorEffects(): ResolvedEffect[] {
  const source: Source = { kind: "situation", id: "untrained-armor" };
  const when = { abilities: ["str", "dex"] satisfies Ability[] };
  return [
    { target: "attack", when, source, flat: 0, disadvantage: true },
    { target: "check", when, source, flat: 0, disadvantage: true },
    { target: "save", when, source, flat: 0, disadvantage: true },
  ];
}

function noisyArmorEffect(): ResolvedEffect {
  return {
    target: "skill",
    when: { skills: ["stealth"] },
    source: { kind: "situation", id: "noisy-armor" },
    flat: 0,
    disadvantage: true,
  };
}

interface ArmorClassInput {
  modifiers: Record<Ability, number>;
  body: Item | undefined;
  shield: Item | undefined;
  wearsShield: boolean;
  unarmored: NonNullable<Feature["unarmoredDefense"]>[];
  bonuses: FlatPart[];
}

function armorClass(input: ArmorClassInput): FixedStat {
  const { modifiers, body, shield } = input;
  const armor = body?.armor;
  // A bonus that players do not know goes apart, where its source can be hidden from them.
  const hiddenBonus = (item: Item | undefined): FlatPart[] =>
    item?.armor && item.armor.magicBonus > 0 && item.hides?.includes("effects")
      ? [
          {
            source: { kind: "custom", name: item.name, ...hiddenMark(item) },
            value: item.armor.magicBonus,
          },
        ]
      : [];
  const known = (item: Item, { ac, magicBonus }: Armor) =>
    ac + (hiddenBonus(item).length > 0 ? 0 : magicBonus);
  const ability = (id: Ability, limit = Number.POSITIVE_INFINITY): FlatPart => ({
    source: { kind: "ability", id },
    value: Math.min(modifiers[id], limit),
  });

  let options: FlatPart[][];
  if (body && armor) {
    const base: FlatPart = { source: { kind: "base" }, value: known(body, armor) };
    if (armor.category === "heavy") options = [[base]];
    else if (armor.category === "medium") options = [[base, ability("dex", 2)]];
    else options = [[base, ability("dex")]];
  } else {
    const base: FlatPart = { source: { kind: "base" }, value: 10 };
    options = [
      [base, ability("dex")],
      ...input.unarmored
        .filter((defense) => defense.shield || !input.wearsShield)
        .map((defense) => [base, ability("dex"), ...defense.abilities.map((id) => ability(id))]),
    ];
  }

  const extra: FlatPart[] = shield?.armor
    ? [
        {
          source: { kind: "custom", name: shield.name },
          value: known(shield, shield.armor),
        },
        ...hiddenBonus(shield),
      ]
    : [];
  const best = options.map(fixed).reduce((a, b) => (b.total > a.total ? b : a));
  return fixed([...best.parts, ...hiddenBonus(body), ...extra, ...input.bonuses]);
}

type LeveledClass = {
  level: number;
  definition: {
    hitDie: number;
    spellcasting?: { progression: "full" | "half" | "pact" } | undefined;
  };
};

function maximumHp(classes: LeveledClass[], con: number, bonuses: FlatPart[]): FixedStat {
  let dice = 0;
  let constitution = 0;
  classes.forEach(({ level, definition }, index) => {
    const average = definition.hitDie / 2 + 1;
    for (let step = 1; step <= level; step++) {
      const gained = index === 0 && step === 1 ? definition.hitDie : average;
      dice += gained;
      // A level never gives less than 1 hit point.
      constitution += Math.max(con, 1 - gained);
    }
  });
  return fixed([
    { source: { kind: "base" }, value: dice },
    { source: { kind: "ability", id: "con" }, value: constitution },
    ...bonuses,
  ]);
}

const FULL_CASTER_SLOTS: readonly (readonly number[])[] = [
  [2],
  [3],
  [4, 2],
  [4, 3],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

function spellSlots(classes: LeveledClass[]): number[] {
  const casterLevel = sumOf(
    classes.map(({ level, definition }) => {
      const progression = definition.spellcasting?.progression;
      if (progression === "full") return level;
      return progression === "half" ? Math.ceil(level / 2) : 0;
    }),
  );
  const row = FULL_CASTER_SLOTS[casterLevel - 1] ?? [];
  return Array.from({ length: 9 }, (_, index) => row[index] ?? 0);
}

function pactMagic(level: number): { slots: number; level: number } {
  const slots = level >= 17 ? 4 : level >= 11 ? 3 : level >= 2 ? 2 : 1;
  return { slots, level: Math.min(5, Math.ceil(level / 2)) };
}

export function spellcastingFor(
  classId: string,
  ability: Ability,
  abilities: Sheet["abilities"],
  proficiencyBonus: number,
  effects: ResolvedEffect[],
  facts: Sheet["facts"],
): Spellcasting {
  const parts: FlatPart[] = [
    { source: { kind: "ability", id: ability }, value: abilities[ability].modifier },
    { source: { kind: "proficiency" }, value: proficiencyBonus },
  ];
  const spellFacts = { ...facts, ability };
  return {
    classId,
    ability,
    saveDc: fixed([
      { source: { kind: "base" }, value: 8 },
      ...parts,
      ...fixedParts(effects, "spell-dc", spellFacts),
    ]),
    attack: d20Stat(parts, effects, ["d20", "attack", "spell-attack"], spellFacts),
  };
}

function isTrained(itemId: string, weapon: Weapon, training: ReadonlySet<string>): boolean {
  if (training.has(itemId) || training.has(weapon.category)) return true;
  const light = weapon.properties.includes("light");
  const finesse = weapon.properties.includes("finesse");
  return (
    (light && training.has("martial-light")) ||
    ((light || finesse) && training.has("martial-finesse-or-light"))
  );
}
