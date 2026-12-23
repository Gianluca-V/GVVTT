import { FLAMES, type Kit, mix, PAINT, shade, type Spot } from "./kit";
import type { Surface } from "./surfaces";

/** What several models share. */

/** Boards side by side along x, with a line of shadow between them. `at` is the middle of the base. */
export function planks(
  kit: Kit,
  color: string,
  [width, thick, depth]: Spot,
  [x, y, z]: Spot,
  count = Math.max(2, Math.round(depth / 0.2)),
  uneven = 0.02,
) {
  const each = depth / count;
  for (let index = 0; index < count; index++) {
    const short = kit.any(0, uneven);
    kit.box("wood", color, [width - short * 2, thick * kit.any(0.94, 1), each - 0.008], [
      x + kit.any(-short, short),
      y,
      z - depth / 2 + each * (index + 0.5),
    ], { vary: 0.13, bevel: Math.min(0.012, thick * 0.25) });
  }
}

/** Boards side by side, standing. The face looks to the front. */
export function boards(
  kit: Kit,
  color: string,
  [width, height, thick]: Spot,
  [x, y, z]: Spot,
  count = Math.max(2, Math.round(width / 0.2)),
  uneven = 0,
) {
  const each = width / count;
  for (let index = 0; index < count; index++) {
    kit.box("wood", color, [each - 0.008, height - kit.any(0, uneven), thick], [
      x - width / 2 + each * (index + 0.5),
      y,
      z,
    ], { vary: 0.13, bevel: Math.min(0.01, thick * 0.25) });
  }
}

/** Four legs at the corners of a rectangle. */
export function legs(kit: Kit, color: string, width: number, depth: number, height: number, thick: number) {
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      kit.box("wood", color, [thick, height, thick], [(x * width) / 2, 0, (z * depth) / 2]);
    }
  }
}

const STAVES = [[0.78, 0], [0.9, 0.18], [1, 0.5], [0.9, 0.82], [0.78, 1]] as const;

/** A cask standing on its base. */
export function cask(
  kit: Kit,
  spot: Spot,
  radius: number,
  height: number,
  { lid = true, color = PAINT.oak as string, hoops = PAINT.dark as string } = {},
) {
  kit.at(spot, 0, () => {
    const outline = STAVES.map(([far, up]) => [far * radius, up * height] as const);
    const inside = [[0.7 * radius, height] as const, [0.7 * radius, height * 0.6] as const, [0, height * 0.6] as const];
    kit.turned("wood", color, lid ? outline : [...outline, ...inside], [0, 0, 0], { sides: 18 });
    // The seams between the staves.
    kit.around(18, 0, () => {
      kit.tube("wood", shade(color, 0.5), STAVES.map(([far, up]) => [0, up * height, far * radius + 0.001] as const), 0.004, { sides: 4, steps: 8 });
    });
    for (const [up, far] of [[0.1, 0.86], [0.3, 0.965], [0.7, 0.965], [0.9, 0.86]] as const) {
      kit.rod("metal", hoops, far * radius + 0.012, height * 0.055, [0, height * (up - 0.027), 0], { sides: 22, open: true });
    }
    if (!lid) return;
    planks(kit, shade(color, 0.92), [radius * 1.12, 0.012, radius * 1.12], [0, height - 0.03, 0], 5, 0);
    kit.ring("wood", color, radius * 0.75, radius * 0.06, [0, height, 0]);
  });
}

/** A cask on its side, along z. */
export function lyingCask(kit: Kit, [x, y, z]: Spot, radius: number, length: number, color?: string) {
  kit.at([x, y + radius, z - length / 2], [90, 0, 0], () => cask(kit, [0, 0, 0], radius, length, color ? { color } : {}));
}

export const SPINES = ["#8e3b32", "#3f5f86", "#4f7a4c", "#c79a4a", "#6d4a7f", "#a8683c", "#3f7f7f", "#d9c9a4", "#5b4636"] as const;

