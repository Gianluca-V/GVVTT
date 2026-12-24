import type { LightRadius } from "./content";
import { centerOf, feetPerSquare, type Grid, shiftOf } from "./grid";
import type { Senses } from "./senses";
import { distanceBetween, type Placement, squaresOf } from "./table";
import type { Size } from "./types";

/** A corner of the grid: 0,0 is the top left corner of the first square. */
export interface Corner {
  x: number;
  y: number;
}

export const WALL_KINDS = ["window", "curtain", "barrier"] as const;

/** Blocks sight, steps and sound, whatever the height. An open door blocks nothing. */
export interface Wall {
  from: Corner;
  to: Corner;
  door?: "open" | "closed" | undefined;
  /**
   * What it lets through: sight goes through a window, steps and sound through a curtain, and a
   * barrier only stops steps.
   */
  kind?: (typeof WALL_KINDS)[number] | undefined;
  /** A door that players do not know about. */
  secret?: true | undefined;
  locked?: true | undefined;
  /** The token that takes it along. */
  attachedTo?: string | undefined;
}

export const stopsSight = ({ door, kind }: Wall): boolean =>
  door !== "open" && kind !== "window" && kind !== "barrier";
export const stopsSteps = ({ door, kind }: Wall): boolean => door !== "open" && kind !== "curtain";
export const stopsSound = ({ door, kind }: Wall): boolean =>
  door !== "open" && kind !== "curtain" && kind !== "barrier";

export type LightLevel = "bright" | "dim" | "dark";

interface Standing {
  position: Corner;
  size: Size;
}

export type Lamp = Standing &
  Pick<LightRadius, "bright" | "dim" | "angle" | "darkness"> & {
    /** Degrees clockwise that it is turned. At 0 it looks south, like the tokens. */
    facing?: number | undefined;
  };

/** The light that reaches farther, when something has more than one. */
export function brighterOf(
  ...lights: readonly (LightRadius | undefined)[]
): LightRadius | undefined {
  return lights.reduce((best, light) => {
    if (!light || !best) return light ?? best;
    const farther = light.bright + light.dim - (best.bright + best.dim);
    return farther > 0 || (farther === 0 && light.bright > best.bright) ? light : best;
  }, undefined);
}

export interface Viewer extends Standing, Omit<Senses, "darkvision"> {
  /** Feet. */
  darkvision: number;
  blind: boolean;
}

export interface Grounds {
  columns: number;
  rows: number;
  walls: readonly Wall[];
  grid?: Grid | undefined;
}

export interface Scenery extends Grounds {
  /** The light that reaches every square without any lamp. */
  light: LightLevel;
  lamps: readonly Lamp[];
}

/** Every square is divided in this many parts per side to draw the edges of the shadows. */
export const PARTS = 4;
/** All the parts of a square, with a bit for each one by rows. */
export const WHOLE = 0xffff;

/**
 * One number per square, by rows: the parts of it that can be seen from the space, or zero when
 * something standing there cannot be seen. With a reach in feet, squares beyond it are not looked
 * at and stay at zero.
 */
export type LineOfSight = (standing: Standing, reach?: number) => Uint16Array;

/** For sums of coordinates, which are small multiples of a fraction of a square. */
const TINY = 1e-9;
/** Directions in which walls are sorted, to test only the ones that can be in the way. */
const SECTORS = 720;
/** Marks that are remembered, so a long game does not fill the memory. */
const REMEMBERED = 40_000_000;
/** Points of a square that are looked at: seeing one of them is enough. */
const SPOTS = [
  [0.5, 0.5],
  [0.15, 0.15],
  [0.85, 0.15],
  [0.15, 0.85],
  [0.85, 0.85],
] as const;

