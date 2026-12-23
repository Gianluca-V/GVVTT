import { FLAMES, type Joint, type Kit, mix, PAINT, shade, type Spot } from "../kit";
import { shard } from "../parts";
import type { Surface } from "../surfaces";
import { both, coil, eyes, taper } from "./body";
import { headOf } from "./person";

/** Creatures that look like nothing else: oozes, plants, elementals, objects and what comes from beyond. */

/** An arm without bones, from its root to a tip that curls. */
export function tentacle(kit: Kit, [x, y, z]: Spot, angle: number, reach: number, thick: number, color: string, { lift = 0.1, curl = 1, surface = "skin" as Surface, under = mix(color, "#f1d9cf", 0.6) } = {}): void {
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const at = (far: number, aside: number, up: number): Spot => [x + (sin * far + cos * aside * curl) * reach, Math.max(thick * 0.4, up), z + (cos * far - sin * aside * curl) * reach];
  kit.loft(surface, color, taper([[x, y, z], at(0.3, 0.05, y * 0.75 + lift * 0.5), at(0.62, 0.16, lift * 0.45), at(0.92, 0.06, lift * 0.7), at(0.95, -0.14, lift + thick)], thick, thick * 0.16), { sides: 8, steps: 18, under });
}

export function ooze(kit: Kit, color: string, { deep = shade(color, 0.6), high = 0.3, bits = PAINT.bone, surface = "glass" as Surface } = {}): void {
  kit.patch(surface, color, [0.46, 0.44], [0, 0, 0], { uneven: 0.3, thick: 0.04, sides: 40 });
  kit.rock(surface, color, [0.72, high, 0.7], [0, 0.01, 0], { rough: 0.3, detail: 3, smooth: true });
  kit.rock("skin", deep, [0.5, high * 0.66, 0.48], [0.02, 0.012, 0], { rough: 0.3, detail: 3, smooth: true });
  for (let index = 0; index < 4; index++) {
    const angle = index * 1.7 + 0.4;
    kit.loft(surface, color, taper([[Math.sin(angle) * 0.18, high * 0.55, Math.cos(angle) * 0.18], [Math.sin(angle) * 0.34, high * (0.7 + (index % 2) * 0.6), Math.cos(angle) * 0.34], [Math.sin(angle) * 0.44, high * 0.45, Math.cos(angle) * 0.44]], 0.09, 0.03), { sides: 9 });
  }
  for (let index = 0; index < 9; index++) {
    const angle = index * 2.4;
    kit.ball("glass", shade(color, 1.4), kit.any(0.012, 0.034), [Math.sin(angle) * kit.any(0.1, 0.33), high * kit.any(0.5, 0.95), Math.cos(angle) * kit.any(0.1, 0.33)], { sides: 8 });
  }
  kit.rod("plain", bits, 0.012, 0.17, [0.12, high * 0.72, 0.18], { turn: [60, 30, 20], sides: 6 });
  kit.ball("plain", bits, [0.045, 0.045, 0.05], [-0.13, high * 0.78, 0.17], { sides: 9 });
}

export function cube(kit: Kit): void {
  kit.box("glass", "#9fd8b4", [0.88, 0.88, 0.88], [0, 0, 0], { bevel: 0.07 });
  kit.box("glass", "#bff0cd", [0.8, 0.8, 0.8], [0, 0.04, 0], { bevel: 0.09 });
  kit.ball("plain", PAINT.bone, [0.075, 0.08, 0.09], [0.12, 0.5, 0.16], { sides: 11 });
  both((side) => kit.ball("plain", "#191310", 0.018, [0.12 + side * 0.028, 0.505, 0.24], { sides: 7 }));
  for (let index = 0; index < 7; index++) kit.rod("plain", PAINT.bone, 0.014, kit.any(0.14, 0.24), [kit.any(-0.28, 0.28), kit.any(0.15, 0.65), kit.any(-0.28, 0.28)], { turn: [kit.any(0, 180), 0, kit.any(0, 180)], sides: 6 });
  kit.rod("metal", PAINT.steel, [0.026, 0.02], 0.44, [-0.2, 0.2, 0.05], { turn: [30, 0, 40], sides: 4 });
  kit.box("metal", PAINT.brass, [0.14, 0.025, 0.03], [-0.2, 0.2, 0.05], { turn: [30, 0, 40] });
  kit.ball("metal", PAINT.iron, [0.09, 0.075, 0.09], [0.2, 0.2, -0.1], { sides: 11 });
  for (let index = 0; index < 8; index++) kit.rod("metal", PAINT.gold, 0.024, 0.007, [kit.any(-0.3, 0.3), kit.any(0.06, 0.24), kit.any(-0.3, 0.3)], { turn: [kit.any(0, 90), 0, kit.any(0, 90)], sides: 10 });
}

