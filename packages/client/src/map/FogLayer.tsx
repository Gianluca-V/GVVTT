import type { FogStyle } from "@gvvtt/rules";
import { useLayoutEffect, useRef, useState } from "react";
import { SQUARE } from "./camera";
import { drift, timeOf } from "./clouds";
import { fogPainters } from "./FogPainter";
import { useKept } from "./keep";

/** Players see an opaque cover; the GM sees through it to know what is still covered. */
export function FogLayer(props: Parameters<typeof Fog>[0]) {
  // A lost drawing leaves its canvas empty, so another one takes its place at once.
  const [attempt, setAttempt] = useState(0);
  return <Fog key={attempt} {...props} onLost={() => setAttempt((count) => count + 1)} />;
}

function Fog({
  columns,
  rows,
  cover,
  style,
  seeThrough,
  onLost = () => undefined,
}: {
  columns: number;
  rows: number;
  cover: Uint8Array;
  style: FogStyle;
  seeThrough: boolean;
  onLost?(): void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const painter = useKept(fogPainters, host, { onFail: onLost });

  // Before the page shows, so that nothing covered is seen for a moment.
  useLayoutEffect(() => {
    painter?.load({ columns, rows }, cover, style);
    painter?.draw(timeOf(style));
  }, [painter, columns, rows, cover, style]);

  useLayoutEffect(
    () => (painter ? drift(style, (time) => painter.draw(time)) : undefined),
    [painter, style],
  );

  return (
    <div
      ref={host}
      className="fog"
      style={{
        width: columns * SQUARE,
        height: rows * SQUARE,
        ...(seeThrough ? { opacity: style.gmOpacity / 100 } : {}),
      }}
      aria-hidden
    />
  );
}
