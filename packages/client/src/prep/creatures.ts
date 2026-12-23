import type { Monster } from "@gvvtt/rules/bestiary";
import { useEffect, useState } from "react";
import { useWorkshop } from "../catalog/Details";
import { byName } from "../table/model";

/** The shelves of the bestiary, in the groups that they are shown in. */
export const CREATURE_SHELVES = {
  folk: ["humanoids", "fey", "goblinoids", "giants"],
  beasts: ["beasts", "dinosaurs", "swarms"],
  dragons: ["chromatic", "metallic", "dragons"],
  monsters: ["monstrosities", "lycanthropes", "aberrations", "oozes", "plants"],
  planes: ["elementals", "celestials", "demons", "devils", "fiends"],
  made: ["undead", "constructs"],
} as const;
export type CreatureGroup = keyof typeof CREATURE_SHELVES;
export type CreatureShelf = (typeof CREATURE_SHELVES)[CreatureGroup][number];

/** The first rule that a type of creature follows says where it goes. */
const RULES: readonly (readonly [RegExp, CreatureShelf])[] = [
  [/enjambre/i, "swarms"],
  [/^dragón \(crom/i, "chromatic"],
  [/^dragón \(met/i, "metallic"],
  [/^dragón/i, "dragons"],
  [/dinosaurio/i, "dinosaurs"],
  [/^bestia/i, "beasts"],
  [/licántropo/i, "lycanthropes"],
  [/^monstruosidad/i, "monstrosities"],
  [/^aberración/i, "aberrations"],
  [/^cieno/i, "oozes"],
  [/^planta/i, "plants"],
  [/trasgo/i, "goblinoids"],
  [/^feérico/i, "fey"],
  [/^gigante/i, "giants"],
  [/^elemental/i, "elementals"],
  [/^celestial/i, "celestials"],
  [/demonio/i, "demons"],
  [/diablo/i, "devils"],
  [/^infernal/i, "fiends"],
  [/^muerto/i, "undead"],
  [/^(autómata|constructo)/i, "constructs"],
];

export const shelfOf = ({ creatureType = "" }: { creatureType?: string | undefined }): CreatureShelf =>
  RULES.find(([rule]) => rule.test(creatureType))?.[1] ?? "humanoids";

/** The challenge ratings between two of them, whichever comes first. */
export function isWithin(rating: number, from: number | undefined, to: number | undefined): boolean {
  const [low, high] =
    from !== undefined && to !== undefined && from > to ? [to, from] : [from, to];
  return (low === undefined || rating >= low) && (high === undefined || rating <= high);
}

/** From the weakest to the strongest. */
export const byChallenge = (a: Monster, b: Monster) =>
  (a.challengeRating ?? 0) - (b.challengeRating ?? 0) || byName(a, b);

/** Every creature that comes with the program. They travel to the browser only when needed. */
export function useCreatures(wanted: boolean) {
  const workshop = useWorkshop(wanted);
  const [book, setBook] = useState<readonly Monster[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!wanted || book) return;
    import("@gvvtt/rules/bestiary").then(
      ({ SPANISH_BESTIARY }) => setBook(SPANISH_BESTIARY),
      () => setFailed(true),
    );
  }, [wanted, book]);
  const [creatures, setCreatures] = useState<readonly Monster[]>();
  useEffect(() => {
    if (book && workshop) setCreatures([...book, ...workshop.ORIGINAL_CREATURES].sort(byChallenge));
  }, [book, workshop]);
  return { creatures, failed };
}
