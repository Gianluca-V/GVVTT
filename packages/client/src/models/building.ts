import { type Kit, mix, PAINT, shade, type Spot } from "./kit";
import { boards, flagstones, log, masonry, nails, tuft } from "./parts";

type Models = Record<string, (kit: Kit) => void>;

/** How much a floor rises, which is where things that stand on it rest. */
const FLOOR = 0.02;
/** Walls are low, so nobody gets lost behind them. */
const WALL = 1.1;
const THICK = 0.16;

/** The usual color of a material, unless the token was painted with another one. */
const painted = (kit: Kit, usual: string, color: string) => (kit.tint.toLowerCase() === usual ? color : mix(color, kit.tint, 0.6));

function floor(kit: Kit) {
  kit.grounded = false;
  kit.rest(FLOOR);
}

function woodFloor(kit: Kit, side: number, color: string, { gaps = 0, vary = 0.13 } = {}) {
  floor(kit);
  kit.box("plain", "#2a1c13", [side, 0.006, side], [0, 0, 0], { bevel: 0, vary: 0 });
  const rows = side * 4;
  const wide = side / rows;
  for (let row = 0; row < rows; row++) {
    let at = -side / 2;
    let long = kit.any(0.5, 1.7);
    while (at < side / 2 - 0.001) {
      const size = side / 2 - at - long < 0.4 ? side / 2 - at : long;
      // Some old planks lost their end.
      const left = kit.any() < gaps ? size - kit.any(0.12, 0.3) : size;
      kit.box("wood", color, [left - 0.008, FLOOR * kit.any(0.85, 1), wide - 0.008], [at + left / 2, 0, -side / 2 + wide * (row + 0.5)], { vary, bevel: 0.003, turn: [0, gaps ? kit.any(-0.6, 0.6) : 0, 0] });
      if (side < 3) nails(kit, [at + 0.05, at + size - 0.05].map((x) => [x, FLOOR, -side / 2 + wide * (row + 0.5)] as Spot), 0.008, PAINT.dark);
      at += size;
      long = kit.any(1.1, 1.9);
    }
  }
}

function base(kit: Kit, side: number, color: string) {
  floor(kit);
  kit.box("earth", color, [side, 0.007, side], [0, 0, 0], { bevel: 0, vary: 0 });
}

function stoneFloor(kit: Kit, side: number) {
  base(kit, side, "#5a544c");
  // Two rows of a square, then one row of long stones, so it does not look like a grid.
  const color = painted(kit, "#8d8a86", PAINT.stone);
  let z = -side / 2;
  for (let row = 0; z < side / 2 - 0.01; row++) {
    const deep = row % 3 === 2 ? 0.4 : 0.3;
    const real = side / 2 - z - deep < 0.2 ? side / 2 - z : deep;
    let x = -side / 2;
    while (x < side / 2 - 0.001) {
      const wanted = kit.any(0.32, 0.72);
      const size = side / 2 - x - wanted < 0.24 ? side / 2 - x : wanted;
      kit.box("stone", color, [size - 0.014, FLOOR * kit.any(0.8, 1), real - 0.014], [x + size / 2, 0, z + real / 2], { vary: 0.13, bevel: 0.006 });
      x += size;
    }
    z += real;
  }
}

function marbleFloor(kit: Kit, side: number) {
  base(kit, side, "#4a4642");
  flagstones(kit, PAINT.marble, side, side * 2, FLOOR, { gap: 0.006, vary: 0.05, colors: [PAINT.marble, painted(kit, "#8d8a86", "#55555e")] });
}

function dungeonFloor(kit: Kit, side: number) {
  base(kit, side, "#3f3a35");
  flagstones(kit, painted(kit, "#8d8a86", "#85837f"), side, side * 2, FLOOR, { gap: 0.02, vary: 0.2, skip: 0.06 });
  const half = side / 2 - 0.25;
  for (let index = 0; index < side * 3; index++) {
    const spot: Spot = [kit.any(-half, half), FLOOR, kit.any(-half, half)];
    if (index % 3 === 0) kit.patch("leaf", PAINT.moss, [kit.any(0.08, 0.2), kit.any(0.06, 0.15)], spot, { thick: 0.004, uneven: 0.4 });
    else if (index % 3 === 1) kit.tube("plain", "#2f2b28", [spot, [spot[0] + kit.any(0.08, 0.16), FLOOR, spot[2] + 0.1], [spot[0] + kit.any(0.1, 0.24), FLOOR, spot[2] + 0.24]], [0.008, 0.002], { sides: 4 });
    else kit.rock("stone", "#85837f", [0.08, 0.05, 0.07], spot, { detail: 0, vary: 0.2 });
  }
  kit.patch("water", "#3f5a60", [side * 0.1, side * 0.075], [side * 0.18, FLOOR, side * 0.2], { thick: 0.004, uneven: 0.35 });
}

/** Duller than the grass of a plant: it covers whole maps, and what stands on it must show. */
const TURF = "#7b8f52";

