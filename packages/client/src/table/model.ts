import type {
  Character,
  CharacterSheet,
  Condition,
  Content,
  Figure,
  Item,
  LightRadius,
  NpcSheet,
  Sides,
  Size,
  Test,
  Wall,
} from "@gvvtt/rules";
import { brighterOf, createContent, createSrdPack, publicItem, sidesOf, SPANISH_SRD, squaresOf } from "@gvvtt/rules";
import type { ActorRef, EntityOf, RollResult, Scene, SceneVision, TokenDetails } from "@gvvtt/server";

export type Entries = ReadonlyMap<string, unknown>;
export type Position = { x: number; y: number; elevation: number };
export type Health = "healthy" | "bloodied" | "down";

/** Players get only the public part of the characters of others. */
export type SeenCharacter = Pick<Character, "id" | "name" | "classes"> & Partial<Character>;
/** Without what only the GM knows, and without what older campaigns do not have. */
export type SeenScene = Omit<
  Scene,
  "gmNotes" | "visible" | "walls" | "light" | "autoVision"
> &
  Partial<Scene> & {
    /** The doors that a player knows. The GM has all the walls instead. */
    doors?: Wall[];
  };
export type Journal = Omit<EntityOf<"journal">, "visibility"> &
  Partial<Pick<EntityOf<"journal">, "visibility">> & {
    /** For players: who wrote it, and what they can do with it. */
    by?: string;
    own?: boolean;
    canWrite?: boolean;
  };
export type Campaign = Pick<EntityOf<"campaign">, "id" | "name" | "synopsis"> &
  Partial<EntityOf<"campaign">>;
export type SeenPlayer = EntityOf<"player"> & { self?: boolean };
export type Unavailable = { unavailable: true };

export interface SeenToken {
  id: string;
  sceneId: string;
  name: string;
  size: Size;
  position: Position;
  /** Its height in feet, when what is drawn has another scale. */
  feetUp?: number;
  image?: string;
  color: string;
  hidden: boolean;
  /** Missing when it gives off no light. */
  light?: LightRadius;
  /** What it lights around it, counting what its character has equipped. */
  glow?: LightRadius;
  /** Missing when it is only a marker, or when a player may not know who it is. */
  actor?: ActorRef;
  /** Its free sheet. */
  record?: string;
  /** The token that it walks behind. */
  follows?: string;
  /** The token that takes it along. Only for the GM. */
  attachedTo?: string;
  conditions: Condition[];
  /** States that are not in the manual. */
  statuses?: string[];
  /** The drawing of a token without an image. */
  emblem?: string;
  /** The model that it is drawn with instead, the same in 2D and in 3D. */
  model?: string;
  /** The model that somebody uploaded for it. It goes before the other. */
  figure?: Figure;
  /** The squares of a floor, when it is not a square of its size. */
  area?: Sides;
  /** Degrees that the model is turned clockwise. */
  rotation?: number;
  /** Part of the place, like a wall: nobody moves it by accident. */
  fixed?: boolean;
  /** What a player knows of it. The GM has the whole token instead. */
  details?: TokenDetails;
  description?: string;
  gmNotes?: string;
  shows?: EntityOf<"token">["shows"];
  /** Only for the GM: players hear it without knowing from where. */
  sound?: EntityOf<"token">["sound"];
  health?: Health;
  /** When it draws its hit points, unlike the others. */
  bar?: EntityOf<"token">["bar"];
  /** Only for the GM and the owner. */
  hp?: { current: number; max: number };
}

/** What is only fire, rain or light has no shape of its own. */
export { isFigure, isParticles, walks } from "@gvvtt/rules";

export interface SeenCombat {
  id: string;
  round: number;
  entries: { tokenId: string; total: number }[];
  /** `null` when somebody hidden is acting. */
  currentTokenId: string | null;
  /** Only for the GM: those that used a legendary action in this turn. */
  acted?: string[];
  /** Feet that each one spent in this turn. Players only know their own. */
  walked?: Record<string, number>;
}

