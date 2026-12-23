import { DataTexture, LinearFilter, RedFormat, RGBAFormat } from "three";
import { DETAIL } from "./fog";
import { FINENESS } from "./lighting";

/** A picture that the graphics card has, inside whatever reads it. */
interface Painted {
  value: DataTexture;
}

/**
 * Paints a picture over the one that was there. The card keeps the same place for it while its size
 * does not change, which happens on every frame when somebody walks.
 */
function paint(
  target: Painted,
  points: Uint8Array,
  [width, height]: readonly [number, number],
  format: typeof RedFormat | typeof RGBAFormat,
): void {
  const { image, format: known } = target.value;
  if (image.width !== width || image.height !== height || known !== format) {
    target.value.dispose();
    target.value = new DataTexture(points, width, height, format);
    target.value.minFilter = target.value.magFilter = LinearFilter;
    // Rows of any length: by default, each one has to measure a multiple of four.
    target.value.unpackAlignment = 1;
  } else image.data = points;
  target.value.needsUpdate = true;
}

/** How much of each point of a scene is covered, or nothing where there is no fog. */
export function paintFog(
  target: Painted,
  cover: Uint8Array | undefined,
  columns: number,
  rows: number,
): void {
  if (cover) paint(target, cover, [columns * DETAIL, rows * DETAIL], RedFormat);
  else paint(target, new Uint8Array([0]), [1, 1], RedFormat);
}

export function blank(): DataTexture {
  const map = new DataTexture(new Uint8Array(4), 1, 1, RGBAFormat);
  map.needsUpdate = true;
  return map;
}

/** With its colors already multiplied by their opacity, so that they mix well between points. */
export function paintLight(
  target: Painted,
  picture: Uint8ClampedArray | undefined,
  columns: number,
  rows: number,
): void {
  if (!picture) return paint(target, new Uint8Array(4), [1, 1], RGBAFormat);
  const points = new Uint8Array(picture.length);
  for (let at = 0; at < picture.length; at += 4) {
    const opacity = picture[at + 3] as number;
    for (let part = at; part < at + 3; part++) {
      points[part] = Math.round(((picture[part] as number) * opacity) / 255);
    }
    points[at + 3] = opacity;
  }
  paint(target, points, [columns * FINENESS, rows * FINENESS], RGBAFormat);
}

/** The same as `paintFog`, for whoever makes another one each time. */
export function fogMapOf(cover: Uint8Array | undefined, columns: number, rows: number): DataTexture {
  const target = { value: blank() };
  paintFog(target, cover, columns, rows);
  return target.value;
}

/** The same as `paintLight`, for whoever makes another one each time. */
export function lightMapOf(picture: Uint8ClampedArray, columns: number, rows: number): DataTexture {
  const target = { value: blank() };
  paintLight(target, picture, columns, rows);
  return target.value;
}
