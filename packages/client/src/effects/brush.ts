import type { Colors, Layer, Particles, Shape } from "./types";

/** The colors of each kind of energy, from its heart to its edge. */
export const TINTS = {
  fire: ["#ffe27a", "#ff7a1c", "#b3200c"],
  cold: ["#f2fdff", "#8fdcff", "#3f86d8"],
  lightning: ["#ffffff", "#9fd0ff", "#4a63ff"],
  thunder: ["#eef2ff", "#a9b6e8", "#5b62a8"],
  acid: ["#f0ff8a", "#9fe02c", "#3f8f1c"],
  poison: ["#d2f26a", "#6fb52f", "#2f5e1c"],
  necrotic: ["#c8f7c2", "#5a8f6a", "#1c1026"],
  radiant: ["#ffffff", "#ffe9a0", "#ffb52e"],
  force: ["#ffffff", "#c9a4ff", "#7a4cf0"],
  psychic: ["#ffe3fb", "#ff7ad8", "#8b2fc4"],
  physical: ["#ffffff", "#dfe4ea", "#8a929c"],
  blood: ["#e8433a", "#a81820", "#4a060c"],
  heal: ["#f4ffe0", "#8ff29a", "#37b36a"],
  nature: ["#e4f59a", "#7cc24a", "#3c7a2c"],
  arcane: ["#e6f0ff", "#7fa8ff", "#5a4cf0"],
  charm: ["#fff0f6", "#ff9ac4", "#e0457f"],
  dream: ["#f0e6ff", "#a99aff", "#4f49b8"],
  illusion: ["#ffd9f6", "#9af0ff", "#b48aff"],
  mind: ["#fff7d0", "#8ee6e0", "#3a86b8"],
  ward: ["#ffffff", "#9fd8ff", "#4a8fe0"],
  earth: ["#d8b88a", "#9a7650", "#54402c"],
  water: ["#f0fdff", "#6cc4ee", "#2468b0"],
  wind: ["#ffffff", "#d8ecee", "#9fbcc4"],
  shadow: ["#6a5a8a", "#2c2040", "#08060e"],
  fey: ["#ffffff", "#b6ffb0", "#ff9ae0"],
  gold: ["#fffbe0", "#ffd45a", "#c8861c"],
  smoke: ["#8a8480", "#56514e", "#2c2927"],
  dust: ["#d9c8ae", "#a8967c", "#6e614f"],
  steam: ["#ffffff", "#dfe8ea", "#b8c4c8"],
  green: ["#a8ff8a", "#3fe06a", "#0c7a44"],
  blue: ["#a8e4ff", "#3f98ff", "#1c34c8"],
  violet: ["#f0b0ff", "#b04aff", "#4a1496"],
} as const satisfies Record<string, Colors>;
export type Tint = keyof typeof TINTS;

export const tintOf = (tint: Tint | Colors): Colors =>
  typeof tint === "string" ? TINTS[tint] : tint;

type More = Partial<Omit<Particles, "kind">>;

export const particles = (
  sprite: Particles["sprite"],
  count: number,
  tint: Tint | Colors,
  more: More & Pick<Particles, "life" | "size">,
): Particles => ({ kind: "particles", sprite, count, colors: tintOf(tint), ...more });

export const shape = (
  kind: Shape["kind"],
  tint: Tint | Colors,
  radius: Shape["radius"],
  more: Partial<Omit<Shape, "kind">> = {},
): Shape => ({ kind, colors: tintOf(tint), radius, ...more });

/** Tongues of fire that rise from the ground. */
export const flames = (tint: Tint | Colors, width = 0.22, height = 1, more: More = {}): Particles =>
  particles("flame", 26, tint, {
    life: [0.45, 0.9],
    size: [0.24 * Math.min(1.4, 0.6 + width * 2) , 0.06],
    from: "disc",
    area: [width, 0, width],
    at: [0, 0.12, 0],
    velocity: [0, 0.75 * height, 0],
    spread: [0.08, 0.25 * height, 0.08],
    pull: 0.35,
    upright: true,
    fade: [0.12, 0.55],
    glow: 0.55,
    alpha: 0.62,
    ...more,
  });

export const smoke = (tint: Tint | Colors, width = 0.15, height = 1, more: More = {}): Particles =>
  particles("smoke", 16, tint, {
    life: [1.8, 3.2],
    size: [0.14, 0.5],
    from: "disc",
    area: [width, 0, width],
    at: [0, 0.35, 0],
    velocity: [0.06, 0.55 * height, 0],
    spread: [0.08, 0.12, 0.08],
    glow: 0,
    alpha: 0.5,
    spin: 0.4,
    fade: [0.25, 0.6],
    ...more,
  });

/** Bright dots that fly up and fall. */
export const sparks = (tint: Tint | Colors, count = 18, more: More = {}): Particles =>
  particles("spark", count, tint, {
    life: [0.6, 1.5],
    size: [0.045, 0.015],
    from: "disc",
    area: [0.2, 0, 0.2],
    velocity: [0, 1.1, 0],
    spread: [0.4, 0.5, 0.4],
    gravity: -0.5,
    wobble: [0.06, 5],
    ...more,
  });

/** Lights that float without hurry. */
export const motes = (tint: Tint | Colors, count = 20, more: More = {}): Particles =>
  particles("spark", count, tint, {
    life: [2, 4],
    size: [0.045, 0.03],
    from: "ball",
    area: [0.5, 0.4, 0.5],
    at: [0, 0.5, 0],
    velocity: [0, 0.08, 0],
    wobble: [0.15, 1.4],
    twinkle: 4,
    fade: [0.3, 0.4],
    ...more,
  });

/** A light with nothing inside. */
export const shine = (tint: Tint | Colors, size: number, more: More = {}): Particles =>
  particles("soft", 1, tint, {
    life: [2, 2],
    size: [size, size],
    uneven: 0,
    fade: [0, 0],
    at: [0, 0.3, 0],
    alpha: 0.5,
    ...more,
  });

export const all = (...layers: readonly (Layer | readonly Layer[])[]) => ({ layers: layers.flat() });
