import type { Sides } from "@gvvtt/rules";
import { type Kit, mix, PAINT, shade, type Spot } from "./kit";
import { flagstones, nails, tuft } from "./parts";

/** How much a floor rises, which is where things that stand on it rest. */
export const FLOOR = 0.02;
/** The longest side of a tile. A bigger floor has several, and those that are the same are drawn at once. */
const TILE = 8;
/** From so many squares, the stones and the boards of a floor have plain edges. */
const VAST = 600;
/** The width of a path, with the grass that it always has at its sides. */
const LANE = 4;

/** Builds a rectangle of floor, around 0, 0. */
type Floor = (kit: Kit, wide: number, deep: number, isFine: boolean) => void;

/** The usual color of a material, unless the token was painted with another one. */
export const painted = (kit: Kit, usual: string, color: string) =>
  kit.tint.toLowerCase() === usual ? color : mix(color, kit.tint, 0.85);

function floor(kit: Kit) {
  kit.grounded = false;
  kit.rest(FLOOR);
}

function base(kit: Kit, wide: number, deep: number, color: string) {
  floor(kit);
  kit.box("earth", color, [wide, 0.007, deep], [0, 0, 0], { bevel: 0, vary: 0 });
}

/** Somewhere on a floor, at some distance from its edges. */
const somewhere = (kit: Kit, wide: number, deep: number, margin: number): [x: number, z: number] => {
  const [x, z] = [Math.max(0, wide / 2 - margin), Math.max(0, deep / 2 - margin)];
  return [kit.any(-x, x), kit.any(-z, z)];
};
/** How many of something there are, when a square of 4 by 4 has so many. */
const many = (count: number, wide: number, deep: number) => Math.ceil((count * wide * deep) / 16);
/** What lies on a narrow floor is smaller, to stay on it. */
const slim = (wide: number, deep: number) => Math.min(1, Math.min(wide, deep) / 2);

function woodFloor(color: (kit: Kit) => string, { gaps = 0, vary = 0.13, nailed = false } = {}): Floor {
  return (kit, wide, deep, isFine) => {
    floor(kit);
    const board = color(kit);
    kit.box("plain", "#2a1c13", [wide, 0.006, deep], [0, 0, 0], { bevel: 0, vary: 0 });
    const rows = deep * 4;
    const each = deep / rows;
    for (let row = 0; row < rows; row++) {
      const z = -deep / 2 + each * (row + 0.5);
      let at = -wide / 2;
      let long = kit.any(0.5, 1.7);
      while (at < wide / 2 - 0.001) {
        const size = wide / 2 - at - long < 0.4 ? wide / 2 - at : long;
        // Some old planks lost their end.
        const left = kit.any() < gaps ? size - kit.any(0.12, 0.3) : size;
        kit.box("wood", board, [left - 0.008, FLOOR * kit.any(0.85, 1), each - 0.008], [at + left / 2, 0, z], { vary, bevel: isFine ? 0.003 : 0, turn: [0, gaps ? kit.any(-0.6, 0.6) : 0, 0] });
        if (nailed) nails(kit, [at + 0.05, at + size - 0.05].map((x) => [x, FLOOR, z] as Spot), 0.008, PAINT.dark);
        at += size;
        long = kit.any(1.1, 1.9);
      }
    }
  };
}

const stoneFloor: Floor = (kit, wide, deep, isFine) => {
  base(kit, wide, deep, "#5a544c");
  // Two rows of a square, then one row of long stones, so it does not look like a grid.
  const color = painted(kit, "#8d8a86", PAINT.stone);
  let z = -deep / 2;
  for (let row = 0; z < deep / 2 - 0.01; row++) {
    const long = row % 3 === 2 ? 0.4 : 0.3;
    const real = deep / 2 - z - long < 0.2 ? deep / 2 - z : long;
    let x = -wide / 2;
    while (x < wide / 2 - 0.001) {
      const wanted = kit.any(0.32, 0.72);
      const size = wide / 2 - x - wanted < 0.24 ? wide / 2 - x : wanted;
      kit.box("stone", color, [size - 0.014, FLOOR * kit.any(0.8, 1), real - 0.014], [x + size / 2, 0, z + real / 2], { vary: 0.13, bevel: isFine ? 0.006 : 0 });
      x += size;
    }
    z += real;
  }
};