export interface SeenRoll {
  id: number;
  at: string;
  actorName: string;
  targetName?: string;
  targetTokenId?: string;
  /** The request whose results tell who takes it. */
  requestId?: string;
  secret?: boolean;
  /** Missing when only the total is public. */
  result?: RollResult;
  kind?: RollResult["kind"];
  total?: number;
  /** Only the GM knows what came out. */
  blind?: true;
  /** What a blind roll was for. */
  test?: Test;
  /** Whose roll it is, for the GM and for whoever rolled it. */
  actor?: ActorRef;
  /** Somebody typed what their real dice showed. */
  byHand?: true;
  /** The roll that this one replaces. */
  again?: number;
  /** The colors that whoever rolled chose for their dice. */
  dice?: { body: string; ink: string };
}

export interface HistoryItem {
  id: number;
  at: string;
  author: string;
  label: string;
  undoes: number | null;
  undone: boolean;
}

export interface TrashItem {
  kind: string;
  id: string;
  name: string;
  deletedAt: string;
}

/** Everything of one kind, such as `character`. */
export function listOf<T>(entries: Entries, kind: string): T[] {
  const found: T[] = [];
  for (const [key, value] of entries) if (key.startsWith(`${kind}:`)) found.push(value as T);
  return found;
}

export const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
export const newestFirst = (a: { id: number }, b: { id: number }) => b.id - a.id;

export function sheetOf(
  entries: Entries,
  { kind, id }: ActorRef,
): CharacterSheet | NpcSheet | Unavailable | undefined {
  return entries.get(`sheet:${kind}:${id}`) as CharacterSheet | NpcSheet | Unavailable | undefined;
}

export function isUsable<T extends object>(sheet: T | Unavailable | undefined): sheet is T {
  return sheet !== undefined && !("unavailable" in sheet);
}

type RawToken = Omit<SeenToken, "conditions" | "hidden"> &
  Partial<Pick<SeenToken, "conditions" | "hidden">> & {
    characterId?: string;
    /** Of a creature that obeys this person. */
    npcId?: string;
  };

export function tokensOf(entries: Entries, sceneId: string): SeenToken[] {
  return listOf<RawToken>(entries, "token")
    .filter((token) => token.sceneId === sceneId)
    .map(({ characterId, npcId, ...token }) => {
      const actor =
        token.actor ??
        (characterId ? { kind: "character" as const, id: characterId } : undefined) ??
        (npcId ? { kind: "npc" as const, id: npcId } : undefined);
      const glow = token.glow ?? token.light;
      const base = {
        ...token,
        ...(glow ? { glow } : {}),
        hidden: token.hidden ?? false,
        conditions: token.conditions ?? [],
        ...(actor ? { actor } : {}),
      };
      // The GM and the owner have the sheet, so they see exact numbers.
      const sheet = actor ? sheetOf(entries, actor) : undefined;
      if (!isUsable(sheet)) return base;
      const [current, max] = [sheet.currentHp, sheet.maxHp.total];
      const health = current <= 0 ? "down" : current * 2 <= max ? "bloodied" : "healthy";
      const own = actor && (entries.get(`${actor.kind}:${actor.id}`) as Partial<Character>);
      const lasting = own?.activeEffects?.map(({ name }) => name) ?? [];
      const statuses = own?.statuses ? [...own.statuses, ...lasting] : (token.statuses ?? []);
      const brightest = brighterOf(glow, sheet.light);
      return { ...base, ...(brightest ? { glow: brightest } : {}), statuses, conditions: sheet.conditions, health, hp: { current, max } };
    });
}

/** What this person sees now and has seen before, in a scene with automatic vision. */
export function visionOf(entries: Entries, sceneId: string): SceneVision | undefined {
  return entries.get(`vision:${sceneId}`) as SceneVision | undefined;
}

