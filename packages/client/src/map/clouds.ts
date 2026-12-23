import type { FogStyle } from "@gvvtt/rules";

/**
 * The clouds of the fog, for the 2D and the 3D view. `cloudAt` tells how high a billow is at a
 * place of the scene, from 0 to 1, and `cloudColor` gives its color on the screen.
 */
export const CLOUDS = /* glsl */ `
  uniform vec3 fogColor;
  uniform float fogClouds;
  uniform float fogScale;
  uniform float fogGlow;
  uniform float fogMemory;
  uniform float fogTime;

  float cloudHash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float cloudNoise(vec2 p) {
    vec2 cell = floor(p);
    vec2 at = fract(p);
    at = at * at * (3.0 - 2.0 * at);
    return mix(
      mix(cloudHash(cell), cloudHash(cell + vec2(1.0, 0.0)), at.x),
      mix(cloudHash(cell + vec2(0.0, 1.0)), cloudHash(cell + vec2(1.0, 1.0)), at.x),
      at.y);
  }
  float cloudLayers(vec2 p) {
    float sum = 0.0;
    float weight = 0.5;
    for (int layer = 0; layer < 4; layer++) {
      sum += weight * cloudNoise(p);
      p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
      weight *= 0.5;
    }
    return sum / 0.9375;
  }
  float cloudAt(vec2 place) {
    vec2 p = place / fogScale * 2.0;
    vec2 drift = vec2(fogTime, fogTime * 0.6);
    // One layer pushes the other, which rolls the billows instead of sliding them.
    float push = cloudLayers(p * 0.7 - drift * 0.5 + 11.0);
    return smoothstep(0.2, 0.8, cloudLayers(p + drift + push * 1.3));
  }
  // Zero in places that are only remembered, and one where nothing was ever seen.
  float unknownPart(float cover) {
    return smoothstep(fogMemory, 1.0, cover);
  }
  vec3 cloudColor(float billow, float cover) {
    vec3 color = clamp(fogColor + (billow - 0.45) * fogClouds * 0.42, 0.0, 1.0);
    float unknown = unknownPart(cover);
    float edge = 4.0 * unknown * (1.0 - unknown);
    return mix(color, vec3(0.91, 0.392, 0.11), edge * fogGlow);
  }
`;

export interface CloudValues {
  /** Red, green and blue, from 0 to 1, as they look on the screen. */
  fogColor: [number, number, number];
  fogClouds: number;
  fogScale: number;
  fogGlow: number;
  fogMemory: number;
}

export function cloudValues({ color, clouds, scale, glow, memory }: FogStyle): CloudValues {
  const channel = (start: number) => Number.parseInt(color.slice(start, start + 2), 16) / 255;
  return {
    fogColor: [channel(1), channel(3), channel(5)],
    fogClouds: clouds / 100,
    fogScale: scale,
    fogGlow: glow / 100,
    fogMemory: Math.min(0.98, memory / 100),
  };
}

/** Milliseconds between two drawings: clouds are slow, and the battery is not infinite. */
const FRAME = 45;

/** Draws again and again while the clouds drift. Returns how to stop. */
export function drift(style: FogStyle, draw: (time: number) => void): () => void {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still || style.speed === 0 || style.clouds === 0) return () => undefined;
  let last = 0;
  let frame = requestAnimationFrame(function next(now) {
    frame = requestAnimationFrame(next);
    if (now - last < FRAME) return;
    last = now;
    draw(timeOf(style, now));
  });
  return () => cancelAnimationFrame(frame);
}

/** Kept short, because the numbers of a graphics card lose detail as they grow. */
export const timeOf = ({ speed }: FogStyle, now = performance.now()): number =>
  ((now / 1000) * (speed / 100) * 0.25) % 1000;
