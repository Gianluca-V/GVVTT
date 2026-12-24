import { type Grid, type LightLevel, sidesOf, squareAt } from "@gvvtt/rules";
import type { SceneVision } from "@gvvtt/server";
import type { SeenToken } from "../table/model";
import { shiftRows } from "./places";

/** Points per side of a square. The page smooths what is between them. */
export const FINENESS = 4;
/** The color of a flame, for the lights that have none of their own. */
/** Of the marks where the GM puts a light. */
export const LAMP_COLOR = "#e8a93a";
export const FLAME = "#ffa64d";
const FEET_PER_SQUARE = 5;
/** How much a dim square is lit, out of 1. */
const DIM = 0.55;
/** How much the night covers where no lamp reaches. */
const NIGHT = { bright: 0, dim: 0.28, dark: 0.52 } as const;
const NIGHT_COLOR = [9, 11, 24] as const;
/** How much a lamp colors what is right under it, by the light of the scene. */
/** How dark magical darkness is, out of 1. */
const PITCH = 0.86;
const TINT = { bright: 0.2, dim: 0.32, dark: 0.4 } as const;

export interface Glow {
  /** Middle, in squares. */
  x: number;
  y: number;
  /** Half of what gives off the light, in squares. */
  body: number;
  /** In squares, from the edge of the body. */
  bright: number;
  dim: number;
  color: readonly [number, number, number];
  /** Degrees of its beam, and where it points clockwise from the south. */
  angle?: number;
  facing?: number;
  /** Magical darkness instead of light. */
  isDark?: boolean;
}

export function glowsOf(tokens: readonly SeenToken[]): Glow[] {
  return tokens.flatMap(({ glow, position, size, model, area, rotation }) => {
    if (!glow || glow.bright + glow.dim === 0) return [];
    const { columns, rows } = sidesOf({ size, model, area });
    const body = Math.min(columns, rows) / 2;
    return [
      {
        x: position.x + columns / 2,
        y: position.y + rows / 2,
        body,
        bright: glow.bright / FEET_PER_SQUARE,
        dim: glow.dim / FEET_PER_SQUARE,
        color: colorOf(glow.color ?? FLAME),
        ...(glow.angle ? { angle: glow.angle, facing: rotation ?? 0 } : {}),
        ...(glow.darkness ? { isDark: true } : {}),
      },
    ];
  });
}

export function colorOf(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}

/**
 * The light of a scene as a picture to lay over it: the night where no lamp reaches, and the color
 * of each lamp around it. It has `FINENESS` points per side of a square, as red, green, blue and
 * opacity. Nothing when the scene looks the same without it.
 */