function grassFloor(kit: Kit, isFree: (x: number, z: number) => boolean) {
  const green = painted(kit, "#5f9a5b", TURF);
  for (let index = 0; index < 150; index++) {
    const [x, z] = [kit.any(-1.9, 1.9), kit.any(-1.9, 1.9)];
    if (!isFree(x, z)) continue;
    tuft(kit, [x, 0.006, z], kit.any(0.06, 0.13), 6, 0.09, shade(green, kit.any(0.85, 1.12)));
  }
  for (let index = 0; index < 16; index++) {
    const [x, z] = [kit.any(-1.85, 1.85), kit.any(-1.85, 1.85)];
    if (isFree(x, z)) kit.ball("plain", kit.oneOf(["#ffffff", "#f2d24a", "#e59ab8"]), [0.025, 0.012, 0.025], [x, 0.07, z], { sides: 6 });
  }
}

const floors: Models = {
  "floor-wood": (kit) => woodFloor(kit, 4, painted(kit, "#9a6b43", "#7d5c40")),
  "floor-wood-2": (kit) => woodFloor(kit, 2, painted(kit, "#9a6b43", "#7d5c40")),
  "floor-planks": (kit) => woodFloor(kit, 4, painted(kit, "#9a6b43", PAINT.gray), { gaps: 0.16, vary: 0.22 }),
  "floor-stone": (kit) => stoneFloor(kit, 4),
  "floor-stone-2": (kit) => stoneFloor(kit, 2),
  "floor-cobble": (kit) => {
    base(kit, 4, "#5f564a");
    const color = painted(kit, "#8d8a86", PAINT.stone);
    for (let row = 0; row < 13; row++) for (let column = 0; column < 12; column++) {
      const x = -2 + (column + (row % 2 ? 0.62 : 0.38)) * (4 / 12);
      kit.box("stone", color, [0.315, FLOOR * kit.any(0.8, 1.15), 0.29], [x, 0, -2 + (row + 0.5) * (4 / 13)], { vary: 0.2, bevel: 0.009, turn: [0, kit.any(-3, 3), 0] });
    }
  },
  "floor-marble": (kit) => marbleFloor(kit, 4),
  "floor-marble-2": (kit) => marbleFloor(kit, 2),
  "floor-dungeon": (kit) => dungeonFloor(kit, 4),
  "floor-dungeon-2": (kit) => dungeonFloor(kit, 2),
  "floor-dirt": (kit) => {
    base(kit, 4, painted(kit, "#9a6b43", PAINT.dirt));
    for (let index = 0; index < 60; index++) kit.rock("stone", PAINT.stone, [kit.any(0.03, 0.1), 0.03, kit.any(0.03, 0.08)], [kit.any(-1.9, 1.9), 0, kit.any(-1.9, 1.9)], { detail: 0, vary: 0.2 });
    for (let index = 0; index < 10; index++) kit.patch("earth", shade(PAINT.dirt, 0.86), [kit.any(0.15, 0.4), kit.any(0.1, 0.3)], [kit.any(-1.5, 1.5), 0.007, kit.any(-1.5, 1.5)], { thick: 0.002, uneven: 0.35 });
    for (let index = 0; index < 9; index++) tuft(kit, [kit.any(-1.85, 1.85), 0.006, kit.any(-1.85, 1.85)], 0.1, 6, 0.05);
  },
  "floor-grass": (kit) => {
    base(kit, 4, shade(painted(kit, "#5f9a5b", TURF), 0.86));
    grassFloor(kit, () => true);
  },
  "floor-sand": (kit) => {
    floor(kit);
    kit.sheet("earth", painted(kit, "#d9a441", PAINT.sand), [4, 4], (x, z) => 0.012 + 0.009 * Math.sin(z * 17 + Math.sin(x * 2.1) * 2.2), [0, 0, 0], { pieces: [20, 84], vary: 0 });
    for (let index = 0; index < 14; index++) kit.rock("stone", PAINT.sand, [0.07, 0.04, 0.06], [kit.any(-1.9, 1.9), 0.01, kit.any(-1.9, 1.9)], { detail: 0, vary: 0.2 });
  },
  "floor-path": (kit) => {
    const middle = (z: number) => Math.sin((z * Math.PI) / 2) * 0.14;
    base(kit, 4, shade(TURF, 0.86));
    const line = Array.from({ length: 21 }, (_, index) => -2 + index * 0.2);
    const edge = (z: number, side: number) => middle(z) + side * (Math.abs(z) > 1.99 ? 0.72 : 0.72 + kit.any(-0.07, 0.07));
    // The slab lies down, so its y goes to the back.
    kit.slab("earth", painted(kit, "#9a6b43", PAINT.dirt), [...line.map((z) => [edge(z, -1), -z] as const), ...line.toReversed().map((z) => [edge(z, 1), -z] as const)], 0.005, [0, 0.009, 0], { turn: [-90, 0, 0], bevel: 0, vary: 0 });
    for (let index = 0; index < 44; index++) {
      const z = kit.any(-1.9, 1.9);
      kit.rock("stone", PAINT.stone, [kit.any(0.04, 0.13), 0.035, kit.any(0.04, 0.1)], [middle(z) + (index % 3 ? (index % 2 ? 1 : -1) * kit.any(0.55, 0.72) : kit.any(-0.5, 0.5)), 0.008, z], { detail: 0, vary: 0.2 });
    }
    grassFloor(kit, (x, z) => Math.abs(x - middle(z)) > 0.8);
  },
  "floor-path-cross": (kit) => {
    base(kit, 4, shade(TURF, 0.86));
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
      const [x, z] = [kit.any(-1.9, 1.9), kit.any(-1.9, 1.9)];
      if (onPath(x, z, 0.7)) kit.rock("stone", PAINT.stone, [kit.any(0.04, 0.13), 0.035, kit.any(0.04, 0.1)], [x, 0.008, z], { detail: 0, vary: 0.2 });
    }
    grassFloor(kit, (x, z) => !onPath(x, z, 0.8) && Math.hypot(Math.abs(x) - 0.7, Math.abs(z) - 0.7) > 0.35);
  },
  "floor-water": (kit) => water(kit, 4),
  "floor-water-2": (kit) => water(kit, 2),
};

