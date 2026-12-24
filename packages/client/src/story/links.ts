import type { Content } from "@gvvtt/rules";
import type { Entries } from "../table/model";
import { type Block, type Inline, parseInline, parseText } from "./markdown";

/** Kinds that a text can link to. When two have the same name, the first one wins. */
const KINDS = ["journal", "character", "npc", "scene", "container", "random-table", "deck", "record"] as const;
export type Target =
  | { kind: (typeof KINDS)[number]; id: string }
  | { kind: "item" | "spell" | "feat"; id: string };

const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

/** What somebody means by a name, among what they can see. */
export function targetOf(name: string, entries: Entries, content: Content): Target | undefined {
  const wanted = plain(name);
  if (!wanted) return undefined;
  for (const kind of KINDS) {
    for (const [key, value] of entries) {
      if (!key.startsWith(`${kind}:`)) continue;
      const one = value as { id: string; name?: string; title?: string };
      if (plain(one.title ?? one.name ?? "") === wanted) return { kind, id: one.id };
    }
  }
  const lists = { item: content.items, spell: content.spells, feat: content.feats };
  for (const kind of ["item", "spell", "feat"] as const) {
    for (const one of lists[kind].values()) {
      if (plain(one.name) === wanted) return { kind, id: one.id };
    }
  }
  return undefined;
}

const namesIn = (pieces: readonly Inline[]): string[] =>
  pieces.flatMap((piece) => {
    if (typeof piece === "string") return [];
    if (piece.kind === "wiki") return [piece.name];
    return "children" in piece ? namesIn(piece.children) : [];
  });

function textsOf(block: Block): string[] {
  if (block.kind === "rule") return [];
  if (block.kind === "list") return block.items;
  if (block.kind === "table") return [...block.head, ...block.rows.flat()];
  return [block.text];
}

/** The names that a text links to. */
export const linksIn = (text: string): string[] =>
  parseText(text).flatMap(textsOf).flatMap((piece) => namesIn(parseInline(piece)));

export const mentions = (text: string, name: string): boolean =>
  linksIn(text).some((link) => plain(link) === plain(name));
