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
 * on the three axes, as in the 2024 grid rules.
 */
export function distanceBetween(a: Placement, b: Placement): number {
  const [sizeA, sizeB] = [squaresOf(a.size), squaresOf(b.size)];
  const steps = Math.max(
    gap(a.position.x, sizeA, b.position.x, sizeB),
    gap(a.position.y, sizeA, b.position.y, sizeB),
    gap(level(a.position), sizeA, level(b.position), sizeB),
  );
  return steps * FEET_PER_SQUARE;
}

function level(position: Position): number {
  return Math.floor(position.elevation / FEET_PER_SQUARE);
}

function gap(startA: number, sizeA: number, startB: number, sizeB: number): number {
  return Math.max(0, startB - (startA + sizeA - 1), startA - (startB + sizeB - 1));
}

/** Feet travelled when moving through each position in order. */
export function pathLength(path: readonly Position[]): number {
  let steps = 0;
  for (const [index, to] of path.entries()) {
    const from = path[index - 1];
    if (!from) continue;
    steps += Math.max(
      Math.abs(to.x - from.x),
      Math.abs(to.y - from.y),
      Math.abs(level(to) - level(from)),
    );
  }
  return steps * FEET_PER_SQUARE;
}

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

export function nextTurn(state: TurnState, participants: number): TurnState {
  if (participants === 0) return state;
  const turn = state.turn + 1;
  return turn >= participants ? { round: state.round + 1, turn: 0 } : { ...state, turn };
}
