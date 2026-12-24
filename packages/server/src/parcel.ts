import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { CONTENT_KINDS, type EntityOf, KINDS, type Kind } from "./entities";
import { invalid, TableError } from "./errors";

/** Things of a campaign that travel together in a file, with the names of the files they use. */
export const ParcelSchema = z.object({
  format: z.literal("gvvtt"),
  version: z.literal(1),
  name: z.string().min(1).max(200),
  /** What was asked for: the whole campaign, or one thing with what it needs. */
  root: z.object({ kind: z.enum(KINDS), id: z.string() }).optional(),
  entities: z
    .array(z.object({ kind: z.enum(KINDS), data: z.record(z.string(), z.unknown()) }))
    .max(100_000),
});
export type Parcel = z.infer<typeof ParcelSchema>;

/** Kinds that somebody takes from one campaign to another. */
export const PORTABLE_KINDS = [
  ...["character", "npc", "scene", "journal", "playlist", "random-table", "deck", "clock", "encounter"],
  ...["container", "record", ...CONTENT_KINDS],
].filter((kind): kind is Kind => (KINDS as readonly string[]).includes(kind));

/** Where things come from: the campaign itself, or what a player sees of it. */
export interface Shelf {
  get(kind: Kind, id: string): object | undefined;
  list(kind: Kind): object[];
}

/** The kind that the ids of each field belong to, also when the field has a list of them. */
const FIELDS: Readonly<Record<string, Kind>> = {
  sceneId: "scene",
  tokenId: "token",
  acted: "token",
  follows: "token",
  attachedTo: "token",
  journalId: "journal",
  playlistId: "playlist",
  npcId: "npc",
  itemId: "item",
  weaponMasteries: "item",
  base: "item",
  weapons: "item",
  spellId: "spell",
  classId: "class",
  classes: "class",
  subclassId: "subclass",
  species: "species",
  background: "background",
  feat: "feat",
  feats: "feat",
  characterIds: "character",
  master: "character",
  playerId: "player",
  readers: "player",
  writers: "player",
  players: "player",
  record: "record",
};
/** Fields whose keys are ids. */
const KEYED: Readonly<Record<string, Kind>> = {
  spellUses: "spell",
  hitDiceSpent: "class",
  hands: "player",
  walked: "token",
};

/** Gives the id that takes the place of another one, or nothing to take it away. */
type Rename = (kind: Kind, id: string) => string | undefined;

/** The same data with other ids where it mentions other things. */
export function renamed<T>(data: T, rename: Rename): T {
  const walk = (value: unknown, field: string | undefined): unknown => {
    const kind = field === undefined ? undefined : FIELDS[field];
    if (typeof value === "string") return kind ? rename(kind, value) : value;
    if (Array.isArray(value)) {
      return value.flatMap((one) => {
        const next = walk(one, typeof one === "string" ? field : undefined);
        return next === undefined ? [] : [next];
      });
    }
    if (typeof value !== "object" || value === null) return value;
    const entries = Object.entries(value);
    const { kind: about, id } = value as { kind?: unknown; id?: unknown };
    if (entries.length === 2 && typeof id === "string" && (about === "npc" || about === "character")) {
      return { kind: about, id: rename(about, id) ?? id };
    }
    const keys = field === undefined ? undefined : KEYED[field];
    return Object.fromEntries(
      entries.flatMap(([key, one]) => {
        const name = keys ? rename(keys, key) : key;
        const next = walk(one, key);
        return name === undefined || next === undefined ? [] : [[name, next]];
      }),
    );
  };
  return walk(data, undefined) as T;
}

/** What a scene has on it, besides its creatures. */
const ON_SCENE = ["token", "layer", "drawing", "pin", "region"] as const;
/** What goes along with the thing that needs it. */
const FOLLOWED: ReadonlySet<Kind> = new Set([...CONTENT_KINDS, "npc", "journal", "playlist", "record"]);