export interface Tree {
  bark?: string;
  leaf?: string;
  bare?: boolean;
  eye?: string;
  burning?: boolean;
  /** Whole trees grow on its back. */
  hill?: boolean;
}

/** A tree that walks: roots for feet, branches for arms and a face in its bark. */
export function treant(kit: Kit, { bark = PAINT.bark, leaf = PAINT.leaf, bare = false, eye = "#ffd35a", burning = true, hill = false }: Tree = {}): void {
  kit.loft("wood", bark, [[0, 0.3, 0, 0.14, 1.15], [0, 0.55, 0.01, 0.15, 1.1], [0, 0.85, 0, 0.17, 1.12], [0, 1.02, -0.02, 0.12]], { sides: 13 });
  both((side) => {
    kit.loft("wood", bark, [[side * 0.08, 0.36, 0, 0.1], [side * 0.13, 0.2, 0.05 * side, 0.075], [side * 0.15, 0.04, 0.03 * side, 0.09]], { sides: 9 });
    for (let index = 0; index < 5; index++) {
      const angle = index * 1.26 + side;
      kit.tube("wood", bark, [[side * 0.15, 0.06, 0.03 * side], [side * 0.15 + Math.sin(angle) * 0.1, 0.045, 0.03 * side + Math.cos(angle) * 0.1], [side * 0.15 + Math.sin(angle) * 0.2, 0.004, 0.03 * side + Math.cos(angle) * 0.2]], [0.04, 0.008], { sides: 6 });
    }
    const hand: Spot = [side * 0.37, 0.4 + (side === 1 ? 0.12 : 0), 0.18];
    kit.loft("wood", bark, [[side * 0.14, 0.86, 0, 0.075], [side * 0.33, 0.72, 0.03, 0.052], [...hand, 0.046]], { sides: 9 });
    for (let index = 0; index < 4; index++) kit.tube("wood", bark, [hand, [hand[0] + side * (index - 1.2) * 0.045, hand[1] - 0.08, hand[2] + 0.06], [hand[0] + side * (index - 1.2) * 0.07, hand[1] - 0.17, hand[2] + 0.07]], [0.02, 0.004], { sides: 5 });
    if (!bare) kit.foliage(leaf, [0.09, 0.07, 0.09], [side * 0.29, 0.79, 0], { leaves: 50, leaf: 0.06 });
  });
  // Its face.
  eyes(kit, [0.06, 0.79, 0.165], 0.022, eye, burning);
  both((side) => kit.box("wood", shade(bark, 0.7), [0.09, 0.03, 0.05], [side * 0.065, 0.82, 0.16], { turn: [0, 0, side * 16], bevel: 0.008 }));
  kit.loft("wood", bark, taper([[0, 0.8, 0.16], [0, 0.74, 0.215], [0, 0.71, 0.19]], 0.028, 0.03), { sides: 7 });
  kit.box("plain", "#1d130d", [0.12, 0.028, 0.02], [0, 0.63, 0.165], { bevel: 0.008 });
  if (!bare) for (let index = 0; index < 7; index++) kit.tube("leaf", PAINT.moss, [[(index - 3) * 0.024, 0.61, 0.165], [(index - 3) * 0.03, 0.52, 0.19], [(index - 3) * 0.026, 0.42 + Math.abs(index - 3) * 0.03, 0.175]], [0.018, 0.004], { sides: 5 });
  // Its crown.
  for (let index = 0; index < 6; index++) {
    const angle = index * 1.05 + 0.3;
    const tip: Spot = [Math.sin(angle) * 0.24, 1.18 + (index % 2) * 0.12, Math.cos(angle) * 0.2 - 0.05];
    kit.tube("wood", bark, [[Math.sin(angle) * 0.05, 1, Math.cos(angle) * 0.04 - 0.02], [Math.sin(angle) * 0.17, 1.08, Math.cos(angle) * 0.13 - 0.03], tip], [0.045, 0.012], { sides: 6 });
    if (bare) kit.tube("wood", bark, [[tip[0] * 0.8, 1.13, tip[2] * 0.8], [tip[0] * 1.4, 1.2, tip[2] * 1.2]], [0.018, 0.004], { sides: 5 });
    else kit.foliage(leaf, [0.16, 0.13, 0.16], tip, { leaves: 90, leaf: 0.08 });
  }
  if (hill) for (const [x, z, size] of [[0.12, -0.18, 0.55], [-0.14, -0.16, 0.48], [0, -0.26, 0.4]] as const) {
    kit.rock("leaf", "#6f8f45", [0.36, 0.2, 0.3], [x, 0.86, z], { smooth: true });
    kit.rod("wood", bark, [0.03, 0.02], 0.32 * size, [x, 0.94, z], { sides: 7 });
    kit.foliage(leaf, [0.15 * size, 0.19 * size, 0.15 * size], [x, 1.1 + 0.16 * size, z], { leaves: 70, leaf: 0.055 });
  }
}

