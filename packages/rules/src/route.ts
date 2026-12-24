import { centerOf, feetPerSquare, type Grid, hexagonsBetween, squareAt } from "./grid";
import type { Position, Sides } from "./table";
import { blocks, type Corner, type Grounds, stopsSteps, type Wall } from "./vision";

/** What a step costs. Going straight wins over a zigzag, although both count the same in feet. */
const [STRAIGHT, DIAGONAL] = [10, 14];
/** Farther around than this many times the direct way, plus some squares, is no way at all. */
const DETOUR = { times: 2, squares: 6 };
const AROUND = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => ({ x, y }))).filter(({ x, y }) => x || y);

/** In a grid of hexagons, the ones above and below depend on how its row is shifted. */
const AROUND_HEXAGON = [0, 1].map((odd) => [
  { x: -1, y: 0 },
  { x: 1, y: 0 },
  ...[-1, 1].flatMap((y) => [odd - 1, odd].map((x) => ({ x, y }))),
]);

const isHex = (grid: Grid | undefined): boolean => grid?.shape === "hex";

const stepsBetween = (grid: Grid | undefined, from: Corner, to: Corner): number =>
  isHex(grid)
    ? hexagonsBetween(from, to)
    : Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));

/** The squares of a straight line, without the first one. */
function lineBetween(grid: Grid | undefined, from: Corner, to: Corner): Corner[] {
  const steps = stepsBetween(grid, from, to);
  const [start, end] = isHex(grid)
    ? [centerOf(grid, from.x, from.y), centerOf(grid, to.x, to.y)]
    : [from, to];
  return Array.from({ length: steps }, (_, index) => {
    const part = (index + 1) / steps;
    const at = { x: start.x + (end.x - start.x) * part, y: start.y + (end.y - start.y) * part };
    // Between two hexagons, always the same one.
    return isHex(grid)
      ? squareAt(grid, { x: at.x - 0.001, y: at.y })
      : { x: Math.round(at.x), y: Math.round(at.y) };
  });
}

/**
 * The squares that somebody walks through to get from one place to another, without the first one.
 * It is the direct way when no wall is in it, and otherwise the shortest one around the walls.
 * Nothing when there is no way, or only a very long one.
 */
export function routeBetween(
  { columns, rows, walls, grid }: Grounds,
  sides: Sides,
  from: Corner,
  to: Corner,
): Corner[] | undefined {
  const near = wallsBySquare(walls);
  const spaces = Array.from({ length: sides.columns * sides.rows }, (_, index) => ({
    x: index % sides.columns,
    y: Math.floor(index / sides.columns),
  }));
  const isClear = (x: number, y: number, right: number, down: number) =>
    !near.get(squareKey(x, y))?.some((wall) =>
      blocks(wall, centerOf(grid, x, y), centerOf(grid, x + right, y + down)),
    );
  /** Whether no wall goes through the space of a big creature. */
  const isWhole = (at: Corner) =>
    spaces.every(
      ({ x, y }) =>
        (x + 1 >= sides.columns || isClear(at.x + x, at.y + y, 1, 0)) &&
        (y + 1 >= sides.rows || isClear(at.x + x, at.y + y, 0, 1)),
    );
  const canStep = (at: Corner, next: Corner) =>
    spaces.every(({ x, y }) => isClear(at.x + x, at.y + y, next.x - at.x, next.y - at.y)) &&
    // Whoever is put on top of a wall can still get there.
    ((next.x === to.x && next.y === to.y) || isWhole(next));

  const steps = stepsBetween(grid, from, to);
  const direct = lineBetween(grid, from, to);
  const areTogether = direct.every((next, index) => stepsBetween(grid, direct[index - 1] ?? from, next) === 1);
  if (areTogether && direct.every((next, index) => canStep(direct[index - 1] ?? from, next))) return direct;

  const most = steps * DETOUR.times + DETOUR.squares;
  const left = ({ x, y }: Corner) => {
    if (isHex(grid)) return STRAIGHT * hexagonsBetween({ x, y }, to);
    const [across, down] = [Math.abs(to.x - x), Math.abs(to.y - y)];
    return STRAIGHT * Math.max(across, down) + (DIAGONAL - STRAIGHT) * Math.min(across, down);
  };
  interface Reached extends Corner {
    cost: number;
    steps: number;
    before?: Reached;
  }
  const best = new Map<number, number>([[squareKey(from.x, from.y), 0]]);
  /** What is still to be looked at, by what the whole way would cost through it. */
  const pending: Reached[][] = [];
  const add = (reached: Reached) => {
    const cost = reached.cost + left(reached);
    (pending[cost] ??= []).push(reached);
  };
  add({ x: from.x, y: from.y, cost: 0, steps: 0 });
  // The list grows while it is read: a step never makes the whole way cheaper.
  for (let cost = 0; cost < pending.length; cost++) {
    for (let at = pending[cost]?.pop(); at; at = pending[cost]?.pop()) {
      if (at.cost > (best.get(squareKey(at.x, at.y)) ?? 0)) continue;
      if (at.x === to.x && at.y === to.y) {
        const route: Corner[] = [];
        for (let step = at; step.before; step = step.before) route.unshift({ x: step.x, y: step.y });
        return route;
      }
      if (at.steps === most) continue;
      for (const { x: right, y: down } of isHex(grid) ? (AROUND_HEXAGON[at.y & 1] ?? []) : AROUND) {
        const next = { x: at.x + right, y: at.y + down };
        const isInside =
          next.x >= 0 && next.y >= 0 && next.x + sides.columns <= columns && next.y + sides.rows <= rows;
        const spent = at.cost + (right && down && !isHex(grid) ? DIAGONAL : STRAIGHT);
        const key = squareKey(next.x, next.y);
        if (!isInside || spent >= (best.get(key) ?? Number.POSITIVE_INFINITY)) continue;
        if (!canStep(at, next)) continue;
        best.set(key, spent);
        add({ ...next, cost: spent, steps: at.steps + 1, before: at });
      }
    }
  }
  return undefined;
}

