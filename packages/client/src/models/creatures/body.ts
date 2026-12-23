import { type Joint, type Kit, mix, PAINT, type PartOptions, shade, type Spot } from "../kit";
import type { Surface } from "../surfaces";

/** What the bodies of many creatures share. Everything looks to the front, towards z. */

export type Coat = PartOptions & { surface?: Surface };

/** The same on the left and on the right. */
export const both = (build: (side: 1 | -1) => void) => {
  build(1);
  build(-1);
};

/** A pair of eyes that shine a little, or a lot when they burn. */
export function eyes(kit: Kit, [x, y, z]: Spot, size: number, color = "#1c1512", isBurning = false) {
  both((side) => {
    if (isBurning) {
      kit.ball("fire", color, size, [x * side, y, z], { sides: 6, vary: 0 });
      return;
    }
    kit.ball("plain", color, size, [x * side, y, z], { sides: 7, vary: 0 });
    kit.ball("plain", "#ffffff", size * 0.3, [x * side + size * 0.3, y + size * 0.35, z + size * 0.75], { sides: 5, vary: 0 });
  });
}

/** Points along a curve that gets thinner: tails, tentacles and horns. */
export function taper(points: readonly Spot[], from: number, to: number, bulge = 1): Joint[] {
  const last = points.length - 1;
  return points.map(([x, y, z], index) => {
    const part = index / last;
    return [x, y, z, (from + (to - from) * part) * (1 + Math.sin(part * Math.PI) * (bulge - 1))];
  });
}

export const horn = (kit: Kit, points: readonly Spot[], thick: number, color: string = PAINT.bone) =>
  kit.loft("plain", color, taper(points, thick, thick * 0.12), { sides: 7, steps: points.length * 3 });

export type HornKind = "short" | "goat" | "ram" | "bull" | "demon" | "devil" | "crown" | "antlers" | "stag" | "nose" | "unicorn";

/** Horns on a head of about that size, whose top is at the spot. */
export function horns(kit: Kit, kind: HornKind, [x, y, z]: Spot, size: number, color: string = PAINT.bone) {
  const at = (points: readonly Spot[], thick = 0.16) =>
    both((side) =>
      horn(kit, points.map(([a, b, c]) => [(x + a * size) * side, y + b * size, z + c * size] as const), thick * size, color),
    );
  switch (kind) {
    case "short":
      return at([[0.3, -0.1, 0], [0.42, 0.3, -0.05], [0.4, 0.6, 0.05]]);
    case "goat":
      return at([[0.25, -0.05, 0], [0.35, 0.65, -0.3], [0.45, 0.85, -0.95], [0.55, 0.55, -1.4]]);
    case "ram":
      return at([[0.35, 0, -0.1], [0.8, 0.45, -0.5], [1.15, -0.1, -0.75], [1.1, -0.65, -0.2], [1.2, -0.45, 0.4]], 0.27);
    case "bull":
      return at([[0.55, -0.1, 0], [1.15, 0, 0.05], [1.5, 0.35, 0.25], [1.4, 0.85, 0.4]], 0.24);
    case "demon":
      return at([[0.4, -0.1, 0.1], [0.85, 0.4, 0], [0.9, 1, 0.05], [0.5, 1.45, 0.25]], 0.24);
    case "devil":
      return at([[0.35, -0.05, 0.1], [0.55, 0.55, -0.15], [0.75, 1.05, -0.65]], 0.2);
    case "crown":
      at([[0.2, 0, 0.2], [0.25, 0.75, 0.1]], 0.12);
      at([[0.5, -0.1, 0], [0.7, 0.8, -0.2]], 0.13);
      return at([[0.6, -0.3, -0.4], [1, 0.4, -0.7]], 0.13);
    case "nose":
      horn(kit, [[x, y, z], [x, y + size * 0.5, z + size * 0.25], [x, y + size * 1.1, z + size * 0.2]], size * 0.24, color);
      return;
    case "unicorn":
      horn(kit, [[x, y - size * 0.1, z], [x, y + size * 1.5, z + size * 0.75]], size * 0.15, color);
      for (const up of [0.3, 0.6, 0.9, 1.2]) kit.ring("metal", PAINT.gold, size * (0.15 - up * 0.07), size * 0.02, [x, y + size * up, z + size * (up * 0.47 + 0.05)], { turn: [26, 0, 0], sides: 8 });
      return;
    default: {
      const wide = kind === "stag" ? 1.5 : 1;
      at([[0.2, 0, 0], [0.6 * wide, 0.7, -0.3], [0.85 * wide, 1.4, -0.35], [0.75 * wide, 2, 0]], 0.11);
      at([[0.55 * wide, 0.65, -0.28], [0.7 * wide, 1, 0.25], [0.65 * wide, 1.25, 0.4]], 0.08);
      at([[0.8 * wide, 1.2, -0.35], [1.25 * wide, 1.55, -0.1], [1.3 * wide, 1.8, 0.1]], 0.08);
      if (kind === "stag") at([[0.7 * wide, 1, -0.33], [1.15 * wide, 1.15, -0.65], [1.3 * wide, 1.5, -0.8]], 0.08);
    }
  }
}