export function shrub(kit: Kit): void {
  for (let index = 0; index < 5; index++) {
    const angle = index * 1.26;
    kit.tube("wood", PAINT.bark, [[Math.sin(angle) * 0.05, 0.16, Math.cos(angle) * 0.05], [Math.sin(angle) * 0.17, 0.1, Math.cos(angle) * 0.17], [Math.sin(angle) * 0.27, 0.005, Math.cos(angle) * 0.27]], [0.035, 0.01], { sides: 6 });
  }
  kit.foliage("#6f9a45", [0.27, 0.25, 0.25], [0, 0.42, 0], { leaves: 260, leaf: 0.085 });
  kit.foliage("#7ba84c", [0.15, 0.14, 0.15], [0.12, 0.64, -0.04], { leaves: 110, leaf: 0.075 });
  both((side) => {
    kit.tube("wood", PAINT.bark, [[side * 0.2, 0.42, 0.04], [side * 0.36, 0.44, 0.1], [side * 0.42, 0.32, 0.2]], [0.028, 0.01], { sides: 6 });
    kit.tube("wood", PAINT.bark, [[side * 0.4, 0.37, 0.16], [side * 0.46, 0.37, 0.24]], [0.012, 0.004], { sides: 5 });
  });
  eyes(kit, [0.075, 0.47, 0.25], 0.026, "#ffe07a", true);
  for (let index = 0; index < 8; index++) kit.ball("plain", "#c93b3b", 0.022, [Math.sin(index * 2.4) * 0.24, 0.35 + index * 0.035, Math.cos(index * 2.4) * 0.22], { sides: 7 });
}

export function mound(kit: Kit): void {
  const green = "#56683a";
  kit.loft("leaf", green, [[0, 0.02, 0, 0.27, 1.1], [0, 0.32, 0, 0.27, 1.12], [0, 0.62, 0.02, 0.22, 1.2], [0, 0.82, 0.04, 0.12, 1.1]], { sides: 14 });
  kit.foliage(green, [0.31, 0.36, 0.29], [0, 0.42, 0], { leaves: 420, leaf: 0.1 });
  kit.foliage("#6b7a3e", [0.17, 0.13, 0.16], [0, 0.82, 0.04], { leaves: 110, leaf: 0.08 });
  both((side) => {
    kit.loft("leaf", shade(green, 0.85), [[side * 0.24, 0.68, 0, 0.12], [side * 0.36, 0.42, 0.08, 0.095], [side * 0.36, 0.17, 0.2, 0.1]], { sides: 10 });
    kit.foliage(green, [0.12, 0.2, 0.12], [side * 0.35, 0.4, 0.1], { leaves: 120, leaf: 0.08 });
    for (let index = 0; index < 4; index++) kit.tube("leaf", PAINT.moss, [[side * 0.36, 0.17, 0.22], [side * 0.36 + (index - 1.5) * 0.05, 0.09, 0.3], [side * 0.36 + (index - 1.5) * 0.07, 0.01, 0.31]], [0.022, 0.005], { sides: 5 });
  });
  for (let index = 0; index < 12; index++) {
    const angle = index * 2.4;
    kit.tube("leaf", index % 3 ? PAINT.moss : "#7d8f3c", [[Math.sin(angle) * 0.2, 0.78, Math.cos(angle) * 0.18], [Math.sin(angle) * 0.34, 0.6, Math.cos(angle) * 0.31], [Math.sin(angle) * 0.33, 0.25, Math.cos(angle) * 0.32]], [0.018, 0.005], { sides: 5 });
  }
  eyes(kit, [0.06, 0.79, 0.2], 0.022, "#f5d35a", true);
}

