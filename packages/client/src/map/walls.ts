import type { Wall } from "@gvvtt/rules";
import type { Point } from "./camera";

export type Stroke = "wall" | "room" | "door";

/** What a stroke between two corners of the grid draws. */
export function stretchesOf(stroke: Stroke, from: Point, to: Point): Wall[] {
  if (from.x === to.x && from.y === to.y) return [];
  if (stroke === "door") return [{ from, to, door: "closed" }];
  if (stroke === "wall" || from.x === to.x || from.y === to.y) return [{ from, to }];
  const [right, left] = [
    { x: to.x, y: from.y },
    { x: from.x, y: to.y },
  ];
  return [
    { from, to: right },
    { from: right, to },
    { from: to, to: left },
    { from: left, to: from },
  ];
}

export function nearestWall(
  walls: readonly Wall[],
  point: Point,
  reach: number,
): Wall | undefined {
  let nearest: Wall | undefined;
  let least = reach;
  for (const wall of walls) {
    const distance = distanceTo(wall, point);
    if (distance > least) continue;
    [nearest, least] = [wall, distance];
  }
  return nearest;
}

function distanceTo({ from, to }: Wall, point: Point): number {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const along = ((point.x - from.x) * dx + (point.y - from.y) * dy) / (dx * dx + dy * dy);
  const part = Math.min(1, Math.max(0, along));
  return Math.hypot(from.x + dx * part - point.x, from.y + dy * part - point.y);
}