/** A row of books with their backs to the front, on a shelf of that width. */
export function books(kit: Kit, width: number, height: number, [x, y, z]: Spot, depth = 0.17, gaps = 0.12) {
  let at = -width / 2;
  while (at < width / 2 - 0.03) {
    const thick = Math.min(kit.any(0.03, 0.062), width / 2 - at);
    if (kit.any() < gaps) {
      at += thick * 1.6;
      continue;
    }
    const high = height * kit.any(0.68, 0.96);
    const color = kit.oneOf(SPINES);
    const lean = kit.any() < 0.08 ? -9 : 0;
    kit.box("plain", color, [thick - 0.004, high, depth * kit.any(0.85, 1)], [x + at + thick / 2, y, z], { turn: [0, 0, lean], bevel: 0.006 });
    kit.box("metal", PAINT.brass, [thick - 0.002, 0.008, 0.006], [x + at + thick / 2, y + high * 0.75, z + depth / 2 - 0.002], { bevel: 0, turn: [0, 0, lean] });
    at += thick;
  }
}

/** A book lying down. */
export function book(kit: Kit, [x, y, z]: Spot, turn: number, color: string, [wide, thick, deep]: Spot = [0.17, 0.04, 0.23]) {
  kit.at([x, y, z], turn, () => {
    kit.box("plain", PAINT.paper, [wide * 0.94, thick * 0.7, deep * 0.94], [0.004, thick * 0.15, 0], { bevel: 0 });
    kit.box("plain", color, [wide, thick * 0.16, deep], [0, 0, 0], { bevel: 0.002 });
    kit.box("plain", color, [wide, thick * 0.16, deep], [0, thick * 0.84, 0], { bevel: 0.002 });
    kit.box("plain", color, [thick * 0.2, thick, deep], [-wide / 2, 0, 0], { bevel: 0.002 });
  });
}

export function openBook(kit: Kit, spot: Spot, turn: number, color: string, size = 1) {
  kit.at(spot, turn, () => {
    kit.box("plain", color, [0.44, 0.012, 0.3], [0, 0, 0], { bevel: 0.004 });
    for (const side of [-1, 1]) {
      kit.sheet("plain", PAINT.paper, [0.2, 0.27], (x) => 0.03 * Math.cos(x * 9 + side * 0.4), [side * 0.102, 0.012, 0], { pieces: [6, 1], vary: 0.02 });
      for (let line = 0; line < 7; line++) {
        kit.box("plain", "#5d4a3a", [kit.any(0.09, 0.14), 0.002, 0.006], [side * 0.1, 0.044, -0.1 + line * 0.032], { bevel: 0 });
      }
    }
    kit.box("cloth", PAINT.red, [0.014, 0.003, 0.34], [0.012, 0.043, 0.02], { bevel: 0 });
  }, size);
}

export type Brew = readonly [liquid: string, shape: "round" | "flask" | "tall"];
export const BREWS: readonly Brew[] = [
  ["#d0382f", "round"], ["#3f8fd8", "flask"], ["#59b84f", "tall"], ["#a45bd6", "round"], ["#e0a52e", "flask"], ["#36b7b0", "tall"], ["#e06a9a", "round"],
];

/** A bottle with something inside. */
export function bottle(kit: Kit, spot: Spot, [liquid, shape]: Brew = kit.oneOf(BREWS), size = 1) {
  const outline = {
    round: [[0.03, 0], [0.065, 0.02], [0.078, 0.065], [0.06, 0.11], [0.024, 0.14], [0.022, 0.18], [0.03, 0.185]],
    flask: [[0.07, 0], [0.076, 0.01], [0.05, 0.08], [0.024, 0.13], [0.022, 0.185], [0.03, 0.19]],
    tall: [[0.036, 0], [0.045, 0.01], [0.045, 0.14], [0.022, 0.18], [0.02, 0.22], [0.028, 0.225]],
  }[shape] as [number, number][];
  kit.at(spot, 0, () => {
    const full = outline.filter(([, up]) => up <= 0.12);
    const [far] = full.at(-1) ?? [0.04];
    kit.turned("plain", liquid, [[0, 0.004], ...full.map(([side, up]) => [side * 0.94, up + 0.003] as const), [far * 0.94, 0.125], [0, 0.125]], [0, 0, 0], { sides: 12 });
    kit.turned("glass", mix(liquid, "#ffffff", 0.7), outline, [0, 0, 0], { sides: 12 });
    kit.rod("wood", PAINT.pine, 0.018, 0.035, [0, outline.at(-1)?.[1] ?? 0.18, 0], { sides: 8 });
  }, size);
}

