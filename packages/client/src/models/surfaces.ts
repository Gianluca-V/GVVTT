import {
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  type Material,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
} from "three";

/** What the parts of a model are made of. The color comes from each part. */
export const SURFACES = [
  "wood",
  "stone",
  "metal",
  "cloth",
  "leaf",
  "earth",
  "plain",
  "skin",
  "fur",
  "scales",
  "glass",
  "water",
  "fire",
] as const;
export type Surface = (typeof SURFACES)[number];

/** Points per side of the textures. */
const SIDE = 256;

type Field = (u: number, v: number) => number;

/** Smooth noise that repeats after so many cells, so that the texture has no seams. */
function noise(cellsU: number, cellsV: number, seed: number): Field {
  const values = Float32Array.from({ length: cellsU * cellsV }, (_, at) => {
    const wave = Math.sin((at + 1) * 127.1 + seed * 311.7) * 43758.5453;
    return wave - Math.floor(wave);
  });
  const at = (x: number, y: number) =>
    values[(((y % cellsV) + cellsV) % cellsV) * cellsU + (((x % cellsU) + cellsU) % cellsU)] ?? 0;
  const ease = (part: number) => part * part * (3 - 2 * part);
  return (u, v) => {
    const [x, y] = [u * cellsU, v * cellsV];
    const [left, top] = [Math.floor(x), Math.floor(y)];
    const [across, down] = [ease(x - left), ease(y - top)];
    const upper = at(left, top) * (1 - across) + at(left + 1, top) * across;
    const lower = at(left, top + 1) * (1 - across) + at(left + 1, top + 1) * across;
    return upper * (1 - down) + lower * down;
  };
}

/** Several sizes of noise, one over the other. */
function layers(cellsU: number, cellsV: number, count: number, seed: number): Field {
  const fields = Array.from({ length: count }, (_, step) =>
    noise(cellsU << step, cellsV << step, seed + step),
  );
  const whole = 2 - 2 ** (1 - count);
  return (u, v) => fields.reduce((sum, field, step) => sum + field(u, v) / 2 ** step, 0) / whole;
}

interface Relief {
  /** Height of each point, from 0 to 1. */
  height: Field;
  /** How dark the lowest points are, from 0 to 1. */
  contrast: number;
  /** How much the light notices the relief. */
  depth: number;
}

const wave = (turns: number) => Math.sin(turns * Math.PI * 2) * 0.5 + 0.5;

const RELIEFS: Partial<Record<Surface, () => Relief>> = {
  wood: () => {
    const [fibers, streaks, bend] = [layers(3, 48, 3, 1), noise(2, 14, 7), layers(2, 4, 2, 13)];
    const height: Field = (u, v) => {
      const rings = wave(v * 7 + bend(u, v) * 2.4);
      return fibers(u, v) * 0.55 + streaks(u, v) * 0.2 + rings * 0.25;
    };
    return { height, contrast: 0.5, depth: 1.1 };
  },
  stone: () => {
    const [coarse, fine, holes] = [layers(5, 5, 4, 21), noise(64, 64, 25), layers(9, 9, 3, 31)];
    const height: Field = (u, v) =>
      coarse(u, v) * 0.62 + fine(u, v) * 0.18 + Math.min(1, holes(u, v) * 2.1) * 0.2;
    return { height, contrast: 0.42, depth: 2 };
  },
  metal: () => {
    const [dents, scratches] = [layers(7, 7, 2, 41), noise(5, 120, 44)];
    return {
      height: (u, v) => dents(u, v) * 0.75 + scratches(u, v) * 0.25,
      contrast: 0.2,
      depth: 0.7,
    };
  },
  cloth: () => {
    const [folds, wear] = [layers(4, 4, 3, 51), noise(24, 24, 55)];
    const height: Field = (u, v) =>
      folds(u, v) * 0.7 + wear(u, v) * 0.18 + (wave(u * 60) + wave(v * 60)) * 0.06;
    return { height, contrast: 0.26, depth: 0.9 };
  },
  leaf: () => ({ height: layers(8, 8, 3, 61), contrast: 0.35, depth: 1 }),
  earth: () => {
    const [ground, grit] = [layers(6, 6, 4, 71), noise(80, 80, 75)];
    return { height: (u, v) => ground(u, v) * 0.75 + grit(u, v) * 0.25, contrast: 0.5, depth: 1.6 };
  },
  skin: () => ({ height: layers(10, 10, 3, 91), contrast: 0.14, depth: 0.45 }),
  fur: () => {
    const [hairs, locks] = [layers(26, 5, 3, 95), layers(6, 4, 2, 99)];
    return { height: (u, v) => hairs(u, v) * 0.7 + locks(u, v) * 0.3, contrast: 0.42, depth: 1.2 };
  },
  scales: () => {
    const wear = layers(5, 5, 3, 103);
    // Rows of round plates, each one half a plate aside of the last.
    const height: Field = (u, v) => {
      const row = Math.floor(v * 16);
      const across = (((u * 12 + (row % 2) * 0.5) % 1) + 1) % 1;
      const up = v * 16 - row;
      return Math.max(0, 1 - Math.hypot((across - 0.5) * 1.7, up * 0.95)) * 0.75 + wear(u, v) * 0.25;
    };
    return { height, contrast: 0.45, depth: 1.5 };
  },
  water: () => {
    const [bend, swell] = [layers(4, 4, 2, 81), layers(6, 6, 3, 85)];
    const height: Field = (u, v) => wave(bend(u, v) * 1.6) * 0.3 + swell(u, v) * 0.7;
    return { height, contrast: 0.1, depth: 0.8 };
  },
};