const cobbleFloor: Floor = (kit, wide, deep, isFine) => {
  base(kit, wide, deep, "#5f564a");
  const color = painted(kit, "#8d8a86", PAINT.stone);
  const [columns, rows] = [wide * 3, Math.round(deep * 3.25)];
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const x = -wide / 2 + (column + (row % 2 ? 0.62 : 0.38)) * (wide / columns);
    kit.box("stone", color, [0.315, FLOOR * kit.any(0.8, 1.15), 0.29], [x, 0, -deep / 2 + (row + 0.5) * (deep / rows)], { vary: 0.2, bevel: isFine ? 0.009 : 0, turn: [0, kit.any(-3, 3), 0] });
  }
};

const marbleFloor: Floor = (kit, wide, deep, isFine) => {
  base(kit, wide, deep, "#4a4642");
  flagstones(kit, PAINT.marble, wide, wide * 2, FLOOR, { deep, gap: 0.006, vary: 0.05, isFine, colors: [PAINT.marble, painted(kit, "#8d8a86", "#55555e")] });
};

const dungeonFloor: Floor = (kit, wide, deep, isFine) => {
  base(kit, wide, deep, "#3f3a35");
  const color = painted(kit, "#8d8a86", "#85837f");
  flagstones(kit, color, wide, wide * 2, FLOOR, { deep, gap: 0.02, vary: 0.2, skip: 0.06, isFine });
  const small = slim(wide, deep);
  const count = wide === deep && wide <= 4 ? wide * 3 : many(12, wide, deep);
  for (let index = 0; index < count; index++) {
    const [x, z] = somewhere(kit, wide, deep, 0.25);
    const spot: Spot = [x, FLOOR, z];
    if (index % 3 === 0) kit.patch("leaf", PAINT.moss, [kit.any(0.08, 0.2) * small, kit.any(0.06, 0.15) * small], spot, { thick: 0.004, uneven: 0.4 });
    else if (index % 3 === 1) kit.tube("plain", "#2f2b28", [spot, [x + kit.any(0.08, 0.16), FLOOR, z + 0.1], [x + kit.any(0.1, 0.24), FLOOR, z + 0.24]], [0.008, 0.002], { sides: 4 });
    else kit.rock("stone", color, [0.08, 0.05, 0.07], spot, { detail: 0, vary: 0.2 });
  }
  const pool = Math.min(4, wide, deep);
  kit.patch("water", "#3f5a60", [pool * 0.1, pool * 0.075], [wide * 0.18, FLOOR, deep * 0.2], { thick: 0.004, uneven: 0.35 });
};

const dirtFloor: Floor = (kit, wide, deep) => {
  const color = painted(kit, "#9a6b43", PAINT.dirt);
  base(kit, wide, deep, color);
  const small = slim(wide, deep);
  for (let index = 0; index < many(60, wide, deep); index++) {
    const size: Spot = [kit.any(0.03, 0.1), 0.03, kit.any(0.03, 0.08)];
    const [x, z] = somewhere(kit, wide, deep, 0.1);
    kit.rock("stone", PAINT.stone, size, [x, 0, z], { detail: 0, vary: 0.2 });
  }
  for (let index = 0; index < many(10, wide, deep); index++) {
    const size = [kit.any(0.15, 0.4) * small, kit.any(0.1, 0.3) * small] as const;
    const [x, z] = somewhere(kit, wide, deep, 0.5);
    kit.patch("earth", shade(color, 0.86), size, [x, 0.007, z], { thick: 0.002, uneven: 0.35 });
  }
  for (let index = 0; index < many(9, wide, deep); index++) {
    const [x, z] = somewhere(kit, wide, deep, 0.15);
    tuft(kit, [x, 0.006, z], 0.1, 6, 0.05);
  }
};