export function fungus(kit: Kit, cap: string, { arms = 0, mouth = false, spots = "#f3e6d2" } = {}): void {
  kit.loft("skin", "#e4d6bb", [[0, 0.01, 0, 0.16], [0, 0.2, 0, 0.115], [0, 0.55, 0.01, 0.1], [0, 0.68, 0, 0.12]], { sides: 13 });
  kit.turned("skin", cap, [[0.1, 0.6], [0.34, 0.56], [0.36, 0.6], [0.3, 0.76], [0.17, 0.87], [0, 0.9]], [0, 0, 0], { sides: 24 });
  kit.around(18, 0, () => kit.box("skin", mix(cap, "#f1dfc8", 0.7), [0.006, 0.05, 0.22], [0, 0.55, 0.21], { bevel: 0 }));
  for (let index = 0; index < 13; index++) {
    const [angle, part] = [index * 2.4, Math.sqrt((index + 0.5) / 13)];
    kit.ball("skin", spots, [0.035, 0.012, 0.035], [Math.sin(angle) * part * 0.31, 0.89 - part ** 2.4 * 0.21, Math.cos(angle) * part * 0.31], { sides: 9, turn: [Math.cos(angle) * part * 48, 0, -Math.sin(angle) * part * 48] });
  }
  if (mouth) {
    kit.ball("plain", "#4b2233", [0.06, 0.1, 0.035], [0, 0.35, 0.095], { sides: 11 });
    kit.ring("skin", "#cbb28f", 0.075, 0.022, [0, 0.35, 0.1], { turn: [90, 0, 0], sides: 15 });
  }
  for (let index = 0; index < arms; index++) tentacle(kit, [0, 0.4, 0], index * ((Math.PI * 2) / arms) + 0.5, 0.46, 0.04, shade(cap, 1.15), { lift: 0.24 });
  for (const [x, z, size] of [[0.27, 0.2, 0.36], [-0.3, 0.12, 0.28], [-0.14, 0.31, 0.22]] as const) {
    kit.rod("skin", "#e4d6bb", 0.07 * size * 1.4, 0.55 * size, [x, 0, z], { sides: 9 });
    kit.turned("skin", cap, [[0.05, 0.5], [0.3, 0.5], [0.22, 0.72], [0, 0.82]].map(([a = 0, b = 0]) => [a * size, b * size] as const), [x, 0, z], { sides: 14 });
  }
}

/** A column of what never stays still. */
export function whirl(kit: Kit, surface: Surface, color: string, second: string, { arms = true, eye = "#ffffff", high = 1.05, wide = 0.3 } = {}): void {
  kit.loft(surface, color, [[0, 0.01, 0, 0.05], [0.03, 0.2 * high, 0, 0.1], [-0.02, 0.45 * high, 0, 0.17], [0, 0.72 * high, 0, wide * 0.8, 1.15], [0, 0.88 * high, 0, 0.13], [0, high, 0.01, 0.1]], { sides: 16, steps: 26 });
  for (let index = 0; index < 4; index++) {
    const line = coil(1.1, 0.07 + index * 0.035, 0.2 + index * 0.045, (part) => 0.05 + index * 0.17 + part * 0.2, 16);
    kit.at([0, 0, 0], index * 95, () => kit.tube(surface, second, line, [0.034, 0.008], { sides: 7, steps: 26 }));
  }
  if (arms) both((side) => {
    const end: Spot = [side * 0.42, 0.62 * high, 0.2];
    kit.loft(surface, color, taper([[side * 0.16, 0.8 * high, 0], [side * 0.35, 0.8 * high, 0.05], end], 0.085, 0.045), { sides: 10 });
    for (let index = 0; index < 4; index++) kit.tube(surface, second, [end, [end[0] + (index - 1.5) * 0.035, end[1] - 0.05, end[2] + 0.07], [end[0] + (index - 1.5) * 0.045, end[1] - 0.12, end[2] + 0.08]], [0.024, 0.005], { sides: 6 });
  });
  eyes(kit, [0.042, 0.98 * high, 0.09], 0.02, eye, true);
}