function textureOf(points: Uint8Array): DataTexture {
  const texture = new DataTexture(points, SIDE, SIDE, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** The shades of a surface, and which way each of its points faces. */
function paint({ height, contrast, depth }: Relief) {
  const heights = new Float32Array(SIDE * SIDE);
  let [low, high] = [1, 0];
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      const value = height(x / SIDE, y / SIDE);
      heights[y * SIDE + x] = value;
      [low, high] = [Math.min(low, value), Math.max(high, value)];
    }
  }
  const at = (x: number, y: number) => {
    const value = heights[((y + SIDE) % SIDE) * SIDE + ((x + SIDE) % SIDE)] ?? 0;
    return (value - low) / (high - low);
  };
  const [shades, slopes] = [new Uint8Array(SIDE * SIDE * 4), new Uint8Array(SIDE * SIDE * 4)];
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      const point = (y * SIDE + x) * 4;
      shades.fill(Math.round(255 * (1 - contrast * (1 - at(x, y)))), point, point + 3);
      const [slopeX, slopeY] = [
        (at(x - 1, y) - at(x + 1, y)) * depth * 2,
        (at(x, y - 1) - at(x, y + 1)) * depth * 2,
      ];
      const long = Math.hypot(slopeX, slopeY, 1);
      slopes[point] = Math.round((slopeX / long) * 127 + 128);
      slopes[point + 1] = Math.round((slopeY / long) * 127 + 128);
      slopes[point + 2] = Math.round((1 / long) * 127 + 128);
      shades[point + 3] = slopes[point + 3] = 255;
    }
  }
  const map = textureOf(shades);
  map.colorSpace = SRGBColorSpace;
  return { map, normalMap: textureOf(slopes) };
}

const painted = new Map<Surface, ReturnType<typeof paint>>();

/** Drawn once for the whole page: every view of the map shares them. */
function texturesOf(surface: Surface) {
  const known = painted.get(surface);
  if (known) return known;
  const relief = RELIEFS[surface]?.();
  if (!relief) return {};
  const made = paint(relief);
  painted.set(surface, made);
  return made;
}

const LOOKS: Record<Exclude<Surface, "fire">, { roughness: number; metalness?: number }> = {
  wood: { roughness: 0.72 },
  stone: { roughness: 0.88 },
  metal: { roughness: 0.38, metalness: 0.75 },
  cloth: { roughness: 0.95 },
  leaf: { roughness: 0.8 },
  earth: { roughness: 1 },
  plain: { roughness: 0.6 },
  skin: { roughness: 0.62 },
  fur: { roughness: 0.92 },
  scales: { roughness: 0.5 },
  glass: { roughness: 0.08 },
  water: { roughness: 0.2 },
};

/** Opacity of what somebody hidden sees through, such as a trap that only the GM knows. */
export const GHOST = 0.45;

/**
 * One material for each surface, shared by all the models of a view. `finish` lets the view add
 * what its scene needs, such as its fog.
 */
export function createMaterials(
  ghost: boolean,
  finish: (material: Material) => void = () => undefined,
): Record<Surface, Material> {
  const make = (surface: Surface): Material => {
    if (surface === "fire") return new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
    const material = new MeshStandardMaterial({
      ...LOOKS[surface],
      ...texturesOf(surface),
      vertexColors: true,
      envMapIntensity: surface === "metal" || surface === "glass" ? 1.6 : 1,
    });
    if (surface === "cloth" || surface === "leaf") material.side = DoubleSide;
    if (surface === "glass") Object.assign(material, { transparent: true, opacity: 0.42 });
    if (surface === "water") Object.assign(material, { transparent: true, opacity: 0.9 });
    return material;
  };
  return Object.fromEntries(
    SURFACES.map((surface) => {
      const material = make(surface);
      if (ghost) {
        material.transparent = true;
        material.opacity *= GHOST;
      }
      finish(material);
      return [surface, material];
    }),
  ) as Record<Surface, Material>;
}
