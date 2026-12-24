import { useLayoutEffect, useRef } from "react";
import { SQUARE } from "./camera";
import { FINENESS } from "./lighting";

/** The night and the color of the lamps, over the image of the map and under its fog. */
export function LightLayer({
  columns,
  rows,
  picture,
}: {
  columns: number;
  rows: number;
  picture: Uint8ClampedArray<ArrayBuffer>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, height] = [columns * FINENESS, rows * FINENESS];
  useLayoutEffect(() => {
    if (picture.length !== width * height * 4) return;
    canvas.current?.getContext("2d")?.putImageData(new ImageData(picture, width, height), 0, 0);
  }, [picture, width, height]);
  return (
    <canvas
      ref={canvas}
      className="lighting"
      width={width}
      height={height}
      style={{ width: columns * SQUARE, height: rows * SQUARE }}
      aria-hidden
    />
  );
}