/** Its waves start again every two squares, so that tiles have no seams. */
function water(kit: Kit, side: number) {
  floor(kit);
  const wave = (x: number, z: number) => Math.sin(Math.PI * x + Math.sin(Math.PI * z) * 1.4) + 0.6 * Math.sin(Math.PI * (2 * z - x));
  kit.sheet("water", mix(kit.tint, "#2f6f86", 0.7), [side, side], (x, z) => 0.012 + 0.0045 * wave(x, z), [0, 0, 0], { pieces: [side * 8, side * 8], vary: 0 });
}

type Style = "stone" | "plaster" | "wood";

/** A piece of wall that starts at `y`. `x` is its middle. */
function piece(kit: Kit, style: Style, color: string, width: number, height: number, x: number, y: number, z: number) {
  if (width < 0.02 || height < 0.02) return;
  if (style === "stone") {
    masonry(kit, color, [width, height, THICK], [x, y, z], { rows: Math.max(1, Math.round(height / 0.2)), long: Math.min(0.4, Math.max(0.2, width * 0.6)) });
  } else if (style === "plaster") {
    kit.box("plain", color, [width, height, THICK * 0.7], [x, y, z], { bevel: 0.004, vary: 0.03 });
  } else {
    const rows = Math.max(1, Math.round(height / 0.157));
    const radius = height / rows / 2;
    for (let row = 0; row < rows; row++) log(kit, [x, y + radius * (row * 2 + 1), z], radius * 1.04, width - 0.004 * (row % 2), 0, { color, sides: 9 });
  }
}

const COLORS = { stone: PAINT.stone, plaster: PAINT.cream, wood: "#8f6540" } as const;

/** What goes over the top of a wall. */
function coping(kit: Kit, style: Style, color: string, width: number, z: number) {
  if (style === "stone") {
    const count = Math.max(2, Math.round(width / 0.5));
    for (let index = 0; index < count; index++) kit.box("stone", shade(color, 1.06), [width / count - 0.008, 0.06, THICK + 0.05], [-width / 2 + (width / count) * (index + 0.5), WALL - 0.06, z], { vary: 0.1, bevel: 0.012 });
  } else if (style === "plaster") {
    kit.box("wood", PAINT.walnut, [width, 0.09, THICK + 0.02], [0, WALL - 0.09, z], { bevel: 0.008 });
  }
}

/** The timbers of a wall with plaster: posts, a sill and the braces between them. */
function timbers(kit: Kit, width: number, z: number) {
  const bays = Math.max(1, Math.round(width));
  kit.box("wood", PAINT.walnut, [width, 0.09, THICK], [0, 0, z], { bevel: 0.008 });
  kit.box("wood", PAINT.walnut, [width, 0.06, THICK * 0.92], [0, 0.52, z], { bevel: 0.008 });
  for (let index = 0; index <= bays; index++) {
    const x = -width / 2 + index * (width / bays);
    kit.box("wood", PAINT.walnut, [0.09, WALL - 0.02, THICK * 0.98], [Math.min(width / 2 - 0.045, Math.max(-width / 2 + 0.045, x)), 0, z], { bevel: 0.008 });
  }
  for (let index = 0; index < bays; index++) {
    const x = -width / 2 + (index + 0.5) * (width / bays);
    const lean = index % 2 ? 60 : -60;
    kit.at([x, 0.31, z], [0, 0, lean], () => kit.box("wood", PAINT.walnut, [0.07, 0.94, THICK * 0.84], [0, -0.47, 0], { bevel: 0.006 }));
  }
}

function wall(kit: Kit, style: Style, width: number, depth: number, usual: string) {
  const z = -depth / 2;
  const color = painted(kit, usual, COLORS[style]);
  if (style === "stone") {
    piece(kit, style, color, width, WALL - 0.06, 0, 0, z);
  } else if (style === "plaster") {
    piece(kit, style, color, width, WALL - 0.02, 0, 0, z);
    timbers(kit, width, z);
  } else {
    piece(kit, style, color, width, WALL, 0, 0, z);
  }
  coping(kit, style, color, width, z);
}

