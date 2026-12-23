import { type FogStyle, PARTS, type Wall } from "@gvvtt/rules";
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

/** The squares between two corners of the grid. There is always one, on the side where it was. */
export function areaFrom(still: Point, moving: Point, before: Area): Area {
  const span = (from: number, to: number, start: number) =>
    from === to ? { at: from === start ? from : from - 1, long: 1 } : { at: Math.min(from, to), long: Math.abs(to - from) };
  const [across, down] = [span(still.x, moving.x, before.x), span(still.y, moving.y, before.y)];
  return { x: across.at, y: down.at, width: across.long, height: down.long };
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
 * always whole: the soft edge only falls outwards, on what can already be seen. The only exception
 * are the walls that everybody can see built between two squares, which show up to their far side.
 */
export function coverOf(
  { columns, rows }: { columns: number; rows: number },
  shades: Uint8Array,
  edges: SceneVision["edges"] | undefined,
  { memory, softness }: Pick<FogStyle, "memory" | "softness">,
  built: readonly Pick<Wall, "from" | "to">[] = [],
): Uint8Array {
  const hidden = [1, memory / 100, DIM, 0];
  const cover = softened({ columns, rows }, shades, edges, hidden, softness);
  const { beyond, strips } = beyondWalls({ columns, rows }, shades, hidden, built);
  if (strips.size === 0) return cover;
  // As if the room went on after its walls, so that no shadow falls on them from outside.
  const open = softened({ columns, rows }, beyond, edges, hidden, softness);
  const width = columns * DETAIL;
  for (let at = 0; at < cover.length; at++) {
    const [own, other] = [cover[at] as number, open[at] as number];
    if (other >= own) continue;
    const square = Math.floor(at / width / DETAIL) * columns + Math.floor((at % width) / DETAIL);
    if (beyond[square] === shades[square] || strips.has(at)) cover[at] = other;
  }
  return cover;
}

/**
 * The squares after each wall with the shade of the side that is seen better, and the points of
 * those squares that the wall takes.
 */
function beyondWalls(
  { columns, rows }: { columns: number; rows: number },
  shades: Uint8Array,
  hidden: readonly number[],
  built: readonly Pick<Wall, "from" | "to">[],
) {
  const beyond = Uint8Array.from(shades);
  const strips = new Set<number>();
  const squareAt = (x: number, y: number) =>
    x < 0 || y < 0 || x >= columns || y >= rows ? undefined : y * columns + x;
  const hides = (shade = 0) => hidden[shade] ?? 1;
  const point = (x: number, y: number) => y * columns * DETAIL + x;
  /** Which ways the walls that are seen leave each corner. */
  const corners = new Map<string, { x: number; y: number; flat: boolean; upright: boolean; shade: number }>();

  for (const { from, to } of built) {
    const flat = from.y === to.y;
    const [left, top] = [Math.min(from.x, to.x), Math.min(from.y, to.y)];
    const length = Math.abs(from.x - to.x) + Math.abs(from.y - to.y);
    for (let step = 0; step < length; step++) {
      const [x, y] = flat ? [left + step, top] : [left, top + step];
      const sides = [squareAt(x, y), flat ? squareAt(x, y - 1) : squareAt(x - 1, y)];
      const [one, other] = sides.map((square) => (square === undefined ? 0 : (shades[square] ?? 0)));
      if (one === other) continue;
      const shade = hides(one) < hides(other) ? (one ?? 0) : (other ?? 0);
      const far = shade === one ? sides[1] : sides[0];
      for (const [cornerX, cornerY] of flat ? [[x, y], [x + 1, y]] as const : [[x, y], [x, y + 1]] as const) {
        const key = `${cornerX},${cornerY}`;
        const corner = corners.get(key) ?? { x: cornerX, y: cornerY, flat: false, upright: false, shade };
        corner[flat ? "flat" : "upright"] = true;
        if (hides(shade) < hides(corner.shade)) corner.shade = shade;
        corners.set(key, corner);
      }
      if (far === undefined) continue;
      if (hides(shade) < hides(beyond[far])) beyond[far] = shade;
      for (let part = 0; part < DETAIL; part++) {
        const across = shade === one ? -1 : 0;
        strips.add(
          flat
            ? point(x * DETAIL + part, y * DETAIL + across)
            : point(x * DETAIL + across, y * DETAIL + part),
        );
      }
    }
  }
  // Where two walls meet, also the square of the other side of the corner.
  for (const { x, y, flat, upright, shade } of corners.values()) {
    if (!flat || !upright) continue;
    for (const [right, down] of [[-1, -1], [0, -1], [-1, 0], [0, 0]] as const) {
      const square = squareAt(x + right, y + down);
      if (square === undefined || hides(beyond[square]) <= hides(shade)) continue;
      beyond[square] = shade;
      strips.add(point(x * DETAIL + right, y * DETAIL + down));
    }
  }
  return { beyond, strips };
}

function softened(
  { columns, rows }: { columns: number; rows: number },
  shades: Uint8Array,
  edges: SceneVision["edges"] | undefined,
  hidden: readonly number[],
  softness: number,
): Uint8Array {
  const [width, height] = [columns * DETAIL, rows * DETAIL];
  const remembered = hidden[SHADES.remembered] ?? 1;
  const cover = new Float32Array(width * height);
  // Worked out on every step of whoever walks, hence the plain loops.
  const paint = (square: number, lit: number, dark: number, parts: number) => {
    const start = Math.floor(square / columns) * DETAIL * width + (square % columns) * DETAIL;
    for (let part = 0; part < DETAIL * DETAIL; part++) {
      const at = start + Math.floor(part / DETAIL) * width + (part % DETAIL);
      cover[at] = parts & (1 << part) ? lit : dark;
    }
  };
  for (let square = 0; square < shades.length; square++) {
    const value = hidden[shades[square] as number] ?? 1;
    paint(square, value, value, 0);
  }
  for (const [square, parts] of edges ?? []) {
    const lit = hidden[shades[square] ?? 0] ?? 1;
    paint(square, lit, Math.max(lit, remembered), parts);
  }

  // It grows one point more than it is blurred: whoever draws it mixes each point with the next
  // one, and a covered square has to stay whole up to its very edge.
  const reach = Math.round((softness / 100) * (DETAIL / 2));
  const grown = spread(cover, width, height, reach + 1, mostOf);
  const soft = spread(grown, width, height, reach, meanOf);
  const result = new Uint8Array(soft.length);
  for (let at = 0; at < result.length; at++) {
    result[at] = Math.round(255 * Math.max(soft[at] as number, cover[at] as number));
  }
  return result;
}

function mostOf(line: Float32Array, from: number, to: number): number {
  let most = 0;
  for (let at = from; at <= to; at++) if ((line[at] as number) > most) most = line[at] as number;
  return most;
}

function meanOf(line: Float32Array, from: number, to: number): number {
  let sum = 0;
  for (let at = from; at <= to; at++) sum += line[at] as number;
  return sum / (to - from + 1);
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
      const start = index * next;
      const first = source[start] as number;
      let isEven = true;
      for (let at = 0; at < length; at++) {
        const value = source[start + at * step] as number;
        line[at] = value;
        if (value !== first) isEven = false;
      }
      for (let at = 0; at < length; at++) {
        // Most lines are all covered or all clear.
        result[start + at * step] = isEven
          ? first
          : mix(line, Math.max(0, at - reach), Math.min(length - 1, at + reach));
      }
    }
    return result;
  };
  return along(along(points, width, height, 1, width), height, width, width, 1);
}
