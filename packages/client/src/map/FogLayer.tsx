import { useMemo } from "react";
import { SQUARE } from "./camera";
import { SHADES } from "./fog";

/** Players see an opaque cover; the GM sees through it to know what is still covered. */
export function FogLayer({
  columns,
  rows,
  shades,
  seeThrough,
}: {
  columns: number;
  rows: number;
  shades: Uint8Array;
  seeThrough: boolean;
}) {
  const [covered, remembered, dim] = useMemo(
    () =>
      [SHADES.covered, SHADES.remembered, SHADES.dim].map((shade) =>
        pathOf(shades, shade, columns, rows),
      ),
    [shades, columns, rows],
  );
  return (
    <svg
      className={seeThrough ? "fog fog-gm" : "fog"}
      viewBox={`0 0 ${columns} ${rows}`}
      width={columns * SQUARE}
      height={rows * SQUARE}
      aria-hidden
    >
      <defs>
        <pattern id="fog-hatch" width="0.25" height="0.25" patternUnits="userSpaceOnUse">
          <path d="M0 0.25 0.25 0" />
        </pattern>
      </defs>
      <path className="fog-dim" d={dim} />
      <path className="fog-remembered" d={remembered} />
      <path className="fog-cover" d={covered} />
      <path className="fog-hatch" d={covered} fill="url(#fog-hatch)" />
    </svg>
  );
}

/** One rectangle for each run of squares with that shade in a row. */
function pathOf(shades: Uint8Array, shade: number, columns: number, rows: number): string {
  const runs: string[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      if (shades[y * columns + x] !== shade) continue;
      const start = x;
      while (x + 1 < columns && shades[y * columns + x + 1] === shade) x++;
      runs.push(`M${start} ${y}h${x - start + 1}v1h-${x - start + 1}z`);
    }
  }
  return runs.join("");
}