const palings = (kit: Kit, color: string, count: number, each: (index: number) => { x: number; radius: number; height: number }) => {
  for (let index = 0; index < count; index++) {
    const { x, radius, height } = each(index);
    kit.rod("wood", color, [radius, radius * 0.92], height, [x, 0, -1 + kit.any(-0.02, 0.02)], { sides: 8, vary: 0.16 });
    kit.rod("wood", "#d9b27c", [radius * 0.92, 0.004], radius * 2.4, [x, height, -1], { sides: 8 });
  }
};

const walls: Models = {
  "wall-stone": (kit) => wall(kit, "stone", 2, 2, "#8d8a86"),
  "wall-stone-1": (kit) => wall(kit, "stone", 1, 1, "#8d8a86"),
  "wall-stone-4": (kit) => wall(kit, "stone", 4, 4, "#8d8a86"),
  "wall-plaster": (kit) => wall(kit, "plaster", 2, 2, "#d9c39a"),
  "wall-plaster-1": (kit) => wall(kit, "plaster", 1, 1, "#d9c39a"),
  "wall-plaster-4": (kit) => wall(kit, "plaster", 4, 4, "#d9c39a"),
  "wall-wood": (kit) => wall(kit, "wood", 2, 2, "#9a6b43"),
  "wall-wood-1": (kit) => wall(kit, "wood", 1, 1, "#9a6b43"),
  "wall-wood-4": (kit) => wall(kit, "wood", 4, 4, "#9a6b43"),
  "wall-ruined": (kit) => {
    const color = painted(kit, "#8d8a86", PAINT.stone);
    const steps = [0.62, 0.9, 0.44, 0.24, 0.36, 0.16];
    for (const [index, height] of steps.entries()) masonry(kit, color, [2 / steps.length + 0.01, height, THICK], [-1 + (index + 0.5) * (2 / steps.length), 0, -1], { rows: Math.max(1, Math.round(height / 0.19)), long: 0.3 });
    for (let index = 0; index < 24; index++) {
      const size = kit.any(0.05, 0.2);
      kit.rock("stone", color, [size * 1.2, size * 0.7, size], [kit.any(-0.4, 0.95), 0, -1 + (index % 4 ? kit.any(0.1, 0.42) : -kit.any(0.1, 0.2))], { detail: 1, vary: 0.18 });
    }
    kit.rock("leaf", PAINT.moss, [0.28, 0.07, 0.2], [-0.5, 0.87, -1], { smooth: true, detail: 1 });
    for (const [x, z] of [[-0.8, -0.86], [0.1, -0.8], [0.7, -0.84]] as const) tuft(kit, [x, 0, z], 0.17, 10, 0.08);
  },
  "wall-cave": (kit) => {
    const color = painted(kit, "#8d8a86", "#7d756c");
    for (let index = 0; index < 6; index++) {
      const x = -0.86 + index * 0.345;
      kit.rock("stone", color, [kit.any(0.46, 0.58), kit.any(0.95, 1.25), kit.any(0.4, 0.5)], [x, -0.05, -1 + kit.any(-0.03, 0.05)], { rough: 0.16, detail: 3, vary: 0.08 });
      kit.rock("stone", shade(color, 0.92), [kit.any(0.24, 0.4), kit.any(0.2, 0.46), kit.any(0.2, 0.3)], [x + 0.14, -0.03, -0.76 + kit.any(-0.03, 0.04)], { rough: 0.16, detail: 2, vary: 0.1 });
    }
    for (let index = 0; index < 8; index++) kit.rock("stone", color, [0.1, 0.07, 0.09], [kit.any(-0.95, 0.95), 0, kit.any(-0.66, -0.52)], { detail: 1 });
  },
  palisade: (kit) => {
    const color = painted(kit, "#9a6b43", "#85603f");
    palings(kit, color, 13, (index) => ({ x: -1 + (index + 0.5) * (2 / 13), radius: kit.any(0.072, 0.08), height: kit.any(1.02, 1.18) }));
    for (const y of [0.34, 0.8]) {
      kit.bar("wood", shade(color, 0.85), 0.034, 2, [0, y, -0.9]);
      for (let index = 0; index < 5; index++) kit.at([-0.85 + index * 0.425, y, -0.9], [0, 0, 90], () => kit.ring("cloth", PAINT.rope, 0.042, 0.012, [0, 0, 0], { sides: 10 }));
    }
  },
  fence: (kit) => {
    const color = painted(kit, "#9a6b43", PAINT.oak);
    for (const x of [-0.94, 0, 0.94]) {
      kit.box("wood", shade(color, 0.85), [0.1, 0.62, 0.1], [x, 0, -1]);
      kit.rod("wood", shade(color, 0.85), [0.07, 0.004], 0.06, [x, 0.62, -1], { sides: 4, turn: [0, 45, 0] });
    }
    for (const [y, lean] of [[0.2, 0.8], [0.44, -0.6]] as const) kit.at([0, y, -0.93], [0, 0, lean], () => kit.box("wood", color, [2, 0.085, 0.035], [0, 0, 0], { vary: 0.14 }));
    for (const x of [-0.9, 0.06, 0.88]) tuft(kit, [x, 0, -0.9], 0.13, 7, 0.06);
  },
  "fence-iron": (kit) => {
    const iron = painted(kit, "#7b8794", "#565c64");
    kit.box("stone", PAINT.stone, [2, 0.13, 0.2], [0, 0, -1], { bevel: 0.015 });
    for (const y of [0.24, 0.84]) kit.box("metal", iron, [2, 0.035, 0.03], [0, y, -1], { bevel: 0.004 });
    for (let index = 0; index < 13; index++) {
      const x = -1 + (index + 0.5) * (2 / 13);
      const isPost = index === 0 || index === 12;
      kit.rod("metal", iron, isPost ? 0.032 : 0.013, isPost ? 1 : 0.88, [x, 0.12, -1], { sides: 7 });
      if (isPost) kit.ball("metal", iron, 0.048, [x, 1.14, -1], { sides: 9 });
      else kit.slab("metal", iron, [[-0.03, 0], [0, 0.11], [0.03, 0], [0, -0.03]], 0.02, [x, 1, -1]);
      if (!isPost && index % 2) kit.at([x, 0.72, -1], [90, 0, 0], () => kit.ring("metal", iron, 0.05, 0.008, [0, 0, 0], { sides: 12 }));
    }
  },
  "pillar-stone": (kit) => {
    const color = painted(kit, "#8d8a86", PAINT.stone);
    for (let row = 0; row < 5; row++) kit.box("stone", color, [0.27 + (row % 2) * 0.02, 0.2, 0.27 + (row % 2) * 0.02], [-0.5, 0.05 + row * 0.205, -0.5], { vary: 0.13, bevel: 0.02 });
    kit.box("stone", shade(color, 0.92), [0.34, 0.07, 0.34], [-0.5, 0, -0.5], { bevel: 0.014 });
    kit.box("stone", shade(color, 1.05), [0.34, 0.07, 0.34], [-0.5, 1.075, -0.5], { bevel: 0.016 });
  },
  "pillar-wood": (kit) => {
    const color = painted(kit, "#9a6b43", PAINT.walnut);
    kit.box("stone", PAINT.stone, [0.27, 0.06, 0.27], [-0.5, 0, -0.5], { bevel: 0.014 });
    kit.box("wood", color, [0.19, 1.06, 0.19], [-0.5, 0.05, -0.5], { bevel: 0.014 });
    kit.box("wood", shade(color, 0.88), [0.25, 0.05, 0.25], [-0.5, 1.09, -0.5], { bevel: 0.01 });
  },
};

