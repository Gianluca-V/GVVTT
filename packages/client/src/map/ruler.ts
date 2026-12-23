import { centerOf, distanceBetween, feetPerSquare, type Grid, squareAt } from "@gvvtt/rules";
import type { SeenToken } from "../table/model";
import type { Point } from "./camera";
import type { Place } from "./orbit";

/** A stretch of what somebody measures. */
export interface Leg {
  from: Place;
  to: Place;
  feet: number;
}

export interface Measured {
  legs: Leg[];
  feet: number;
}

/**
 * Feet along some squares, one stretch after another. A creature that stands on one of them gives
 * its height to it, as far as whoever looks can see that creature.
 */
export function measure(
  squares: readonly Point[],
  elevationAt: (square: Point) => number,
  grid?: Grid,
): Measured {
  const place = ({ x, y }: Point): Place => ({
    ...centerOf(grid, x, y),
    z: elevationAt({ x, y }) / feetPerSquare(grid),
  });
  const legs = squares.slice(1).map((to, index): Leg => {
    const from = squares[index] ?? to;
    const [a, b] = [from, to].map((point) => ({
      size: "medium" as const,
      position: { ...point, elevation: elevationAt(point) },
    })) as [Pick<SeenToken, "position" | "size">, Pick<SeenToken, "position" | "size">];
    return { from: place(from), to: place(to), feet: distanceBetween(a, b, grid) };
  });
  return { legs, feet: legs.reduce((sum, { feet }) => sum + feet, 0) };
}

/** The square where a ruler stops. Without squares, the very place that somebody points at. */
export const stopAt = (grid: Grid | undefined, point: Point): Point =>
  grid?.shape === "none" ? { x: point.x - 0.5, y: point.y - 0.5 } : squareAt(grid, point);

/** Feet between two points of the map, counted as the table does. */
export const squaresBetween = (grid: Grid | undefined, from: Point, to: Point): number =>
  measure([stopAt(grid, from), stopAt(grid, to)], () => 0, grid).feet;

/** Adds where somebody turns. Touching the same square again ends the measuring. */
export function withTurn(squares: readonly Point[], next: Point): Point[] | undefined {
  const last = squares.at(-1);
  return last?.x === next.x && last.y === next.y && squares.length > 1 ? undefined : [...squares, next];
}
