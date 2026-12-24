import type { Item, RARITIES } from "./content";

type Rarity = (typeof RARITIES)[number];

/** What the GM can choose to show about a token. Its name, size and image are always in sight. */
export const TOKEN_FACTS = [
  "description",
  "health",
  "conditions",
  "type",
  "hit-points",
  "armor-class",
  "speed",
  "abilities",
  "defenses",
  "traits",
  "actions",
] as const;
export type TokenFact = (typeof TOKEN_FACTS)[number];

const SHOWN_BY_DEFAULT: readonly TokenFact[] = ["description", "health", "conditions"];

/** What a token shows: its own choice, that of the campaign, or the usual. */
export function shownFacts(
  token: { shows?: readonly TokenFact[] | undefined },
  campaign: { shows?: readonly TokenFact[] | undefined } | undefined,
): readonly TokenFact[] {
  return token.shows ?? campaign?.shows ?? SHOWN_BY_DEFAULT;
}

/** The color of the name of an item, from the most common to the rarest. */
export const RARITY_COLORS: Readonly<Record<Rarity, string>> = {
  common: "#d6d0c8",
  uncommon: "#5fce6c",
  rare: "#5aa2ff",
  "very-rare": "#c07bff",
  legendary: "#ff9d3c",
  artifact: "#ffd84d",
  mythic: "#ff4136",
};

export function nameColorOf(item: Pick<Partial<Item>, "rarity" | "nameColor">): string | undefined {
  return item.nameColor ?? (item.rarity && RARITY_COLORS[item.rarity]);
}

const NAMES =
  "comunes|común|infrecuentes?|muy rar[oa]s?|rar[oa]s?|legendari[oa]s?|artefactos?|mític[oa]s?|" +
  "rareza [^,()]*";
// Letters with accents are not part of a word for \b, so the ends are looked for by hand.
const IN_HEADING = new RegExp(
  `(?:,| o| u) (?:${NAMES})(?![\\p{L}])(?: \\((?!requiere)[^)]*\\))?`,
  "giu",
);
const IN_BRACKETS = new RegExp(` \\((?:${NAMES})\\)`, "giu");

/** The text of an item without telling how rare it is, as its heading and its tables do. */
export function withoutRarity(text: string): string {
  const [heading = "", ...body] = text.split("\n");
  const isMagic = heading !== heading.replace(IN_HEADING, "");
  if (!isMagic) return text;
  let column = -1;
  const lines = body.map((line) => {
    const cells = line.split(" · ");
    if (cells.includes("Rareza")) column = cells.indexOf("Rareza");
    else if (cells.length <= 1) column = -1;
    const kept = column < 0 ? cells : cells.filter((_, index) => index !== column);
    return kept.join(" · ").replace(IN_BRACKETS, "");
  });
  return [heading.replace(IN_HEADING, ""), ...lines].join("\n");
}

/** Marks what an item adds to the numbers when players do not know its effects. */
export const hiddenMark = ({ hides }: Pick<Item, "hides">): { hidden?: true } =>
  hides?.includes("effects") ? { hidden: true } : {};

/** A copy where nothing tells which hidden source each number comes from. */
export function withoutHiddenSources<T>(value: T): T {
  if (Array.isArray(value)) return value.map(withoutHiddenSources) as T;
  if (typeof value !== "object" || value === null) return value;
  const { kind, hidden } = value as { kind?: unknown; hidden?: unknown };
  if (hidden === true && (kind === "custom" || kind === "situation")) {
    return { kind: "situation", id: "unknown" } as T;
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, inner]) => [key, withoutHiddenSources(inner)]),
  ) as T;
}

export type PublicItem = Omit<Item, "rarity" | "gmNotes" | "hides">;

/** What players may know of an item: a color instead of its rarity, and nothing that is hidden. */
export function publicItem({ rarity, gmNotes: _, hides: hidden, ...item }: Item): PublicItem {
  const nameColor = nameColorOf({ rarity, nameColor: item.nameColor });
  const hides = new Set(hidden);
  const { weapon, armor, light, charges, ...rest } = item;
  return {
    ...rest,
    ...(weapon ? { weapon } : {}),
    ...(armor ? { armor } : {}),
    ...(charges && !hides.has("description") ? { charges } : {}),
    // Whoever sees it shine knows it, but its text must not tell it before.
    ...(light && !hides.has("effects") ? { light } : {}),
    ...(nameColor ? { nameColor } : {}),
    description: hides.has("description") ? "" : withoutRarity(item.description),
    ...(hides.has("price") ? { cost: 0 } : {}),
    ...(hides.has("effects")
      ? {
          effects: [],
          ...(weapon ? { weapon: { ...weapon, magicBonus: 0, extraDamage: [] } } : {}),
          ...(armor ? { armor: { ...armor, magicBonus: 0 } } : {}),
        }
      : {}),
  };
}