/** Remembers what each square sees, so moving one creature does not compute everything again. */
export function createLineOfSight({ columns, rows, walls, grid }: Grounds): LineOfSight {
  const solid = walls.filter(stopsSight);
  const known = new Map<string, Uint16Array>();
  const everywhere = Math.max(columns, rows);

  const from = (x: number, y: number, squares: number): Uint16Array => {
    const key = `${x},${y},${squares}`;
    const before = known.get(key);
    if (before) return before;
    if (known.size * columns * rows >= REMEMBERED) known.clear();
    const area = {
      left: Math.max(0, x - squares),
      top: Math.max(0, y - squares),
      right: Math.min(columns, x + squares + 1),
      bottom: Math.min(rows, y + squares + 1),
    };
    const seen = lookAround(centerOf(grid, x, y), solid, area, { columns, rows, grid });
    known.set(key, seen);
    return seen;
  };

  return (standing, reach = Number.POSITIVE_INFINITY) => {
    // From the far side of a large space, what is within reach is farther away.
    const squares = Math.min(everywhere, Math.ceil(reach / feetPerSquare(grid)) + squaresOf(standing.size));
    const eyes = squaresUnder(standing, columns, rows).map(({ x, y }) => from(x, y, squares));
    const [first, ...others] = eyes;
    if (!first || others.length === 0) return first ?? new Uint16Array(columns * rows);
    return first.map((parts, square) =>
      others.reduce((sum, eye) => sum | (eye[square] ?? 0), parts),
    );
  };
}

