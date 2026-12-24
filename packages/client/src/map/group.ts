import { sidesOf } from "@gvvtt/rules";
import type { Position, SeenToken } from "../table/model";
import type { Area } from "./fog";

/** The creatures and things inside an area that are not part of the place itself. */
export function tokensIn(tokens: readonly SeenToken[], { x, y, width, height }: Area): SeenToken[] {
  return tokens.filter((token) => {
    const { columns, rows } = sidesOf(token);
    const { position } = token;
    return (
      !token.fixed &&
      position.x < x + width &&
      x < position.x + columns &&
      position.y < y + height &&
      y < position.y + rows
    );
  });
}

/**
 * Where everybody goes when the group moves together. Nobody leaves the scene, and the group keeps
 * its shape: at an edge, all of it stops.
 */
export function movedTogether(
  scene: { columns: number; rows: number },
  group: readonly SeenToken[],
  by: { x: number; y: number },
): { token: SeenToken; to: Position }[] {
  let [left, right, up, down] = [-Infinity, Infinity, -Infinity, Infinity];
  for (const token of group) {
    const { columns, rows } = sidesOf(token);
    left = Math.max(left, -token.position.x);
    right = Math.min(right, scene.columns - columns - token.position.x);
    up = Math.max(up, -token.position.y);
    down = Math.min(down, scene.rows - rows - token.position.y);
  }
  const x = Math.max(left, Math.min(Math.max(left, right), by.x));
  const y = Math.max(up, Math.min(Math.max(up, down), by.y));
  return group.map((token) => ({
    token,
    to: { ...token.position, x: token.position.x + x, y: token.position.y + y },
  }));
}

/** Adds somebody to the group, or takes them out of it. */
export const toggled = (ids: readonly string[], id: string): string[] =>
  ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id];
