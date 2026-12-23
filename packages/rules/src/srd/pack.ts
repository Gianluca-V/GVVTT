import type { ContentPackInput } from "../content";
import { SRD_CLASSES, SRD_SUBCLASSES } from "./classes";
import FEATURES from "./data/features.json" with { type: "json" };
import PROGRESSION from "./data/progression.json" with { type: "json" };
import { SRD_GEAR, SRD_ITEMS } from "./equipment";
import { type MagicItem, SRD_MAGIC_ITEMS } from "./magic-items";
import {
  SRD_BACKGROUNDS,
  SRD_FEATS,
  SRD_SPECIES,
  type UnnamedFeature,
} from "./origins";
import { SRD_SPELLS, type SpellText } from "./spells";

/** Content names by `kind.id`, for example `class.fighter`. */
export type ContentNames = Readonly<Record<string, string>>;

/** The texts of the SRD in one language. */
export interface SrdLanguage {
  names: ContentNames;
  /** Ordinary gear and tools, by item id. */
  gear: Readonly<Record<string, { name: string; description: string }>>;
  /** By the id of their entry in the SRD. */
  magicItems: Readonly<Record<string, { name: string; description: string }>>;
  /** By spell id. */
  spells: Readonly<Record<string, SpellText>>;
  /** Features, feats, backgrounds and columns of the class tables, by `kind.id`. */
  texts: Readonly<Record<string, { name: string; description: string; tool?: string }>>;
}

const LEVELS: Readonly<Record<string, readonly { id: string; level?: number }[]>> = FEATURES;

/** Builds the SRD content in one language. */
export function createSrdPack({ names, gear, magicItems, spells, texts }: SrdLanguage): ContentPackInput {
  const nameOf = (kind: string, id: string): string => {
    const name = names[`${kind}.${id}`];
    if (!name) throw new Error(`Missing content name: ${kind}.${id}`);
    return name;
  };
  const named =
    (kind: string) =>
    <T extends { id: string }>(entry: T) => ({ ...entry, name: nameOf(kind, entry.id) });
  const explained =
    (kind: string) =>
    <T extends { id: string }>(entry: T) => {
      const text = texts[`${kind}.${entry.id}`];
      if (!text) throw new Error(`Missing content text: ${kind}.${entry.id}`);
      return { ...entry, ...text };
    };
  const withFeatures =
    (kind: string) =>
    <T extends { id: string; features?: UnnamedFeature[] }>(entry: T) => {
      const levels = LEVELS[`${kind}.${entry.id}`] ?? [];
      const unlisted = entry.features?.find(({ id }) => !levels.some((other) => other.id === id));
      if (unlisted) throw new Error(`Feature without a level: ${unlisted.id}`);
      const features = levels.map((level) => ({
        ...entry.features?.find(({ id }) => id === level.id),
        ...level,
      }));
      return {
        ...entry,
        name: nameOf(kind, entry.id),
        features: features.map(explained("feature")),
      };
    };
  const progressionOf = (classId: string) =>
    (PROGRESSION as Record<string, { id: string; values: string[] }[]>)[classId]?.map(
      ({ id, values }) => ({ id, name: explained("progression")({ id }).name, values }),
    ) ?? [];

  const described = ({ item, text, naming }: MagicItem) => {
    const entry = magicItems[text];
    if (!entry) throw new Error(`Missing content text: item.${text}`);
    const base = item.base && nameOf("item", item.base);
    const name =
      naming?.kind === "own"
        ? nameOf("item", item.id)
        : naming
          ? `${base ?? entry.name.replace(/ \+1.*$/, "")} +${naming.bonus}`
          : base && item.id !== text
            ? `${entry.name} (${base.toLowerCase()})`
            : entry.name;
    return { ...item, name, description: entry.description };
  };

  return {
    species: SRD_SPECIES.map(withFeatures("species")),
    classes: SRD_CLASSES.map((entry) => ({
      ...withFeatures("class")(entry),
      progression: progressionOf(entry.id),
    })),
    subclasses: SRD_SUBCLASSES.map(withFeatures("subclass")),
    backgrounds: SRD_BACKGROUNDS.map(explained("background")),
    feats: SRD_FEATS.map(explained("feat")),
    items: [
      ...SRD_ITEMS.map(named("item")),
      ...SRD_GEAR.map((item) => {
        const text = gear[item.id];
        if (!text) throw new Error(`Missing content text: item.${item.id}`);
        return { ...item, ...text };
      }),
      ...SRD_MAGIC_ITEMS.map(described),
    ],
    spells: SRD_SPELLS.map((spell) => {
      const text = spells[spell.id];
      if (!text) throw new Error(`Missing content text: spell.${spell.id}`);
      return { ...spell, ...text };
    }),
  };
}