export function wine(kit: Kit, spot: Spot, color: string) {
  kit.turned("plain", color, [[0, 0], [0.04, 0], [0.042, 0.01], [0.042, 0.14], [0.016, 0.19], [0.015, 0.25], [0.02, 0.255], [0, 0.26]], spot, { sides: 10 });
  kit.rod("plain", PAINT.paper, 0.0435, 0.055, [spot[0], spot[1] + 0.05, spot[2]], { sides: 10, open: true });
}

export function mug(kit: Kit, spot: Spot, turn = 0) {
  kit.at(spot, turn, () => {
    kit.rod("wood", PAINT.oak, [0.052, 0.046], 0.11, [0, 0, 0], { sides: 10 });
    for (const up of [0.015, 0.08]) kit.rod("metal", PAINT.dark, 0.052, 0.012, [0, up, 0], { sides: 12, open: true });
    kit.ball("plain", "#fbf3dc", [0.046, 0.022, 0.046], [0, 0.11, 0], { sides: 8 });
    kit.ring("wood", PAINT.oak, 0.032, 0.009, [0.056, 0.055, 0], { turn: [90, 0, 0], sides: 10 });
  });
}

export function plate(kit: Kit, spot: Spot, food: "none" | "meat" | "bread" | "stew" = "none") {
  kit.at(spot, 0, () => {
    kit.turned("plain", "#cfc4ae", [[0, 0.006], [0.07, 0.006], [0.105, 0.02], [0.1, 0.024], [0.068, 0.012], [0, 0.012]], [0, 0, 0], { sides: 16 });
    if (food === "meat") {
      kit.ball("plain", "#9a5526", [0.06, 0.035, 0.04], [0, 0.035, 0], { sides: 8 });
      kit.bar("plain", PAINT.bone, 0.008, 0.09, [0.07, 0.035, 0], 20);
      for (let index = 0; index < 4; index++) kit.ball("plain", "#6f9a45", 0.013, [kit.any(-0.06, 0), 0.022, kit.any(0.03, 0.06)], { sides: 6 });
    }
    if (food === "bread") bread(kit, [0, 0.01, 0], kit.any(0, 180), 0.6);
    if (food === "stew") kit.turned("plain", "#a4622c", [[0, 0.028], [0.06, 0.026], [0.075, 0.018]], [0, 0, 0], { sides: 12 });
  });
}

export function bread(kit: Kit, spot: Spot, turn: number, size = 1) {
  kit.at(spot, turn, () => {
    kit.ball("plain", "#c98a45", [0.11, 0.05, 0.055], [0, 0.04, 0], { sides: 10 });
    for (const x of [-0.05, 0, 0.05]) kit.box("plain", "#f0d19a", [0.012, 0.006, 0.06], [x, 0.084, 0], { turn: [0, 35, 0], bevel: 0 });
  }, size);
}

export function candle(kit: Kit, spot: Spot, height = 0.14, { lit = true, color = PAINT.wax as string, radius = 0.024, flame = FLAMES.fire as readonly [string, string, string] } = {}) {
  const [x, y, z] = spot;
  kit.turned("plain", color, [[0, 0], [radius * 1.7, 0], [radius * 1.25, 0.008], [radius, 0.02], [radius * 0.94, height], [radius * 0.5, height - 0.006], [0, height - 0.006]], spot, { sides: 10 });
  kit.tube("plain", color, [[x + radius, y + height, z], [x + radius * 1.12, y + height * 0.7, z + 0.004], [x + radius * 1.1, y + height * 0.45, z]], [0.007, 0.01], { sides: 5 });
  kit.rod("plain", "#33241c", 0.003, 0.016, [x, y + height - 0.006, z], { sides: 4 });
  if (!lit) return;
  const top = y + height + 0.004;
  kit.turned("fire", flame[1], [[0, 0], [0.011, 0.008], [0.015, 0.02], [0.009, 0.042], [0, 0.066]], [x, top, z], { sides: 8, vary: 0 });
  kit.turned("fire", flame[2], [[0, 0], [0.007, 0.006], [0.008, 0.014], [0, 0.034]], [x, top + 0.002, z + 0.009], { sides: 6, vary: 0 });
  kit.light([x, top + 0.09, z]);
}