/** Duller than the grass of a plant: it covers whole maps, and what stands on it must show. */
const TURF = "#7b8f52";
/** The one at the sides of a path, whatever the color of its earth. */
const VERGE = mix(TURF, "#9a6b43", 0.6);

function grass(kit: Kit, wide: number, deep: number, green: string, isFree: (x: number, z: number) => boolean = () => true) {
  for (let index = 0; index < many(150, wide, deep); index++) {
    const [x, z] = somewhere(kit, wide, deep, 0.1);
    if (!isFree(x, z)) continue;
    tuft(kit, [x, 0.006, z], kit.any(0.06, 0.13), 6, 0.09, shade(green, kit.any(0.85, 1.12)));
  }
  for (let index = 0; index < many(16, wide, deep); index++) {
    const [x, z] = somewhere(kit, wide, deep, 0.15);
    if (isFree(x, z)) kit.ball("plain", kit.oneOf(["#ffffff", "#f2d24a", "#e59ab8"]), [0.025, 0.012, 0.025], [x, 0.07, z], { sides: 6 });
  }
}

const grassFloor: Floor = (kit, wide, deep) => {
  const green = painted(kit, "#5f9a5b", TURF);
  base(kit, wide, deep, shade(green, 0.86));
  grass(kit, wide, deep, green);
};

const vergeFloor: Floor = (kit, wide, deep) => {
  base(kit, wide, deep, shade(TURF, 0.86));
  grass(kit, wide, deep, VERGE);
};

const sandFloor: Floor = (kit, wide, deep) => {
  floor(kit);
  const color = painted(kit, "#d9a441", PAINT.sand);
  // Its ripples start again every four squares, so that tiles have no seams.
  const ripple = (x: number, z: number) => Math.sin((z + deep / 2) * Math.PI * 5.5 + Math.sin((x + wide / 2) * (Math.PI / 2)) * 2.2);
  kit.sheet("earth", color, [wide, deep], (x, z) => 0.012 + 0.009 * ripple(x, z), [0, 0, 0], { pieces: [wide * 5, deep * 21], vary: 0 });
  for (let index = 0; index < many(14, wide, deep); index++) {
    const [x, z] = somewhere(kit, wide, deep, 0.1);
    kit.rock("stone", color, [0.07, 0.04, 0.06], [x, 0.01, z], { detail: 0, vary: 0.2 });
  }
};

/** It goes from the back to the front, and its bends start again every four squares. */
const pathFloor: Floor = (kit, wide, deep) => {
  const middle = (z: number) => Math.sin(((z + deep / 2 - 2) * Math.PI) / 2) * 0.14;
  base(kit, wide, deep, shade(TURF, 0.86));
  const steps = Math.ceil(deep / 0.2);
  const line = Array.from({ length: steps + 1 }, (_, index) => -deep / 2 + index * (deep / steps));
  const edge = (z: number, side: number) => middle(z) + side * (Math.abs(z) > deep / 2 - 0.01 ? 0.72 : 0.72 + kit.any(-0.07, 0.07));
  // The slab lies down, so its y goes to the back.
  kit.slab("earth", painted(kit, "#9a6b43", PAINT.dirt), [...line.map((z) => [edge(z, -1), -z] as const), ...line.toReversed().map((z) => [edge(z, 1), -z] as const)], 0.005, [0, 0.009, 0], { turn: [-90, 0, 0], bevel: 0, vary: 0 });
  for (let index = 0; index < many(44, LANE, deep); index++) {
    const z = kit.any(-1, 1) * (deep / 2 - 0.1);
    kit.rock("stone", PAINT.stone, [kit.any(0.04, 0.13), 0.035, kit.any(0.04, 0.1)], [middle(z) + (index % 3 ? (index % 2 ? 1 : -1) * kit.any(0.55, 0.72) : kit.any(-0.5, 0.5)), 0.008, z], { detail: 0, vary: 0.2 });
  }
  grass(kit, wide, deep, VERGE, (x, z) => Math.abs(x - middle(z)) > 0.8);
};

