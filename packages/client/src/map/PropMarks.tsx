import { memo } from "react";
import { t } from "../i18n";
import { combatOf } from "../table/model";
import { useTable } from "../table/session";
import type { Point } from "./camera";
import type { Standing } from "./furnish";

/** The edge of a group of points, clockwise. */
export function hullOf(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const side = (from: readonly Point[]) => {
    const edge: Point[] = [];
    for (const point of from) {
      for (;;) {
        const [a, b] = [edge.at(-2), edge.at(-1)];
        if (!a || !b || (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x) > 0) break;
        edge.pop();
      }
      edge.push(point);
    }
    return edge.slice(0, -1);
  };
  return [...side(sorted), ...side(sorted.toReversed())];
}

/** Where to press each model. The models are a drawing, which knows nothing about pointers. */
export const PropMarks = memo(function PropMarks({
  shapes,
  width,
  height,
  movingIds,
}: {
  /** From the farthest to the closest. */
  shapes: readonly { standing: Standing; outline: readonly Point[] }[];
  width: number;
  height: number;
  movingIds: { has(id: string): boolean };
}) {
  const { entries, isGm, chosenIds, select, target, aim } = useTable();
  return (
    <svg className="props-layer" width={width} height={height}>
      {shapes.map(({ standing: { token }, outline }) => {
        const { id, name, position, hidden, fixed } = token;
        const isTarget = target?.id === id;
        // The place is only a drawing for players.
        const isOpen = isGm || !fixed;
        const classes = [
          "prop-mark",
          hidden ? "prop-mark-hidden" : "",
          chosenIds.has(id) ? "prop-mark-selected" : "",
          isTarget ? "prop-mark-target" : "",
          movingIds.has(id) ? "prop-mark-moving" : "",
          combatOf(entries, token.sceneId)?.currentTokenId === id ? "prop-mark-acting" : "",
        ];
        const facts = [
          ...(position.elevation ? [t.map.elevation(position.elevation)] : []),
          ...(hidden ? [t.map.hidden] : []),
          ...(isTarget ? [t.map.target] : []),
        ];
        return (
          <polygon
            key={id}
            className={classes.filter(Boolean).join(" ")}
            points={outline.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}
            {...(isOpen
              ? {
                  "data-token": id,
                  role: "button",
                  // Walls and floors would be hundreds of stops for whoever uses the keyboard.
                  tabIndex: fixed ? -1 : 0,
                  "aria-label": [name, ...facts].join(", "),
                  "aria-pressed": chosenIds.has(id),
                  onKeyDown: (event) => {
                    if (event.key !== "Enter" && event.key !== " ") return;
                    event.preventDefault();
                    if (event.shiftKey) aim(isTarget ? undefined : id);
                    else select(id);
                  },
                }
              : { "aria-hidden": true, className: "prop-mark prop-mark-place" })}
          >
            {isOpen ? <title>{name}</title> : null}
          </polygon>
        );
      })}
    </svg>
  );
});