/** Pointed teeth in two rows, from the corners of a mouth to its front. */
export function teeth(kit: Kit, [x, y, z]: Spot, size: number, count: number, deep: number, isUp = false) {
  both((side) => {
    for (let index = 0; index < count; index++) {
      const part = index / Math.max(1, count - 1);
      kit.rod("plain", PAINT.bone, [size * 0.3, 0.001], size * kit.any(0.8, 1.15), [x * side * (1 - part * 0.55), y, z - deep * (1 - part)], { sides: 5, turn: [isUp ? 0 : 180, 0, 0] });
    }
  });
}

/** Three claws on the ground, at the end of a leg. */
export function claws(kit: Kit, [x, y, z]: Spot, size: number, color: string = PAINT.bone, count = 3) {
  for (let index = 0; index < count; index++) {
    const aside = (index - (count - 1) / 2) * size * 0.75;
    horn(kit, [[x + aside, y + size * 0.35, z], [x + aside * 1.15, y + size * 0.4, z + size * 0.55], [x + aside * 1.2, y, z + size]], size * 0.2, color);
  }
}

export type WingKind = "bat" | "feather" | "insect" | "fairy";

export interface WingLook {
  kind: WingKind;
  color: string;
  /** The color of the bones of a bat, or of the long feathers of a bird. */
  second?: string;
  /** From the shoulder to the tip. */
  span: number;
  /** Degrees over the horizon. */
  lift?: number;
  /** Degrees towards the back. */
  sweep?: number;
}

/** A pair of open wings that come out of a back. */
export function wings(kit: Kit, [x, y, z]: Spot, { kind, color, second = shade(color, 0.7), span, lift = 35, sweep = 20 }: WingLook) {
  both((side) => {
    kit.at([x * side, y, z], [0, side * sweep, side * lift], () => {
      const s = side * span;
      if (kind === "bat") batWing(kit, s, span, color, second);
      else if (kind === "feather") featherWing(kit, s, span, color, second);
      else insectWing(kit, s, span, color, kind === "fairy");
    });
  });
}

function batWing(kit: Kit, s: number, span: number, color: string, bone: string) {
  const elbow: Spot = [s * 0.3, span * 0.16, -span * 0.05];
  const wrist: Spot = [s * 0.52, span * 0.24, span * 0.1];
  const tips: Spot[] = [
    [s, span * 0.08, -span * 0.02],
    [s * 0.86, -span * 0.08, -span * 0.4],
    [s * 0.6, -span * 0.12, -span * 0.6],
    [s * 0.3, -span * 0.1, -span * 0.62],
  ];
  kit.loft("skin", bone, [[0, 0, 0, span * 0.05], [...elbow, span * 0.036], [...wrist, span * 0.026]], { sides: 7 });
  for (const tip of tips) {
    const bend: Spot = [(wrist[0] + tip[0]) / 2, (wrist[1] + tip[1]) / 2 + span * 0.07, (wrist[2] + tip[2]) / 2];
    kit.tube("skin", bone, [wrist, bend, tip], [span * 0.02, span * 0.005], { sides: 5, steps: 6 });
  }
  horn(kit, [wrist, [wrist[0], wrist[1] + span * 0.05, wrist[2] + span * 0.05], [wrist[0] + s * 0.03, wrist[1] + span * 0.04, wrist[2] + span * 0.1]], span * 0.016);
  // The skin hangs between the fingers, and its edge curves inwards.
  const fold = (from: Spot, to: Spot, root: Spot) => {
    const pieces = 5;
    kit.drape("cloth", color, Array.from({ length: 6 }, (_, row) => {
      const out = row / 5;
      return Array.from({ length: pieces + 1 }, (_, at) => {
        const part = at / pieces;
        const pull = 1 - Math.sin(part * Math.PI) * 0.2 * out;
        const reach = out * pull;
        const sag = -Math.sin(part * Math.PI) * out * span * 0.03 + Math.sin(out * Math.PI) * span * 0.06;
        return [
          root[0] + (from[0] + (to[0] - from[0]) * part - root[0]) * reach,
          root[1] + (from[1] + (to[1] - from[1]) * part - root[1]) * reach + sag,
          root[2] + (from[2] + (to[2] - from[2]) * part - root[2]) * reach,
        ] as const;
      });
    }), { vary: 0.05 });
  };
  for (let index = 0; index + 1 < tips.length; index++) fold(tips[index] as Spot, tips[index + 1] as Spot, wrist);
  fold(tips[3] as Spot, [s * 0.02, -span * 0.04, -span * 0.42], elbow);
  fold([s * 0.02, -span * 0.04, -span * 0.42], [0, 0, 0], elbow);
}

