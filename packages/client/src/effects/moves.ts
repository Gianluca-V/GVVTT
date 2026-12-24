import { flames, motes, particles, shape, shine, smoke, type Tint } from "./brush";
import type { Colors, Layer, Particles, Shape, Sprite } from "./types";

/**
 * What the magic of the table is made of: each move is a few layers with a moment to begin. An
 * action lasts between one second and three, so that nobody waits for it.
 */

export type Who = "self" | "target";
export type Hue = Tint | Colors;
type Layers = readonly Layer[];

/** When most spells leave the hands of who casts them. */
export const READY = 0.3;
/** Seconds that something thrown is in the air. */
export const FLIGHT = 0.45;
export const LANDED = READY + FLIGHT;

/** The hues of what has every color. */
export const RAINBOW = ["fire", "gold", "green", "blue", "violet"] as const satisfies readonly Tint[];

/** A light that is gone before anybody can look at it. */
export const flash = (hue: Hue, size: number, start: number, on: Who = "target", y = 0.45): Particles =>
  shine(hue, size, { on, start, lasts: 0.03, life: [0.32, 0.32], at: [0, y, 0], alpha: 1, fade: [0, 0.9] });

/** The circle of a spell: under whoever casts it, most times. */
export const circle = (hue: Hue, { start = 0, lasts = 1.1, radius = 0.85, points = 6, on = "self" as Who } = {}): Layers => [
  shape("rune", hue, [radius, radius], { on, start, lasts, detail: points, spin: 0.5, fade: [0.05, 0.4] }),
  motes(hue, 14, { on, start, lasts: lasts * 0.6, life: [0.5, 0.9], area: [0.5, 0.1, 0.5], at: [0, 0.1, 0], velocity: [0, 0.8, 0] }),
];

interface Hit {
  on?: Who;
  size?: number;
  sprite?: Sprite;
  count?: number;
}
/** Something arrives to one person. */
export const impact = (hue: Hue, start = LANDED, { on = "target", size = 1, sprite = "spark", count = 26 }: Hit = {}): Layers => [
  flash(hue, 0.55 * size, start, on),
  particles(sprite, count, hue, {
    ...{ on, start, lasts: 0.06, life: [0.35, 0.8], at: [0, 0.45, 0], outward: 1.7 * size, gravity: -1.6, drag: 1.2 },
    ...(sprite === "spark"
      ? { size: [0.07 * size, 0.02], stretch: 0.05 }
      : { size: [0.09 * size, 0.05 * size], spin: 4, glow: 0.5 }),
  }),
  shape("ring", hue, [0.1, 0.75 * size], { on, start, lasts: 0.5, width: 0.3 }),
];

interface Flight {
  start?: number;
  time?: number;
  size?: number;
  arc?: number;
  /** What it looks like, besides a light. */
  sprite?: Sprite;
  trail?: Sprite;
  count?: number;
  spin?: number;
  glow?: number;
}
/** Something goes from one person to another and leaves a trail. */
export const missile = (
  hue: Hue,
  { start = READY, time = FLIGHT, size = 0.22, arc = 0, sprite, trail = "spark", count = 1, spin = 0, glow = 1 }: Flight = {},
): Layers =>
  Array.from({ length: count }, (_, index) => {
    const ride = { route: "ride", start: start + index * 0.14, lasts: time, life: [1, 1], uneven: 0, fade: [0, 0], at: [0, 0, 0], arc } as const;
    return [
      shine(hue, size * 1.7, { ...ride, alpha: 0.7 * glow }),
      particles(sprite ?? "soft", 1, sprite ? hue : ["#ffffff"], { ...ride, size: [size, size], spin, upright: true, glow: sprite ? 0.5 * glow : 1 }),
      particles(trail, 60, hue, {
        ...{ route: "trail", start: ride.start, lasts: time, life: [0.25, 0.65], size: [size * 0.75, 0.02], outward: 0.22, arc },
        ...(trail === "smoke" ? { glow: 0.2, alpha: 0.6 } : {}),
      }),
    ];
  }).flat();

/** Many small things at once, each one by its own way. */
export const volley = (hue: Hue, sprite: Sprite, count: number, { start = READY, bow = 0.5, size = 0.09, arc = 0, lasts = 0.25, stretch = 0 } = {}): Layers => [
  particles(sprite, count, hue, {
    ...{ route: "flight", start, lasts, life: [0.4, 0.55], size: [size, size], bow, arc, stretch, uneven: 0.2, fade: [0.05, 0.05], glow: sprite === "spark" ? 1 : 0.5 },
  }),
];

