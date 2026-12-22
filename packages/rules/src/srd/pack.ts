import type { ContentPackInput } from "../content";
import { SRD_CLASSES, SRD_SUBCLASSES } from "./classes";
import { SRD_ITEMS } from "./equipment";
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
  /** By spell id. */
  spells: Readonly<Record<string, SpellText>>;
}

/** Builds the SRD content in one language. */
export function createSrdPack({ names, spells }: SrdLanguage): ContentPackInput {
  const nameOf = (kind: string, id: string): string => {
    const name = names[`${kind}.${id}`];
    if (!name) throw new Error(`Missing content name: ${kind}.${id}`);
    return name;
  };
  const named =
    (kind: string) =>
    <T extends { id: string }>(entry: T) => ({ ...entry, name: nameOf(kind, entry.id) });
  const withFeatures =
    (kind: string) =>
    <T extends { id: string; features?: UnnamedFeature[] }>(entry: T) => ({
      ...entry,
      name: nameOf(kind, entry.id),
      features: (entry.features ?? []).map(named("feature")),
    });

  return {
    species: SRD_SPECIES.map(withFeatures("species")),
    classes: SRD_CLASSES.map(withFeatures("class")),
    subclasses: SRD_SUBCLASSES.map(withFeatures("subclass")),
    backgrounds: SRD_BACKGROUNDS.map(named("background")),
    feats: SRD_FEATS.map(named("feat")),
    items: SRD_ITEMS.map(named("item")),
    spells: SRD_SPELLS.map((spell) => {
      const text = spells[spell.id];
      if (!text) throw new Error(`Missing content text: spell.${spell.id}`);
      return { ...spell, ...text };
    }),
  };
}
