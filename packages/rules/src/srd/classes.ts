import type { ContentPackInput, Effect } from "../content";
import { type Ability, SKILLS, type Skill } from "../types";
import type { WithUnnamedFeatures } from "./origins";

type ClassInput = WithUnnamedFeatures<NonNullable<ContentPackInput["classes"]>[number]>;
type SubclassInput = WithUnnamedFeatures<NonNullable<ContentPackInput["subclasses"]>[number]>;

const steps = (...entries: [level: number, bonus: string][]) => ({
  byLevel: entries.map(([level, bonus]) => ({ level, bonus })),
});

/** What the last feature of some classes does to two scores. */
const raises = (ability: Ability): Effect => ({
  target: "ability-score",
  ability,
  bonus: "4",
  atMost: 25,
});

const choose = (count: number, ...from: Skill[]) => ({ count, from });

/**
 * Class data. `features` holds only what changes a number or a roll; `data/features.json` lists
 * every feature with its level, and the texts say what the rest do.
 */
export const SRD_CLASSES: ClassInput[] = [
  {
    id: "barbarian",
    hitDie: 12,
    saves: ["str", "con"],
    armor: ["light", "medium", "shield"],
    weapons: ["simple", "martial"],
    multiclassArmor: ["shield"],
    multiclassWeapons: ["martial"],
    skillChoices: choose(
      2,
      "animal-handling",
      "athletics",
      "intimidation",
      "nature",
      "perception",
      "survival",
    ),
    features: [
      { id: "barbarian-unarmored-defense", unarmoredDefense: { abilities: ["con"], shield: true } },
      {
        id: "rage",
        toggle: true,
        effects: [
          {
            target: "damage",
            when: { abilities: ["str"] },
            bonus: steps([1, "2"], [9, "3"], [16, "4"]),
          },
          { target: "check", when: { abilities: ["str"] }, advantage: true },
          { target: "save", when: { abilities: ["str"] }, advantage: true },
          { target: "resistance", damageType: "bludgeoning" },
          { target: "resistance", damageType: "piercing" },
          { target: "resistance", damageType: "slashing" },
        ],
      },
      {
        id: "danger-sense",
        effects: [{ target: "save", when: { abilities: ["dex"] }, advantage: true }],
      },
      {
        id: "reckless-attack",
        toggle: true,
        effects: [{ target: "attack", when: { abilities: ["str"] }, advantage: true }],
      },
      {
        id: "fast-movement",
        effects: [{ target: "speed", when: { armor: "not-heavy" }, bonus: "10" }],
      },
      { id: "feral-instinct", effects: [{ target: "initiative", advantage: true }] },
      { id: "primal-champion", effects: [raises("str"), raises("con")] },
    ],
  },
  {
    id: "bard",
    hitDie: 8,
    saves: ["dex", "cha"],
    armor: ["light"],
    weapons: ["simple"],
    multiclassArmor: ["light"],
    skillChoices: choose(3, ...SKILLS),
    spellcasting: { ability: "cha", progression: "full" },
    features: [
      {
        id: "jack-of-all-trades",
        effects: [{ target: "skill", when: { trained: false }, bonus: "@halfProf" }],
      },
    ],
  },
  {
    id: "cleric",
    hitDie: 8,
    saves: ["wis", "cha"],
    armor: ["light", "medium", "shield"],
    weapons: ["simple"],
    multiclassArmor: ["light", "medium", "shield"],
    skillChoices: choose(2, "history", "insight", "medicine", "persuasion", "religion"),
    spellcasting: { ability: "wis", progression: "full" },
  },
  {
    id: "druid",
    hitDie: 8,
    saves: ["int", "wis"],
    armor: ["light", "shield"],
    weapons: ["simple"],
    multiclassArmor: ["light", "shield"],
    skillChoices: choose(
      2,
      "animal-handling",
      "arcana",
      "insight",
      "medicine",
      "nature",
      "perception",
      "religion",
      "survival",
    ),
    spellcasting: { ability: "wis", progression: "full" },
  },
  {
    id: "fighter",
    hitDie: 10,
    saves: ["str", "con"],
    armor: ["light", "medium", "heavy", "shield"],
    weapons: ["simple", "martial"],
    multiclassArmor: ["light", "medium", "shield"],
    multiclassWeapons: ["martial"],
    skillChoices: choose(
      2,
      "acrobatics",
      "animal-handling",
      "athletics",
      "history",
      "insight",
      "intimidation",
      "perception",
      "persuasion",
      "survival",
    ),
  },
  {
    id: "monk",
    hitDie: 8,
    saves: ["str", "dex"],
    weapons: ["simple", "martial-light"],
    skillChoices: choose(
      2,
      "acrobatics",
      "athletics",
      "history",
      "insight",
      "religion",
      "stealth",
    ),
    features: [
      { id: "monk-unarmored-defense", unarmoredDefense: { abilities: ["wis"], shield: false } },
      {
        id: "martial-arts",
        martialArtsDie: steps([1, "1d6"], [5, "1d8"], [11, "1d10"], [17, "1d12"]),
      },
      {
        id: "unarmored-movement",
        effects: [
          {
            target: "speed",
            when: { armor: "none", shield: false },
            bonus: steps([2, "10"], [6, "15"], [10, "20"], [14, "25"], [18, "30"]),
          },
        ],
      },
      {
        id: "disciplined-survivor",
        effects: [{ target: "save", grantsProficiency: true }],
      },
      { id: "body-and-mind", effects: [raises("dex"), raises("wis")] },
    ],
  },
  {
    id: "paladin",
    hitDie: 10,
    saves: ["wis", "cha"],
    armor: ["light", "medium", "heavy", "shield"],
    weapons: ["simple", "martial"],
    multiclassArmor: ["light", "medium", "shield"],
    multiclassWeapons: ["martial"],
    skillChoices: choose(
      2,
      "athletics",
      "insight",
      "intimidation",
      "medicine",
      "persuasion",
      "religion",
    ),
    spellcasting: { ability: "cha", progression: "half" },
    features: [
      {
        id: "aura-of-protection",
        effects: [{ target: "save", bonus: "@cha", atLeastBonus: 1 }],
      },
      {
        id: "radiant-strikes",
        effects: [
          { target: "damage", when: { weapon: "melee" }, bonus: "1d8", damageType: "radiant" },
        ],
      },
    ],
  },
  {
    id: "ranger",
    hitDie: 10,
    saves: ["str", "dex"],
    armor: ["light", "medium", "shield"],
    weapons: ["simple", "martial"],
    multiclassArmor: ["light", "medium", "shield"],
    multiclassWeapons: ["martial"],
    skillChoices: choose(
      3,
      "animal-handling",
      "athletics",
      "insight",
      "investigation",
      "nature",
      "perception",
      "stealth",
      "survival",
    ),
    spellcasting: { ability: "wis", progression: "half" },
    features: [
      {
        id: "roving",
        effects: [{ target: "speed", when: { armor: "not-heavy" }, bonus: "10" }],
      },
    ],
  },
  {
    id: "rogue",
    hitDie: 8,
    saves: ["dex", "int"],
    armor: ["light"],
    weapons: ["simple", "martial-finesse-or-light"],
    multiclassArmor: ["light"],
    skillChoices: choose(
      4,
      "acrobatics",
      "athletics",
      "deception",
      "insight",
      "intimidation",
      "investigation",
      "perception",
      "persuasion",
      "sleight-of-hand",
      "stealth",
    ),
    features: [
      {
        id: "sneak-attack",
        toggle: true,
        effects: [
          {
            target: "damage",
            when: { finesseOrRanged: true },
            bonus: steps(
              ...Array.from({ length: 10 }, (_, index): [number, string] => [
                index * 2 + 1,
                `${index + 1}d6`,
              ]),
            ),
          },
        ],
      },
      {
        id: "steady-aim",
        toggle: true,
        effects: [{ target: "attack", advantage: true }],
      },
      {
        id: "reliable-talent",
        effects: [{ target: "skill", when: { trained: true }, minimumDie: 10 }],
      },
      {
        id: "slippery-mind",
        effects: [{ target: "save", when: { abilities: ["wis", "cha"] }, grantsProficiency: true }],
      },
    ],
  },
  {
    id: "sorcerer",
    hitDie: 6,
    saves: ["con", "cha"],
    weapons: ["simple"],
    skillChoices: choose(
      2,
      "arcana",
      "deception",
      "insight",
      "intimidation",
      "persuasion",
      "religion",
    ),
    spellcasting: { ability: "cha", progression: "full" },
    features: [
      {
        id: "innate-sorcery",
        toggle: true,
        effects: [
          { target: "spell-dc", bonus: "1" },
          { target: "spell-attack", advantage: true },
        ],
      },
    ],
  },
  {
    id: "warlock",
    hitDie: 8,
    saves: ["wis", "cha"],
    armor: ["light"],
    weapons: ["simple"],
    multiclassArmor: ["light"],
    skillChoices: choose(
      2,
      "arcana",
      "deception",
      "history",
      "intimidation",
      "investigation",
      "nature",
      "religion",
    ),
    spellcasting: { ability: "cha", progression: "pact" },
  },
  {
    id: "wizard",
    hitDie: 6,
    saves: ["int", "wis"],
    weapons: ["simple"],
    skillChoices: choose(
      2,
      "arcana",
      "history",
      "insight",
      "investigation",
      "medicine",
      "nature",
      "religion",
    ),
    spellcasting: { ability: "int", progression: "full" },
  },
];