function featherWing(kit: Kit, s: number, span: number, color: string, tips: string) {
  const bone: Joint[] = [[0, 0, 0, span * 0.07], [s * 0.28, span * 0.12, span * 0.05, span * 0.06], [s * 0.55, span * 0.14, span * 0.06, span * 0.045], [s * 0.72, span * 0.1, 0, span * 0.02]];
  kit.loft("fur", color, bone, { sides: 7 });
  const feather = (from: Spot, angle: number, long: number, wide: number, tint: string) =>
    kit.at(from, angle, () =>
      kit.slab("cloth", tint, [[0, 0], [wide * 0.5, long * 0.25], [wide * 0.55, long * 0.75], [0, long], [-wide * 0.55, long * 0.75], [-wide * 0.5, long * 0.25]], span * 0.012, [0, 0, 0], { turn: [-84, 0, 0], bevel: 0, vary: 0.12 }),
    );
  const way = Math.sign(s);
  const rows = [
    { count: 11, long: 0.52, tint: tips, up: -0.012, from: 0.06 },
    { count: 9, long: 0.33, tint: mix(color, tips, 0.45), up: 0.012, from: 0.05 },
    { count: 8, long: 0.18, tint: color, up: 0.035, from: 0.05 },
  ];
  for (const { count, long, tint, up, from } of rows) {
    for (let index = 0; index < count; index++) {
      const part = index / (count - 1);
      const along = from + part * (0.68 - from);
      // The last ones open like a fan, away from the body.
      const angle = way * (4 + part ** 2.2 * 78);
      feather([s * along, span * (0.12 * Math.sin(part * 2.6) + up), span * 0.04 * Math.sin(part * 3)], angle, span * long * (0.72 + 0.4 * Math.sin(part * 2.2)), span * 0.1, tint);
    }
  }
}

function insectWing(kit: Kit, s: number, span: number, color: string, isFairy: boolean) {
  const leaf = (long: number, wide: number, angle: number) =>
    kit.at([0, 0, 0], angle * Math.sign(s), () => {
      const outline = [[0, 0], [0.35, wide * 0.35], [0.75, wide * 0.5], [1, wide * 0.12], [0.8, -wide * 0.35], [0.35, -wide * 0.28]] as const;
      kit.slab("glass", color, outline.map(([x, y]) => [x * s * long, y * span] as const), 0.006, [0, 0, 0], { turn: [-80, 0, 0], bevel: 0 });
      kit.tube("plain", shade(color, 0.6), [[0, 0.003, 0], [s * long * 0.5, 0.006, -wide * span * 0.04], [s * long * 0.96, 0.003, 0]], [span * 0.014, 0.001], { sides: 4 });
    });
  leaf(1, isFairy ? 0.62 : 0.34, isFairy ? -18 : 6);
  leaf(isFairy ? 0.72 : 0.74, isFairy ? 0.5 : 0.28, isFairy ? 40 : 34);
}

/** Spikes along a back, the tallest in the middle. */
export function ridge(kit: Kit, points: readonly Spot[], size: number, color: string, wide = 0.7) {
  for (const [index, [x, y, z]] of points.entries()) {
    const high = size * (0.55 + 0.45 * Math.sin(((index + 0.6) / points.length) * Math.PI));
    kit.slab("plain", color, [[-high * wide * 0.5, -high * 0.2], [high * wide * 0.5, -high * 0.2], [-high * wide * 0.4, high]], size * 0.12, [x, y, z], { turn: [0, -90, 0], bevel: 0 });
  }
}

/** Points on a circle of the ground, for what lies in a coil. */
export function coil(turns: number, from: number, to: number, height: (part: number) => number, steps = 14 * turns): Spot[] {
  return Array.from({ length: Math.round(steps) + 1 }, (_, index) => {
    const part = index / Math.round(steps);
    const angle = part * turns * Math.PI * 2;
    const far = from + (to - from) * part;
    return [Math.sin(angle) * far, height(part), Math.cos(angle) * far] as const;
  });
}

/** A tongue of fire, of mist or of water that floats: the body of what has none. */
export function wisp(kit: Kit, surface: Surface, color: string, joints: readonly Joint[], ragged = 0.03, options: PartOptions = {}) {
  kit.loft(surface, color, joints, { sides: 12, ...options });
  const [first] = joints;
  if (!first || !ragged) return;
  const [x, y, z, radius] = first;
  for (let index = 0; index < 9; index++) {
    const angle = (index / 9) * Math.PI * 2;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const [far, down] = [radius * kit.any(0.75, 1.05), kit.any(ragged, ragged * 3.4)];
    kit.tube(surface, color, [[x + sin * far, y + radius * 0.3, z + cos * far], [x + sin * far * 1.1, y - down * 0.4, z + cos * far * 1.1], [x + sin * far * 0.85, Math.max(0.005, y - down), z + cos * far * 0.85]], [radius * 0.34, 0.003], { ...options, sides: 5 });
  }
}