/** One thing and all that it needs somewhere else, or everything there is. */
export function collect(shelf: Shelf, root?: { kind: Kind; id: string }): Parcel["entities"] {
  type Data = Record<string, unknown>;
  const all = (kind: Kind) => shelf.list(kind).map((data) => ({ kind, data: data as Data }));
  if (!root) return KINDS.flatMap(all);
  const first = shelf.get(root.kind, root.id) as Data | undefined;
  if (!first) throw new TableError("not-found", `There is no ${root.kind} "${root.id}"`);

  const taken = new Map<string, Parcel["entities"][number]>();
  const take = (kind: Kind, data: Data) => {
    const key = `${kind}:${data.id}`;
    if (taken.has(key)) return;
    taken.set(key, { kind, data });
    renamed(data, (other, id) => {
      const needed = FOLLOWED.has(other) ? (shelf.get(other, id) as Data | undefined) : undefined;
      if (needed) take(other, needed);
      return id;
    });
  };
  take(root.kind, first);
  if (root.kind === "scene") {
    for (const kind of ON_SCENE) {
      for (const thing of shelf.list(kind) as Data[]) {
        // Characters are one of a kind: they stay where they are.
        const { actor } = thing as Partial<EntityOf<"token">>;
        if (thing.sceneId === root.id && actor?.kind !== "character") take(kind, thing);
      }
    }
    for (const chest of shelf.list("container") as Data[]) {
      if (taken.has(`token:${chest.tokenId}`)) take("container", chest);
    }
  }
  return [...taken.values()];
}

const FILE = /[0-9a-f]{64}\.(?:png|jpg|webp|pdf|glb|mp3|ogg|wav|m4a|mp4|webm)/g;
/** The uploaded files that some things use. */
export const filesOf = (entities: Parcel["entities"]): string[] => [
  ...new Set(JSON.stringify(entities).match(FILE) ?? []),
];

export function readParcel(text: string): Parcel {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new TableError("invalid", "The file is damaged");
  }
  const parsed = ParcelSchema.safeParse(data);
  if (!parsed.success) throw invalid(parsed.error);
  return parsed.data;
}

/**
 * What comes from another campaign, with ids that are free in this one. Something that is already
 * here, and is the same, is not repeated.
 */
export function unpacked(
  { entities, root }: Pick<Parcel, "entities" | "root">,
  shelf: Shelf,
  freeId: (kind: Kind, id: string) => string,
): { entities: Parcel["entities"]; root?: { kind: Kind; id: string } } {
  const ids = new Map<string, string>();
  const isSame = ({ kind, data }: Parcel["entities"][number]) =>
    CONTENT_KINDS.has(kind) && isDeepStrictEqual(shelf.get(kind, String(data.id)), data);
  // Nobody was fighting here.
  const isLeft = ({ kind }: Parcel["entities"][number]) => ["campaign", "player", "combat"].includes(kind);
  const coming = entities.filter((one) => !isLeft(one) && !isSame(one));
  for (const { kind, data } of coming) {
    ids.set(`${kind}:${data.id}`, freeId(kind, String(data.id)));
  }
  const rename: Rename = (kind, id) =>
    // The players of another campaign are nobody here.
    kind === "player" ? undefined : (ids.get(`${kind}:${id}`) ?? id);
  /** Without the token that holds it, or who commands it, when they stay behind. */
  const alone = ({ kind, data }: Parcel["entities"][number]) => {
    const { tokenId, master, ...rest } = data;
    return {
      ...rest,
      ...(tokenId && (kind !== "container" || ids.has(`token:${tokenId}`)) ? { tokenId } : {}),
      ...(master && ids.has(`character:${master}`) ? { master } : {}),
    };
  };
  return {
    entities: coming.map(({ kind, data }) => ({
      kind,
      data: {
        ...renamed(alone({ kind, data }), rename),
        id: ids.get(`${kind}:${data.id}`),
        ...(kind === "scene" ? { visible: false } : {}),
      },
    })),
    ...(root ? { root: { kind: root.kind, id: ids.get(`${root.kind}:${root.id}`) ?? root.id } } : {}),
  };
}