const GAP = 0.64;
const HIGH = 0.88;

/** A wall of one square with a hole in its middle, from `low` to `high`. */
function framed(kit: Kit, style: Style, { gap = GAP, low = 0, high = HIGH, width = 1, mark = PAINT.walnut as string } = {}) {
  const color = COLORS[style];
  const z = -width / 2;
  const jamb = (width - gap) / 2;
  const top = style === "stone" ? WALL - 0.06 : style === "plaster" ? WALL - 0.02 : WALL;
  for (const side of [-1, 1]) piece(kit, style, color, jamb, top, side * (gap / 2 + jamb / 2), 0, z);
  piece(kit, style, color, gap, top - high, 0, high, z);
  if (low > 0) piece(kit, style, color, gap, low, 0, 0, z);
  if (style === "plaster") {
    for (const side of [-1, 1]) kit.box("wood", PAINT.walnut, [0.08, WALL - 0.02, THICK * 0.98], [side * (width / 2 - 0.04), 0, z], { bevel: 0.008 });
    for (const side of [-1, 1]) kit.box("wood", PAINT.walnut, [jamb, 0.09, THICK], [side * (gap / 2 + jamb / 2), 0, z], { bevel: 0.008 });
  }
  coping(kit, style, color, width, z);
  // Over the hole, a beam tells it apart from the wall for those who look from above.
  kit.box("wood", shade(PAINT.walnut, 0.75), [gap, 0.02, THICK + 0.07], [0, WALL - 0.005, z], { bevel: 0.004, vary: 0 });
  kit.box("plain", mark, [gap - 0.07, 0.024, THICK * 0.45], [0, WALL - 0.005, z], { bevel: 0, vary: 0 });
  // The frame of the hole.
  const [frame, paint] = style === "stone" ? [0.045, PAINT.walnut] : [0.055, PAINT.walnut];
  for (const side of [-1, 1]) kit.box("wood", paint, [frame, high - low, THICK + 0.03], [side * (gap / 2 - frame / 2), low, z], { bevel: 0.006 });
  kit.box("wood", paint, [gap, frame, THICK + 0.03], [0, high - frame, z], { bevel: 0.006 });
  if (low > 0) kit.box("wood", paint, [gap + 0.06, frame, THICK + 0.07], [0, low, z], { bevel: 0.006 });
  else kit.box(style === "stone" ? "stone" : "wood", style === "stone" ? shade(PAINT.stone, 0.9) : paint, [gap - frame * 2, 0.022, THICK + 0.02], [0, 0, z], { bevel: 0.005 });
}

