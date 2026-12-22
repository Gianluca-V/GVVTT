import type { FogStyle } from "@gvvtt/rules";
import { useLayoutEffect, useRef, useState } from "react";
import { SQUARE } from "./camera";
import { drift, timeOf } from "./clouds";
import { createFogPainter, type FogPainter } from "./FogPainter";

/** Points of the drawing for each square. Clouds are soft, so they need few. */
const SHARPNESS = 20;
const LARGEST = 2048;

/** Players see an opaque cover; the GM sees through it to know what is still covered. */
export function FogLayer({
  columns,
  rows,
  cover,
  style,
  seeThrough,
}: {
  columns: number;
  rows: number;
  cover: Uint8Array;
  style: FogStyle;
  seeThrough: boolean;
}) {
  // A lost drawing leaves the canvas empty, so another canvas takes its place at once.
  const [attempt, setAttempt] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const painter = useRef<FogPainter>(undefined);
  const sharpness = Math.min(SHARPNESS, LARGEST / Math.max(columns, rows));
  const [width, height] = [Math.round(columns * sharpness), Math.round(rows * sharpness)];

  useLayoutEffect(() => {
    const element = canvas.current;
    if (!element) return;
    try {
      painter.current = createFogPainter(element);
    } catch (error) {
      console.error("The clouds cannot be drawn", error);
    }
    const lost = () => setAttempt((count) => count + 1);
    element.addEventListener("webglcontextlost", lost);
    return () => {
      element.removeEventListener("webglcontextlost", lost);
      painter.current?.dispose();
      painter.current = undefined;
    };
  }, [attempt]);

  // Before the page shows, so that nothing covered is seen for a moment.
  useLayoutEffect(() => {
    painter.current?.load({ columns, rows }, cover, style);
    painter.current?.draw(timeOf(style));
  }, [attempt, columns, rows, cover, style, width, height]);

  useLayoutEffect(
    () => drift(style, (time) => painter.current?.draw(time)),
    [style],
  );

  return (
    <canvas
      key={attempt}
      ref={canvas}
      className="fog"
      width={width}
      height={height}
      style={{
        width: columns * SQUARE,
        height: rows * SQUARE,
        ...(seeThrough ? { opacity: style.gmOpacity / 100 } : {}),
      }}
      aria-hidden
    />
  );
}
