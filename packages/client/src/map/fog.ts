import { type FogStyle, PARTS } from "@gvvtt/rules";
import type { SceneVision } from "@gvvtt/server";
import type { Point } from "./camera";

export interface Area extends Point {
  width: number;
  height: number;
}

/** The part of the scene between two squares, both included. */
export function areaBetween(
  a: Point,
  b: Point,
  scene: { columns: number; rows: number },
): Area | undefined {
  const left = Math.max(0, Math.min(a.x, b.x));
  const top = Math.max(0, Math.min(a.y, b.y));
  const right = Math.min(scene.columns - 1, Math.max(a.x, b.x));
  const bottom = Math.min(scene.rows - 1, Math.max(a.y, b.y));
  if (left > right || top > bottom) return undefined;
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

/** How a square shows, from hidden to clear. A remembered one is out of sight. */
export const SHADES = { covered: 0, remembered: 1, dim: 2, clear: 3 } as const;

/** The shade of every square by rows, or nothing when the scene has no fog. */
export function shadesOf(
  scene: {
    columns: number;
    rows: number;
    fog: boolean;
    autoVision?: boolean;
    revealed: readonly string[];
  },
  vision: SceneVision | undefined,
): Uint8Array | undefined {
  const { columns, rows, fog, autoVision, revealed } = scene;
  if (!fog) return undefined;
  const shades = new Uint8Array(columns * rows);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      shades[y * columns + x] = autoVision
        ? shadeInSight(vision, x, y)
        : isRevealed(revealed, x, y)
          ? SHADES.clear
          : SHADES.covered;
    }
  }
  return shades;
}

function shadeInSight(vision: SceneVision | undefined, x: number, y: number): number {
  const sight = vision?.sight[y]?.[x];
  if (sight === "2") return SHADES.clear;
  if (sight === "1") return SHADES.dim;
  return isRevealed(vision?.explored ?? [], x, y) ? SHADES.remembered : SHADES.covered;
}

export function isRevealed(revealed: readonly string[], x: number, y: number): boolean {
  return revealed[y]?.[x] === "1";
}

/** The cover has this many points per side of a square, to draw shadows that cross squares. */
export const DETAIL = PARTS;
/** How much a square seen in a poor light is darkened. */
const DIM = 0.28;

/**
 * How much of each point of the scene is hidden, from 0 to 255, by rows. A covered square is
 * always whole: the soft edge only falls outwards, on what can already be seen.
 */
export function coverOf(
  { columns, rows }: { columns: number; rows: number },
  shades: Uint8Array,
  edges: SceneVision["edges"] | undefined,
  { memory, softness }: Pick<FogStyle, "memory" | "softness">,
): Uint8Array {
  const [width, height] = [columns * DETAIL, rows * DETAIL];
  const remembered = memory / 100;
  const hidden = [1, remembered, DIM, 0];
  const cover = new Float32Array(width * height);
  const paint = (square: number, valueOf: (part: number) => number) => {
    const [left, top] = [(square % columns) * DETAIL, Math.floor(square / columns) * DETAIL];
    for (let part = 0; part < DETAIL * DETAIL; part++) {
      cover[(top + Math.floor(part / DETAIL)) * width + left + (part % DETAIL)] = valueOf(part);
    }
  };
  for (const [square, shade] of shades.entries()) paint(square, () => hidden[shade] ?? 1);
  for (const [square, parts] of edges ?? []) {
    const lit = hidden[shades[square] ?? 0] ?? 1;
    paint(square, (part) => (parts & (1 << part) ? lit : Math.max(lit, remembered)));
  }

  // It grows one point more than it is blurred: whoever draws it mixes each point with the next
  // one, and a covered square has to stay whole up to its very edge.
  const reach = Math.round((softness / 100) * (DETAIL / 2));
  const grown = spread(cover, width, height, reach + 1, (line, from, to) => {
    let most = 0;
    for (let at = from; at <= to; at++) most = Math.max(most, line[at] ?? 0);
    return most;
  });
  const soft = spread(grown, width, height, reach, (line, from, to) => {
    let sum = 0;
    for (let at = from; at <= to; at++) sum += line[at] ?? 0;
    return sum / (to - from + 1);
  });
  return Uint8Array.from(soft, (value, at) => Math.round(255 * Math.max(value, cover[at] ?? 0)));
}

/** Mixes each point with its neighbors along the rows and then along the columns. */
function spread(
  points: Float32Array,
  width: number,
  height: number,
  reach: number,
  mix: (line: Float32Array, from: number, to: number) => number,
): Float32Array {
  const along = (source: Float32Array, length: number, count: number, step: number, next: number) => {
    const result = new Float32Array(source.length);
    const line = new Float32Array(length);
    for (let index = 0; index < count; index++) {
      for (let at = 0; at < length; at++) line[at] = source[index * next + at * step] ?? 0;
      // Most lines are all covered or all clear.
      if (line.every((value) => value === line[0])) {
        for (let at = 0; at < length; at++) result[index * next + at * step] = line[0] ?? 0;
        continue;
      }
      for (let at = 0; at < length; at++) {
        const [from, to] = [Math.max(0, at - reach), Math.min(length - 1, at + reach)];
        result[index * next + at * step] = mix(line, from, to);
      }
    }
    return result;
  };
  return along(along(points, width, height, 1, width), height, width, width, 1);
}