/** A door on its hinges at the left. At 0 degrees it is closed. */
function leaf(kit: Kit, x: number, z: number, wide: number, high: number, open: number, build: (wide: number, high: number) => void) {
  kit.at([x, 0.024, z], [0, open, 0], () => kit.at([wide / 2, 0, 0], 0, () => build(wide, high)));
}

function handle(kit: Kit, x: number, y: number, color: string = PAINT.brass) {
  for (const side of [-1, 1]) {
    kit.rod("metal", color, 0.026, 0.012, [x, y, side * 0.02], { turn: [side * 90, 0, 0], sides: 10 });
    kit.at([x, y - 0.03, side * 0.042], [90, 0, 0], () => kit.ring("metal", color, 0.03, 0.007, [0, 0, 0], { sides: 14 }));
  }
}

function boardDoor(kit: Kit, color: string, bands: string | undefined) {
  return (wide: number, high: number) => {
    boards(kit, color, [wide, high, 0.045], [0, 0, 0], 4);
    for (const y of [0.13, high - 0.2]) {
      if (bands) {
        for (const side of [-1, 1]) {
          kit.box("metal", bands, [wide * 0.86, 0.055, 0.008], [-wide * 0.07, y, side * 0.026], { bevel: 0.002 });
          nails(kit, [-0.36, -0.1, 0.16].map((part) => [part * wide, y + 0.028, side * 0.032] as Spot), 0.009, PAINT.iron);
        }
      } else for (const side of [-1, 1]) kit.box("wood", shade(color, 0.78), [wide * 0.92, 0.07, 0.016], [0, y, side * 0.028]);
    }
    if (!bands) for (const side of [-1, 1]) kit.at([0, high * 0.47, side * 0.027], [0, 0, side * 42], () => kit.box("wood", shade(color, 0.78), [0.06, high * 0.72, 0.014], [0, -high * 0.36, 0]));
    handle(kit, wide * 0.36, high * 0.48);
  };
}

/** A door with panels, for a house. */
function panelDoor(kit: Kit, color: string) {
  return (wide: number, high: number) => {
    kit.box("wood", color, [wide, high, 0.04], [0, 0, 0]);
    for (const side of [-1, 1]) for (const x of [-1, 1]) for (const [y, tall] of [[0.07, 0.3], [0.44, 0.33]] as const) {
      kit.box("wood", shade(color, 0.7), [wide * 0.36, tall, 0.004], [x * wide * 0.22, y, side * 0.021], { bevel: 0 });
      kit.box("wood", shade(color, 1.12), [wide * 0.28, tall - 0.05, 0.01], [x * wide * 0.22, y + 0.025, side * 0.022], { bevel: 0.003 });
    }
    handle(kit, wide * 0.42, high * 0.48);
  };
}

const LEAF_WIDTH = GAP - 0.1;
const LEAF_HEIGHT = HIGH - 0.075;
const door = (kit: Kit, style: Style, open: boolean, build: (wide: number, high: number) => void) => {
  framed(kit, style, { mark: "#a8713f" });
  leaf(kit, -LEAF_WIDTH / 2, open ? -0.44 : -0.5, LEAF_WIDTH, LEAF_HEIGHT, open ? -98 : 0, build);
};

function window(kit: Kit, style: Style, fill: (wide: number, high: number) => void) {
  const [gap, low, high] = [0.58, 0.36, 0.86];
  framed(kit, style, { gap, low, high, mark: "#a9cfe0" });
  kit.at([0, low + 0.05, -0.5], 0, () => fill(gap - 0.1, high - low - 0.1));
}

function barred(kit: Kit, iron: string, wide: number, high: number, count: number) {
  for (const y of [0.03, high * 0.5, high - 0.07]) kit.box("metal", iron, [wide, 0.035, 0.035], [0, y, 0], { bevel: 0.005 });
  for (let index = 0; index < count; index++) kit.rod("metal", iron, 0.015, high, [-wide / 2 + (index + 0.5) * (wide / count), 0, 0], { sides: 8 });
}

const doorWood = (kit: Kit, color: string) => painted(kit, "#9a6b43", color);