/** A heap of coins on a mound. */
export function hoard(kit: Kit, [x, y, z]: Spot, radius: number, height: number, count: number, coin = 0.032) {
  const moundAt = (far: number) => height * Math.max(0, 1 - far * far) ** 1.2;
  kit.turned("metal", shade(PAINT.gold, 0.8), [[radius, 0], [radius * 0.85, moundAt(0.85)], [radius * 0.6, moundAt(0.6)], [radius * 0.3, moundAt(0.3)], [0, height]], [x, y, z], { sides: 20 });
  for (let index = 0; index < count; index++) {
    const far = Math.sqrt((index + 0.5) / count) * 1.06;
    const angle = index * 2.39996;
    kit.rod("metal", kit.any() < 0.12 ? PAINT.silver : PAINT.gold, coin * kit.any(0.85, 1.1), 0.009, [
      x + Math.cos(angle) * far * radius,
      y + moundAt(far) + 0.002,
      z + Math.sin(angle) * far * radius,
    ], { sides: 9, turn: [kit.any(-28, 28), kit.any(0, 90), kit.any(-28, 28)], vary: 0.14 });
  }
}

export function coinStack(kit: Kit, [x, y, z]: Spot, count: number, color: string = PAINT.gold) {
  for (let index = 0; index < count; index++) {
    kit.rod("metal", color, 0.032, 0.01, [x + kit.any(-0.004, 0.004), y + index * 0.0105, z + kit.any(-0.004, 0.004)], { sides: 12, vary: 0.12 });
  }
}

export function gem(kit: Kit, spot: Spot, color: string, size = 0.05, surface: Surface = "plain") {
  kit.turned(surface, color, [[0, 0], [size * 0.95, size * 0.8], [size, size], [size * 0.62, size * 1.35], [0, size * 1.38]], spot, { sides: 6, turn: [kit.any(-30, 30), kit.any(0, 60), kit.any(-30, 30)] });
}

/** A crystal with its point upwards. */
export function shard(kit: Kit, color: string, radius: number, height: number, spot: Spot, turn: Spot, core = true) {
  kit.at(spot, turn, () => {
    if (core) kit.rod("fire", mix(color, "#ffffff", 0.22), [radius * 0.5, radius * 0.3], height * 0.72, [0, 0.01, 0], { sides: 6, vary: 0 });
    for (const [surface, wide] of [["glass", 1.04], ["plain", core ? 0 : 1]] as const) {
      if (!wide) continue;
      const by = radius * wide;
      kit.rod(surface, mix(color, "#ffffff", 0.15), [by * 0.8, by], height * 0.68, [0, 0, 0], { sides: 6 });
      kit.rod(surface, mix(color, "#ffffff", 0.3), [by, 0.002], height * 0.34, [0, height * 0.68, 0], { sides: 6 });
    }
  });
}

const BLADE = [[-0.024, 0], [-0.02, 0.5], [0, 0.58], [0.02, 0.5], [0.024, 0]] as const;

/** A sword standing on its point is turned; this one stands on its pommel. */
export function sword(kit: Kit, spot: Spot, turn: Spot, size = 1, hilt: string = PAINT.brass) {
  kit.at(spot, turn, () => {
    kit.ball("metal", hilt, 0.024, [0, 0.02, 0], { sides: 8 });
    kit.rod("plain", PAINT.leather, 0.014, 0.13, [0, 0.03, 0], { sides: 8 });
    kit.box("metal", hilt, [0.17, 0.026, 0.03], [0, 0.155, 0]);
    kit.slab("metal", PAINT.steel, BLADE, 0.016, [0, 0.18, 0], { bevel: 0.006 });
    kit.box("metal", shade(PAINT.steel, 0.65), [0.007, 0.4, 0.018], [0, 0.19, 0], { bevel: 0 });
  }, size);
}

export function axe(kit: Kit, spot: Spot, turn: Spot, size = 1) {
  kit.at(spot, turn, () => {
    kit.rod("wood", PAINT.walnut, 0.015, 0.72, [0, 0, 0], { sides: 8 });
    kit.slab("metal", PAINT.steel, [[0, 0.02], [0.13, -0.05], [0.17, 0.07], [0.13, 0.19], [0, 0.11]], 0.026, [0, 0.55, 0], { bevel: 0.01 });
    kit.box("metal", PAINT.dark, [0.055, 0.1, 0.04], [0, 0.565, 0]);
  }, size);
}