export const beam = (hue: Hue, { start = READY, lasts = 0.7, width = 0.16 } = {}): Layers => [
  shape("beam", hue, [width, width * 0.5], { start, lasts, fade: [0.05, 0.4] }),
  shine(hue, 0.3, { start, lasts, life: [0.3, 0.3], at: [0, 0.5, 0], alpha: 0.5, twinkle: 20 }),
];

export const arcs = (hue: Hue = "lightning", { start = READY, lasts = 0.6, count = 3, stray = 0.4, width = 0.16 } = {}): Layers => [
  shape("bolt", hue, [width, width * 0.5], { start, lasts, height: stray, detail: count, fade: [0, 0.4] }),
];

interface Blast {
  start?: number;
  sprite?: Sprite;
  count?: number;
  smoky?: boolean;
  on?: Who;
  glow?: number;
}
/** It fills some squares around a point. Its radius is in squares, whoever stands there. */
export const blast = (hue: Hue, radius: number, { start = LANDED, sprite = "flame", count = 80, smoky = false, on = "target", glow = 0.7 }: Blast = {}): Layers => {
  const here = { on, start, fixed: true } as const;
  return [
    shine(hue, radius, { ...here, lasts: 0.03, life: [0.4, 0.4], at: [0, 0.4, 0], alpha: 0.9, fade: [0, 0.9] }),
    particles(sprite, count, hue, {
      ...{ ...here, lasts: 0.1, life: [0.5, 1.1], at: [0, 0.2, 0], outward: 3.4 * radius, drag: 3, above: true, glow },
      size: [0.06 * radius + 0.05, 0.13 * radius + 0.05],
      ...(["shard", "stone", "snow", "leaf"].includes(sprite) ? { spin: 5 } : {}),
    }),
    ...(smoky
      ? [smoke("smoke", 0.3 * radius, 0.6, { ...here, start: start + 0.2, lasts: 0.2, count: 26, outward: 0.7 * radius, drag: 1, size: [0.15 * radius, 0.4 * radius], life: [0.9, 1.6], alpha: 0.5 })]
      : []),
    shape("ring", hue, [0.2, radius], { ...here, lasts: 0.6, width: 0.22 }),
    shape("light", hue, [radius, radius * 1.15], { ...here, lasts: 0.9, fade: [0.03, 0.9], alpha: 0.8 }),
  ];
};

interface Spray {
  start?: number;
  lasts?: number;
  sprite?: Sprite;
  count?: number;
  /** How wide it is at the end, compared with its length. */
  wide?: number;
  size?: number;
  glow?: number;
  alpha?: number;
}
/** It comes out of somebody towards the front, some squares far. */
export const cone = (hue: Hue, length: number, { start = READY, lasts = 0.7, sprite = "flame", count = 130, wide = 1, size = 0.1, glow = 0.7, alpha = 0.8 }: Spray = {}): Layers => {
  const speed = length / 0.55;
  return [
    particles(sprite, count, hue, {
      ...{ start, lasts, fixed: true, life: [0.4, 0.62], at: [0, 0.5, 0.3], velocity: [0, 0, speed] },
      ...{ spread: [speed * 0.5 * wide, speed * 0.1, speed * 0.12], glow, alpha, fade: [0.08, 0.4] },
      size: [0.06, size * Math.min(4.5, 0.6 + length * 0.4)],
      ...(sprite === "spark" ? { stretch: 0.03 } : { spin: 2 }),
    }),
    flash(hue, 0.6, start, "self"),
  ];
};

interface Around {
  start?: number;
  lasts?: number;
  sprite?: Sprite;
  count?: number;
  size?: number;
  glow?: number;
}
/** Things that go up around somebody. */
export const rise = (hue: Hue, sprite: Sprite = "spark", on: Who = "target", { start = READY, lasts = 0.9, count = 16, size = 0.08, glow = 0.6 }: Around = {}): Layers => [
  particles(sprite, count, hue, {
    ...{ on, start, lasts, life: [0.7, 1.2], size: [size * 0.6, size], from: "disc", area: [0.4, 0, 0.4], at: [0, 0.1, 0] },
    ...{ velocity: [0, 0.9, 0], spread: [0, 0.3, 0], wobble: [0.05, 4], upright: true, glow },
  }),
];

/** Things that come down over somebody. */
export const fall = (hue: Hue, sprite: Sprite = "spark", on: Who = "target", { start = READY, lasts = 0.9, count = 18, size = 0.07, glow = 0.6 }: Around = {}): Layers => [
  particles(sprite, count, hue, {
    ...{ on, start, lasts, life: [0.6, 1], size: [size, size * 0.7], from: "disc", area: [0.4, 0.1, 0.4], at: [0, 1.5, 0] },
    ...{ velocity: [0, -1.5, 0], wobble: [0.06, 4], spin: 1, glow },
  }),
];

