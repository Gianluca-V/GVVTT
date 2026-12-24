import { type Grid, sidesOf } from "@gvvtt/rules";
import type { SeenToken } from "../table/model";
import type { Lens } from "./lens";
import { FLAME, litAround } from "./lighting";

/** The lights that move, over any of the two views. */
export function Flickers({
  lens,
  tokens,
  lit,
  grid,
}: {
  lens: Lens;
  tokens: readonly SeenToken[];
  /** What somebody knows about where light reaches, by squares. */
  lit: readonly string[] | undefined;
  grid: Grid | undefined;
}) {
  return tokens.map((token) => {
    const { glow, position, id } = token;
    if (!glow?.animation || glow.animation === "none" || glow.darkness) return null;
    const { columns, rows } = sidesOf(token);
    const middle = { x: position.x + columns / 2, y: position.y + rows / 2 };
    const reach = columns / 2 + (glow.bright || glow.dim) / 5;
    const seen = litAround(middle, reach, lit, grid).map(({ x, y }) => lens.seen({ x, y, z: 0 }));
    const { x, y, square } = lens.seen({ ...middle, z: 0 });
    const radius = reach * square;
    const outline = seen
      .map((point) => `${(point.x - x + radius).toFixed(1)}px ${(point.y - y + radius).toFixed(1)}px`)
      .join(",");
    return (
      <span
        key={id}
        className={`flicker flicker-${glow.animation}`}
        style={{
          left: x,
          top: y,
          width: radius * 2,
          height: radius * 2,
          clipPath: `polygon(${outline})`,
          ["--flame" as string]: glow.color ?? FLAME,
        }}
        aria-hidden
      />
    );
  });
}