const doubleDoor = (kit: Kit, open: boolean) => {
  const gap = 1.36;
  framed(kit, "stone", { gap, width: 2, high: 0.92, mark: "#a8713f" });
  const wide = (gap - 0.1) / 2 - 0.004;
  // Each leaf turns on its outer edge.
  const swing = (side: number, build: () => void) =>
    kit.at([side * (wide + 0.004), 0.024, open ? -0.93 : -1], [0, open ? side * 97 : 0, 0], () => kit.at([-side * (wide / 2), 0, 0], 0, build));
  for (const side of [-1, 1]) swing(side, () => {
    const high = 0.84;
    boards(kit, doorWood(kit, PAINT.oak), [wide, high, 0.06], [0, 0, 0], 4);
    for (const face of [-1, 1]) {
      for (const y of [0.08, 0.38, 0.68]) {
        kit.box("metal", PAINT.dark, [wide * 0.94, 0.065, 0.01], [0, y, face * 0.034], { bevel: 0.002 });
        nails(kit, [-0.36, -0.12, 0.12, 0.36].map((part) => [part * wide, y + 0.032, face * 0.042] as Spot), 0.014, PAINT.iron);
      }
      kit.at([side * -wide * 0.32, 0.5, face * 0.055], [90, 0, 0], () => kit.ring("metal", PAINT.brass, 0.055, 0.011, [0, 0, 0], { sides: 18 }));
    }
  });
};

const ironDoor = (kit: Kit, open: boolean) => {
  const iron = painted(kit, "#7b8794", "#666d75");
  door(kit, "stone", open, (wide, high) => {
    kit.box("metal", iron, [wide, high, 0.05], [0, 0, 0], { bevel: 0.008 });
    for (const side of [-1, 1]) {
      for (const y of [0.02, high / 2 - 0.03, high - 0.08]) {
        kit.box("metal", PAINT.dark, [wide, 0.06, 0.012], [0, y, side * 0.028], { bevel: 0.003 });
        nails(kit, [-0.42, -0.21, 0, 0.21, 0.42].map((part) => [part * wide, y + 0.03, side * 0.036] as Spot), 0.012, PAINT.steel);
      }
      kit.box("plain", "#120f0e", [0.2, 0.07, 0.004], [0, high * 0.72, side * 0.026], { bevel: 0 });
      for (const x of [-0.06, 0, 0.06]) kit.rod("metal", PAINT.steel, 0.007, 0.07, [x, high * 0.72, side * 0.03], { sides: 6 });
    }
    handle(kit, wide * 0.36, high * 0.36, PAINT.steel);
  });
};

const grate = (kit: Kit, open: boolean) => {
  const iron = painted(kit, "#7b8794", "#5d646c");
  framed(kit, "stone", { gap: 1.44, width: 2, high: 0.94, mark: iron });
  // Raised, only its points show under the beam.
  kit.at([0, open ? 0.72 : 0.03, -1], 0, () => {
    const [wide, high] = [1.34, open ? 0.24 : 0.86];
    for (let index = 0; index < 9; index++) {
      const x = -wide / 2 + (index + 0.5) * (wide / 9);
      kit.box("metal", iron, [0.04, high - 0.07, 0.04], [x, 0.07, 0], { bevel: 0.005 });
      kit.rod("metal", iron, [0.003, 0.027], 0.07, [x, 0, 0], { sides: 4 });
    }
    for (let index = 0; index < (open ? 1 : 5); index++) {
      const y = 0.12 + index * 0.17;
      kit.box("metal", iron, [wide, 0.035, 0.05], [0, y, 0], { bevel: 0.005 });
      for (let nail = 0; nail < 9; nail++) kit.ball("metal", PAINT.steel, 0.013, [-wide / 2 + (nail + 0.5) * (wide / 9), y + 0.017, 0.028], { sides: 5 });
    }
  });
};

const cellDoor = (kit: Kit, open: boolean) => {
  const iron = painted(kit, "#7b8794", "#5d646c");
  framed(kit, "stone", { gap: 0.8, mark: iron });
  leaf(kit, -0.355, open ? -0.44 : -0.5, 0.71, LEAF_HEIGHT, open ? -98 : 0, () => {
    barred(kit, iron, 0.71, LEAF_HEIGHT, 8);
    kit.box("metal", PAINT.dark, [0.11, 0.14, 0.06], [0.24, 0.34, 0], { bevel: 0.01 });
    kit.box("plain", "#120f0e", [0.012, 0.04, 0.004], [0.24, 0.39, 0.031], { bevel: 0 });
  });
};

