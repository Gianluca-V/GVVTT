import type { Grid } from "@gvvtt/rules";
import type { CSSProperties } from "react";
import { SQUARE } from "./camera";
import { gridPath } from "./places";

/** The lines over the flat map. */
export function FlatGrid({ grid, isOver }: { grid: Grid | undefined; isOver: boolean }) {
  const { shape = "square", color, opacity } = grid ?? {};
  const lines = gridPath(shape);
  if (!lines || opacity === 0) return null;
  const look: CSSProperties = { ...(opacity === undefined ? {} : { opacity }) };
  if (shape === "square") {
    return (
      <div
        className={isOver ? "world-grid world-grid-over" : "world-grid"}
        style={{
          ...look,
          ...(color ? { ["--both" as string]: `${color} var(--line), transparent var(--line)` } : {}),
        }}
      />
    );
  }
  return (
    <svg className="world-hexagons" style={look} aria-hidden>
      <defs>
        <pattern id="hexagons" width={SQUARE} height={SQUARE * lines.rows} patternUnits="userSpaceOnUse">
          <g transform={`scale(${SQUARE})`}>
            {color ? null : <path className="hexagon-edge" d={lines.path} />}
            <path d={lines.path} style={color ? { stroke: color } : undefined} />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#hexagons)" />
    </svg>
  );
}
