import type { ContentPackInput, Effect } from "../content";
import FEATURES from "./data/features.json" with { type: "json" };
import type { Unnamed } from "./equipment";

type FeatureInput = NonNullable<
  NonNullable<ContentPackInput["classes"]>[number]["features"]
>[number];
/** What a feature changes; its level is in `data/features.json`. */
export type UnnamedFeature = Omit<Unnamed<FeatureInput>, "level">;
type SpeciesInput = NonNullable<ContentPackInput["species"]>[number];
type BackgroundInput = NonNullable<ContentPackInput["backgrounds"]>[number];
type FeatInput = NonNullable<ContentPackInput["feats"]>[number];

export type WithUnnamedFeatures<T> = Omit<T, "name" | "features" | "progression"> & {
  features?: UnnamedFeature[];
};

export const SRD_SPECIES: WithUnnamedFeatures<SpeciesInput>[] = [
  { id: "dragonborn", size: ["medium"], darkvision: 60 },
  {
    id: "dwarf",
    size: ["medium"],
    darkvision: 120,
    features: [
      { id: "dwarven-toughness", effects: [{ target: "max-hp", bonus: "@level" }] },
      { id: "dwarven-resilience", effects: [{ target: "resistance", damageType: "poison" }] },
    ],
  },
  { id: "elf", size: ["medium"], darkvision: 60 },
  {
    id: "gnome",
    size: ["small"],
    darkvision: 60,
    features: [
      {
        id: "gnomish-cunning",
        effects: [{ target: "save", when: { abilities: ["int", "wis", "cha"] }, advantage: true }],
      },
    ],
  },
  {
    id: "goliath",
    size: ["medium"],
    speed: 35,
    features: [
      {
        id: "large-form",
        toggle: true,
        effects: [
          { target: "check", when: { abilities: ["str"] }, advantage: true },
          { target: "speed", bonus: "10" },
        ],
      },
    ],
  },
  {
    id: "halfling",
    size: ["small"],
    features: [{ id: "halfling-luck", effects: [{ target: "d20", rerollOnes: true }] }],
  },
  { id: "human", size: ["medium", "small"] },
  { id: "orc", size: ["medium"], darkvision: 120 },
  { id: "tiefling", size: ["medium", "small"], darkvision: 60 },
];

export const SRD_BACKGROUNDS: Unnamed<BackgroundInput>[] = [
  {
    id: "acolyte",
    abilities: ["int", "wis", "cha"],
    skills: ["insight", "religion"],
    feat: "magic-initiate",
  },
  {
    id: "criminal",
    abilities: ["dex", "con", "int"],
    skills: ["sleight-of-hand", "stealth"],
    feat: "alert",
  },
  {
    id: "sage",
    abilities: ["con", "int", "wis"],
    skills: ["arcana", "history"],
    feat: "magic-initiate",
  },
  {
    id: "soldier",
    abilities: ["str", "dex", "con"],
    skills: ["athletics", "intimidation"],
    feat: "savage-attacker",
  },
];

const feat = (
  id: string,
  category: FeatInput["category"],
  effects: Effect[] = [],
): Unnamed<FeatInput> => ({ id, category, effects });

export const SRD_FEATS: Unnamed<FeatInput>[] = [
  feat("alert", "origin", [{ target: "initiative", bonus: "@prof" }]),
  feat("magic-initiate", "origin"),
  feat("savage-attacker", "origin"),
  feat("skilled", "origin"),
  feat("grappler", "general"),
  feat("archery", "fighting-style", [{ target: "attack", when: { weapon: "ranged" }, bonus: "2" }]),
  feat("defense", "fighting-style", [{ target: "ac", when: { armor: "worn" }, bonus: "1" }]),
  feat("great-weapon-fighting", "fighting-style", [
    { target: "damage", when: { weapon: "melee", twoHanded: true }, minimumDamageFace: 3 },
  ]),
  feat("two-weapon-fighting", "fighting-style", [{ target: "off-hand-damage" }]),
  feat("ability-score-improvement", "general"),
  feat("boon-of-combat-prowess", "epic-boon"),
  feat("boon-of-dimensional-travel", "epic-boon"),
  feat("boon-of-fate", "epic-boon"),
  feat("boon-of-irresistible-offense", "epic-boon"),
  feat("boon-of-spell-recall", "epic-boon"),
  feat("boon-of-the-night-spirit", "epic-boon"),
  feat("boon-of-truesight", "epic-boon"),
  ...FEATURES["feat.invocation"].map(({ id }) => feat(id, "invocation")),
  ...FEATURES["feat.metamagic"].map(({ id }) => feat(id, "metamagic")),
];