interface Area {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function lookAround(
  eye: Corner,
  walls: readonly Wall[],
  { left, top, right, bottom }: Area,
  { columns, rows, grid }: Omit<Grounds, "walls">,
): Uint16Array {
  const around = walls.filter(
    (wall) =>
      Math.min(wall.from.x, wall.to.x) <= right &&
      Math.max(wall.from.x, wall.to.x) >= left &&
      Math.min(wall.from.y, wall.to.y) <= bottom &&
      Math.max(wall.from.y, wall.to.y) >= top &&
      // Somebody standing exactly on a diagonal wall looks at both sides of it.
      !isOn(eye, wall),
  );
  const sectors = sortByDirection(eye, around);
  const isClear = (spot: Corner) =>
    !sectors[sectorOf(eye, spot)]?.some((wall) => blocks(wall, eye, spot));
  const seen = new Uint16Array(columns * rows);
  for (let y = top; y < bottom; y++) {
    const shift = shiftOf(grid, y);
    for (let x = left; x < right; x++) {
      const start = x + shift;
      const clear = SPOTS.filter(([dx, dy]) => isClear({ x: start + dx, y: y + dy }));
      if (clear.length === 0) continue;
      const square = y * columns + x;
      if (clear.length === SPOTS.length) {
        seen[square] = WHOLE;
        continue;
      }
      // The edge of a shadow crosses the square, so it is looked at more closely.
      let parts = clear.reduce((sum, [dx, dy]) => sum | partAt(dx, dy), 0);
      for (let row = 0.5; row < PARTS; row++) {
        for (let column = 0.5; column < PARTS; column++) {
          const [dx, dy] = [column / PARTS, row / PARTS];
          if (isClear({ x: start + dx, y: y + dy })) parts |= partAt(dx, dy);
        }
      }
      seen[square] = parts;
    }
  }
  return seen;
}

/** The bit of the part of a square where a point falls. */
function partAt(dx: number, dy: number): number {
  return 1 << (Math.floor(dy * PARTS) * PARTS + Math.floor(dx * PARTS));
}

function sectorOf(eye: Corner, { x, y }: Corner): number {
  const turn = Math.atan2(y - eye.y, x - eye.x) / (2 * Math.PI) + 0.5;
  return Math.floor(turn * SECTORS) % SECTORS;
}

function sortByDirection(eye: Corner, walls: readonly Wall[]): Wall[][] {
  const sectors: Wall[][] = Array.from({ length: SECTORS }, () => []);
  for (const wall of walls) {
    // Directions grow from the first end to the last one. Counting sectors is not enough to know
    // which is which: seen from very close, a long wall covers almost half of them.
    const isForward = side(eye, wall.from, wall.to) >= 0;
    const [first, last] = isForward ? [wall.from, wall.to] : [wall.to, wall.from];
    const start = sectorOf(eye, first);
    const length = (sectorOf(eye, last) - start + SECTORS) % SECTORS;
    // One more on each side: the ends can fall right between two sectors.
    for (let step = -1; step <= length + 1; step++) {
      sectors[(start + step + SECTORS) % SECTORS]?.push(wall);
    }
  }
  return sectors;
}

/** Which side of the line from `a` to `b` a point is on; zero when it is on the line. */
function side(a: Corner, b: Corner, point: Corner): number {
  return (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);
}

function isOn(point: Corner, { from, to }: Wall): boolean {
  if (Math.abs(side(from, to, point)) > TINY) return false;
  const along = (point.x - from.x) * (point.x - to.x) + (point.y - from.y) * (point.y - to.y);
  return along <= TINY;
}

/** Touching the end of a wall also blocks, so nothing leaks where two walls meet. */
export function blocks({ from, to }: Wall, eye: Corner, spot: Corner): boolean {
  const [a, b] = [side(eye, spot, from), side(eye, spot, to)];
  if ((a > TINY && b > TINY) || (a < -TINY && b < -TINY)) return false;
  const [c, d] = [side(from, to, eye), side(from, to, spot)];
  if ((c > TINY && d > TINY) || (c < -TINY && d < -TINY)) return false;
  // With all four points on one line, both segments can still be apart.
  if (Math.abs(a) <= TINY && Math.abs(b) <= TINY) {
    return isOn(from, { from: eye, to: spot }) || isOn(to, { from: eye, to: spot });
  }
  return true;
}

/** How much of a sound is left after each wall in the way. */
const MUFFLED = 0.3;

/** How much of a sound goes in a straight line from one place to another, from 0 to 1. */
export const muffled = (walls: readonly Wall[], from: Corner, to: Corner): number =>
  MUFFLED ** walls.filter((wall) => stopsSound(wall) && blocks(wall, from, to)).length;

const LEVELS: Record<LightLevel, number> = { dark: 0, dim: 1, bright: 2 };

export interface Sight {
  /**
   * A digit per square: 0 is out of sight, 1 is seen in dim light and 2 is seen clearly. Everybody
   * perceives at least their own space.
   */
  sight: string[];
  /** Squares that are only seen in part, by their place in the scene, and which parts. */
  edges: [square: number, parts: number][];
}

/** What a group sees, and what the lamps of the scene do to it. */
export interface Watched extends Sight {
  /**
   * A digit per square, by rows, where the lamps shine brighter than the scene: 1 for dim light and
   * 2 for bright. Nothing when no lamp makes a difference.
   */
  lit?: string[];
}

/** What a group of creatures sees together, by rows. */
export function createSight(
  scenery: Scenery,
  lineOfSight?: LineOfSight,
): (viewers: readonly Viewer[]) => string[] {
  const watch = createWatch(scenery, lineOfSight);
  return (viewers) => watch(viewers).sight;
}

/** Like `createSight`, with the edges of the shadows too. */
export function createWatch(
  scenery: Scenery,
  lineOfSight: LineOfSight = createLineOfSight(scenery),
): (viewers: readonly Viewer[]) => Watched {
  const { columns, rows, light, lamps } = scenery;
  const lit = new Uint8Array(columns * rows).fill(LEVELS[light]);
  /** Where magical darkness puts out every light. */
  const black = new Uint8Array(columns * rows);
  for (const lamp of lamps) {
    const reached = lineOfSight(lamp, lamp.bright + lamp.dim);
    const isAhead = lamp.angle === undefined || lamp.angle >= 360 ? () => true : beamOf(lamp, scenery);
    forEachWithin(lamp, lamp.bright + lamp.dim, scenery, (square, distance) => {
      if (!isAhead(square)) return;
      if (lamp.darkness) {
        if (reached[square]) black[square] = 1;
        return;
      }
      const level = distance <= lamp.bright ? LEVELS.bright : LEVELS.dim;
      if (reached[square] && level > (lit[square] ?? 0)) lit[square] = level;
    });
  }

  for (const [square, isBlack] of black.entries()) if (isBlack) lit[square] = 0;

  const ambient = LEVELS[light];
  const raised = lit.map((level) => (level > ambient ? level : 0));
  const byRows = (squares: Uint8Array) =>
    Array.from({ length: rows }, (_, y) => squares.subarray(y * columns, (y + 1) * columns).join(""));
  const lamplight = raised.some(Boolean) ? { lit: byRows(raised) } : {};

  return (viewers) => {
    const seen = new Uint8Array(columns * rows);
    const parts = new Uint16Array(columns * rows);
    const see = (square: number, level: number, which: number) => {
      if (level === 0) return;
      if (level > (seen[square] ?? 0)) seen[square] = level;
      parts[square] = (parts[square] ?? 0) | which;
    };
    for (const viewer of viewers) {
      for (const { x, y } of squaresUnder(viewer, columns, rows)) {
        see(y * columns + x, LEVELS.dim, WHOLE);
      }
      const inSight = lineOfSight(viewer);
      // Neither needs any light, and one of them does not even need eyes.
      const clear = Math.max(viewer.blindsight ?? 0, viewer.blind ? 0 : (viewer.truesight ?? 0));
      if (clear > 0) {
        forEachWithin(viewer, clear, scenery, (square) => {
          const which = inSight[square];
          if (which) see(square, LEVELS.bright, which);
        });
      }
      if (viewer.blind) continue;
      for (const [square, which] of inSight.entries()) {
        if (which) see(square, lit[square] ?? 0, which);
      }
      // Darkvision treats darkness as dim light, and dim light as bright.
      if (viewer.darkvision > 0) {
        forEachWithin(viewer, viewer.darkvision, scenery, (square) => {
          const which = black[square] && !viewer.devilsight ? 0 : inSight[square];
          if (which) see(square, Math.min(LEVELS.bright, (lit[square] ?? 0) + 1), which);
        });
      }
    }
    const edges: Sight["edges"] = [];
    for (const [square, which] of parts.entries()) {
      if (which && which !== WHOLE) edges.push([square, which]);
    }
    return {
      sight: byRows(seen),
      edges,
      ...lamplight,
    };
  };
}

/** Which squares are in front of a lamp that only shines to one side. */
function beamOf(
  { position, size, angle = 360, facing = 0 }: Lamp,
  { columns, grid }: Omit<Grounds, "walls">,
): (square: number) => boolean {
  const half = squaresOf(size) / 2;
  const middle = centerOf(grid, position.x + half - 0.5, position.y + half - 0.5);
  const turn = (facing * Math.PI) / 180;
  const [ahead, down] = [-Math.sin(turn), Math.cos(turn)];
  const least = Math.cos((angle * Math.PI) / 360) - 0.001;
  return (square) => {
    const spot = centerOf(grid, square % columns, Math.floor(square / columns));
    const [x, y] = [spot.x - middle.x, spot.y - middle.y];
    const far = Math.hypot(x, y);
    return far < half + 0.01 || (x * ahead + y * down) / far >= least;
  };
}

/** The squares of a space, without the ones that fall outside the scene. */
function squaresUnder({ position, size }: Standing, columns: number, rows: number): Corner[] {
  const side = squaresOf(size);
  const squares: Corner[] = [];
  for (let y = position.y; y < Math.min(rows, position.y + side); y++) {
    for (let x = position.x; x < Math.min(columns, position.x + side); x++) squares.push({ x, y });
  }
  return squares;
}

/** Squares up to some feet away, measured as every other distance of the table. */
function forEachWithin(
  { position, size }: Standing,
  feet: number,
  { columns, rows, grid }: Omit<Grounds, "walls">,
  visit: (square: number, distance: number) => void,
): void {
  const origin: Placement = { position: { ...position, elevation: 0 }, size };
  // In a grid of hexagons, a row can be half a square farther.
  const reach = Math.floor(feet / feetPerSquare(grid)) + squaresOf(size) + 1;
  const [top, bottom] = [Math.max(0, position.y - reach), Math.min(rows, position.y + reach + 1)];
  const [left, right] = [Math.max(0, position.x - reach), Math.min(columns, position.x + reach + 1)];
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const distance = distanceBetween(origin, {
        position: { x, y, elevation: 0 },
        size: "medium",
      }, grid);
      if (distance <= feet) visit(y * columns + x, distance);
    }
  }
}