export const SRD_SUBCLASSES: SubclassInput[] = [
  {
    id: "berserker",
    classId: "barbarian",
    features: [
      {
        id: "frenzy",
        toggle: true,
        effects: [
          {
            target: "damage",
            when: { abilities: ["str"] },
            bonus: steps([3, "2d6"], [9, "3d6"], [16, "4d6"]),
          },
        ],
      },
    ],
  },
  { id: "lore", classId: "bard" },
  { id: "life", classId: "cleric" },
  { id: "land", classId: "druid" },
  {
    id: "champion",
    classId: "fighter",
    features: [
      { id: "improved-critical", effects: [{ target: "attack", criticalFrom: 19 }] },
      {
        id: "remarkable-athlete",
        effects: [
          { target: "initiative", advantage: true },
          { target: "skill", when: { skills: ["athletics"] }, advantage: true },
        ],
      },
      { id: "superior-critical", effects: [{ target: "attack", criticalFrom: 18 }] },
    ],
  },
  { id: "open-hand", classId: "monk" },
  {
    id: "devotion",
    classId: "paladin",
    features: [
      {
        id: "sacred-weapon",
        toggle: true,
        effects: [
          { target: "attack", when: { weapon: "melee" }, bonus: "@cha", atLeastBonus: 1 },
        ],
      },
    ],
  },
  { id: "hunter", classId: "ranger" },
  { id: "thief", classId: "rogue" },
  {
    id: "draconic",
    classId: "sorcerer",
    features: [
      {
        id: "draconic-resilience",
        unarmoredDefense: { abilities: ["cha"], shield: true },
        effects: [{ target: "max-hp", bonus: "@classLevel" }],
      },
    ],
  },
  { id: "fiend", classId: "warlock" },
  { id: "evoker", classId: "wizard" },
];