export function spear(kit: Kit, spot: Spot, turn: Spot, size = 1) {
  kit.at(spot, turn, () => {
    kit.rod("wood", PAINT.oak, 0.014, 1.15, [0, 0, 0], { sides: 8 });
    kit.slab("metal", PAINT.steel, [[-0.012, 0], [-0.045, 0.06], [0, 0.22], [0.045, 0.06], [0.012, 0]], 0.02, [0, 1.13, 0], { bevel: 0.008 });
    kit.rod("cloth", PAINT.red, [0.024, 0.018], 0.05, [0, 1.08, 0], { sides: 8 });
  }, size);
}

/** A round shield that looks to the front. */
export function shield(kit: Kit, spot: Spot, turn: Spot, color: string, radius = 0.24) {
  kit.at(spot, turn, () => {
    kit.at([0, 0, 0], [90, 0, 0], () => {
      kit.turned("wood", color, [[radius, 0], [radius * 0.7, 0.022], [0, 0.034]], [0, 0, 0], { sides: 22 });
      kit.turned("wood", PAINT.walnut, [[0, -0.004], [radius, 0]], [0, 0, 0], { sides: 22, turn: [180, 0, 0] });
      kit.ring("metal", PAINT.iron, radius, 0.014, [0, 0.004, 0], { sides: 24 });
      kit.ball("metal", PAINT.brass, [0.055, 0.045, 0.055], [0, 0.032, 0], { sides: 12 });
      kit.around(8, radius * 0.86, () => kit.ball("metal", PAINT.brass, 0.01, [0, 0.014, 0], { sides: 5 }));
      for (const angle of [0, 90]) kit.at([0, 0.026, 0], angle, () => kit.box("metal", PAINT.iron, [radius * 1.7, 0.008, 0.03], [0, -0.004, 0], { bevel: 0 }));
    });
  });
}

/** A sack tied with a rope. */
export function sack(kit: Kit, spot: Spot, size: number, color: string = PAINT.linen, open = false) {
  kit.at(spot, kit.any(0, 360), () => {
    const outline = [[0, 0], [0.17, 0], [0.215, 0.07], [0.21, 0.18], [0.16, 0.27], [0.06, 0.33]] as [number, number][];
    if (open) {
      kit.turned("cloth", color, [[0, 0], [0.17, 0], [0.2, 0.08], [0.19, 0.22], [0.205, 0.27], [0.17, 0.275], [0.16, 0.22], [0, 0.22]], [0, 0, 0], { sides: 14 });
      return;
    }
    kit.turned("cloth", color, [...outline, [0.045, 0.35], [0.1, 0.42], [0.06, 0.41], [0, 0.37]], [0, 0, 0], { sides: 13, turn: [kit.any(-6, 6), 0, kit.any(-6, 6)] });
    kit.ring("wood", PAINT.rope, 0.055, 0.013, [0, 0.35, 0], { sides: 12 });
  }, size);
}

/** Rope through some points, twisted. */
export function rope(kit: Kit, points: readonly Spot[], radius = 0.014, color: string = PAINT.rope) {
  kit.tube("cloth", color, points, radius, { sides: 6, steps: points.length * 5 });
}

/** Links from one point down to another. */
export function chain(kit: Kit, from: Spot, to: Spot, size = 0.035, color: string = PAINT.dark) {
  const [dx, dy, dz] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const length = Math.hypot(dx, dy, dz);
  const count = Math.max(2, Math.round(length / (size * 1.35)));
  const lean = (Math.atan2(Math.hypot(dx, dz), -dy) * 180) / Math.PI;
  const turn = (Math.atan2(dx, dz) * 180) / Math.PI;
  for (let index = 0; index < count; index++) {
    const part = (index + 0.5) / count;
    kit.at([from[0] + dx * part, from[1] + dy * part, from[2] + dz * part], [0, turn, 0], () =>
      kit.at([0, 0, 0], [-lean, 0, 0], () =>
        kit.ring("metal", color, size * 0.55, size * 0.16, [0, 0, 0], { turn: [90, index % 2 ? 90 : 0, 0], sides: 8 }),
      ),
    );
  }
}

