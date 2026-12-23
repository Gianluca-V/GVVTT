import { DataTexture, LinearFilter, RedFormat, RGBAFormat } from "three";
import { DETAIL } from "./fog";
import { FINENESS } from "./lighting";

/** How much of each point of a scene is covered, or nothing where there is no fog. */
export function fogMapOf(cover: Uint8Array | undefined, columns: number, rows: number): DataTexture {
  const map = cover
    ? new DataTexture(cover, columns * DETAIL, rows * DETAIL, RedFormat)
    : new DataTexture(new Uint8Array([0]), 1, 1, RedFormat);
  map.minFilter = map.magFilter = LinearFilter;
  // Rows of any length: by default, each one has to measure a multiple of four.
  map.unpackAlignment = 1;
  map.needsUpdate = true;
  return map;
}

export function blank(): DataTexture {
  const map = new DataTexture(new Uint8Array(4), 1, 1, RGBAFormat);
  map.needsUpdate = true;
  return map;
}

/** With its colors already multiplied by their opacity, so that they mix well between points. */
export function lightMapOf(
  picture: Uint8ClampedArray,
  columns: number,
  rows: number,
): DataTexture {
  const points = new Uint8Array(picture.length);
  for (let at = 0; at < picture.length; at += 4) {
    const opacity = picture[at + 3] ?? 0;
    for (let part = 0; part < 3; part++) {
      points[at + part] = Math.round(((picture[at + part] ?? 0) * opacity) / 255);
    }
    points[at + 3] = opacity;
  }
  const map = new DataTexture(points, columns * FINENESS, rows * FINENESS, RGBAFormat);
  map.minFilter = map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}