/** Always of 4 by 4: a bigger one goes on with paths. */
const crossFloor: Floor = (kit) => {
  base(kit, LANE, LANE, shade(TURF, 0.86));
  // Its four mouths match the ones of a straight path.
  const edge: [number, number][] = [];
  for (let arm = 0; arm < 4; arm++) {
    const turn = ([x, y]: readonly [number, number]): [number, number] => {
      const [cos, sin] = [Math.round(Math.cos((arm * Math.PI) / 2)), Math.round(Math.sin((arm * Math.PI) / 2))];
      return [x * cos - y * sin, x * sin + y * cos];
    };
    const wide = () => 0.72 + kit.any(-0.06, 0.06);
    edge.push(turn([2, -0.72]), turn([2, 0.72]), turn([1.6, wide()]), turn([1.25, wide()]), turn([0.95, 0.95]));
    edge.push(turn([wide(), 1.25]), turn([wide(), 1.6]));
  }
  kit.slab("earth", painted(kit, "#9a6b43", PAINT.dirt), edge, 0.005, [0, 0.009, 0], { turn: [-90, 0, 0], bevel: 0, vary: 0 });
  const onPath = (x: number, z: number, far: number) => Math.min(Math.abs(x), Math.abs(z)) < far;
  for (let index = 0; index < 60; index++) {
    const [x, z] = somewhere(kit, LANE, LANE, 0.1);
    if (onPath(x, z, 0.7)) kit.rock("stone", PAINT.stone, [kit.any(0.04, 0.13), 0.035, kit.any(0.04, 0.1)], [x, 0.008, z], { detail: 0, vary: 0.2 });
  }
  grass(kit, LANE, LANE, VERGE, (x, z) => !onPath(x, z, 0.8) && Math.hypot(Math.abs(x) - 0.7, Math.abs(z) - 0.7) > 0.35);
};

/** Its waves start again every two squares, so that tiles have no seams. */
const waterFloor: Floor = (kit, wide, deep) => {
  floor(kit);
  const wave = (across: number, down: number) => {
    const [x, z] = [across + wide / 2, down + deep / 2];
    return Math.sin(Math.PI * x + Math.sin(Math.PI * z) * 1.4) + 0.6 * Math.sin(Math.PI * (2 * z - x));
  };
  const color = painted(kit, "#4f7fc4", mix("#4f7fc4", "#2f6f86", 0.7));
  kit.sheet("water", color, [wide, deep], (x, z) => 0.012 + 0.0045 * wave(x, z), [0, 0, 0], { pieces: [wide * 8, deep * 8], vary: 0 });
};

const oak = (kit: Kit) => painted(kit, "#9a6b43", "#7d5c40");
/** What the outside of a path is made of. Nobody places it by itself. */
const SIDES = "floor-verge";

const BUILDERS: Readonly<Record<string, Floor>> = {
  "floor-wood": woodFloor(oak),
  "floor-wood-2": woodFloor(oak, { nailed: true }),
  "floor-planks": woodFloor((kit) => painted(kit, "#9a6b43", PAINT.gray), { gaps: 0.16, vary: 0.22 }),
  "floor-stone": stoneFloor,
  "floor-stone-2": stoneFloor,
  "floor-cobble": cobbleFloor,
  "floor-marble": marbleFloor,
  "floor-marble-2": marbleFloor,
  "floor-dungeon": dungeonFloor,
  "floor-dungeon-2": dungeonFloor,
  "floor-dirt": dirtFloor,
  "floor-grass": grassFloor,
  "floor-sand": sandFloor,
  "floor-path": pathFloor,
  "floor-path-cross": crossFloor,
  "floor-water": waterFloor,
  "floor-water-2": waterFloor,
  [SIDES]: vergeFloor,
};