/** The same walls without any stretch drawn twice. A door wins over a wall. */
export function tidyWalls(walls: readonly Wall[]): Wall[] {
  const doors = walls.filter(({ door }) => door !== undefined);
  return [...walls.filter(({ door }) => door === undefined), ...doors].reduce<Wall[]>(
    // The hull of a ship leaves the wall of the harbour as it was.
    (kept, wall) => [
      ...kept.flatMap((other) =>
        other.attachedTo === wall.attachedTo ? withoutStretch(other, wall) : [other],
      ),
      wall,
    ],
    [],
  );
}

/** Adds a wall or a door in the place of whatever was drawn along the same stretch. */
export function placeWall(walls: readonly Wall[], wall: Wall): Wall[] {
  const { attachedTo } = walls.find((other) => other.attachedTo && covers(other, wall)) ?? {};
  // A door in the hull of a ship is part of the ship.
  const placed = attachedTo === undefined || wall.attachedTo ? wall : { ...wall, attachedTo };
  return [...walls.flatMap((other) => withoutStretch(other, wall)), placed];
}

/** Removes the wall that goes between two corners, in any direction. */
export function eraseWall(walls: readonly Wall[], { from, to }: Pick<Wall, "from" | "to">): Wall[] {
  return walls.filter((wall) => !joins(wall, from, to));
}

