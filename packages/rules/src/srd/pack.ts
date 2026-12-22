import type { ContentPackInput } from "../content";
import { SRD_CLASSES, SRD_SUBCLASSES } from "./classes";
import { SRD_ITEMS } from "./equipment";
import {
  SRD_BACKGROUNDS,
  SRD_FEATS,
  SRD_SPECIES,
  type UnnamedFeature,
} from "./origins";
import { SRD_SPELLS } from "./spells";

/** Content names by `kind.id`, for example `class.fighter`. */
export type ContentNames = Readonly<Record<string, string>>;

/** Builds the SRD content with the names of one language. */
export function createSrdPack(names: ContentNames): ContentPackInput {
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
    spells: SRD_SPELLS.map(named("spell")),
  };
}
