import { useMemo } from "react";
import { Picture } from "../ui/controls";
import { SQUARE } from "./camera";
import { DETAIL } from "./fog";
import type { LaidLayer } from "./Stage";

/** Images and videos over the flat map: those on the floor, or those over the tokens. */
export function FlatLayers({
  layers,
  cover,
  columns,
  light = 1,
}: {
  layers: readonly LaidLayer[];
  /** Players do not see a roof where they have never been. */
  cover?: Uint8Array | undefined;
  columns: number;
  /** How bright they are, from 0 to 1. */
  light?: number;
}) {
  const mask = useMemo(() => maskOf(cover, columns), [cover, columns]);
  if (layers.length === 0) return null;
  return (
    <div
      className="layers"
      style={{
        ...(mask ? { maskImage: `url(${mask})`, maskSize: "100% 100%" } : {}),
        ...(light < 1 ? { filter: `brightness(${light})` } : {}),
      }}
      aria-hidden
    >
      {[...layers]
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .map(({ id, assetId, x, y, width, height, rotation, opacity }) => (
          <div
            key={id}
            className="layer"
            style={{
              left: x * SQUARE,
              top: y * SQUARE,
              width: width * SQUARE,
              height: height * SQUARE,
              opacity,
              ...(rotation ? { transform: `rotate(${rotation}deg)` } : {}),
            }}
          >
            <Picture assetId={assetId} />
          </div>
        ))}
    </div>
  );
}

function maskOf(cover: Uint8Array | undefined, columns: number): string | undefined {
  if (!cover) return undefined;
  const canvas = document.createElement("canvas");
  canvas.width = columns * DETAIL;
  canvas.height = cover.length / canvas.width;
  const picture = new ImageData(canvas.width, canvas.height);
  for (let at = 0; at < cover.length; at++) picture.data[at * 4 + 3] = 255 - (cover[at] as number);
  canvas.getContext("2d")?.putImageData(picture, 0, 0);
  return canvas.toDataURL();
}
