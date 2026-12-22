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

export function isRevealed(revealed: readonly string[], x: number, y: number): boolean {
  return revealed[y]?.[x] === "1";
}
