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