/** Things that close in around somebody. */
export const wrap = (hue: Hue, sprite: Sprite = "spark", on: Who = "target", { start = READY, lasts = 0.8, count = 30, size = 0.07, glow = 0.6 }: Around = {}): Layers => [
  particles(sprite, count, hue, {
    ...{ on, start, lasts, life: [0.6, 1], size: [size, size * 0.5], from: "ring", area: [0.85, 0.35, 0.85], at: [0, 0.5, 0] },
    ...{ swirl: 5, pull: 0.65, upright: sprite !== "spark", glow },
  }),
];

/** Things that leave somebody in every direction. */
export const scatter = (hue: Hue, sprite: Sprite = "spark", on: Who = "target", { start = READY, lasts = 0.3, count = 26, size = 0.07, glow = 0.6 }: Around = {}): Layers => [
  particles(sprite, count, hue, {
    ...{ on, start, lasts, life: [0.5, 1], size: [size, size * 0.4], at: [0, 0.5, 0], outward: 1.3, drag: 1.2, glow },
    ...(sprite === "spark" ? { stretch: 0.03 } : { upright: true }),
  }),
];

/** One big drawing over somebody, that says what happens. */
export const symbol = (sprite: Sprite, hue: Hue, on: Who = "target", { start = READY + 0.1, lasts = 1.4, size = 0.34 } = {}): Layers => [
  shine(hue, size * 1.5, { on, start, lasts: 0.01, life: [lasts, lasts], at: [0, 1.05, 0], velocity: [0, 0.14, 0], alpha: 0.25, fade: [0.15, 0.4] }),
  particles(sprite, 1, hue, {
    ...{ on, start, lasts: 0.01, life: [lasts, lasts], size: [size * 0.75, size], uneven: 0, upright: true },
    ...{ at: [0, 1.05, 0], velocity: [0, 0.14, 0], fade: [0.12, 0.35], glow: 0.35 },
  }),
];

/** A pillar of light around somebody. */
export const pillar = (hue: Hue, on: Who = "target", { start = READY, lasts = 1.3, height = 1.7, radius = 0.45 } = {}): Layers => [
  shape("column", hue, [radius, radius * 1.1], { on, start, lasts, height, fade: [0.15, 0.5], alpha: 0.8 }),
  shape("ring", hue, [radius * 0.6, radius * 1.4], { on, start, lasts: lasts * 0.7, width: 0.25 }),
];

export const dome = (hue: Hue, radius: number, on: Who = "self", { start = READY, lasts = 1.8, fixed = true, facets = 6 } = {}): Layers => [
  shape("dome", hue, [radius * 0.7, radius], { on, start, lasts, detail: facets, fixed, fade: [0.12, 0.4], alpha: 0.85 }),
  shape("ring", hue, [radius * 0.5, radius * 1.06], { on, start, lasts: 0.9, width: 0.14, fixed }),
];

/** Waves on the ground. */
export const waves = (hue: Hue, radius: number, on: Who = "self", { start = READY, count = 3, width = 0.2, every = 0.22 } = {}): Layers =>
  Array.from({ length: count }, (_, index) =>
    shape("ring", hue, [0.15, radius], { on, start: start + index * every, lasts: 0.9, width, fixed: true, alpha: 1 - index * 0.22 }),
  );

interface Ground {
  start?: number;
  lasts?: number;
  on?: Who;
  glow?: number;
  alpha?: number;
  detail?: number;
  speed?: number;
  spin?: number;
}
/** The ground changes, some squares around a point. */
export const ground = (kind: Shape["kind"], hue: Hue, radius: number, { start = READY, lasts = 2.2, on = "target", ...more }: Ground = {}): Shape =>
  shape(kind, hue, [radius * 0.45, radius], { on, start, lasts, fixed: true, fade: [0.1, 0.35], ...more });

/** Things that go on for a while over some squares. */
export const field = (hue: Hue, sprite: Sprite, radius: number, more: Partial<Omit<Particles, "kind">> = {}): Particles =>
  particles(sprite, Math.round(26 + radius * 16), hue, {
    ...{ on: "target", start: READY, lasts: 1.5, fixed: true, life: [0.6, 1.2], size: [0.08, 0.05] },
    ...{ from: "disc", area: [radius * 0.9, 0, radius * 0.9], at: [0, 0.1, 0], velocity: [0, 0.5, 0], glow: 0.6 },
    ...more,
  });