/** A wheel that looks to the side, standing on its base. */
export function wheel(kit: Kit, [x, y, z]: Spot, radius: number, spokes = 8, turn: Spot = [0, 0, 90]) {
  kit.at([x, y + radius, z], turn, () => {
    kit.ring("wood", PAINT.walnut, radius * 0.88, radius * 0.1, [0, 0, 0], { sides: 24 });
    kit.rod("metal", PAINT.dark, radius, 0.05, [0, -0.025, 0], { sides: 26, open: true });
    kit.rod("wood", PAINT.walnut, radius * 0.2, 0.13, [0, -0.065, 0], { sides: 12 });
    kit.rod("metal", PAINT.dark, radius * 0.1, 0.16, [0, -0.08, 0], { sides: 10 });
    kit.around(spokes, radius * 0.5, () => kit.box("wood", PAINT.oak, [0.034, 0.03, radius * 0.76], [0, -0.015, 0]));
  });
}

/** Nail heads in a line. */
export function nails(kit: Kit, spots: readonly Spot[], size = 0.012, color: string = PAINT.dark) {
  for (const spot of spots) kit.ball("metal", color, size, spot, { sides: 5 });
}

/** Stones in rows, as a wall that looks to the front. Placed by the middle of its base. */
export function masonry(
  kit: Kit,
  color: string,
  [width, height, thick]: Spot,
  [x, y, z]: Spot,
  { rows = Math.max(1, Math.round(height / 0.19)), long = 0.36, isGone = (_x: number, _y: number) => false } = {},
) {
  const each = height / rows;
  kit.box("stone", shade(color, 0.5), [width - 0.03, Math.max(0.02, height - 0.03), thick * 0.8], [x, y, z], { bevel: 0, vary: 0 });
  for (let row = 0; row < rows; row++) {
    let at = -width / 2;
    let isFirst = true;
    while (at < width / 2 - 0.001) {
      const wanted = long * kit.any(0.75, 1.25) * (isFirst && row % 2 ? 0.55 : 1);
      isFirst = false;
      const left = width / 2 - at;
      const size = left - wanted < long * 0.4 ? left : wanted;
      const [middle, up] = [at + size / 2, y + row * each];
      if (!isGone(middle, (row + 0.5) * each)) {
        kit.box("stone", color, [size - 0.012, each - 0.01, thick * kit.any(0.93, 1.02)], [x + middle, up, z], { vary: 0.14, bevel: 0.018 });
      }
      at += size;
    }
  }
}

/** Flat stones over the floor of a square. */
export function flagstones(kit: Kit, color: string, side: number, count: number, thick: number, { deep = side, gap = 0.014, vary = 0.13, colors = [color] as readonly string[], skip = 0, surface = "stone" as Surface, isFine = true } = {}) {
  const each = side / count;
  const rows = Math.round(deep / each);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < count; column++) {
      if (kit.any() < skip) continue;
      kit.box(surface, colors[(row + column) % colors.length] ?? color, [each - gap, thick * kit.any(0.82, 1), each - gap], [
        -side / 2 + each * (column + 0.5), 0, -deep / 2 + each * (row + 0.5),
      ], { vary, bevel: isFine ? Math.min(0.012, thick * 0.3) : 0 });
    }
  }
}

/** Grass blades around a spot. */
export function tuft(kit: Kit, [x, y, z]: Spot, height: number, count: number, spread: number, color: string = PAINT.grass, wide = 0.022) {
  for (let index = 0; index < count; index++) {
    const angle = kit.any(0, 360);
    const lean = kit.any(6, 34);
    const high = height * kit.any(0.6, 1.1);
    kit.at([x + kit.any(-spread, spread), y, z + kit.any(-spread, spread)], angle, () => {
      const bend = Math.sin((lean * Math.PI) / 180) * high;
      kit.slab("leaf", color, [[-wide / 2, 0], [-wide * 0.35, high * 0.5], [0, high], [wide * 0.35, high * 0.5], [wide / 2, 0]], 0.003, [0, 0, 0], { turn: [(bend / high) * 57, 0, 0], bevel: 0, vary: 0.2 });
    });
  }
}

