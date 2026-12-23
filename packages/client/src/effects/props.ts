import { all, flames, motes, particles, shape, shine, smoke, sparks } from "./brush";
import type { Effect, Particles } from "./types";

type Falling = Partial<Omit<Particles, "kind">> & Pick<Particles, "life" | "size">;

/** Something that falls or drifts over the whole scene. Its count is for each square. */
const weather = (
  sprite: Particles["sprite"],
  count: number,
  colors: Particles["colors"],
  more: Falling,
): Particles => particles(sprite, count, colors, { on: "scene", ...more });

/** What each particle effect of the props looks like, by its id. */
export const PROP_EFFECTS: Readonly<Record<string, Effect>> = {
  // ---- Weather: over the whole scene, wherever its token is.
  "fx-sky-rain": all(
    weather("drop", 5, ["#cfe4f5", "#9fc0dc"], {
      ...{ life: [0.45, 0.6], size: [0.022, 0.022], area: [0, 0.6, 0], at: [0, 3.4, 0] },
      ...{ velocity: [0.7, -6, 0.3], stretch: 0.1, fade: [0.1, 0.05], glow: 0.4, alpha: 0.6 },
    }),
    weather("circle", 2, ["#d8ecfa"], {
      ...{ life: [0.4, 0.6], size: [0.02, 0.16], flat: true, at: [0, 0.03, 0], alpha: 0.45 },
    }),
  ),
  "fx-sky-storm": all(
    weather("drop", 9, ["#cfe4f5", "#8fb0cc"], {
      ...{ life: [0.35, 0.45], size: [0.026, 0.026], area: [0, 0.6, 0], at: [0, 3.6, 0] },
      ...{ velocity: [2.6, -8, 0.8], stretch: 0.1, fade: [0.1, 0.05], glow: 0.4, alpha: 0.65 },
    }),
    weather("circle", 3, ["#d8ecfa"], {
      ...{ life: [0.3, 0.5], size: [0.02, 0.18], flat: true, at: [0, 0.03, 0], alpha: 0.5 },
    }),
    shape("light", ["#dfeaff", "#9fb8ff"], [1.6, 1.6], {
      ...{ on: "scene", start: 2, lasts: 0.5, every: 7.3, fade: [0.05, 0.9], alpha: 0.55 },
    }),
    shape("light", ["#dfeaff", "#9fb8ff"], [1.6, 1.6], {
      ...{ on: "scene", start: 2.18, lasts: 0.7, every: 7.3, fade: [0.03, 0.9], alpha: 0.75 },
    }),
  ),
  "fx-sky-drizzle": all(
    weather("drop", 2, ["#cfe0ec"], {
      ...{ life: [0.7, 0.9], size: [0.014, 0.014], area: [0, 0.4, 0], at: [0, 3, 0] },
      ...{ velocity: [0.2, -3.8, 0.1], stretch: 0.07, fade: [0.15, 0.1], glow: 0.4, alpha: 0.5 },
    }),
    weather("circle", 0.7, ["#d8ecfa"], {
      ...{ life: [0.5, 0.8], size: [0.02, 0.12], flat: true, at: [0, 0.03, 0], alpha: 0.35 },
    }),
  ),
  "fx-sky-snow": all(
    weather("soft", 5, ["#ffffff"], {
      ...{ life: [4, 7], size: [0.05, 0.05], uneven: 0.7, area: [0, 0.8, 0], at: [0, 2.6, 0] },
      ...{ velocity: [0.15, -0.5, 0.05], wobble: [0.2, 1.3], fade: [0.15, 0.15], glow: 0.3 },
    }),
    weather("snow", 1.4, ["#ffffff", "#dff2ff"], {
      ...{ life: [4, 7], size: [0.1, 0.1], area: [0, 0.8, 0], at: [0, 2.6, 0], spin: 0.8 },
      ...{ velocity: [0.15, -0.5, 0.05], wobble: [0.25, 1.1], fade: [0.15, 0.15], glow: 0.3 },
    }),
  ),
  "fx-sky-blizzard": all(
    weather("soft", 8, ["#ffffff"], {
      ...{ life: [1, 1.8], size: [0.05, 0.05], uneven: 0.7, area: [0, 1, 0], at: [-1, 2, 0] },
      ...{ velocity: [4, -1.1, 0.8], stretch: 0.02, wobble: [0.2, 4], fade: [0.15, 0.2], glow: 0.3 },
    }),
    weather("smoke", 0.8, ["#eef6fa", "#dbe8ef"], {
      ...{ life: [1.5, 2.6], size: [0.9, 1.7], area: [0, 0.4, 0], at: [-1, 0.5, 0] },
      ...{ velocity: [2.6, 0, 0.4], glow: 0, alpha: 0.32, fade: [0.4, 0.5] },
    }),
  ),
  "fx-sky-hail": all(
    weather("stone", 2.2, ["#ffffff", "#cfe6f2"], {
      ...{ life: [0.42, 0.5], size: [0.045, 0.045], area: [0, 0.3, 0], at: [0, 3.3, 0] },
      ...{ velocity: [0.4, -7, 0.1], fade: [0.1, 0.02], glow: 0.2 },
    }),
    weather("stone", 2.2, ["#ffffff", "#cfe6f2"], {
      ...{ life: [0.3, 0.45], size: [0.04, 0.02], at: [0, 0.05, 0], glow: 0.2 },
      ...{ velocity: [0, 1.4, 0], spread: [0.7, 0.4, 0.7], gravity: -7 },
    }),
  ),
  "fx-sky-sandstorm": all(
    weather("smoke", 1.3, ["#d9b583", "#b98f5c", "#9a7446"], {
      ...{ life: [1.6, 2.8], size: [0.8, 1.7], area: [0, 0.5, 0], at: [-1, 0.6, 0] },
      ...{ velocity: [3, 0.1, 0.3], glow: 0, alpha: 0.42, fade: [0.4, 0.5] },
    }),
    weather("dot", 6, ["#f0d3a0", "#c89a62"], {
      ...{ life: [0.8, 1.4], size: [0.02, 0.02], area: [0, 0.8, 0], at: [-1, 0.9, 0] },
      ...{ velocity: [5, 0, 0.5], stretch: 0.03, wobble: [0.15, 6], glow: 0.2, alpha: 0.8 },
    }),
  ),
  "fx-sky-fogbank": all(
    weather("smoke", 0.9, ["#dfe4e4", "#cdd4d4"], {
      ...{ life: [8, 14], size: [1, 1.8], area: [0, 0.2, 0], at: [0, 0.3, 0] },
      ...{ velocity: [0.12, 0, 0.05], glow: 0, alpha: 0.26, spin: 0.05, fade: [0.35, 0.35] },
    }),
  ),
  "fx-sky-ashfall": all(
    weather("petal", 4, ["#8a8683", "#5d5956"], {
      ...{ life: [5, 9], size: [0.05, 0.04], area: [0, 0.9, 0], at: [0, 2.4, 0], spin: 1 },
      ...{ velocity: [0.12, -0.38, 0.05], wobble: [0.3, 1.2], glow: 0, fade: [0.15, 0.15] },
    }),
    weather("spark", 0.25, ["#ffb04a", "#e0501c"], {
      ...{ life: [3, 5], size: [0.035, 0.015], area: [0, 0.9, 0], at: [0, 1.8, 0] },
      ...{ velocity: [0.15, -0.3, 0.05], wobble: [0.3, 1.6], twinkle: 6 },
    }),
  ),
  "fx-sky-embers": all(
    weather("spark", 3, ["#ffd36a", "#ff7a1c", "#8a1c08"], {
      ...{ life: [2.5, 5], size: [0.045, 0.015], area: [0, 0.3, 0], at: [0, 0.3, 0] },
      ...{ velocity: [0.25, 0.65, 0], wobble: [0.3, 2.2], twinkle: 7, fade: [0.15, 0.5] },
    }),
  ),
  "fx-sky-blood-rain": all(
    weather("drop", 5, ["#d8302c", "#8a0c14"], {
      ...{ life: [0.45, 0.6], size: [0.026, 0.026], area: [0, 0.6, 0], at: [0, 3.4, 0] },
      ...{ velocity: [0.4, -6, 0.2], stretch: 0.09, fade: [0.1, 0.05], glow: 0.1, alpha: 0.8 },
    }),
    weather("circle", 1.6, ["#c0242a"], {
      ...{ life: [0.4, 0.7], size: [0.02, 0.15], flat: true, at: [0, 0.03, 0], glow: 0.1, alpha: 0.6 },
    }),
  ),
  "fx-sky-blossoms": all(
    weather("petal", 1.6, ["#ffd9e6", "#ffb0cc", "#f58fb4"], {
      ...{ life: [6, 10], size: [0.08, 0.08], area: [0, 0.9, 0], at: [0, 2.4, 0], spin: 1.2 },
      ...{ velocity: [0.35, -0.34, 0.1], wobble: [0.4, 1.1], glow: 0, fade: [0.12, 0.12] },
    }),
  ),
  "fx-sky-autumn": all(
    weather("leaf", 1.4, ["#e8a63a", "#c8602a", "#8f3a20"], {
      ...{ life: [5, 9], size: [0.1, 0.1], area: [0, 0.9, 0], at: [0, 2.4, 0], spin: 1.5 },
      ...{ velocity: [0.4, -0.4, 0.12], wobble: [0.45, 1.2], glow: 0, fade: [0.1, 0.12] },
    }),
  ),
  "fx-sky-firefly-night": all(
    weather("spark", 1, ["#f4ffa0", "#c8f04a", "#7fb82a"], {
      ...{ life: [4, 8], size: [0.07, 0.07], area: [0, 0.5, 0], at: [0, 0.8, 0] },
      ...{ wobble: [0.7, 0.8], twinkle: 3.2, fade: [0.3, 0.3] },
    }),
  ),
  "fx-sky-spore-air": all(
    weather("dot", 1.4, ["#d8f0b0", "#9fd07a"], {
      ...{ life: [6, 10], size: [0.028, 0.028], area: [0, 0.8, 0], at: [0, 0.9, 0] },
      ...{ velocity: [0.06, 0.06, 0], wobble: [0.35, 0.8], glow: 0.7, alpha: 0.8, fade: [0.3, 0.3] },
    }),
  ),
  "fx-sky-dust-air": all(
    weather("soft", 1.6, ["#fff0cf", "#e8d2a0"], {
      ...{ life: [6, 12], size: [0.03, 0.03], area: [0, 0.8, 0], at: [0, 0.9, 0], uneven: 0.7 },
      ...{ velocity: [0.05, -0.03, 0.02], wobble: [0.25, 0.7], twinkle: 1.4, fade: [0.3, 0.3] },
    }),
  ),
  "fx-sky-aurora": all(
    weather("soft", 0.4, ["#6affc0", "#4ab8ff", "#a86aff"], {
      ...{ life: [6, 11], size: [1.5, 2.4], area: [0, 0.3, 0], at: [0, 2, 0] },
      ...{ wobble: [0.9, 0.5], alpha: 0.2, fade: [0.45, 0.45] },
    }),
    weather("star", 0.3, ["#ffffff", "#bfe8ff"], {
      ...{ life: [2, 4], size: [0.08, 0.08], area: [0, 0.4, 0], at: [0, 2, 0], upright: true },
      ...{ twinkle: 5, alpha: 0.8 },
    }),
  ),
  "fx-sky-meteors": all(
    weather("spark", 0.12, ["#ffffff", "#ffd48a", "#ff7a2c"], {
      ...{ life: [0.7, 1.1], size: [0.07, 0.03], area: [0, 0.6, 0], at: [-1, 3, 0] },
      ...{ velocity: [4.4, -2.6, 0.8], stretch: 0.28, fade: [0.2, 0.4] },
    }),
    weather("star", 0.35, ["#ffffff", "#cfe0ff"], {
      ...{ life: [2, 4], size: [0.07, 0.07], area: [0, 0.4, 0], at: [0, 2, 0], upright: true },
      ...{ twinkle: 5, alpha: 0.7 },
    }),
  ),

  // ---- Ambience: a corner with a life of its own.
  "fx-fireflies": all(
    motes(["#f4ffa0", "#c8f04a", "#7fb82a"], 16, {
      size: [0.035, 0.035],
      wobble: [0.22, 1.1],
      twinkle: 3.4,
    }),
  ),
  "fx-dust-motes": all(
    motes(["#fff3d0", "#e8d2a0"], 34, { size: [0.016, 0.016], twinkle: 1.8, wobble: [0.1, 0.8] }),
  ),
  "fx-sunbeam": all(
    shape("column", ["#fff6cf", "#ffe08a"], [0.42, 0.42], {
      ...{ height: 2.2, top: 0.55, alpha: 0.5, speed: 0.1 },
    }),
    shape("light", ["#fff0b0", "#ffd86a"], [0.5, 0.5], { alpha: 0.5, speed: 0.3 }),
    motes(["#fff6d8", "#ffe39a"], 22, {
      ...{ size: [0.014, 0.014], area: [0.32, 0.7, 0.32], at: [0, 0.8, 0], twinkle: 2 },
    }),
  ),
  "fx-moonbeam": all(
    shape("column", ["#eaf4ff", "#8fb4ff"], [0.42, 0.42], {
      ...{ height: 2.2, top: 0.6, alpha: 0.5, speed: 0.1 },
    }),
    shape("light", ["#dcecff", "#7fa4f0"], [0.5, 0.5], { alpha: 0.6, speed: 0.3 }),
    particles("star", 8, ["#ffffff", "#bcd4ff"], {
      ...{ life: [2, 4], size: [0.05, 0.05], from: "ball", area: [0.35, 0.6, 0.35] },
      ...{ at: [0, 0.8, 0], upright: true, twinkle: 5 },
    }),
  ),
  "fx-petals": all(
    particles("petal", 16, ["#ffd9e6", "#ffb0cc", "#f58fb4"], {
      ...{ life: [3, 5], size: [0.05, 0.05], from: "disc", area: [0.5, 0.2, 0.5], at: [0, 1.4, 0] },
      ...{ velocity: [0.06, -0.32, 0], wobble: [0.15, 1.6], spin: 1.4, glow: 0, fade: [0.1, 0.15] },
    }),
  ),
  "fx-leaves": all(
    particles("leaf", 14, ["#e8a63a", "#c8602a", "#8f3a20"], {
      ...{ life: [2.5, 4.5], size: [0.06, 0.06], from: "ring", area: [0.38, 0.1, 0.38] },
      ...{ at: [0, 0.1, 0], velocity: [0, 0.22, 0], swirl: 2.2, wobble: [0.05, 3] },
      ...{ spin: 3, glow: 0, fade: [0.15, 0.25] },
    }),
  ),
  "fx-butterflies": all(
    particles("wings", 7, ["#ffb84a", "#ff7ab0", "#6ab8ff"], {
      ...{ life: [5, 9], size: [0.065, 0.065], from: "ball", area: [0.4, 0.3, 0.4] },
      ...{ at: [0, 0.55, 0], wobble: [0.3, 1.5], glow: 0.1, fade: [0.15, 0.15], upright: true },
    }),
  ),
  "fx-bats": all(
    particles("wings", 9, ["#3a3040", "#241c2c", "#161019"], {
      ...{ life: [2.5, 4.5], size: [0.085, 0.085], from: "ring", area: [0.35, 0.25, 0.35] },
      ...{ at: [0, 1, 0], swirl: 3.2, wobble: [0.14, 5], glow: 0, fade: [0.12, 0.15], upright: true },
    }),
  ),
  "fx-flies": all(
    particles("dot", 26, ["#2a2622", "#161311"], {
      ...{ life: [1.2, 2.6], size: [0.013, 0.013], from: "ball", area: [0.28, 0.2, 0.28] },
      ...{ at: [0, 0.35, 0], wobble: [0.14, 9], glow: 0, fade: [0.1, 0.1] },
    }),
  ),
  "fx-spores": all(
    particles("dot", 34, ["#e2f7b0", "#9fd07a", "#5f9a4a"], {
      ...{ life: [2.5, 4.5], size: [0.02, 0.03], from: "disc", area: [0.28, 0, 0.28] },
      ...{ velocity: [0, 0.3, 0], spread: [0.08, 0.1, 0.08], wobble: [0.08, 1.6] },
      ...{ glow: 0.7, fade: [0.15, 0.5] },
    }),
    smoke(["#b8d890", "#7fa860"], 0.2, 0.3, { count: 6, alpha: 0.28, at: [0, 0.1, 0] }),
  ),
  "fx-pollen": all(
    particles("dot", 40, ["#fff3a0", "#f0cf4a"], {
      ...{ life: [3, 6], size: [0.012, 0.012], from: "ball", area: [0.45, 0.35, 0.45] },
      ...{ at: [0, 0.45, 0], velocity: [0.08, 0.04, 0], wobble: [0.1, 1.2], glow: 0.6 },
    }),
  ),
  "fx-feathers": all(
    particles("feather", 9, ["#ffffff", "#e8eef4", "#cfd8e2"], {
      ...{ life: [3.5, 5.5], size: [0.09, 0.09], from: "disc", area: [0.4, 0.15, 0.4] },
      ...{ at: [0, 1.3, 0], velocity: [0, -0.27, 0], wobble: [0.18, 1.8], spin: 0.7, glow: 0.1 },
      ...{ fade: [0.1, 0.15] },
    }),
  ),
  "fx-confetti": all(
    ...(["#ff5a5a", "#ffd23f", "#4ac6ff", "#7be06a"] as const).map((color, index) =>
      particles("shard", 9, [color], {
        ...{ life: [2, 3.4], size: [0.035, 0.035], from: "disc", area: [0.45, 0.1, 0.45] },
        ...{ at: [0, 1.4, 0], velocity: [0, -0.42, 0], wobble: [0.12, 3 + index], spin: 5 },
        ...{ glow: 0, fade: [0.08, 0.12] },
      }),
    ),
  ),
  "fx-cobweb": all(shape("web", ["#f2f0ea", "#d8d4ca"], [0.5, 0.5], { glow: 0.1, alpha: 0.8 })),

  // ---- Fire.
  "fx-flame": all(
    flames("fire", 0.1, 0.8, { count: 18, size: [0.17, 0.04] }),
    shine(["#ffb04a", "#ff7a1c"], 0.42, { twinkle: 9, alpha: 0.35 }),
    sparks("fire", 7, { area: [0.08, 0, 0.08] }),
  ),
  "fx-bonfire": all(
    flames("fire", 0.27, 1.25, { count: 46, size: [0.32, 0.06] }),
    smoke("smoke", 0.16, 1.2, { count: 12, at: [0, 0.9, 0], alpha: 0.35 }),
    sparks("fire", 24, { area: [0.24, 0, 0.24], velocity: [0, 1.5, 0] }),
    shape("light", ["#ffb04a", "#ff6a1c"], [0.75, 0.75], { alpha: 0.55, speed: 4 }),
  ),
  "fx-tall-flames": all(
    flames("fire", 0.16, 2.6, { count: 44, size: [0.27, 0.05], life: [0.5, 1] }),
    sparks("fire", 22, { velocity: [0, 2.3, 0] }),
    shape("light", ["#ffb04a", "#ff6a1c"], [0.6, 0.6], { alpha: 0.5, speed: 4 }),
  ),
  "fx-blaze": all(
    flames("fire", 0.46, 1.1, { count: 90, size: [0.27, 0.05] }),
    smoke("smoke", 0.4, 1.1, { count: 24, at: [0, 0.7, 0], alpha: 0.5, size: [0.2, 0.55] }),
    sparks("fire", 34, { area: [0.45, 0, 0.45], velocity: [0, 1.5, 0] }),
    shape("light", ["#ffb04a", "#ff5a1c"], [0.8, 0.8], { alpha: 0.6, speed: 4 }),
  ),
  "fx-flare": all(
    flames("fire", 0.07, 0.5, { count: 10, size: [0.12, 0.03] }),
    particles("flame", 60, "fire", {
      ...{ start: 0.6, lasts: 0.9, every: 3.2, life: [0.4, 0.85], size: [0.12, 0.42] },
      ...{ at: [0, 0.1, 0], velocity: [0, 3, 0], spread: [0.28, 0.9, 0.28], drag: 1.2 },
      ...{ upright: true, fade: [0.05, 0.6], alpha: 0.6, glow: 0.55 },
    }),
    sparks("fire", 34, { start: 0.6, lasts: 0.9, every: 3.2, velocity: [0, 3.2, 0], spread: [0.8, 1, 0.8] }),
    smoke("smoke", 0.08, 1.4, { start: 1, lasts: 1, every: 3.2, count: 12, at: [0, 1.2, 0], alpha: 0.35 }),
    shape("light", ["#ffd08a", "#ff6a1c"], [0.3, 1], { start: 0.6, lasts: 1.5, every: 3.2 }),
  ),
  "fx-fire-jet": all(
    particles("flame", 70, "fire", {
      ...{ life: [0.35, 0.65], size: [0.05, 0.22], at: [0, 0.35, -0.4], velocity: [0, 0.15, 1.7] },
      ...{ spread: [0.2, 0.2, 0.3], fade: [0.05, 0.5], alpha: 0.55, glow: 0.55 },
    }),
    sparks("fire", 20, { at: [0, 0.35, -0.4], area: [0, 0, 0], velocity: [0, 0.3, 1.6], spread: [0.3, 0.4, 0.3] }),
  ),
  "fx-fire-wall": all(
    shape("wall", "fire", [0.5, 0.5], { height: 1.15 }),
    flames("fire", 0.1, 1, { from: "box", area: [0.48, 0, 0.03], count: 44, size: [0.16, 0.04] }),
    sparks("fire", 20, { from: "box", area: [0.48, 0, 0.03] }),
  ),
  "fx-fire-ring": all(
    flames("fire", 0.42, 0.7, { from: "ring", count: 72, size: [0.16, 0.04], pull: 0 }),
    sparks("fire", 18, { from: "ring", area: [0.42, 0, 0.42] }),
    shape("ring", ["#ffb04a", "#ff5a1c"], [0.5, 0.5], { alpha: 0.5, width: 0.3 }),
  ),
  "fx-fire-whirl": all(
    particles("flame", 80, "fire", {
      ...{ life: [0.8, 1.5], size: [0.16, 0.2], from: "ring", area: [0.14, 0, 0.14] },
      ...{ velocity: [0, 1.6, 0], swirl: 7, outward: 0.14, upright: true, alpha: 0.5, glow: 0.55 },
    }),
    sparks("fire", 26, { from: "ring", area: [0.2, 0, 0.2], velocity: [0, 1.7, 0], swirl: 7 }),
    shape("whirl", "fire", [0.45, 0.45], { spin: 3, alpha: 0.5 }),
  ),
  "fx-coals": all(
    shape("lava", ["#2a1410", "#c83a10", "#ffb04a"], [0.32, 0.32], { glow: 0.4, speed: 0.5 }),
    sparks("fire", 14, { velocity: [0, 0.6, 0], size: [0.03, 0.01] }),
    smoke("smoke", 0.15, 0.7, { count: 6, alpha: 0.2 }),
  ),
  "fx-fire-sparks": all(
    sparks("fire", 44, {
      ...{ start: 0, lasts: 0.35, every: 1.5, life: [0.4, 0.9], outward: 1.2, above: true },
      ...{ velocity: [0, 1, 0], gravity: -3.4, stretch: 0.05, area: [0.03, 0, 0.03] },
    }),
  ),
  "fx-lava": all(
    shape("lava", ["#3a1410", "#e0480c", "#ffd45a"], [0.5, 0.5], { glow: 0.35 }),
    particles("bubble", 6, ["#ffd06a", "#ff6a1c"], {
      ...{ life: [0.7, 1.4], size: [0.02, 0.1], from: "disc", area: [0.36, 0, 0.36] },
      ...{ at: [0, 0.03, 0], fade: [0.1, 0.05] },
    }),
    sparks("fire", 12, { area: [0.35, 0, 0.35] }),
    smoke("smoke", 0.35, 0.6, { count: 8, alpha: 0.22 }),
  ),
  "fx-blue-fire": all(
    flames("blue", 0.17, 1, { count: 34 }),
    sparks("blue", 14),
    shape("light", ["#7fc4ff", "#2c5cff"], [0.6, 0.6], { alpha: 0.5, speed: 4 }),
  ),
  "fx-green-fire": all(
    flames("green", 0.17, 1, { count: 34 }),
    sparks("green", 14),
    shape("light", ["#8affa0", "#12b45a"], [0.6, 0.6], { alpha: 0.5, speed: 4 }),
  ),
  "fx-violet-fire": all(
    flames("violet", 0.17, 1, { count: 34 }),
    sparks("violet", 14),
    shape("light", ["#e0a0ff", "#7a2cf0"], [0.6, 0.6], { alpha: 0.5, speed: 4 }),
  ),
  "fx-hellfire": all(
    flames(["#ff7a4a", "#c81420", "#1c0408"], 0.24, 1.5, { count: 50, size: [0.3, 0.06] }),
    smoke(["#3a1c1c", "#180c0e", "#080405"], 0.18, 1.4, { count: 16, alpha: 0.65, at: [0, 0.7, 0] }),
    sparks(["#ffb08a", "#ff2c2c"], 22, { velocity: [0, 1.6, 0] }),
    shape("cracks", ["#ff7a3a", "#ff2c1c"], [0.5, 0.5], { alpha: 0.9 }),
  ),
  "fx-wisp": all(
    shine(["#ffffff", "#8fe6ff"], 0.2, { life: [6, 6], at: [0, 0.6, 0], wobble: [0.12, 1.2], alpha: 1 }),
    flames(["#e8ffff", "#7fd8ff", "#3a7ae0"], 0.02, 0.35, {
      ...{ count: 14, size: [0.11, 0.02], at: [0, 0.55, 0], alpha: 0.6 },
    }),
    motes(["#d8ffff", "#7fd8ff"], 8, { area: [0.2, 0.2, 0.2], at: [0, 0.6, 0], size: [0.02, 0.01] }),
  ),

  // ---- Smoke, fog and gas.
  "fx-smoke": all(smoke("smoke", 0.08, 1.1, { count: 20, at: [0, 0.1, 0], size: [0.09, 0.42] })),
  "fx-black-smoke": all(
    smoke(["#3a3634", "#1e1b1a", "#0e0c0c"], 0.18, 1.7, {
      ...{ count: 34, at: [0, 0.1, 0], size: [0.18, 0.62], alpha: 0.75 },
    }),
  ),
  "fx-ground-fog": all(
    shape("mist", ["#dfe6e6", "#c4cece"], [0.62, 0.62], { glow: 0, alpha: 0.65 }),
    smoke("steam", 0.42, 0, {
      ...{ count: 12, life: [5, 9], size: [0.22, 0.34], at: [0, 0.12, 0], velocity: [0.02, 0, 0] },
      ...{ alpha: 0.2, spin: 0.08, wobble: [0.08, 0.6] },
    }),
  ),
  "fx-mist": all(
    smoke("steam", 0.42, 0, {
      ...{ count: 20, life: [5, 9], from: "ball", area: [0.42, 0.25, 0.42], size: [0.24, 0.4] },
      ...{ at: [0, 0.35, 0], velocity: [0.03, 0, 0], alpha: 0.26, spin: 0.08, wobble: [0.1, 0.5] },
    }),
  ),
  "fx-steam": all(
    smoke("steam", 0.05, 1.7, { count: 22, life: [0.9, 1.7], size: [0.05, 0.3], at: [0, 0.05, 0], alpha: 0.4 }),
  ),
  "fx-geyser": all(
    smoke("steam", 0.05, 0.5, { count: 6, size: [0.05, 0.18], at: [0, 0.03, 0], alpha: 0.35 }),
    particles("smoke", 40, "steam", {
      ...{ start: 1.4, lasts: 1.3, every: 4.6, life: [0.8, 1.5], size: [0.07, 0.38] },
      ...{ velocity: [0, 3, 0], spread: [0.22, 0.6, 0.22], drag: 1.3, glow: 0.1, alpha: 0.6 },
    }),
    particles("drop", 44, "water", {
      ...{ start: 1.4, lasts: 1.3, every: 4.6, life: [0.7, 1.1], size: [0.02, 0.02] },
      ...{ velocity: [0, 3.2, 0], spread: [0.6, 0.5, 0.6], gravity: -5.5, stretch: 0.05, glow: 0.4 },
    }),
    shape("water", "water", [0.22, 0.22], { glow: 0.2 }),
  ),
  "fx-poison-cloud": all(
    smoke("poison", 0.4, 0.05, {
      ...{ count: 26, life: [3, 5], from: "ball", area: [0.36, 0.18, 0.36], size: [0.18, 0.36] },
      ...{ at: [0, 0.25, 0], alpha: 0.5, glow: 0.15, spin: 0.3 },
    }),
    particles("bubble", 9, ["#e4ff8a", "#8fd03a"], {
      ...{ life: [1.4, 2.6], size: [0.015, 0.045], from: "disc", area: [0.32, 0, 0.32], velocity: [0, 0.3, 0] },
    }),
  ),
  "fx-violet-gas": all(
    smoke(["#d8a0ff", "#8a4ad0", "#3a1c66"], 0.4, 0.05, {
      ...{ count: 26, life: [3, 5], from: "ball", area: [0.36, 0.18, 0.36], size: [0.18, 0.36] },
      ...{ at: [0, 0.25, 0], alpha: 0.45, glow: 0.35, spin: 0.3 },
    }),
    motes(["#ffe0ff", "#d08aff"], 14, { size: [0.022, 0.012] }),
  ),
  "fx-dust-cloud": all(
    smoke("dust", 0.35, 0.1, {
      ...{ count: 22, life: [1.6, 3], from: "disc", size: [0.14, 0.36], at: [0, 0.1, 0] },
      ...{ outward: 0.14, alpha: 0.5 },
    }),
    particles("dot", 16, "dust", {
      ...{ life: [0.8, 1.6], size: [0.013, 0.013], from: "disc", area: [0.35, 0, 0.35] },
      ...{ velocity: [0, 0.4, 0], spread: [0.2, 0.2, 0.2], gravity: -0.6, glow: 0 },
    }),
  ),
  "fx-incense": all(
    smoke(["#f0e8ff", "#c8bce0", "#9a90b8"], 0.01, 0.6, {
      ...{ count: 34, life: [2.4, 3.2], size: [0.022, 0.12], at: [0, 0.1, 0], spread: [0, 0, 0] },
      ...{ wobble: [0.08, 2.6], alpha: 0.38 },
    }),
  ),
  "fx-darkness": all(
    shape("shade", "shadow", [0.6, 0.6], { glow: 0, alpha: 0.95 }),
    smoke("shadow", 0.42, 0.1, {
      ...{ count: 30, life: [2.4, 4.5], from: "ball", area: [0.4, 0.2, 0.4], size: [0.24, 0.42] },
      ...{ at: [0, 0.3, 0], alpha: 0.85, spin: 0.4 },
    }),
  ),
  "fx-shadow-tendrils": all(
    particles("smoke", 40, ["#2a2038", "#120c1c", "#050308"], {
      ...{ life: [1.2, 2.2], size: [0.1, 0.03], from: "ring", area: [0.32, 0, 0.32] },
      ...{ velocity: [0, 0.65, 0], swirl: 1.3, wobble: [0.08, 4], glow: 0, alpha: 0.9 },
    }),
    shape("shade", "shadow", [0.48, 0.48], { glow: 0, alpha: 0.8 }),
    particles("spark", 5, ["#e0a0ff", "#8a3ae0"], {
      ...{ life: [1, 2], size: [0.03, 0.01], from: "disc", area: [0.3, 0, 0.3], velocity: [0, 0.5, 0] },
    }),
  ),

  // ---- Water, ice and what drips.
  "fx-fountain": all(
    particles("drop", 110, "water", {
      ...{ life: [0.8, 1.1], size: [0.018, 0.018], at: [0, 0.2, 0], velocity: [0, 2.2, 0] },
      ...{ outward: 0.45, above: true, gravity: -4.6, stretch: 0.05, glow: 0.4, fade: [0.05, 0.15] },
    }),
    particles("circle", 18, ["#e8f8ff"], {
      ...{ life: [0.5, 0.9], size: [0.02, 0.1], from: "ring", area: [0.3, 0, 0.3], flat: true, at: [0, 0.05, 0], alpha: 0.5 },
    }),
    shape("water", "water", [0.45, 0.45], { glow: 0.2 }),
  ),
  "fx-splash": all(
    particles("drop", 60, "water", {
      ...{ start: 0, lasts: 0.12, every: 2, life: [0.5, 0.85], size: [0.025, 0.015] },
      ...{ velocity: [0, 1.7, 0], outward: 0.8, above: true, gravity: -5, stretch: 0.05, glow: 0.4 },
    }),
    shape("ring", ["#e8f8ff", "#6cc4ee"], [0.05, 0.5], { start: 0, lasts: 1.1, every: 2, width: 0.2, alpha: 0.7 }),
    shape("ring", ["#e8f8ff", "#6cc4ee"], [0.03, 0.34], { start: 0.25, lasts: 1.1, every: 2, width: 0.2, alpha: 0.5 }),
  ),
  "fx-waterfall": all(
    particles("drop", 130, "water", {
      ...{ life: [0.75, 0.9], size: [0.026, 0.03], from: "box", area: [0.42, 0.03, 0.04] },
      ...{ at: [0, 2, -0.3], velocity: [0, -0.9, 0.12], gravity: -3.8, stretch: 0.13, glow: 0.35 },
      ...{ alpha: 0.75, fade: [0.05, 0.08] },
    }),
    smoke("steam", 0.42, 0.2, { count: 20, from: "box", area: [0.42, 0.05, 0.08], life: [0.8, 1.6], size: [0.09, 0.26], at: [0, 0.08, -0.1], alpha: 0.42 }),
    shape("water", "water", [0.5, 0.5], { glow: 0.2, speed: 2.5 }),
  ),
  "fx-drips": all(
    particles("drop", 5, "water", {
      ...{ life: [0.62, 0.66], size: [0.02, 0.022], from: "disc", area: [0.3, 0, 0.3] },
      ...{ at: [0, 1.7, 0], gravity: -8, stretch: 0.03, glow: 0.5, fade: [0.02, 0.02] },
    }),
    particles("circle", 6, ["#e8f8ff", "#8fd0f0"], {
      ...{ life: [0.8, 1.3], size: [0.01, 0.16], from: "disc", area: [0.3, 0, 0.3], flat: true, at: [0, 0.03, 0], alpha: 0.7 },
    }),
  ),
  "fx-ripples": all(
    particles("circle", 7, ["#e8f8ff", "#8fd0f0"], {
      ...{ life: [1.6, 2.8], size: [0.02, 0.3], from: "disc", area: [0.22, 0, 0.22], flat: true, at: [0, 0.03, 0], alpha: 0.6 },
    }),
  ),
  "fx-puddle": all(shape("water", "water", [0.5, 0.5], { glow: 0.1, alpha: 0.75, speed: 0.6 })),
  "fx-whirlpool": all(
    shape("whirl", "water", [0.52, 0.52], { detail: 3, speed: 1, glow: 0.3 }),
    particles("drop", 26, "water", {
      ...{ life: [1.2, 2], size: [0.022, 0.012], from: "ring", area: [0.45, 0, 0.45], at: [0, 0.05, 0] },
      ...{ swirl: 3.5, pull: 0.85, glow: 0.5 },
    }),
  ),
  "fx-bubbles": all(
    particles("bubble", 18, ["#f4ffff", "#a8e4ff", "#8fb8ff"], {
      ...{ life: [1.8, 3.6], size: [0.02, 0.06], from: "disc", area: [0.32, 0, 0.32] },
      ...{ velocity: [0, 0.38, 0], wobble: [0.06, 3], uneven: 0.6, fade: [0.1, 0.05] },
    }),
  ),
  "fx-local-rain": all(
    particles("drop", 50, "water", {
      ...{ life: [0.4, 0.5], size: [0.012, 0.012], from: "disc", area: [0.42, 0.1, 0.42] },
      ...{ at: [0, 1.6, 0], velocity: [0, -3.6, 0], stretch: 0.06, glow: 0.4, fade: [0.05, 0.05] },
    }),
    smoke(["#a8b0ba", "#7a828e"], 0.32, 0, { count: 14, life: [3, 5], size: [0.16, 0.24], at: [0, 1.65, 0], velocity: [0, 0, 0], alpha: 0.6 }),
    particles("circle", 18, ["#e8f8ff"], {
      ...{ life: [0.3, 0.5], size: [0.01, 0.07], from: "disc", area: [0.42, 0, 0.42], flat: true, at: [0, 0.03, 0], alpha: 0.6 },
    }),
  ),
  "fx-local-snow": all(
    particles("snow", 26, "cold", {
      ...{ life: [2.5, 4], size: [0.035, 0.035], from: "disc", area: [0.42, 0.1, 0.42] },
      ...{ at: [0, 1.4, 0], velocity: [0, -0.42, 0], wobble: [0.07, 1.7], spin: 1, fade: [0.1, 0.1] },
    }),
    shape("ice", ["#dff2fa", "#ffffff"], [0.46, 0.46], { glow: 0.1, alpha: 0.55 }),
  ),
  "fx-frost": all(
    shape("ice", "cold", [0.52, 0.52], { glow: 0.2, alpha: 0.85 }),
    smoke(["#ffffff", "#d0ecf8"], 0.35, 0.1, { count: 12, life: [3, 5], size: [0.14, 0.28], at: [0, 0.08, 0], alpha: 0.28 }),
    particles("star", 9, ["#ffffff", "#bfeaff"], {
      ...{ life: [1, 2], size: [0.05, 0.05], from: "disc", area: [0.4, 0, 0.4], at: [0, 0.06, 0], upright: true, twinkle: 6 },
    }),
  ),
  "fx-cold-breath": all(
    particles("smoke", 46, ["#ffffff", "#c8ecff", "#8fc4e8"], {
      ...{ life: [0.7, 1.2], size: [0.05, 0.26], at: [0, 0.35, -0.42], velocity: [0, 0, 1] },
      ...{ spread: [0.16, 0.12, 0.16], glow: 0.2, alpha: 0.42 },
    }),
    particles("snow", 22, "cold", {
      ...{ life: [0.6, 1.1], size: [0.022, 0.035], at: [0, 0.35, -0.42], velocity: [0, 0, 1.1], spread: [0.24, 0.2, 0.2], spin: 3 },
    }),
  ),
  "fx-blood-pool": all(
    shape("water", ["#5a0a10", "#a01820", "#d8505a"], [0.45, 0.45], { glow: 0, speed: 0.12, alpha: 0.95 }),
  ),
  "fx-blood-drips": all(
    particles("drop", 6, "blood", {
      ...{ life: [0.62, 0.66], size: [0.022, 0.026], from: "disc", area: [0.16, 0, 0.16] },
      ...{ at: [0, 1.7, 0], gravity: -8, stretch: 0.03, glow: 0, fade: [0.02, 0.02] },
    }),
    shape("water", ["#5a0a10", "#a01820", "#c8404a"], [0.28, 0.28], { glow: 0, speed: 0.12 }),
  ),
  "fx-slime": all(
    shape("water", ["#2c6a24", "#6ab82c", "#d8ff7a"], [0.48, 0.48], { glow: 0.15, speed: 0.4 }),
    particles("bubble", 12, ["#e4ff8a", "#8fd03a"], {
      ...{ life: [1, 2.2], size: [0.01, 0.07], from: "disc", area: [0.32, 0, 0.32], at: [0, 0.03, 0], fade: [0.1, 0.03] },
    }),
  ),

  // ---- Magic.
  "fx-magic-circle": all(
    shape("rune", "arcane", [0.5, 0.5], { detail: 6, spin: 0.25 }),
    motes("arcane", 14, { velocity: [0, 0.2, 0], area: [0.4, 0.1, 0.4], at: [0, 0.1, 0] }),
  ),
  "fx-summoning": all(
    shape("rune", ["#ffb0a0", "#ff3a2c", "#8a0c14"], [0.52, 0.52], { detail: 5, spin: -0.2 }),
    flames(["#ff9a6a", "#e02c2c", "#3a0810"], 0.45, 0.35, { from: "ring", count: 30, size: [0.08, 0.02], pull: 0 }),
    smoke(["#5a2028", "#240c12"], 0.3, 0.5, { count: 10, alpha: 0.4, at: [0, 0.1, 0] }),
  ),
  "fx-holy-circle": all(
    shape("rune", "radiant", [0.5, 0.5], { detail: 8, spin: 0.15 }),
    shape("column", "radiant", [0.44, 0.44], { height: 1, alpha: 0.4, speed: 0.4 }),
    motes("radiant", 16, { velocity: [0, 0.3, 0], area: [0.4, 0.1, 0.4], at: [0, 0.1, 0] }),
  ),
  "fx-druid-circle": all(
    shape("growth", ["#3c7a2c", "#a8e05a", "#ffd0f0"], [0.52, 0.52], { glow: 0.25 }),
    motes("nature", 14, { velocity: [0, 0.18, 0] }),
    particles("leaf", 6, "nature", {
      ...{ life: [2, 4], size: [0.045, 0.045], from: "ring", area: [0.36, 0, 0.36], velocity: [0, 0.25, 0], swirl: 1, spin: 1.5, glow: 0.2 },
    }),
  ),
  "fx-portal": all(
    shape("whirl", ["#ffffff", "#7a8cff", "#3a14a8"], [0.5, 0.5], { detail: 4, speed: 0.8 }),
    particles("spark", 50, "arcane", {
      ...{ life: [0.9, 1.6], size: [0.045, 0.01], from: "ring", area: [0.5, 0, 0.5], at: [0, 0.1, 0], swirl: 3, pull: 0.95 },
    }),
    shape("ring", "arcane", [0.54, 0.54], { width: 0.16 }),
  ),
  "fx-dark-portal": all(
    shape("shade", ["#1c0c2c", "#0a0410", "#000000"], [0.4, 0.4], { glow: 0 }),
    shape("whirl", ["#ffb0ff", "#a02cff", "#2c0466"], [0.54, 0.54], { detail: 5, speed: -0.7, alpha: 0.9 }),
    particles("smoke", 30, ["#6a2ca8", "#2c1050", "#08040c"], {
      ...{ life: [1, 2], size: [0.1, 0.03], from: "ring", area: [0.5, 0, 0.5], at: [0, 0.1, 0], swirl: -2.4, pull: 0.9, glow: 0.2 },
    }),
  ),
  "fx-runes": all(
    particles("rune", 12, "arcane", {
      ...{ life: [2.5, 4.5], size: [0.07, 0.07], from: "ring", area: [0.38, 0.1, 0.38], at: [0, 0.3, 0] },
      ...{ velocity: [0, 0.15, 0], swirl: 0.6, upright: true, fade: [0.25, 0.35] },
    }),
  ),
  "fx-sparkles": all(
    particles("star", 20, "gold", {
      ...{ life: [0.7, 1.5], size: [0.02, 0.09], from: "ball", area: [0.4, 0.3, 0.4], at: [0, 0.4, 0], upright: true, twinkle: 8 },
    }),
  ),
  "fx-holy-aura": all(
    shape("column", "radiant", [0.44, 0.44], { height: 1.4, alpha: 0.55, speed: 0.5 }),
    shape("light", "radiant", [0.62, 0.62], { alpha: 0.6 }),
    particles("feather", 4, ["#ffffff", "#fff0c0"], {
      ...{ life: [3, 5], size: [0.07, 0.07], from: "disc", area: [0.3, 0, 0.3], at: [0, 1.3, 0], velocity: [0, -0.26, 0], wobble: [0.1, 2], spin: 0.6, glow: 0.4 },
    }),
    motes("radiant", 18, { velocity: [0, 0.35, 0] }),
  ),
  "fx-dark-aura": all(
    shape("shade", ["#3a1c4a", "#160a20", "#050208"], [0.55, 0.55], { glow: 0, alpha: 0.75 }),
    particles("smoke", 26, ["#5a2c7a", "#22102e", "#08040c"], {
      ...{ life: [1.2, 2.4], size: [0.13, 0.05], from: "ring", area: [0.36, 0, 0.36], velocity: [0, 0.6, 0], glow: 0.1, alpha: 0.75 },
    }),
    particles("skull", 3, ["#e0c8ff", "#9a5ae0"], {
      ...{ life: [2, 3.5], size: [0.07, 0.11], from: "disc", area: [0.26, 0, 0.26], at: [0, 0.2, 0], velocity: [0, 0.3, 0], upright: true, wobble: [0.05, 2], alpha: 0.7 },
    }),
  ),
  "fx-ward": all(
    shape("dome", "ward", [0.5, 0.5], { detail: 7, alpha: 0.75 }),
    shape("ring", "ward", [0.53, 0.53], { width: 0.12 }),
    motes("ward", 8),
  ),
  "fx-orb": all(
    shine("arcane", 0.34, { at: [0, 0.6, 0], alpha: 0.9, twinkle: 3 }),
    shine(["#ffffff"], 0.13, { at: [0, 0.6, 0], alpha: 1 }),
    particles("spark", 26, "arcane", {
      ...{ life: [0.8, 1.6], size: [0.035, 0.01], from: "shell", area: [0.27, 0.27, 0.27], at: [0, 0.6, 0], swirl: 3, pull: 0.8 },
    }),
  ),
  "fx-light-pillar": all(
    shape("column", ["#ffffff", "#fff0b0", "#ffd45a"], [0.26, 0.26], { height: 3, alpha: 0.9 }),
    shape("ring", "radiant", [0.34, 0.34], { width: 0.3 }),
    motes("radiant", 22, { area: [0.24, 0.1, 0.24], at: [0, 0.1, 0], velocity: [0, 0.9, 0], wobble: [0.04, 3] }),
  ),
  "fx-souls": all(
    particles("smoke", 24, ["#e8fff8", "#8ff0dc", "#2c8a8a"], {
      ...{ life: [1.8, 3], size: [0.1, 0.03], from: "disc", area: [0.32, 0, 0.32], velocity: [0, 0.6, 0], wobble: [0.12, 3], glow: 0.8, alpha: 0.6 },
    }),
    particles("skull", 5, ["#f0fffb", "#8ff0dc"], {
      ...{ life: [2, 3.4], size: [0.07, 0.09], from: "disc", area: [0.34, 0, 0.34], at: [0, 0.1, 0], velocity: [0, 0.45, 0], wobble: [0.1, 2.4], upright: true, alpha: 0.75 },
    }),
  ),
  "fx-hearts": all(
    particles("heart", 11, "charm", {
      ...{ life: [1.4, 2.6], size: [0.03, 0.09], from: "disc", area: [0.32, 0, 0.32], at: [0, 0.2, 0], velocity: [0, 0.5, 0], wobble: [0.06, 3], upright: true, glow: 0.4 },
    }),
  ),
  "fx-music": all(
    ...(["#ffd45a", "#8fd0ff", "#ff9ac4"] as const).map((color) =>
      particles("note", 4, [color], {
        ...{ life: [1.6, 2.8], size: [0.05, 0.08], from: "disc", area: [0.28, 0, 0.28], at: [0, 0.25, 0], velocity: [0, 0.42, 0], wobble: [0.1, 3], upright: true, glow: 0.5 },
      }),
    ),
  ),
  "fx-fairy-dust": all(
    particles("spark", 44, "fey", {
      ...{ life: [1.4, 2.8], size: [0.03, 0.008], from: "ring", area: [0.24, 0.05, 0.24], at: [0, 0.75, 0], velocity: [0, -0.16, 0], swirl: 2.4, twinkle: 9 },
    }),
    particles("star", 7, "fey", {
      ...{ life: [0.8, 1.6], size: [0.03, 0.08], from: "ball", area: [0.34, 0.25, 0.34], at: [0, 0.5, 0], upright: true },
    }),
  ),
  "fx-star-shower": all(
    particles("star", 26, ["#ffffff", "#ffe48a", "#ffb03a"], {
      ...{ life: [0.7, 1.1], size: [0.08, 0.03], from: "disc", area: [0.42, 0.2, 0.42], at: [0, 1.7, 0], velocity: [0, -1.7, 0], spin: 2 },
    }),
    sparks("gold", 18, { area: [0.4, 0, 0.4], velocity: [0, 0.4, 0] }),
  ),
  "fx-teleport": all(
    shape("ring", "arcane", [0.5, 0.06], { start: 0, lasts: 0.7, every: 2.6, width: 0.25 }),
    shape("column", "arcane", [0.3, 0.36], { start: 0.5, lasts: 0.9, every: 2.6, height: 1.9 }),
    particles("spark", 60, "arcane", {
      ...{ start: 0.5, lasts: 0.5, every: 2.6, life: [0.5, 1], size: [0.05, 0.01], from: "disc", area: [0.3, 0, 0.3], velocity: [0, 1.8, 0], stretch: 0.06 },
    }),
  ),
  "fx-watching-eye": all(
    particles("eye", 1, ["#ffd8ff", "#c05aff", "#5a1c9a"], {
      ...{ life: [5, 5], size: [0.3, 0.3], uneven: 0, at: [0, 0.75, 0], upright: true, fade: [0.05, 0.05] },
    }),
    smoke(["#8a4ad0", "#3a1c66"], 0.24, 0.1, { count: 12, from: "ball", area: [0.24, 0.16, 0.24], at: [0, 0.7, 0], alpha: 0.4, glow: 0.3 }),
  ),

  // ---- Energy.
  "fx-electric-sparks": all(
    particles("spark", 30, "lightning", {
      ...{ start: 0, lasts: 0.2, every: 0.9, life: [0.2, 0.5], size: [0.035, 0.01], at: [0, 0.3, 0], outward: 1.8, gravity: -2.4, stretch: 0.05 },
    }),
    shine("lightning", 0.3, { start: 0, lasts: 0.05, every: 0.9, life: [0.18, 0.18], alpha: 0.9 }),
  ),
  "fx-electric-orb": all(
    shine("lightning", 0.36, { at: [0, 0.55, 0], twinkle: 22, alpha: 0.75 }),
    shape("dome", "lightning", [0.24, 0.24], { at: [0, 0.55, 0], speed: 5, alpha: 0.9 }),
    particles("spark", 28, "lightning", {
      ...{ life: [0.12, 0.3], size: [0.03, 0.01], from: "shell", area: [0.24, 0.24, 0.24], at: [0, 0.55, 0], outward: 1, stretch: 0.07 },
    }),
  ),
  "fx-lightning": all(
    ...[0, 0.16].map((start) =>
      particles("spark", 30, "lightning", {
        ...{ start: 1 + start, lasts: 0.1, every: 3.4, life: [0.2, 0.55], size: [0.05, 0.01], at: [0, 0.05, 0], outward: 2.2, above: true, gravity: -4, stretch: 0.05 },
      }),
    ),
    shape("column", ["#ffffff", "#bfd8ff", "#5a7aff"], [0.05, 0.03], { start: 1, lasts: 0.12, every: 3.4, height: 4, fade: [0, 0.4], speed: 9 }),
    shape("column", ["#ffffff", "#bfd8ff", "#5a7aff"], [0.07, 0.03], { start: 1.16, lasts: 0.28, every: 3.4, height: 4, fade: [0, 0.7], speed: 9 }),
    shape("light", ["#ffffff", "#8fb0ff"], [1, 1.1], { start: 1, lasts: 0.6, every: 3.4, fade: [0.02, 0.9] }),
    shape("cracks", ["#ffffff", "#8fb0ff"], [0.5, 0.5], { start: 1.05, lasts: 1.6, every: 3.4, fade: [0, 0.9] }),
  ),
  "fx-shockwave": all(
    shape("ring", "ward", [0.05, 0.6], { start: 0, lasts: 0.9, every: 1.8, width: 0.35 }),
    shape("ring", "ward", [0.03, 0.42], { start: 0.18, lasts: 0.8, every: 1.8, width: 0.25, alpha: 0.6 }),
    smoke("dust", 0.1, 0.1, { start: 0, lasts: 0.15, every: 1.8, count: 14, from: "ring", life: [0.5, 0.9], outward: 0.6, at: [0, 0.08, 0], alpha: 0.35 }),
  ),
  "fx-pulse": all(
    ...[0, 0.8, 1.6].map((start) =>
      shape("ring", "force", [0.02, 0.55], { start, lasts: 2.2, every: 2.4, width: 0.16, alpha: 0.7 }),
    ),
    shine("force", 0.2, { at: [0, 0.1, 0], twinkle: 2.6 }),
  ),
  "fx-glowing-cracks": all(
    shape("cracks", ["#8a2c0c", "#ffb03a", "#fff0b0"], [0.55, 0.55], { alpha: 1 }),
    sparks("fire", 14, { area: [0.4, 0, 0.4], velocity: [0, 0.55, 0] }),
  ),
  "fx-energy-wall": all(
    shape("wall", "ward", [0.5, 0.5], { height: 1.3, detail: 1, alpha: 0.8 }),
    motes("ward", 14, { from: "box", area: [0.48, 0.5, 0.02], at: [0, 0.6, 0], size: [0.02, 0.01] }),
  ),
  "fx-tornado": all(
    particles("smoke", 90, ["#e8ecec", "#b8c0c2", "#8a9296"], {
      ...{ life: [1, 1.8], size: [0.08, 0.26], from: "ring", area: [0.06, 0, 0.06], velocity: [0, 1.4, 0], outward: 0.24, swirl: 8, glow: 0, alpha: 0.42 },
    }),
    particles("dot", 22, "dust", {
      ...{ life: [0.9, 1.6], size: [0.015, 0.015], from: "ring", area: [0.2, 0, 0.2], velocity: [0, 1.1, 0], outward: 0.15, swirl: 9, glow: 0 },
    }),
    shape("whirl", ["#e8ecec", "#a8b0b4"], [0.45, 0.45], { glow: 0, alpha: 0.4, speed: 2 }),
  ),
  "fx-wind": all(
    particles("soft", 26, ["#ffffff", "#dbe9ec"], {
      ...{ life: [0.6, 1.1], size: [0.012, 0.006], from: "box", area: [0.4, 0.35, 0.1], at: [0, 0.45, -0.5], velocity: [0, 0, 1.3], stretch: 0.28, wobble: [0.04, 5], alpha: 0.7, fade: [0.3, 0.4] },
    }),
    particles("leaf", 4, "nature", {
      ...{ life: [0.8, 1.3], size: [0.035, 0.035], from: "box", area: [0.4, 0.3, 0.1], at: [0, 0.4, -0.5], velocity: [0, 0, 1], wobble: [0.08, 5], spin: 6, glow: 0 },
    }),
  ),
  "fx-gravity-well": all(
    shape("shade", ["#1c1430", "#000000", "#000000"], [0.24, 0.24], { glow: 0 }),
    shape("ring", ["#ffe0b0", "#ff9a4a"], [0.3, 0.3], { width: 0.3 }),
    particles("spark", 70, ["#fff0d8", "#ff9a5a", "#7a2cc0"], {
      ...{ life: [0.9, 1.8], size: [0.03, 0.006], from: "ring", area: [0.55, 0.04, 0.55], at: [0, 0.08, 0], swirl: 3.4, pull: 0.9, stretch: 0.03 },
    }),
  ),

  // ---- Moments and dangers, which happen again and again.
  "fx-explosion": all(
    shine(["#fff6d0", "#ffb04a"], 0.7, { start: 0.4, lasts: 0.03, every: 3.4, life: [0.28, 0.28], alpha: 1 }),
    particles("flame", 46, "fire", {
      ...{ start: 0.4, lasts: 0.08, every: 3.4, life: [0.4, 0.85], size: [0.12, 0.34], outward: 1.2, above: true, drag: 2.6, at: [0, 0.15, 0] },
    }),
    smoke("smoke", 0.2, 0.6, { start: 0.55, lasts: 0.2, every: 3.4, count: 22, outward: 0.4, size: [0.18, 0.5], alpha: 0.65, life: [1.2, 2.2] }),
    sparks("fire", 44, { start: 0.4, lasts: 0.06, every: 3.4, outward: 2.6, above: true, gravity: -3, stretch: 0.05 }),
    shape("ring", "fire", [0.05, 0.75], { start: 0.4, lasts: 0.6, every: 3.4 }),
  ),
  "fx-swarm": all(
    particles("dot", 110, ["#3a3024", "#1c1712"], {
      ...{ life: [1.4, 2.8], size: [0.014, 0.014], from: "ball", area: [0.4, 0.24, 0.4], at: [0, 0.35, 0], wobble: [0.12, 8], swirl: 0.8, glow: 0, fade: [0.08, 0.08] },
    }),
  ),
  "fx-shrapnel": all(
    particles("shard", 34, "physical", {
      ...{ start: 0, lasts: 0.05, every: 2.4, life: [0.4, 0.8], size: [0.05, 0.03], at: [0, 0.15, 0], outward: 1.9, above: true, gravity: -4.4, spin: 9, glow: 0.2 },
    }),
    smoke("dust", 0.12, 0.2, { start: 0, lasts: 0.1, every: 2.4, count: 12, outward: 0.4, life: [0.6, 1.2], alpha: 0.4, at: [0, 0.1, 0] }),
  ),
  "fx-falling-rocks": all(
    particles("stone", 12, "earth", {
      ...{ life: [0.75, 0.9], size: [0.07, 0.07], uneven: 0.7, from: "disc", area: [0.36, 0, 0.36], at: [0, 2.2, 0], gravity: -6.4, spin: 5, glow: 0, fade: [0.05, 0.02] },
    }),
    smoke("dust", 0.38, 0.2, { count: 18, life: [0.9, 1.8], size: [0.1, 0.32], at: [0, 0.08, 0], alpha: 0.45 }),
  ),
  "fx-quake": all(
    shape("cracks", ["#2c1c10", "#0c0806", "#000000"], [0.6, 0.6], { glow: 0 }),
    particles("stone", 26, "earth", {
      ...{ start: 0, lasts: 0.4, every: 1.3, life: [0.3, 0.55], size: [0.035, 0.03], from: "disc", area: [0.45, 0, 0.45], velocity: [0, 1, 0], spread: [0.2, 0.5, 0.2], gravity: -5, glow: 0 },
    }),
    smoke("dust", 0.42, 0.15, { count: 14, life: [1, 2], at: [0, 0.06, 0], alpha: 0.35 }),
  ),
  "fx-thorns": all(
    shape("growth", ["#4a3a20", "#5f8a3a", "#c83a4a"], [0.55, 0.55], { glow: 0 }),
    particles("shard", 26, ["#8a9a4a", "#4a3a20"], {
      ...{ life: [2.4, 3.4], size: [0.05, 0.06], from: "disc", area: [0.44, 0, 0.44], at: [0, 0.06, 0], upright: true, glow: 0, fade: [0.08, 0.1] },
    }),
  ),
  "fx-acid": all(
    shape("water", "acid", [0.48, 0.48], { glow: 0.45, speed: 1.6 }),
    particles("bubble", 16, "acid", {
      ...{ life: [0.5, 1.1], size: [0.01, 0.06], from: "disc", area: [0.34, 0, 0.34], at: [0, 0.03, 0], fade: [0.1, 0.03] },
    }),
    smoke("acid", 0.3, 0.6, { count: 12, alpha: 0.3, glow: 0.3, at: [0, 0.08, 0] }),
  ),
};
