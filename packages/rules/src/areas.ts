import { z } from "zod";
import { centerOf, feetPerSquare, type Grid, shiftOf } from "./grid";
import { distanceBetween, type Placement, type Sides, sidesOf } from "./table";

export const AREA_SHAPES = ["sphere", "cone", "cube", "line", "emanation"] as const;
export const AreaShapeSchema = z.enum(AREA_SHAPES);
export type AreaShape = z.infer<typeof AreaShapeSchema>;

/** The space that a spell or a breath covers, seen from above. */
export interface Area {
  shape: AreaShape;
  /** Where it begins, in squares: the middle of a sphere, or the point of a cone. */
  origin: { x: number; y: number };
  /** Feet: the radius of a sphere, or how far the others reach. */
  size: number;
  /** Feet across, only for lines. */
  width?: number | undefined;
  /** Degrees clockwise. At 0 it points to the right. */
  angle?: number | undefined;
}

/** Whoever holds an area. An emanation begins at their edges, and the others at their middle. */
export type Holder = Placement & { model?: string | undefined; area?: Sides | undefined };

export const middleOf = (holder: Holder, grid?: Grid): { x: number; y: number } => {
  const { columns, rows } = sidesOf(holder);
  const { x, y } = holder.position;
  return { x: x + columns / 2 + shiftOf(grid, y), y: y + rows / 2 };
};

/** Whether an area covers a point of the map. An emanation without a holder is a sphere. */
export function coversPoint(
  area: Area,
  point: { x: number; y: number },
  grid?: Grid,
): boolean {
  const { shape, origin, size, width = 5, angle = 0 } = area;
  const feet = feetPerSquare(grid);
  const [x, y] = [(point.x - origin.x) * feet, (point.y - origin.y) * feet];
  // A thousandth of a foot, for what lies right at the edge.
  const reach = size + 0.001;
  if (shape === "sphere" || shape === "emanation") return Math.hypot(x, y) <= reach;
  const turn = (angle * Math.PI) / 180;
  const along = x * Math.cos(turn) + y * Math.sin(turn);
  const across = Math.abs(y * Math.cos(turn) - x * Math.sin(turn));
  if (along < -0.001 || along > reach) return false;
  // The width of a cone at any point is its distance to where it begins.
  const half = shape === "cone" ? along / 2 : shape === "cube" ? size / 2 : width / 2;
  return across <= half + 0.001;
}

/** Whether an area reaches a creature: it is enough to cover the middle of one of its squares. */
export function reaches(area: Area, creature: Holder, holder?: Holder, grid?: Grid): boolean {
  if (area.shape === "emanation" && holder) {
    return distanceBetween(holder, creature, grid) <= area.size;
  }
  const held = holder ? { ...area, origin: middleOf(holder, grid) } : area;
  const { columns, rows } = sidesOf(creature);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const middle = centerOf(grid, creature.position.x + column, creature.position.y + row);
      if (coversPoint(held, middle, grid)) return true;
    }
  }
  return false;
}

/** The outline of an area in squares, for drawing it. */
export function outlineOf(
  area: Area,
  holder?: { side: number },
  grid?: Grid,
): { x: number; y: number }[] {
  const { shape, origin, width = 5, angle = 0 } = area;
  const feet = feetPerSquare(grid);
  const size = area.size / feet;
  if (shape === "sphere" || (shape === "emanation" && !holder)) {
    return Array.from({ length: 48 }, (_, index) => {
      const turn = (index / 48) * Math.PI * 2;
      return { x: origin.x + Math.cos(turn) * size, y: origin.y + Math.sin(turn) * size };
    });
  }
  if (shape === "emanation") {
    const half = (holder?.side ?? 1) / 2 + size;
    return [
      { x: origin.x - half, y: origin.y - half },
      { x: origin.x + half, y: origin.y - half },
      { x: origin.x + half, y: origin.y + half },
      { x: origin.x - half, y: origin.y + half },
    ];
  }
  const turn = (angle * Math.PI) / 180;
  const at = (along: number, across: number) => ({
    x: origin.x + along * Math.cos(turn) - across * Math.sin(turn),
    y: origin.y + along * Math.sin(turn) + across * Math.cos(turn),
  });
  if (shape === "cone") return [at(0, 0), at(size, -size / 2), at(size, size / 2)];
  const half = (shape === "cube" ? area.size : width) / feet / 2;
  return [at(0, -half), at(size, -half), at(size, half), at(0, half)];
}