export function fireBeing(kit: Kit, colors: readonly [string, string, string] = FLAMES.fire): void {
  const [edge, heart, core] = colors;
  kit.loft("fire", edge, [[0, 0.05, 0, 0.2], [0, 0.3, 0, 0.14], [0, 0.6, 0, 0.17, 1.25], [0, 0.78, 0, 0.09]], { sides: 13 });
  kit.loft("fire", heart, [[0, 0.1, 0.08, 0.14], [0, 0.42, 0.06, 0.1], [0, 0.64, 0.07, 0.12, 1.15]], { sides: 11 });
  for (let index = 0; index < 7; index++) {
    const angle = index * 0.9;
    kit.flame([Math.sin(angle) * 0.17, 0, Math.cos(angle) * 0.17], kit.any(0.24, 0.36), colors);
  }
  both((side) => {
    kit.loft("fire", edge, taper([[side * 0.15, 0.7, 0], [side * 0.34, 0.68, 0.05], [side * 0.4, 0.82, 0.15]], 0.075, 0.045), { sides: 9 });
    kit.flame([side * 0.4, 0.8, 0.15], 0.23, colors);
  });
  kit.flame([0, 0.76, 0], 0.36, colors);
  kit.ball("fire", core, [0.075, 0.09, 0.08], [0, 0.87, 0.04], { sides: 11 });
  eyes(kit, [0.03, 0.89, 0.115], 0.014, "#7a1c08");
  kit.light([0, 0.75, 0.1]);
}

export function rockBeing(kit: Kit, color: string, { surface = "stone" as Surface, crack = "", eye = "#ffd35a", gems = "" } = {}): void {
  const stone = (size: Spot, spot: Spot, tint = color) => kit.rock(surface, tint, size, spot, { rough: 0.2 });
  stone([0.52, 0.48, 0.42], [0, 0.42, 0]);
  stone([0.36, 0.28, 0.32], [0, 0.28, 0], shade(color, 0.86));
  both((side) => {
    stone([0.24, 0.3, 0.24], [side * 0.14, 0.14, 0], shade(color, 0.92));
    stone([0.26, 0.19, 0.32], [side * 0.15, 0, 0.03]);
    stone([0.29, 0.26, 0.28], [side * 0.28, 0.64, 0]);
    stone([0.2, 0.28, 0.2], [side * 0.36, 0.42, 0.05], shade(color, 0.9));
    stone([0.28, 0.28, 0.28], [side * 0.36, 0.16, 0.12]);
  });
  kit.at([0, 0.93, 0.08], 0, () => headOf(kit, { skin: color, face: "stone", eye, burning: true, ears: "none" }), 1.25);
  if (crack) for (const [x, y, z, turn] of [[0.06, 0.6, 0.2, 24], [-0.09, 0.66, 0.19, -32], [0.02, 0.48, 0.19, 78], [0.3, 0.72, 0.13, 40], [-0.32, 0.7, 0.13, -20]] as const) kit.box("fire", crack, [0.016, 0.15, 0.02], [x, y, z], { turn: [0, 0, turn], bevel: 0 });
  if (gems) for (const [x, y, z, a, b] of [[0.2, 0.86, -0.08, -20, -24], [-0.23, 0.86, -0.06, -14, 30], [0.03, 0.86, -0.14, -40, 4], [-0.08, 0.8, -0.18, -55, 20]] as const) shard(kit, gems, 0.045, 0.2, [x, y, z], [a, 0, b]);
}

