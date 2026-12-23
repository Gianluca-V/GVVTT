import { distanceBetween } from "@gvvtt/rules";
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
  feetPerSquare = 5,
): Measured {
  const place = ({ x, y }: Point): Place => ({ x: x + 0.5, y: y + 0.5, z: elevationAt({ x, y }) / feetPerSquare });
  const legs = squares.slice(1).map((to, index): Leg => {
    const from = squares[index] ?? to;
    const [a, b] = [from, to].map((point) => ({
      size: "medium" as const,
      position: { ...point, elevation: elevationAt(point) },
    })) as [Pick<SeenToken, "position" | "size">, Pick<SeenToken, "position" | "size">];
    return { from: place(from), to: place(to), feet: distanceBetween(a, b) };
  });
  return { legs, feet: legs.reduce((sum, { feet }) => sum + feet, 0) };
}

/** Adds where somebody turns. Touching the same square again ends the measuring. */
export function withTurn(squares: readonly Point[], next: Point): Point[] | undefined {
  const last = squares.at(-1);
  return last?.x === next.x && last.y === next.y && squares.length > 1 ? undefined : [...squares, next];
}