export function lightingOf(
  { columns, rows, grid }: { columns: number; rows: number; grid?: Grid | undefined },
  glows: readonly Glow[],
  vision?: Pick<SceneVision, "light" | "lit">,
): Uint8ClampedArray<ArrayBuffer> | undefined {
  const ambient: LightLevel = vision?.light ?? "bright";
  if (!glows.length && ambient === "bright") return undefined;
  const [width, height] = [columns * FINENESS, rows * FINENESS];
  // In plain daylight the table does not work out where the lamps reach: they hardly matter.
  const reached = ambient === "bright" ? undefined : shiftRows(reachOf(vision?.lit ?? [], columns, rows), width, FINENESS, grid);
  const tint = new Float32Array(width * height * 3);
  const strength = new Float32Array(width * height);
  const pitch = new Float32Array(width * height);

  for (const { x, y, body, bright, dim, color, angle = 360, facing = 0, isDark } of glows) {
    // By day, a lamp only shows close to it. Otherwise it fades out at the corners of the square
    // that it lights by the rules, so that the square itself is not seen.
    const reach = isDark
      ? body + bright + dim
      : ambient === "bright"
        ? body + (bright + dim) / 2
        : (body + bright + dim) * 1.4;
    const turn = (facing * Math.PI) / 180;
    const half = (angle * Math.PI) / 360;
    const [left, right] = [x - reach, x + reach].map((at) => clamp(Math.round(at * FINENESS), width));
    const [top, bottom] = [y - reach, y + reach].map((at) => clamp(Math.round(at * FINENESS), height));
    for (let row = top ?? 0; row < (bottom ?? 0); row++) {
      for (let column = left ?? 0; column < (right ?? 0); column++) {
        const at = row * width + column;
        const [across, down] = [(column + 0.5) / FINENESS - x, (row + 0.5) / FINENESS - y];
        const away = Math.hypot(across, down);
        const far = away / reach;
        if (far >= 1) continue;
        if (isDark) {
          pitch[at] = Math.max(pitch[at] ?? 0, Math.min(1, (1 - far) * 4));
          continue;
        }
        let beam = 1;
        if (angle < 360 && away > body) {
          const ahead = (down * Math.cos(turn) - across * Math.sin(turn)) / away;
          // It fades out in the last degrees of its sides.
          beam = clamp((half - Math.acos(Math.max(-1, Math.min(1, ahead)))) / 0.12 + 0.5, 1);
          if (beam === 0) continue;
        }
        const force = beam * (1 - far * far) ** 2 * Math.min(1, (reached?.[at] ?? 1) / DIM);
        strength[at] = (strength[at] ?? 0) + force;
        for (let part = 0; part < 3; part++) {
          tint[at * 3 + part] = (tint[at * 3 + part] ?? 0) + (color[part] ?? 0) * force;
        }
      }
    }
  }

  const picture = new Uint8ClampedArray(width * height * 4);
  const flame = colorOf(FLAME);
  for (let at = 0; at < strength.length; at++) {
    const force = strength[at] ?? 0;
    const level = reached?.[at] ?? 0;
    // Light whose lamp nobody can see still has to look like light.
    const isKnown = force > 0;
    const black = pitch[at] ?? 0;
    const shine = Math.min(1, isKnown ? force : level * 0.3) * TINT[ambient] * (1 - black);
    const lit = isKnown ? Math.min(1, force * 1.8) : level;
    const night = Math.max(NIGHT[ambient] * (1 - lit), PITCH * black) * (1 - shine);
    const opacity = shine + night;
    if (opacity === 0) continue;
    for (let part = 0; part < 3; part++) {
      const color = force > 0 ? (tint[at * 3 + part] ?? 0) / force : (flame[part] ?? 0);
      picture[at * 4 + part] = (color * shine + (NIGHT_COLOR[part] ?? 0) * night) / opacity;
    }
    picture[at * 4 + 3] = opacity * 255;
  }
  return picture;
}

/** How far to look before somebody would notice, and in how many directions. */
const [STEP, RAYS] = [0.25, 60];

/** The outline of what a lamp lights, in squares: it ends at the first square that has no light. */
export function litAround(
  middle: { x: number; y: number },
  reach: number,
  lit: readonly string[] | undefined,
  grid?: Grid,
): { x: number; y: number }[] {
  return Array.from({ length: RAYS }, (_, ray) => {
    const turn = (ray / RAYS) * Math.PI * 2;
    const at = (far: number) => ({
      x: middle.x + Math.cos(turn) * far,
      y: middle.y + Math.sin(turn) * far,
    });
    if (!lit?.length) return at(reach);
    let far = 0;
    while (far < reach) {
      const { x, y } = squareAt(grid, at(far + STEP));
      if (!Number(lit[y]?.[x] ?? 0)) break;
      far += STEP;
    }
    return at(Math.min(far, reach));
  });
}

const clamp = (value: number, most: number) => Math.min(most, Math.max(0, value));

/**
 * How well lit each point is, from 0 to 1. It fades between squares, but a square where no lamp
 * reaches stays dark up to its edge, so that light never leaks behind a wall.
 */
function reachOf(lit: readonly string[], columns: number, rows: number): Float32Array {
  const levels = [0, DIM, 1];
  const levelAt = (x: number, y: number) => levels[Number(lit[y]?.[x] ?? 0)] ?? 0;
  const reach = new Float32Array(columns * rows * FINENESS * FINENESS);
  if (!lit.length) return reach;
  const width = columns * FINENESS;
  for (let row = 0; row < rows * FINENESS; row++) {
    const y = (row + 0.5) / FINENESS - 0.5;
    const [top, down] = [Math.floor(y), y - Math.floor(y)];
    for (let column = 0; column < width; column++) {
      const [ownX, ownY] = [Math.floor(column / FINENESS), Math.floor(row / FINENESS)];
      const own = levelAt(ownX, ownY);
      if (own === 0) continue;
      const x = (column + 0.5) / FINENESS - 0.5;
      const [left, across] = [Math.floor(x), x - Math.floor(x)];
      const mixed =
        (levelAt(left, top) * (1 - across) + levelAt(left + 1, top) * across) * (1 - down) +
        (levelAt(left, top + 1) * (1 - across) + levelAt(left + 1, top + 1) * across) * down;
      reach[row * width + column] = mixed;
    }
  }
  return reach;
}