/** A trunk that opens in roots, with its branches. Returns nothing: the leaves go apart. */
export function trunk(kit: Kit, color: string, radius: number, height: number, { lean = 0, roots = 5 } = {}) {
  kit.tube("wood", color, [
    [0, -0.02, 0],
    [lean * 0.15, height * 0.3, 0.02],
    [lean * 0.5, height * 0.65, -0.02],
    [lean, height, 0],
  ], [radius * 1.15, radius * 0.6], { sides: 10, steps: 10 });
  kit.around(roots, 0, () => {
    kit.tube("wood", color, [
      [0, radius * 1.7, radius * 0.55],
      [kit.any(-0.02, 0.02), radius * 0.6, radius * 1.15],
      [kit.any(-0.06, 0.06), 0, radius * kit.any(2, 2.7)],
    ], [radius * 0.5, radius * 0.12], { sides: 6 });
  }, kit.any(0, 60));
}

/** A log lying down, with its cut ends. A direction of 0 goes from left to right. */
export function log(kit: Kit, [x, y, z]: Spot, radius: number, length: number, direction = 0, { color = PAINT.bark as string, lean = 0, sides = 10 } = {}) {
  kit.at([x, y, z], [0, -direction, lean], () => {
    kit.bar("wood", color, radius, length, [0, 0, 0], 0, { sides, vary: 0.14 });
    for (const end of [-1, 1]) {
      kit.bar("wood", "#d9b27c", radius * 0.88, 0.006, [(end * length) / 2, 0, 0], 0, { sides });
      kit.bar("wood", "#b98a52", radius * 0.45, 0.009, [(end * length) / 2, 0, 0], 0, { sides });
    }
  });
}

/** Coals that burn, over a round bed of ash. */
export function coals(kit: Kit, [x, y, z]: Spot, radius: number, { count = 16, color = "#ff6a1e", size = 0.06 } = {}) {
  kit.rod("earth", "#3b3431", radius, 0.012, [x, y, z], { sides: 18 });
  for (let index = 0; index < count; index++) {
    const far = Math.sqrt((index + 0.5) / count) * radius * 0.88;
    const angle = index * 2.39996;
    const spot: Spot = [x + Math.cos(angle) * far, y + 0.005, z + Math.sin(angle) * far];
    const side = size * kit.any(0.7, 1.3);
    if (index % 3 === 0) kit.rock("fire", mix(color, "#ffd23e", kit.any(0, 0.4)), [side, side, side], spot, { detail: 1 });
    else kit.rock("stone", index % 3 === 1 ? "#2b2624" : "#4a3f3a", [side * 1.2, side * 1.1, side], spot, { detail: 1 });
  }
}

/** Stones around a fire. */
export function stoneRing(kit: Kit, radius: number, count: number, size: number, color: string = PAINT.stone) {
  kit.around(count, radius, () => {
    const side = size * kit.any(0.8, 1.2);
    kit.rock("stone", color, [side * 1.15, side * 0.8, side * 0.9], [0, -0.01, 0], { vary: 0.16 });
  }, kit.any(0, 40));
}

/** The wrapped head of a torch and its fire. It stands on its handle. */
export function torchHead(kit: Kit, spot: Spot, turn: Spot, long: number, size: number, flame: readonly [string, string, string] = FLAMES.fire) {
  kit.at(spot, turn, () => {
    kit.rod("wood", PAINT.walnut, [0.022, 0.03], long, [0, 0, 0], { sides: 9 });
    kit.rod("cloth", "#5a4030", [0.036, 0.048], long * 0.24, [0, long * 0.8, 0], { sides: 10 });
    for (const up of [0.82, 0.9, 0.98]) kit.ring("cloth", "#8a6a48", 0.043, 0.008, [0, long * up, 0], { sides: 10 });
    kit.ball("fire", flame[0], [0.045, 0.025, 0.045], [0, long * 1.04, 0], { sides: 8 });
  });
  // The fire goes up whichever way the handle leans.
  const [x, , z] = turn.map((angle) => (angle * Math.PI) / 180) as [number, number, number];
  const tip: Spot = [spot[0] - Math.sin(z) * long, spot[1] + Math.cos(z) * Math.cos(x) * long, spot[2] + Math.sin(x) * long];
  kit.flame([tip[0], tip[1] + 0.01, tip[2]], size, flame);
}