/** The side of its squares that the back of something is against. At 0 degrees, the north. */
export function backOf({
  position: { x, y },
  size,
  rotation = 0,
}: {
  position: Corner;
  size: Size;
  rotation?: number | undefined;
}): Pick<Wall, "from" | "to"> {
  const side = squaresOf(size);
  const corners = [
    { x, y },
    { x: x + side, y },
    { x: x + side, y: y + side },
    { x, y: y + side },
  ];
  const [from = { x, y }, to = { x, y }] = [0, 1].map(
    (next) => corners[(Math.round(rotation / 90) + next) % 4],
  );
  return { from, to };
}

/** Models that stand on the edge between two squares instead of in the middle of theirs. */
const ON_AN_EDGE = /^(wall|door|window|portcullis|bars|fence|palisade|arch)(-|$)/;
const ON_A_CORNER = /^pillar-(stone|wood)$/;

export const isOnAnEdge = (model: string | undefined): boolean =>
  model !== undefined && ON_AN_EDGE.test(model);

/** The squares from which a wall, a door or the pillar of a corner is seen from behind. */
export function behind(
  token: Parameters<typeof backOf>[0] & { model?: string | undefined },
): Corner[] {
  const { from, to } = backOf(token);
  if (token.model && ON_A_CORNER.test(token.model)) {
    return [-1, 0].flatMap((down) => [-1, 0].map((right) => ({ x: from.x + right, y: from.y + down })));
  }
  if (!isOnAnEdge(token.model)) return [];
  // Clockwise around its squares, the outside is always to the left.
  const [right, down] = [Math.sign(to.x - from.x), Math.sign(to.y - from.y)];
  const [left, top] = [
    from.x + Math.min(0, right) - (down < 0 ? 1 : 0),
    from.y + Math.min(0, down) - (right > 0 ? 1 : 0),
  ];
  return Array.from({ length: squaresOf(token.size) }, (_, step) => ({
    x: left + right * step,
    y: top + down * step,
  }));
}

export function joins(wall: Wall, a: Corner, b: Corner): boolean {
  const same = (one: Corner, other: Corner) => one.x === other.x && one.y === other.y;
  return (same(wall.from, a) && same(wall.to, b)) || (same(wall.from, b) && same(wall.to, a));
}

/** Whether a wall goes all along a stretch. */
function covers({ from, to }: Wall, { from: a, to: b }: Wall): boolean {
  if (side(from, to, a) !== 0 || side(from, to, b) !== 0) return false;
  const along = ({ x, y }: Corner) => (x - from.x) * (to.x - from.x) + (y - from.y) * (to.y - from.y);
  return [a, b].every((end) => along(end) >= 0 && along(end) <= along(to));
}

function withoutStretch(wall: Wall, { from: a, to: b }: Wall): Wall[] {
  const { from, to } = wall;
  if (side(from, to, a) !== 0 || side(from, to, b) !== 0) return [wall];
  const along = ({ x, y }: Corner) => (x - from.x) * (to.x - from.x) + (y - from.y) * (to.y - from.y);
  const [start, end] = along(a) <= along(b) ? [a, b] : [b, a];
  if (along(end) <= 0 || along(start) >= along(to)) return [wall];
  return [
    ...(along(start) > 0 ? [{ ...wall, to: start }] : []),
    ...(along(end) < along(to) ? [{ ...wall, from: end }] : []),
  ];
}
