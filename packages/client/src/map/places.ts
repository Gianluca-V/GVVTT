import { feetPerSquare, type Grid, shiftOf, sidesOf, type Wall } from "@gvvtt/rules";
import type { EntityOf } from "@gvvtt/server";
import type { SeenToken } from "../table/model";
import type { Point } from "./camera";

/** Players have no names of layers, nor what a region does. */
export type SeenLayer = Omit<EntityOf<"layer">, "name"> & { name?: string };
export type SeenDrawing = Omit<EntityOf<"drawing">, "playerId"> & { playerId?: string; own?: true };
export type SeenPin = EntityOf<"pin">;
export type SeenRegion = Pick<EntityOf<"region">, "id" | "sceneId" | "areas" | "color"> &
  Partial<EntityOf<"region">>;

const drawn = new WeakMap<SeenToken, { grid: Grid; token: SeenToken }>();

/**
 * A token as it is drawn, on a sheet where every square has a side of one and measures five feet.
 * The same object while the token and the grid are the same.
 */
export function drawnOn(grid: Grid | undefined, token: SeenToken): SeenToken {
  if (!grid) return token;
  const [scale, shift] = [5 / feetPerSquare(grid), shiftOf(grid, token.position.y)];
  if (scale === 1 && shift === 0) return token;
  const known = drawn.get(token);
  if (known?.grid === grid) return known.token;
  const { position, glow } = token;
  const { x, y, elevation } = position;
  const next: SeenToken = {
    ...token,
    position: { x: x + shift, y, elevation: elevation * scale },
    ...(glow ? { glow: { ...glow, bright: glow.bright * scale, dim: glow.dim * scale } } : {}),
    ...(elevation ? { feetUp: elevation } : {}),
  };
  drawn.set(token, { grid, token: next });
  return next;
}

/** Moves the odd rows of something painted by squares, with `detail` points per side of each one. */
export function shiftRows<Points extends Uint8Array | Float32Array>(
  points: Points,
  width: number,
  detail: number,
  grid: Grid | undefined,
): Points {
  if (grid?.shape !== "hex") return points;
  const moved = points.slice() as Points;
  const by = Math.floor(detail / 2);
  for (let row = 0; row * width < points.length; row++) {
    if (Math.floor(row / detail) % 2 === 0) continue;
    const start = row * width;
    // What is left on the side goes on like its first square.
    moved.copyWithin(start + by, start, start + width - by);
    moved.fill(points[start] as number, start, start + by);
  }
  return moved;
}

/** The lines of a grid in squares, which repeat after one column and that many rows. */
export function gridPath(shape: Grid["shape"]): { path: string; rows: number } | undefined {
  if (shape === "none") return undefined;
  if (shape === "square") return { path: "M0 0H1M0 0V1", rows: 1 };
  const [top, low] = [1 / 6, 5 / 6];
  return {
    rows: 2,
    path:
      `M0 ${top}V${low}L.5 ${1 + top}L1 ${low}V${top}` +
      `M.5 ${1 + top}V${1 + low}L0 ${2 + top}M.5 ${1 + low}L1 ${2 + top}` +
      `M0 ${top}L.5 ${top - 2 * top}L1 ${top}`,
  };
}

/** Whether some part of a token is under a layer. */
export function isUnder(
  { x, y, width, height, rotation = 0 }: SeenLayer,
  token: SeenToken,
): boolean {
  const { columns, rows } = sidesOf(token);
  const { position } = token;
  const middle = { x: position.x + columns / 2, y: position.y + rows / 2 };
  const turn = (-rotation * Math.PI) / 180;
  const [dx, dy] = [middle.x - (x + width / 2), middle.y - (y + height / 2)];
  // Seen from a layer that is not turned.
  const across = dx * Math.cos(turn) - dy * Math.sin(turn);
  const down = dx * Math.sin(turn) + dy * Math.cos(turn);
  return Math.abs(across) < width / 2 && Math.abs(down) < height / 2;
}

/** The four corners of a layer, clockwise from what is its top left one before it is turned. */
export function cornersOfLayer({
  x,
  y,
  width,
  height,
  rotation = 0,
}: Pick<SeenLayer, "x" | "y" | "width" | "height" | "rotation">): [Point, Point, Point, Point] {
  const turn = (rotation * Math.PI) / 180;
  const at = (across: number, down: number): Point => ({
    x: x + width / 2 + (across * width * Math.cos(turn) - down * height * Math.sin(turn)) / 2,
    y: y + height / 2 + (across * width * Math.sin(turn) + down * height * Math.cos(turn)) / 2,
  });
  return [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)];
}

/** Squares that a point can be away from a straight line without anybody noticing. */
const STRAIGHT = 0.04;
const MOST_POINTS = 500;

/** A line drawn by hand with only the points where it turns. */
export function shortened(points: readonly Point[], slack = STRAIGHT): Point[] {
  const [first, last] = [points[0], points.at(-1)];
  if (!first || !last || points.length < 3) return [...points];
  let [farthest, most] = [0, 0];
  const [dx, dy] = [last.x - first.x, last.y - first.y];
  const length = Math.hypot(dx, dy);
  for (const [index, { x, y }] of points.entries()) {
    const away =
      length === 0
        ? Math.hypot(x - first.x, y - first.y)
        : Math.abs(dx * (y - first.y) - dy * (x - first.x)) / length;
    if (away > most) [farthest, most] = [index, away];
  }
  if (most <= slack) return [first, last];
  const short = [
    ...shortened(points.slice(0, farthest + 1), slack),
    ...shortened(points.slice(farthest), slack).slice(1),
  ];
  return short.length > MOST_POINTS ? shortened(points, slack * 2) : short;
}

/** A door that anybody opens, then a locked one, then one that nobody knows about. */
export function nextLock({ locked, secret, ...door }: Wall): Wall {
  if (locked) return { ...door, secret: true };
  return secret ? door : { ...door, locked: true };
}

export const isVideo = (assetId: string | undefined): boolean =>
  assetId !== undefined && /\.(mp4|webm)$/.test(assetId);

/** The scenes of the same building, from the highest floor to the lowest one. */
export function floorsOf<Scene extends Pick<EntityOf<"scene">, "id" | "floor">>(
  scenes: readonly Scene[],
  scene: Scene,
): Scene[] {
  const { building } = scene.floor ?? {};
  if (building === undefined) return [];
  return scenes
    .filter(({ floor }) => floor?.building === building)
    .sort((a, b) => (b.floor?.level ?? 0) - (a.floor?.level ?? 0));
}
