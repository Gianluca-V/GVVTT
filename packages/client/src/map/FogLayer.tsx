import { useMemo } from "react";
import type { SeenScene } from "../table/model";
import { SQUARE } from "./camera";
import { isRevealed } from "./fog";

/** Players see an opaque cover; the GM sees through it to know what is still covered. */
export function FogLayer({ scene, seeThrough }: { scene: SeenScene; seeThrough: boolean }) {
  const { columns, rows, revealed } = scene;
  const path = useMemo(() => coveredPath(revealed, columns, rows), [revealed, columns, rows]);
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
      <path className="fog-cover" d={path} />
      <path className="fog-hatch" d={path} fill="url(#fog-hatch)" />
    </svg>
  );
}

/** One rectangle for each run of covered squares in a row. */
function coveredPath(revealed: readonly string[], columns: number, rows: number): string {
  const runs: string[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      if (isRevealed(revealed, x, y)) continue;
      const start = x;
      while (x + 1 < columns && !isRevealed(revealed, x + 1, y)) x++;
      runs.push(`M${start} ${y}h${x - start + 1}v1h-${x - start + 1}z`);
    }
  }
  return runs.join("");
}