export function flyingSword(kit: Kit): void {
  kit.at([0, 0.5, 0], [0, 0, 24], () => {
    kit.slab("metal", PAINT.steel, [[-0.05, 0], [0.05, 0], [0.042, 0.62], [0, 0.74], [-0.042, 0.62]], 0.02, [0, 0, 0]);
    kit.box("fire", "#7cc4ff", [0.012, 0.48, 0.026], [0, 0.05, 0], { bevel: 0 });
    kit.box("metal", PAINT.gold, [0.28, 0.045, 0.05], [0, -0.03, 0]);
    both((side) => kit.ball("metal", PAINT.gold, 0.034, [side * 0.15, -0.008, 0], { sides: 9 }));
    kit.rod("plain", PAINT.leather, 0.022, 0.18, [0, -0.21, 0], { sides: 9 });
    kit.ball("metal", PAINT.gold, 0.036, [0, -0.225, 0], { sides: 10 });
    kit.ball("glass", "#c22f38", 0.024, [0, -0.008, 0.03], { sides: 9 });
  });
}

export function rug(kit: Kit): void {
  const rows = (from: number, to: number) => Array.from({ length: 16 }, (_, row) => {
    const part = row / 15;
    const rise = part ** 2.4 * 0.62;
    return Array.from({ length: 9 }, (_, at) => {
      const x = from + ((to - from) * at) / 8;
      return [x, 0.03 + rise + Math.sin(part * 9 + x * 3) * 0.022, 0.42 - part * 0.72 + rise * 0.28] as const;
    });
  });
  kit.drape("cloth", "#8c2f35", rows(-0.32, 0.32));
  const over = (from: number, to: number, color: string) => kit.drape("cloth", color, rows(from, to).map((row) => row.map(([x, y, z]) => [x, y + 0.006, z + 0.006] as const)), { vary: 0.02 });
  over(-0.28, -0.24, PAINT.gold);
  over(0.24, 0.28, PAINT.gold);
  over(-0.05, 0.05, "#2f4a7a");
  over(-0.16, -0.12, "#d9b25a");
  over(0.12, 0.16, "#d9b25a");
  for (let index = 0; index < 15; index++) {
    const x = (index / 14 - 0.5) * 0.62;
    kit.tube("cloth", PAINT.gold, [[x, 0.03, 0.42], [x * 1.04, 0.008, 0.48]], [0.009, 0.004], { sides: 4 });
    kit.tube("cloth", PAINT.gold, [[x, 0.655, -0.125], [x * 1.04, 0.7, -0.08]], [0.009, 0.004], { sides: 4 });
  }
}

/** A chest with too many teeth. */
export function mimic(kit: Kit): void {
  const wood = PAINT.walnut;
  kit.box("wood", wood, [0.68, 0.3, 0.46], [0, 0.03, 0]);
  kit.at([0, 0.34, -0.2], [-42, 0, 0], () => {
    kit.bar("wood", wood, 0.23, 0.68, [0, 0.02, 0.23], 0, { sides: 14 });
    for (const x of [-0.27, 0, 0.27]) kit.bar("metal", PAINT.dark, 0.238, 0.05, [x, 0.02, 0.23], 0, { sides: 14 });
    kit.box("skin", "#7d2a35", [0.6, 0.02, 0.4], [0, 0.0, 0.25]);
    for (let index = 0; index < 11; index++) kit.rod("plain", PAINT.bone, [0.03, 0.002], kit.any(0.09, 0.15), [(index / 10 - 0.5) * 0.6, 0.01, 0.44], { sides: 6, turn: [180, 0, 0] });
  });
  for (const x of [-0.27, 0.27]) kit.box("metal", PAINT.dark, [0.05, 0.31, 0.475], [x, 0.028, 0]);
  kit.box("skin", "#7d2a35", [0.6, 0.02, 0.38], [0, 0.325, 0]);
  for (let index = 0; index < 11; index++) kit.rod("plain", PAINT.bone, [0.03, 0.002], kit.any(0.08, 0.14), [(index / 10 - 0.5) * 0.6, 0.33, 0.2], { sides: 6 });
  kit.loft("skin", "#c9505e", taper([[0, 0.35, -0.05], [0.03, 0.42, 0.18], [0.07, 0.22, 0.34], [0.1, 0.02, 0.42], [0.22, 0.02, 0.44]], 0.075, 0.03, 1.3), { sides: 10 });
  for (const [x, y, z] of [[0.13, 0.5, -0.02], [-0.16, 0.47, 0.02], [-0.02, 0.53, -0.08]] as const) {
    kit.ball("plain", "#efe3a8", 0.036, [x, y, z], { sides: 10 });
    kit.ball("plain", "#1b100c", [0.012, 0.024, 0.012], [x, y, z + 0.032], { sides: 7 });
  }
  both((side) => tentacle(kit, [side * 0.33, 0.14, 0.05], side * 1.2, 0.26, 0.045, "#7a5a48", { lift: 0.2, curl: side }));
}

