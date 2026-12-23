/** What a particle is drawn as. The order is the number that the shader knows each one by. */
export const SPRITES = [
  "soft", "spark", "smoke", "star", "bubble", "petal", "snow", "rune", "note", "drop",
  "flame", "shard", "heart", "skull", "wings", "dot", "circle", "eye", "cross", "up",
  "down", "sleep", "shield", "lock", "leaf", "feather", "hand", "question", "alert", "blade",
  "arrow", "stone", "key", "mask", "scale", "book",
] as const;
export type Sprite = (typeof SPRITES)[number];

/** Where particles are born. */
export const EMITTERS = ["point", "disc", "ring", "ball", "box", "shell"] as const;
export type Emitter = (typeof EMITTERS)[number];

/** How a layer goes from one end to the other. */
export const ROUTES = ["stay", "trail", "ride", "flight", "line"] as const;
/**
 * - `trail`: they are left behind by something that goes to the target.
 * - `ride`: they go along with it.
 * - `flight`: each one goes to the target by itself.
 * - `line`: they are all along the way.
 */
export type Route = (typeof ROUTES)[number];

/** Across, up and towards the front, in squares of an effect of one square. */
export type Triple = readonly [number, number, number];
/** The colors along a life. One or two are enough. */
export type Colors = readonly [string, string?, string?];

interface Moment {
  /** Who it happens to. */
  on?: "self" | "target" | "scene";
  /** Seconds until it begins. */
  start?: number;
  /** Seconds that it goes on. Without them, it never ends. */
  lasts?: number;
  /** Seconds until it happens again. */
  every?: number;
  /** From 0, which covers what is behind, to 1, which only adds light. */
  glow?: number;
  alpha?: number;
  /** Its measures are squares, whatever the size of who it happens to. */
  fixed?: boolean;
}

export interface Particles extends Moment {
  kind: "particles";
  sprite: Sprite;
  /** For the whole scene, how many there are in each square. */
  count: number;
  colors: Colors;
  /** Seconds that each one lives, at least and at most. */
  life: readonly [number, number];
  /** At birth and at the end. */
  size: readonly [number, number];
  /** How different their sizes are, from 0 to 1. */
  uneven?: number;
  from?: Emitter;
  /** Half of the measures of where they are born. */
  area?: Triple;
  at?: Triple;
  velocity?: Triple;
  /** What is added to the velocity of each one, at most. */
  spread?: Triple;
  /** Speed away from the middle. */
  outward?: number;
  /** Only upwards from the middle. */
  above?: boolean;
  /** Squares per second, each second. Negative falls. */
  gravity?: number;
  drag?: number;
  /** Radians per second around the middle. */
  swirl?: number;
  /** From 0 to 1, how close to the middle they end. */
  pull?: number;
  /** How far they stray, and how often. */
  wobble?: readonly [number, number];
  /** The parts of the life that it takes to appear and to disappear. */
  fade?: readonly [number, number];
  /** Radians per second. */
  spin?: number;
  /** They are not turned when they are born. */
  upright?: boolean;
  /** Seconds of its way that the drawing is as long as. */
  stretch?: number;
  /** On the ground instead of facing whoever looks. */
  flat?: boolean;
  twinkle?: number;
  route?: Route;
  /** Squares that the way rises in the middle. */
  arc?: number;
  /** Squares that each one strays from the way. */
  bow?: number;
}

/** Drawings on the ground. */
export const GROUNDS = [
  "ring", "rune", "mist", "water", "lava", "ice", "web", "shade", "cracks", "light", "whirl", "growth",
] as const;
/** What stands on the ground, around or beside somebody. */
export const SOLIDS = ["dome", "column", "wall"] as const;
/** From one place to another. */
export const RIBBONS = ["beam", "bolt"] as const;
/** Facing whoever looks. */
export const SIGNS = ["slash", "claws", "bite"] as const;

export interface Shape extends Moment {
  kind:
    | (typeof GROUNDS)[number]
    | (typeof SOLIDS)[number]
    | (typeof RIBBONS)[number]
    | (typeof SIGNS)[number];
  colors: Colors;
  /** At the beginning and at the end. The width, for what goes from one place to another. */
  radius: readonly [number, number];
  /** For what stands, and for how much a bolt strays. */
  height?: number;
  /** The radius of the top of a column, compared with the one of its base. */
  top?: number;
  at?: Triple;
  /** Radians per second. */
  spin?: number;
  /** Points of a rune, facets of a dome, bolts at once. */
  detail?: number;
  fade?: readonly [number, number];
  /** How fast its drawing moves. */
  speed?: number;
  /** Thickness of a ring, from 0 to 1. */
  width?: number;
}

export type Layer = Particles | Shape;

export interface Effect {
  layers: readonly Layer[];
}

/** Somewhere on the table: across, down and up, in squares. */
export interface Spot {
  x: number;
  y: number;
  z: number;
  /** Squares per side of who is there. */
  side: number;
  /** Radians, clockwise as seen from above. */
  turn: number;
}

/** Seconds until everything has disappeared, or infinity. */
export function lengthOf({ layers }: Effect): number {
  return Math.max(0, ...layers.map(endOf));
}

export function endOf(layer: Layer): number {
  if (layer.lasts === undefined || layer.every !== undefined) return Number.POSITIVE_INFINITY;
  const start = layer.start ?? 0;
  if (layer.kind !== "particles" || layer.route === "ride") return start + layer.lasts;
  return start + layer.lasts + layer.life[1];
}

/** Whether it covers the whole scene, whatever the size of its token. */
export const isWide = ({ layers }: Effect): boolean => layers.some(({ on }) => on === "scene");
