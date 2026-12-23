import { type Area, type Grid, middleOf, outlineOf, reaches, sidesOf } from "@gvvtt/rules";
import type { Template } from "@gvvtt/server";
import type { SeenToken } from "../table/model";
import { isFigure } from "../table/model";
import type { Point } from "./camera";

/** An area on the map. Players also know which ones are theirs. */
export type SeenTemplate = Template & { own?: true };

/** What somebody is about to place. */
export type Draft = Pick<Area, "shape" | "size" | "width"> & {
  name?: string | undefined;
  hidden?: boolean;
};

export const COLORS: Record<Area["shape"], string> = {
  sphere: "#ff8a3c",
  cone: "#ffd45a",
  cube: "#7fb4ff",
  line: "#8fe08a",
  emanation: "#e58cff",
};

/** Whether where it points matters. */
export const isDirected = (shape: Area["shape"]) =>
  shape === "cone" || shape === "cube" || shape === "line";

const holderOf = ({ tokenId }: Pick<SeenTemplate, "tokenId">, tokens: readonly SeenToken[]) =>
  tokenId === undefined ? undefined : tokens.find(({ id }) => id === tokenId);

/** Where an area is now, which is wherever its token has gone. */
export function placed(template: SeenTemplate, tokens: readonly SeenToken[], grid?: Grid): Area {
  const holder = holderOf(template, tokens);
  return holder ? { ...template, origin: middleOf(holder, grid) } : template;
}

export function cornersOf(
  template: SeenTemplate,
  tokens: readonly SeenToken[],
  grid?: Grid,
): Point[] {
  const holder = holderOf(template, tokens);
  const side = holder && { side: sidesOf(holder).columns };
  return outlineOf(placed(template, tokens, grid), side, grid);
}

/** Whoever is inside, without the one that holds an emanation. */
export function insideOf(
  template: SeenTemplate,
  tokens: readonly SeenToken[],
  grid?: Grid,
): SeenToken[] {
  const holder = holderOf(template, tokens);
  return tokens.filter(
    (token) =>
      !token.fixed &&
      (!token.model || isFigure(token)) &&
      !(template.shape === "emanation" && token === holder) &&
      reaches(template, token, holder, grid),
  );
}

/** The middle or the edge of a square, whichever is closer. */
export const snapped = ({ x, y }: Point): Point => ({
  x: Math.max(0, Math.round(x * 2) / 2),
  y: Math.max(0, Math.round(y * 2) / 2),
});

/** Degrees clockwise from one point to another, in steps of five. */
export function angleTo(from: Point, to: Point): number | undefined {
  if (Math.hypot(to.x - from.x, to.y - from.y) < 0.4) return undefined;
  const degrees = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
  return (Math.round(degrees / 5) * 5 + 360) % 360;
}