export function eyeball(kit: Kit, [x, y, z]: Spot, size: number, iris: string, turn: Spot = [0, 0, 0]): void {
  kit.at([x, y, z], turn, () => {
    kit.ball("plain", "#f0e8d2", size, [0, 0, 0], { sides: 12 });
    kit.ball("plain", iris, [size * 0.55, size * 0.55, size * 0.3], [0, 0, size * 0.8], { sides: 10 });
    kit.ball("plain", "#120c0a", [size * 0.28, size * 0.28, size * 0.2], [0, 0, size * 0.98], { sides: 8 });
  });
}

/** A round mouth full of teeth, such as that of a worm. */
export function maw(kit: Kit, spot: Spot, turn: Spot, size: number, lip: string, count = 14): void {
  kit.at(spot, turn, () => {
    kit.ball("plain", "#3d1218", [size, size, size * 0.3], [0, 0, 0], { sides: 14 });
    kit.ring("skin", lip, size, size * 0.24, [0, 0, 0], { turn: [90, 0, 0], sides: 20 });
    for (const [far, long] of [[0.86, 0.5], [0.55, 0.36]] as const) for (let index = 0; index < count; index++) {
      const angle = (index / count) * Math.PI * 2 + far;
      kit.rod("plain", PAINT.bone, [size * 0.09, 0.001], size * long, [Math.sin(angle) * size * far, Math.cos(angle) * size * far, size * 0.16], { sides: 5, turn: [0, 0, (-angle * 180) / Math.PI + 180] });
    }
  });
}

export function worm(kit: Kit, color: string, { under = mix(color, "#e8cbb4", 0.6), spikes = "", hot = "", legs = 0 } = {}): void {
  const line: Joint[] = [[-0.36, 0.03, 0.22, 0.02], [-0.42, 0.07, -0.05, 0.06], [-0.25, 0.1, -0.33, 0.095], [0.08, 0.12, -0.36, 0.115], [0.28, 0.16, -0.16, 0.125], [0.2, 0.4, -0.02, 0.125], [0.05, 0.72, -0.05, 0.125], [0, 0.92, 0.1, 0.125], [0, 0.93, 0.24, 0.135]];
  kit.loft("scales", color, line, { sides: 15, steps: 60, under });
  for (let index = 1; index + 1 < line.length * 3; index++) {
    const part = index / (line.length * 3);
    const at = Math.min(line.length - 2, Math.floor(part * (line.length - 1)));
    const by = part * (line.length - 1) - at;
    const [a, b] = [line[at] as Joint, line[at + 1] as Joint];
    const [x, y, z, radius] = [0, 1, 2, 3].map((axis) => (a[axis] ?? 0) + ((b[axis] ?? 0) - (a[axis] ?? 0)) * by) as [number, number, number, number];
    const isUp = at >= 5;
    if (hot) kit.ball("fire", hot, [radius * 0.55, radius * 0.4, radius * 0.4], [x, y + (isUp ? 0 : radius * 0.8), z - (isUp ? radius * 0.8 : 0)], { sides: 7 });
    if (spikes) kit.rod("plain", spikes, [radius * 0.24, 0.002], radius * 0.7, [x, y + (isUp ? 0 : radius * 0.85), z - (isUp ? radius * 0.85 : 0)], { sides: 5, turn: [isUp ? -95 : -10, 0, 0] });
    if (legs && index % 2) both((side) => kit.tube("scales", shade(color, 0.7), isUp ? [[x + side * radius * 0.8, y, z + 0.04], [x + side * (radius + 0.09), y - 0.02, z + 0.11], [x + side * (radius + 0.05), y - 0.08, z + 0.16]] : [[x + side * radius * 0.6, y, z], [x + side * (radius + 0.06), y, z + side * 0.05], [x + side * (radius + 0.09), 0.006, z + side * 0.07]], [0.022, 0.005], { sides: 6 }));
  }
}