const doors: Models = {
  "door-stone": (kit) => door(kit, "stone", false, boardDoor(kit, doorWood(kit, PAINT.oak), PAINT.dark)),
  "door-stone-open": (kit) => door(kit, "stone", true, boardDoor(kit, doorWood(kit, PAINT.oak), PAINT.dark)),
  "door-plaster": (kit) => door(kit, "plaster", false, panelDoor(kit, painted(kit, "#6a4a2f", "#8a5a3a"))),
  "door-plaster-open": (kit) => door(kit, "plaster", true, panelDoor(kit, painted(kit, "#6a4a2f", "#8a5a3a"))),
  "door-wood": (kit) => door(kit, "wood", false, boardDoor(kit, doorWood(kit, PAINT.pine), undefined)),
  "door-wood-open": (kit) => door(kit, "wood", true, boardDoor(kit, doorWood(kit, PAINT.pine), undefined)),
  "door-double": (kit) => doubleDoor(kit, false),
  "door-double-open": (kit) => doubleDoor(kit, true),
  "door-iron": (kit) => ironDoor(kit, false),
  "door-iron-open": (kit) => ironDoor(kit, true),
  portcullis: (kit) => grate(kit, false),
  "portcullis-open": (kit) => grate(kit, true),
  bars: (kit) => cellDoor(kit, false),
  "bars-open": (kit) => cellDoor(kit, true),
  "window-stone": (kit) => window(kit, "stone", (wide, high) => {
    // Pieces of colored glass between lead lines.
    const tint = kit.tint;
    const colors = [tint, mix(tint, "#ffffff", 0.45), "#d8a03a", mix(tint, "#7a3fb0", 0.5), "#b5443a"];
    const [columns, rows] = [4, 4];
    for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
      const isMiddle = (row === 1 || row === 2) && (column === 1 || column === 2);
      kit.box("glass", isMiddle ? "#e8b84a" : colors[(row * 2 + column * 3) % colors.length] ?? tint, [wide / columns - 0.008, high / rows - 0.008, 0.014], [-wide / 2 + (column + 0.5) * (wide / columns), (row * high) / rows + 0.004, 0], { bevel: 0 });
    }
    for (let index = 1; index < columns; index++) kit.box("metal", PAINT.dark, [0.012, high, 0.022], [-wide / 2 + (index * wide) / columns, 0, 0], { bevel: 0 });
    for (let index = 1; index < rows; index++) kit.box("metal", PAINT.dark, [wide, 0.012, 0.022], [0, (index * high) / rows - 0.006, 0], { bevel: 0 });
  }),
  "window-plaster": (kit) => {
    window(kit, "plaster", (wide, high) => {
      kit.box("glass", "#cfe6ea", [wide, high, 0.012], [0, 0, 0], { bevel: 0 });
      for (const x of [-0.25, 0, 0.25]) kit.box("wood", PAINT.walnut, [x ? 0.014 : 0.03, high, 0.03], [x * wide, 0, 0], { bevel: 0.002 });
      for (const y of [0.33, 0.66]) kit.box("wood", PAINT.walnut, [wide, 0.014, 0.028], [0, y * high, 0], { bevel: 0.002 });
    });
    // Flowers under the window.
    kit.box("wood", PAINT.oak, [0.56, 0.09, 0.1], [0, 0.27, -0.37]);
    for (let index = 0; index < 11; index++) {
      const x = -0.24 + index * 0.048;
      kit.ball("leaf", PAINT.leaf, [0.035, 0.03, 0.04], [x, 0.37, -0.37], { sides: 6 });
      kit.ball("plain", kit.oneOf(["#e0526a", "#f2c23c", "#ffffff"]), 0.021, [x, 0.4 + (index % 2) * 0.012, -0.36 + (index % 3) * 0.012], { sides: 6 });
    }
  },
  "window-wood": (kit) => {
    window(kit, "wood", (wide, high) => {
      kit.box("glass", "#cfe6ea", [wide, high, 0.012], [0, 0, 0], { bevel: 0 });
      kit.box("wood", PAINT.walnut, [0.03, high, 0.03], [0, 0, 0], { bevel: 0.003 });
      kit.box("wood", PAINT.walnut, [wide, 0.03, 0.03], [0, high / 2, 0], { bevel: 0.003 });
    });
    for (const side of [-1, 1]) kit.at([side * 0.29, 0.38, -0.4], [0, side * -14, 0], () => {
      boards(kit, doorWood(kit, "#7f9a8a"), [0.2, 0.46, 0.024], [side * 0.1, 0, 0], 3);
      for (const y of [0.07, 0.35]) kit.box("wood", shade(doorWood(kit, "#7f9a8a"), 0.8), [0.19, 0.04, 0.012], [side * 0.1, y, 0.018]);
    });
  },
  arch: (kit) => {
    const color = painted(kit, "#8d8a86", PAINT.stone);
    const z = -1;
    for (const side of [-1, 1]) {
      kit.box("stone", shade(color, 0.92), [0.36, 0.09, 0.36], [side * 0.8, 0, z], { bevel: 0.015 });
      for (let row = 0; row < 3; row++) kit.box("stone", color, [0.29, 0.2, 0.28], [side * 0.8, 0.09 + row * 0.204, z], { vary: 0.13, bevel: 0.018 });
      kit.box("stone", shade(color, 1.05), [0.36, 0.06, 0.34], [side * 0.8, 0.7, z], { bevel: 0.014 });
    }
    const stones = 11;
    for (let index = 0; index < stones; index++) {
      const angle = (Math.PI * (index + 0.5)) / stones;
      const isKey = index === (stones - 1) / 2;
      kit.at([Math.cos(angle) * 0.68, 0.76 + Math.sin(angle) * 0.62, z], [0, 0, (angle * 180) / Math.PI - 90], () => kit.box("stone", isKey ? shade(color, 1.1) : color, [0.215, isKey ? 0.3 : 0.24, isKey ? 0.32 : 0.27], [0, 0, 0], { vary: 0.13, bevel: 0.018 }));
    }
  },
};

export const BUILDING: Models = { ...floors, ...walls, ...doors };
