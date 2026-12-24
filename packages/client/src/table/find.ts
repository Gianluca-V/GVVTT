import { type Content, matchesSearch } from "@gvvtt/rules";
import { t } from "../i18n";
import { type Entries, type Journal, listOf, type SeenToken } from "./model";
import type { Editing, Subject, Tab } from "./session";

/** Where a result takes whoever chooses it. */
export type Place =
  | { to: "scene" | "journal" | "tab" | "do"; id: string }
  | { to: "token"; id: string; sceneId: string }
  | { to: "sheet"; kind: "character" | "npc"; id: string }
  | { to: "subject"; subject: Subject }
  | { to: "edit"; editing: Editing };

export interface Found {
  key: string;
  name: string;
  /** What it is, such as a spell. */
  detail: string;
  place: Place;
}

export const MOST_FOUND = 12;
const EDITED = ["encounter", "random-table", "deck", "clock", "container", "playlist", "record"] as const;

type Named = { id: string; name: string };

/** Everything that this person can go to. It only reads what already reached the page. */
export function everything(
  entries: Entries,
  content: Pick<Content, "spells" | "items" | "feats">,
  { isGm, controls, tabs }: { isGm: boolean; controls(id: string): boolean; tabs: readonly Tab[] },
): Found[] {
  const one = (key: string, name: string, detail: string, place: Place): Found => ({ key, name, detail, place });
  const kind = (id: string) => t.kinds[id] ?? id;
  const named = (of: string) => listOf<Named>(entries, of);
  const sheets = (["character", "npc"] as const).flatMap((of) =>
    named(of)
      .filter(({ id }) => isGm || of === "npc" || controls(id))
      .map(({ id, name }) => one(`${of}:${id}`, name, kind(of), { to: "sheet", kind: of, id })),
  );
  const subjects = [
    ["spell", content.spells],
    ["item", content.items],
    ["feat", content.feats],
  ] as const;
  return [
    ...tabs.map((id) => one(`tab:${id}`, t.tabs[id], t.finder.tab, { to: "tab", id })),
    ...Object.entries(t.finder.actions).map(([id, name]) => one(`do:${id}`, name, t.finder.action, { to: "do", id })),
    ...named("scene").map(({ id, name }) => one(`scene:${id}`, name, kind("scene"), { to: "scene", id })),
    ...sheets,
    ...listOf<SeenToken>(entries, "token").map(({ id, name, sceneId }) =>
      one(`token:${id}`, name, kind("token"), { to: "token", id, sceneId }),
    ),
    ...listOf<Journal>(entries, "journal").map(({ id, title }) =>
      one(`journal:${id}`, title, kind("journal"), { to: "journal", id }),
    ),
    ...(isGm
      ? EDITED.flatMap((of) =>
          named(of).map(({ id, name }) =>
            one(`${of}:${id}`, name, kind(of), { to: "edit", editing: { kind: of, id } }),
          ),
        )
      : []),
    ...subjects.flatMap(([of, list]) =>
      [...list.values()].map(({ id, name }) =>
        one(`${of}:${id}`, name, kind(of), { to: "subject", subject: { kind: of, id } }),
      ),
    ),
  ];
}

/** The best ones first: those whose name begins with the text, and what is closest to the table. */
export function find(all: readonly Found[], text: string): Found[] {
  const wanted = text.trim();
  if (!wanted) return [];
  const begins = ({ name }: Found) => {
    const [head, start] = [name.slice(0, wanted.length), wanted];
    return head.localeCompare(start, undefined, { sensitivity: "base" }) === 0 ? 0 : 1;
  };
  return all
    .filter(({ name, detail }) => matchesSearch(`${name} ${detail}`, wanted))
    .map((found, index) => ({ found, index, rank: begins(found) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .slice(0, MOST_FOUND)
    .map(({ found }) => found);
}
