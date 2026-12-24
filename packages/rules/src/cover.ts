import { z } from "zod";
import type { Holder } from "./areas";
import { middleOf } from "./areas";
import type { Grid } from "./grid";
import { sidesOf } from "./table";
import { blocks, type Corner, stopsSight, type Wall } from "./vision";

export const COVERS = ["none", "half", "three-quarters", "total"] as const;
export const CoverSchema = z.enum(COVERS);
export type Cover = z.infer<typeof CoverSchema>;

/** What a cover adds to the armor class and to the saving throws of Dexterity. */
export const COVER_BONUS: Record<Cover, number> = {
  none: 0,
  half: 2,
  "three-quarters": 5,
  total: 0,
};

/** Just inside of a square, so that a wall along its side is always beyond its corner. */
const INSIDE = 0.05;

function cornersOf(holder: Holder, grid?: Grid): Corner[] {
  const { columns, rows } = sidesOf(holder);
  const { x, y } = middleOf(holder, grid);
  const [across, down] = [columns / 2 - INSIDE, rows / 2 - INSIDE];
  return [-1, 1].flatMap((down_) =>
    [-1, 1].map((across_) => ({ x: x + across * across_, y: y + down * down_ })),
  );
}

/**
 * The cover of a target, as the manual measures it on a grid: from the best corner of the attacker
 * to every corner of the target. A creature in the way gives half cover.
 */
export function coverBetween(
  attacker: Holder,
  target: Holder,
  walls: readonly Wall[],
  others: readonly Holder[] = [],
  grid?: Grid,
): Cover {
  const solid = walls.filter(stopsSight);
  // Whoever shoots through a window has the wall under it in the way.
  const windows = walls.filter(({ kind, door }) => kind === "window" && door !== "open");
  const cuts = (list: readonly Wall[], from: Corner, to: Corner) =>
    list.some((wall) => blocks(wall, from, to));
  const corners = cornersOf(target, grid);
  const middles = [middleOf(attacker, grid), middleOf(target, grid)] as const;
  const hidden = Math.min(
    ...cornersOf(attacker, grid).map((eye) => corners.filter((to) => cuts(solid, eye, to)).length),
  );
  if (hidden === corners.length) return cuts(solid, ...middles) ? "total" : "three-quarters";
  if (hidden > 2) return "three-quarters";
  const isShielded = others.some((other) => crosses(cornersOf(other, grid), ...middles));
  return hidden > 0 || isShielded || cuts(windows, ...middles) ? "half" : "none";
}

/** Whether a line goes through a box, given by its corners. */
function crosses([a, b, c, d]: Corner[], from: Corner, to: Corner): boolean {
  if (!a || !b || !c || !d) return false;
  return blocks({ from: a, to: d }, from, to) || blocks({ from: b, to: c }, from, to);
}