/** A cloud over some squares. */
export const cloud = (hue: Hue, radius: number, { start = READY, lasts = 1.4, on = "target" as Who, glow = 0.1, alpha = 0.55 } = {}): Layers => [
  shape("mist", hue, [radius * 0.5, radius * 1.1], { on, start, lasts: lasts + 1, fixed: true, glow, alpha: 0.7 }),
  particles("smoke", Math.round(24 + radius * 14), hue, {
    ...{ on, start, lasts, fixed: true, life: [0.9, 1.7], size: [0.18 * radius + 0.1, 0.32 * radius + 0.1] },
    ...{ from: "disc", area: [radius * 0.75, 0.2, radius * 0.75], at: [0, 0.35, 0], velocity: [0, 0.12, 0], swirl: 0.3, spin: 0.4, glow, alpha, fade: [0.3, 0.5] },
  }),
];

/** Somebody comes from nowhere: a circle opens and something rises from it. */
export const summon = (hue: Hue, sprite: Sprite = "spark", radius = 0.9, { on = "target" as Who, points = 7 } = {}): Layers => [
  shape("rune", hue, [radius, radius], { on, start: READY, lasts: 2, detail: points, spin: 0.8, fade: [0.05, 0.3] }),
  shape("whirl", hue, [0.1, radius * 0.7], { on, start: READY + 0.3, lasts: 1.5, detail: 4, fade: [0.2, 0.4] }),
  ...pillar(hue, on, { start: READY + 0.6, lasts: 1.1, height: 1.6, radius: radius * 0.5 }),
  ...rise(hue, sprite, on, { start: READY + 0.6, count: 18 }),
];

/** Somebody disappears in a light, here or where they arrive. */
export const blink = (hue: Hue, on: Who, start = READY, { sprite = "spark" as Sprite } = {}): Layers => [
  shape("ring", hue, [0.8, 0.08], { on, start, lasts: 0.35, width: 0.25 }),
  shape("column", hue, [0.42, 0.12], { on, start: start + 0.2, lasts: 0.6, height: 2, fade: [0.1, 0.6] }),
  particles(sprite, 40, hue, {
    ...{ on, start: start + 0.2, lasts: 0.25, life: [0.4, 0.8], size: [0.07, 0.02], from: "disc", area: [0.35, 0, 0.35], velocity: [0, 1.8, 0], glow: 0.8 },
    ...(sprite === "spark" ? { stretch: 0.05 } : {}),
  }),
];

/** Something stands up between two sides. Its length is in squares. */
export const wall = (hue: Hue, length: number, { start = READY, lasts = 2.2, height = 1.6, sprite = "spark" as Sprite, count = 60, glow = 0.6, detail = 0 } = {}): Layers => [
  shape("wall", hue, [length * 0.2, length / 2], { on: "target", start, lasts, height, fixed: true, detail, alpha: 0.75, glow, fade: [0.12, 0.35] }),
  particles(sprite, count, hue, {
    ...{ on: "target", start, lasts: lasts * 0.6, fixed: true, life: [0.5, 1.1], size: [0.14, 0.07], from: "box", area: [length / 2, 0.1, 0.12], at: [0, 0.15, 0] },
    ...{ velocity: [0, height * 0.8, 0], glow, upright: sprite === "flame" },
  }),
];

/** Fire on somebody, or on some squares. */
export const burning = (hue: Hue, on: Who = "target", { start = READY, lasts = 1.2, width = 0.32, height = 1, fixed = false, count = 34 } = {}): Layers => [
  flames(hue, width, height, { on, start, lasts, count, fixed, size: [0.3, 0.08] }),
  shape("light", hue, [width * 2, width * 2.2], { on, start, lasts: lasts + 0.4, fixed, alpha: 0.6 }),
];

/** Something hits from above. */
export const strikeDown = (hue: Hue, start = READY, { radius = 0.3, height = 4 } = {}): Layers => [
  shape("column", hue, [radius, radius * 0.6], { on: "target", start, lasts: 0.8, height, fade: [0.05, 0.6] }),
  flash(hue, 0.9, start + 0.05, "target", 0.2),
  shape("light", hue, [radius * 3, radius * 3.6], { on: "target", start, lasts: 1, fade: [0.03, 0.85] }),
];

/** Marks on the body: a cut, claws or teeth. */
export const mark = (kind: "slash" | "claws" | "bite", hue: Hue, start = 0.1, { size = 0.62, on = "target" as Who } = {}): Layers => [
  shape(kind, hue, [size * 0.8, size], { on, start, lasts: 0.5, fade: [0.05, 0.5], spin: kind === "slash" ? 0.5 : 0 }),
];

