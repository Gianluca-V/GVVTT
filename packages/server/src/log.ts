import type { Kind } from "./entities";
import type { Change } from "./store";

export const LOG_CATEGORIES = [
  "roll",
  "combat",
  "character",
  "creature",
  "map",
  "content",
  "campaign",
  "player",
] as const;
export type LogCategory = (typeof LOG_CATEGORIES)[number];

export interface LogFilter {
  categories?: readonly LogCategory[] | undefined;
  by?: "gm" | "players" | undefined;
  playerId?: string | undefined;
  text?: string | undefined;
  cursor?: string | undefined;
  limit?: number | undefined;
}

export interface FieldChange {
  field: string;
  /** Only for values that are short enough to read, such as numbers, names and lists of them. */
  before?: string | number | boolean;
  after?: string | number | boolean;
}

export interface LoggedEntity {
  kind: Kind;
  id: string;
  name: string;
  action: "create" | "update" | "delete";
  fields: FieldChange[];
}

export interface LogEntry {
  key: string;
  source: "change" | "roll";
  id: number;
  at: string;
  author: string;
  /** Missing for the GM and the AI agent. */
  playerId?: string;
  category: LogCategory;
  label: string;
  undone: boolean;
  undoes?: number;
  entities: LoggedEntity[];
  /** The record of a roll. */
  roll?: unknown;
}

export interface LogPage {
  entries: LogEntry[];
  /** Missing on the last page. */
  next?: string;
}

/** The first one that a change touches gives it its category. */
const CATEGORIES: readonly (readonly [LogCategory, readonly Kind[]])[] = [
  ["combat", ["combat"]],
  ["player", ["player"]],
  ["character", ["character", "record"]],
  ["creature", ["npc"]],
  ["map", ["scene", "token", "template", "region", "layer", "drawing", "pin"]],
  ["campaign", [
      "campaign",
      "journal",
      "playlist",
      "random-table",
      "deck",
      "clock",
      "container",
      "encounter",
    ]],
];

type Data = Record<string, unknown>;
const parse = (text: string | null): Data | undefined => (text === null ? undefined : JSON.parse(text));

/** What the log needs to find a change later without reading everything that changed. */
export function indexOf(changes: readonly Change[]): {
  category: LogCategory;
  subjects: string;
  names: string;
} {
  // A new character also changes the list of its player, which is not what the change is about.
  const main = changes.some(({ kind }) => kind === "character")
    ? changes.filter(({ kind }) => kind !== "player")
    : changes;
  const kinds = new Set(main.map(({ kind }) => kind));
  const category =
    CATEGORIES.find(([, list]) => list.some((kind) => kinds.has(kind)))?.[0] ?? "content";
  const subjects = new Set<string>();
  const names = new Set<string>();
  for (const { kind, id, before, after } of main) {
    subjects.add(`${kind}:${id}`);
    const data = parse(after ?? before);
    if (!data) continue;
    names.add(nameOf(data, id));
    const actor = data.actor as { kind: string; id: string } | undefined;
    if (kind === "token" && actor) subjects.add(`${actor.kind}:${actor.id}`);
  }
  // Spaces at both ends, so that looking for one never finds a longer one.
  return { category, subjects: ` ${[...subjects].join(" ")} `, names: [...names].join(", ") };
}

const nameOf = (data: Data, id: string) => String(data.name ?? data.title ?? id);

const LONGEST = 120;
const MOST_FIELDS = 12;

function readable(value: unknown): string | number | boolean | undefined {
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "string") {
    return value.length > LONGEST ? `${value.slice(0, LONGEST)}…` : value;
  }
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) {
    return readable(value.join(", "));
  }
  return undefined;
}

export function describeEntity({ kind, id, before, after }: Change): LoggedEntity {
  const [old, next] = [parse(before), parse(after)];
  const name = nameOf(next ?? old ?? {}, id);
  if (!old || !next) return { kind, id, name, action: old ? "delete" : "create", fields: [] };
  const fields = [...new Set([...Object.keys(old), ...Object.keys(next)])]
    .filter((field) => JSON.stringify(old[field]) !== JSON.stringify(next[field]))
    .slice(0, MOST_FIELDS)
    .map((field): FieldChange => {
      const [was, is] = [readable(old[field]), readable(next[field])];
      return {
        field,
        ...(was === undefined ? {} : { before: was }),
        ...(is === undefined ? {} : { after: is }),
      };
    });
  return { kind, id, name, action: "update", fields };
}