/** The floors of a fixed size, as single models. */
export const FLOORS: Readonly<Record<string, (kit: Kit) => void>> = Object.fromEntries(
  Object.entries(BUILDERS)
    .filter(([id]) => id !== SIDES)
    .map(([id, build]) => {
      const side = id.endsWith("-2") ? 2 : 4;
      return [id, (kit: Kit) => build(kit, side, side, true)];
    }),
);

export const isKnownFloor = (id: string): boolean => Object.hasOwn(BUILDERS, id) && id !== SIDES;

/** A rectangle of a floor, by its middle. */
export interface Tile {
  id: string;
  wide: number;
  deep: number;
  x: number;
  z: number;
  /** Degrees clockwise. */
  turn: number;
  isFine: boolean;
}

export const buildTile = (kit: Kit, { id, wide, deep, isFine }: Omit<Tile, "x" | "z" | "turn">): void =>
  BUILDERS[id]?.(kit, wide, deep, isFine);

/** The parts of a length, from one end: whole tiles, and what is left. */
function split(length: number): { from: number; size: number }[] {
  return Array.from({ length: Math.ceil(length / TILE - 1e-6) }, (_, index) => ({
    from: index * TILE,
    size: Math.min(TILE, length - index * TILE),
  }));
}

/** These look the same after half a turn, which hides that tiles repeat. */
const MAY_TURN = /^floor-(wood|planks|stone|dungeon|dirt|grass|verge)/;

/** The tiles of a floor of any size, around 0, 0. */
export function tilesOf(id: string, { columns: wide, rows: deep }: Sides): Tile[] {
  const isFine = wide * deep <= VAST;
  const fill = (kind: string, left: number, back: number, across: number, down: number): Tile[] =>
    split(down).flatMap((row, y) =>
      split(across).map((column, x) => ({
        ...{ id: kind, wide: column.size, deep: row.size, isFine },
        x: left + column.from + column.size / 2,
        z: back + row.from + row.size / 2,
        turn: MAY_TURN.test(kind) && (x + y) % 2 ? 180 : 0,
      })),
    );
  /** A path that leaves the middle of the floor. At 0 degrees it goes to the front. */
  const lane = (from: number, length: number, turn: number): Tile[] =>
    split(length).map(({ from: next, size }) => {
      const [sin, cos] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
      const far = from + next + size / 2;
      return { id: "floor-path", wide: LANE, deep: size, isFine, x: -Math.round(sin) * far, z: Math.round(cos) * far, turn };
    });
  const [side, end] = [(wide - LANE) / 2, (deep - LANE) / 2];
  if (id === "floor-path-cross") {
    // Two paths need some grass around them.
    if (side < 0 || end < 0) return fill("floor-dirt", -wide / 2, -deep / 2, wide, deep);
    const corners = [-wide / 2, LANE / 2].flatMap((x) =>
      [-deep / 2, LANE / 2].flatMap((z) => fill(SIDES, x, z, side, end)),
    );
    const middle: Tile = { id, wide: LANE, deep: LANE, isFine, x: 0, z: 0, turn: 0 };
    return [middle, ...lane(2, end, 0), ...lane(2, side, 90), ...lane(2, end, 180), ...lane(2, side, 270), ...corners];
  }
  if (id === "floor-path") {
    if (wide < 2) return fill("floor-dirt", -wide / 2, -deep / 2, wide, deep);
    if (wide <= TILE) return fill(id, -wide / 2, -deep / 2, wide, deep);
    return [
      ...fill(id, -LANE / 2, -deep / 2, LANE, deep),
      ...fill(SIDES, -wide / 2, -deep / 2, side, deep),
      ...fill(SIDES, LANE / 2, -deep / 2, side, deep),
    ];
  }
  return fill(id, -wide / 2, -deep / 2, wide, deep);
}