/** No scene is as wide as this. */
const WIDEST = 4096;
const squareKey = (x: number, y: number) => y * WIDEST + x;

const known = new WeakMap<readonly Wall[], Map<number, Wall[]>>();

/** The walls that a step from each square could cross. */
function wallsBySquare(walls: readonly Wall[]): Map<number, Wall[]> {
  const before = known.get(walls);
  if (before) return before;
  const near = new Map<number, Wall[]>();
  for (const wall of walls) {
    if (!stopsSteps(wall)) continue;
    const { from, to } = wall;
    const [across, down] = [to.x - from.x, to.y - from.y];
    const length = Math.hypot(across, down);
    for (let y = Math.min(from.y, to.y) - 2; y <= Math.max(from.y, to.y) + 1; y++) {
      for (let x = Math.min(from.x, to.x) - 2; x <= Math.max(from.x, to.x) + 1; x++) {
        // A step is at most a diagonal long, and a row of hexagons can be shifted.
        const away = length && Math.abs(across * (y + 0.5 - from.y) - down * (x + 0.5 - from.x)) / length;
        if (away > 2) continue;
        const key = squareKey(x, y);
        const list = near.get(key);
        if (list) list.push(wall);
        else near.set(key, [wall]);
      }
    }
  }
  known.set(walls, near);
  return near;
}

/**
 * Every square that somebody walks through between some places. Nothing when a wall cuts the way:
 * then nobody sees what there is between them.
 */
export function wayThrough(grounds: Grounds, sides: Sides, places: readonly Position[]): Position[] {
  const feet = feetPerSquare(grounds.grid);
  const way: Position[] = [];
  for (const [index, to] of places.entries()) {
    const from = places[index - 1];
    if (!from) continue;
    const route = routeBetween(grounds, sides, onCorner(from), onCorner(to));
    if (!route) return [];
    const climb = (to.elevation - from.elevation) / feet;
    for (const [step, { x, y }] of route.entries()) {
      const isLast = step === route.length - 1;
      const height = Math.round((climb * (step + 1)) / route.length) * feet;
      way.push(isLast ? to : { x, y, elevation: from.elevation + height });
    }
    // Straight up, or nowhere.
    if (route.length === 0) way.push(to);
  }
  return way;
}

const onCorner = ({ x, y }: Corner): Corner => ({ x: Math.round(x), y: Math.round(y) });