/** Feet that somebody moves in a turn, as far as this person knows. */
export function speedOf(
  entries: Entries,
  { actor, position }: Pick<SeenToken, "actor" | "position">,
): number | undefined {
  if (!actor) return undefined;
  const sheet = entries.get(`sheet:${actor.kind}:${actor.id}`) as
    | { speed: number; movement?: string; form?: { movement: string } }
    | Unavailable
    | undefined;
  if (!isUsable(sheet)) return undefined;
  // In the air counts how fast it flies, which only its text says.
  const flying = /(?:volar|fly)\D*(\d+)/i.exec(sheet.form?.movement ?? sheet.movement ?? "")?.[1];
  return position.elevation > 0 && flying ? Number(flying) : sheet.speed;
}

export function combatOf(entries: Entries, sceneId: string): SeenCombat | undefined {
  const combat = entries.get(`combat:${sceneId}`) as (SeenCombat & { turn?: number }) | undefined;
  if (!combat || combat.turn === undefined) return combat;
  return { ...combat, currentTokenId: combat.entries[combat.turn]?.tokenId ?? null };
}

const SRD = createSrdPack(SPANISH_SRD);
const CUSTOM_KINDS = ["species", "class", "subclass", "background", "feat", "item", "spell"] as const;

/**
 * The manual plus the custom content that this person can see. Reading the manual is slow, so the
 * result is kept until the custom content changes.
 */
export function createContentReader(): (entries: Entries, isGm: boolean) => Content {
  let last: { custom: unknown[]; isGm: boolean; content: Content } | undefined;
  return (entries, isGm) => {
    const custom = CUSTOM_KINDS.flatMap((kind) => listOf<unknown>(entries, kind));
    const same =
      last?.isGm === isGm &&
      last.custom.length === custom.length &&
      last.custom.every((entity, index) => entity === custom[index]);
    if (!last || !same) last = { custom, isGm, content: readContent(entries, isGm) };
    return last.content;
  };
}

function readContent(entries: Entries, isGm: boolean): Content {
  try {
    const content = createContent(SRD, {
      species: listOf(entries, "species"),
      classes: listOf(entries, "class"),
      subclasses: listOf(entries, "subclass"),
      backgrounds: listOf(entries, "background"),
      feats: listOf(entries, "feat"),
      items: listOf(entries, "item"),
      spells: listOf(entries, "spell"),
    });
    return isGm ? content : withoutRarities(content);
  } catch (error) {
    // Custom content from another version must not leave the table without a page.
    console.error("The custom content cannot be read", error);
    const content = createContent(SRD);
    return isGm ? content : withoutRarities(content);
  }
}

/** The page of a player must not even have at hand how rare the items of the manual are. */
function withoutRarities(content: Content): Content {
  return {
    ...content,
    items: new Map([...content.items].map(([id, item]) => [id, publicItem(item) as Item])),
  };
}

interface Occupied {
  size: Size;
  model?: string | undefined;
  area?: Sides | undefined;
  fixed?: boolean | undefined;
  position: { x: number; y: number };
}

/** The free space closest to a square, or the square itself when everything is taken. */
export function freeSquare(
  scene: { columns: number; rows: number },
  tokens: readonly Occupied[],
  wanted: { x: number; y: number },
  size: Size,
): { x: number; y: number } {
  const side = squaresOf(size);
  const [maxX, maxY] = [Math.max(0, scene.columns - side), Math.max(0, scene.rows - side)];
  const start = {
    x: Math.min(maxX, Math.max(0, wanted.x)),
    y: Math.min(maxY, Math.max(0, wanted.y)),
  };
  const isFree = (x: number, y: number) =>
    tokens.every((token) => {
      // Everything is over some floor.
      if (token.fixed) return true;
      const other = sidesOf(token);
      const { position } = token;
      return (
        x + side <= position.x ||
        position.x + other.columns <= x ||
        y + side <= position.y ||
        position.y + other.rows <= y
      );
    });
  for (let ring = 0; ring <= Math.max(maxX, maxY); ring++) {
    for (let y = start.y - ring; y <= start.y + ring; y++) {
      for (let x = start.x - ring; x <= start.x + ring; x++) {
        const onRing = Math.max(Math.abs(x - start.x), Math.abs(y - start.y)) === ring;
        if (onRing && x >= 0 && y >= 0 && x <= maxX && y <= maxY && isFree(x, y)) return { x, y };
      }
    }
  }
  return start;
}
