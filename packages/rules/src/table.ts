import { feetPerSquare, type Grid, hexagonsBetween } from "./grid";
import type { Size } from "./types";

export const FEET_PER_SQUARE = 5;

/** A square of the grid, plus the height of the base of the token in feet. */
export interface Position {
  x: number;
  y: number;
  elevation: number;
}

/** `position` is the corner with the lowest coordinates of the space a creature occupies. */
export interface Placement {
  position: Position;
  size: Size;
}

const SQUARES: Record<Size, number> = {
  tiny: 1,
  small: 1,
  medium: 1,
  large: 2,
  huge: 3,
  gargantuan: 4,
};

/** A rectangle of squares. */
export interface Sides {
  columns: number;
  rows: number;
}

/** Floors take any rectangle; everything else, a square by its size. */
export const isFloor = (model: string | undefined): boolean => model?.startsWith("floor-") ?? false;

/** The squares that a token takes. */
export function sidesOf({
  size,
  model,
  area,
}: {
  size: Size;
  model?: string | undefined;
  area?: Sides | undefined;
}): Sides {
  if (area && isFloor(model)) return area;
  const side = squaresOf(size);
  return { columns: side, rows: side };
}

/** How many squares a creature occupies per side. It is assumed to be equally tall. */
export function squaresOf(size: Size): number {
  return SQUARES[size];
}

/**
 * Feet between the nearest squares of two creatures. Diagonals count the same as straight lines
 * on the three axes, as in the 2024 grid rules. Without squares, it is a straight line.
 */
export function distanceBetween(a: Placement, b: Placement, grid?: Grid): number {
  const [sizeA, sizeB] = [squaresOf(a.size), squaresOf(b.size)];
  const feet = feetPerSquare(grid);
  const up = gap(level(a.position, feet), sizeA, level(b.position, feet), sizeB);
  if (grid?.shape === "hex") {
    const others = hexagonsOf(b);
    const nearest = Math.min(
      ...hexagonsOf(a).flatMap((one) => others.map((other) => hexagonsBetween(one, other))),
    );
    return Math.max(nearest, up) * feet;
  }
  if (grid?.shape === "none") {
    const middle = (at: number, size: number) => at + size / 2;
    const apart = Math.hypot(
      middle(a.position.x, sizeA) - middle(b.position.x, sizeB),
      middle(a.position.y, sizeA) - middle(b.position.y, sizeB),
      up,
    );
    // Two that touch are as far as two that stand side by side on squares.
    const steps = apart - (sizeA + sizeB) / 2 + 1;
    return apart < (sizeA + sizeB) / 4 ? 0 : Math.round(Math.max(0, steps) * feet);
  }
  const steps = Math.max(
    gap(a.position.x, sizeA, b.position.x, sizeB),
    gap(a.position.y, sizeA, b.position.y, sizeB),
    up,
  );
  return steps * feet;
}

const hexagonsOf = ({ position: { x, y }, size }: Placement) => {
  const side = squaresOf(size);
  return Array.from({ length: side * side }, (_, index) => ({
    x: x + (index % side),
    y: y + Math.floor(index / side),
  }));
};

function level(position: Position, feet: number): number {
  return Math.floor(position.elevation / feet);
}

function gap(startA: number, sizeA: number, startB: number, sizeB: number): number {
  return Math.max(0, startB - (startA + sizeA - 1), startA - (startB + sizeB - 1));
}

/** Feet travelled when moving through each position in order. */
export function pathLength(path: readonly Position[], grid?: Grid): number {
  const feet = feetPerSquare(grid);
  let steps = 0;
  for (const [index, to] of path.entries()) {
    const from = path[index - 1];
    if (!from) continue;
    const up = Math.abs(level(to, feet) - level(from, feet));
    if (grid?.shape === "none") steps += Math.hypot(to.x - from.x, to.y - from.y, up);
    else if (grid?.shape === "hex") steps += Math.max(hexagonsBetween(from, to), up);
    else steps += Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y), up);
  }
  return Math.round(steps * feet);
}

/** Whether something that stands there is over some of those boxes of squares. */
export function isOver(
  areas: readonly { x: number; y: number; columns: number; rows: number }[],
  { columns, rows }: Sides,
  at: { x: number; y: number },
): boolean {
  const [x, y] = [Math.round(at.x), Math.round(at.y)];
  return areas.some(
    (area) =>
      x < area.x + area.columns && x + columns > area.x && y < area.y + area.rows && y + rows > area.y,
  );
}

/** What a way costs of the speed: every foot of difficult terrain counts twice. */
export function wayCost(
  path: readonly Position[],
  isDifficult: (at: Position) => boolean,
  grid?: Grid,
): number {
  return path.slice(1).reduce((sum, to, index) => {
    const feet = pathLength([path[index] ?? to, to], grid);
    return sum + (isDifficult(to) ? feet * 2 : feet);
  }, 0);
}

/** The color of a token tells its side: old copper for the party, blood for its enemies. */
export const SIDE_COLORS = { character: "#4fa39a", npc: "#e5534b" } as const;

export interface HitPoints {
  damageTaken: number;
  temporaryHp: number;
}

export function applyDamage(hp: HitPoints, amount: number, maxHp: number): HitPoints {
  assertAmount(amount);
  const absorbed = Math.min(hp.temporaryHp, amount);
  return {
    damageTaken: Math.min(maxHp, hp.damageTaken + amount - absorbed),
    temporaryHp: hp.temporaryHp - absorbed,
  };
}

export function heal(hp: HitPoints, amount: number): HitPoints {
  assertAmount(amount);
  return { ...hp, damageTaken: Math.max(0, hp.damageTaken - amount) };
}

function assertAmount(amount: number): void {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new RangeError(`Expected a non-negative integer, got ${amount}`);
  }
}

export interface InitiativeEntry {
  id: string;
  total: number;
  dexterity: number;
}

/** Highest total first. Ties go to the highest dexterity modifier; the GM may reorder. */
export function sortInitiative<Entry extends InitiativeEntry>(entries: readonly Entry[]): Entry[] {
  return [...entries].sort((a, b) => b.total - a.total || b.dexterity - a.dexterity);
}

export interface TurnState {
  round: number;
  turn: number;
}

/** `skips` tells who loses the turn. When everybody does, it goes to the next one anyway. */
export function nextTurn(
  state: TurnState,
  participants: number,
  skips: (turn: number) => boolean = () => false,
): TurnState {
  if (participants === 0) return state;
  const after = ({ round, turn }: TurnState): TurnState =>
    turn + 1 >= participants ? { round: round + 1, turn: 0 } : { round, turn: turn + 1 };
  const next = after(state);
  let found = next;
  for (let tries = 1; tries < participants && skips(found.turn); tries++) found = after(found);
  return skips(found.turn) ? next : found;
}

/** The first turn of the first round has none before. */
export function previousTurn(
  state: TurnState,
  participants: number,
  skips: (turn: number) => boolean = () => false,
): TurnState {
  let { round, turn } = state;
  while (round > 1 || turn > 0) {
    [round, turn] = turn > 0 ? [round, turn - 1] : [round - 1, participants - 1];
    if (!skips(turn)) return { round, turn };
    // Everybody would lose it.
    if (state.round - round > 1) break;
  }
  return state;
}
