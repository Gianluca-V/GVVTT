import { type Kit, mix, PAINT, shade, type Spot } from "./kit";
import { boards, book, books, bottle, bread, BREWS, candle, cask, legs, lyingCask, mug, nails, openBook, plate, planks, rope, sack, shield, spear, SPINES, sword, axe, wheel, wine } from "./parts";

type Models = Record<string, (kit: Kit) => void>;

const TABLE = 0.48;

function trestle(kit: Kit, width: number, depth: number, color: string = PAINT.oak) {
  planks(kit, color, [width, 0.055, depth], [0, TABLE - 0.055, 0]);
  const dark = shade(color, 0.72);
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.2);
    kit.box("wood", dark, [0.08, 0.05, depth * 0.9], [x, TABLE - 0.1, 0]);
    kit.box("wood", dark, [0.07, TABLE - 0.12, 0.13], [x, 0.03, 0]);
    kit.box("wood", dark, [0.09, 0.055, depth * 0.72], [x, 0, 0]);
  }
  kit.box("wood", dark, [width - 0.44, 0.06, 0.05], [0, 0.16, 0]);
  kit.rest(TABLE);
}

/** Scratches and rings of old mugs. */
function wear(kit: Kit, width: number, depth: number, count: number) {
  for (let index = 0; index < count; index++) {
    kit.ring("wood", shade(PAINT.walnut, 0.8), 0.045, 0.0035, [kit.any(-width, width) / 2.4, TABLE + 0.001, kit.any(-depth, depth) / 2.6], { sides: 14 });
  }
}

const tables: Models = {
  table: (kit) => {
    trestle(kit, 1.72, 0.98);
    wear(kit, 1.7, 0.9, 5);
  },
  "table-round": (kit) => {
    const radius = 0.72;
    kit.rod("wood", PAINT.oak, radius, 0.055, [0, TABLE - 0.055, 0], { sides: 32 });
    // The boards that make the round top.
    for (const x of [-0.45, -0.22, 0, 0.23, 0.46]) {
      const long = Math.sqrt(radius * radius - x * x) * 2;
      kit.box("wood", shade(PAINT.oak, 0.45), [0.007, 0.002, long - 0.02], [x, TABLE, 0], { bevel: 0 });
    }
    kit.rod("metal", PAINT.dark, radius + 0.008, 0.035, [0, TABLE - 0.046, 0], { sides: 32, open: true });
    kit.turned("wood", PAINT.walnut, [[0.2, 0], [0.16, 0.05], [0.075, 0.1], [0.1, 0.22], [0.065, 0.34], [0.2, 0.43]], [0, 0, 0]);
    kit.around(4, 0.24, () => kit.box("wood", PAINT.walnut, [0.09, 0.06, 0.3], [0, 0, 0]), 45);
    wear(kit, 0.9, 0.9, 6);
    kit.rest(TABLE);
  },
  "table-small": (kit) => {
    planks(kit, PAINT.oak, [0.78, 0.045, 0.72], [0, 0.435, 0], 4);
    kit.box("wood", PAINT.walnut, [0.66, 0.06, 0.6], [0, 0.375, 0]);
    legs(kit, PAINT.walnut, 0.6, 0.54, 0.4, 0.07);
    wear(kit, 0.6, 0.6, 2);
    kit.rest(TABLE);
  },
  "table-long": (kit) => {
    trestle(kit, 3.7, 1.02, PAINT.walnut);
    kit.box("wood", shade(PAINT.walnut, 0.72), [0.08, 0.4, 0.13], [0, 0.03, 0]);
    kit.box("wood", shade(PAINT.walnut, 0.72), [0.09, 0.055, 0.74], [0, 0, 0]);
    kit.box("cloth", PAINT.red, [3.74, 0.006, 0.34], [0, TABLE, 0], { bevel: 0 });
    for (const side of [-1, 1]) kit.box("cloth", PAINT.red, [0.006, 0.2, 0.34], [side * 1.872, TABLE - 0.194, 0], { bevel: 0 });
    for (const x of [-1.2, 0, 1.2]) {
      kit.rod("metal", PAINT.brass, [0.06, 0.02], 0.03, [x, TABLE + 0.006, 0]);
      candle(kit, [x, TABLE + 0.03, 0], 0.13, { lit: false });
    }
  },
  "table-served": (kit) => {
    trestle(kit, 1.72, 0.98);
    const foods = ["meat", "stew", "bread", "meat", "none", "stew"] as const;
    for (const [index, food] of foods.entries()) {
      const [x, z] = [-0.55 + (index % 3) * 0.55, index < 3 ? -0.3 : 0.3];
      plate(kit, [x, TABLE, z], food);
      mug(kit, [x + 0.17, TABLE, z + (index < 3 ? 0.08 : -0.08)], kit.any(0, 360));
      kit.box("metal", PAINT.steel, [0.012, 0.004, 0.13], [x - 0.13, TABLE, z], { bevel: 0, turn: [0, kit.any(-9, 9), 0] });
    }
    bread(kit, [0.02, TABLE, 0], 25, 1.1);
    candle(kit, [-0.28, TABLE, 0.02], 0.1, { lit: false });
    kit.turned("plain", "#7f5a3c", [[0, 0], [0.07, 0], [0.09, 0.06], [0.05, 0.15], [0.06, 0.19], [0.045, 0.19], [0.036, 0.15]], [0.3, TABLE, 0]);
  },
  "table-cloth": (kit) => {
    const [width, depth] = [1.6, 1];
    kit.box("wood", PAINT.oak, [width - 0.06, 0.05, depth - 0.06], [0, TABLE - 0.055, 0]);
    legs(kit, PAINT.walnut, width - 0.2, depth - 0.2, TABLE - 0.06, 0.07);
    const [halfX, halfZ] = [width / 2, depth / 2];
    kit.box("cloth", kit.tint, [width, 0.012, depth], [0, TABLE - 0.006, 0], { bevel: 0.005 });
    for (const [turn, long, far] of [[0, width, halfZ], [180, width, halfZ], [90, depth, halfX], [270, depth, halfX]] as const) {
      kit.at([0, 0, 0], turn, () => drape(kit, kit.tint, long + 0.03, TABLE - 0.05, [0, 0.05, far + 0.012], Math.round(long * 5), 0.028));
    }
    for (const z of [-1, 1]) kit.box("cloth", mix(kit.tint, "#ffffff", 0.75), [width + 0.06, 0.007, 0.05], [0, TABLE + 0.002, z * (halfZ - 0.09)], { bevel: 0 });
    for (const x of [-1, 1]) kit.box("cloth", mix(kit.tint, "#ffffff", 0.75), [0.05, 0.007, depth - 0.12], [x * (halfX - 0.09), TABLE + 0.002, 0], { bevel: 0 });
    kit.rest(TABLE + 0.01);
  },
  "table-fallen": (kit) => {
    kit.at([0, 0.5, 0.05], [78, 0, 0], () => {
      planks(kit, PAINT.oak, [1.72, 0.055, 0.98], [0, 0, 0]);
      for (const x of [-0.62, 0.62]) {
        kit.box("wood", PAINT.walnut, [0.08, 0.05, 0.86], [x, -0.05, 0]);
        kit.box("wood", PAINT.walnut, [0.07, 0.34, 0.13], [x, -0.38, 0]);
        kit.box("wood", PAINT.walnut, [0.09, 0.055, 0.66], [x, -0.43, 0]);
      }
    });
    mug(kit, [0.5, 0.05, 0.62], 40);
    plate(kit, [-0.4, 0, 0.6]);
    kit.at([0.05, 0.05, 0.75], [0, 0, 90], () => mug(kit, [0, 0, 0]));
  },
  "table-broken": (kit) => {
    for (const side of [-1, 1]) {
      kit.at([side * 0.45, 0, 0], [0, side * 6, side * -24], () => {
        planks(kit, PAINT.oak, [0.84, 0.055, 0.96], [0, 0.17, 0], 5, 0.09);
        kit.box("wood", PAINT.walnut, [0.08, 0.2, 0.7], [side * 0.26, -0.03, 0]);
      });
    }
    for (let index = 0; index < 11; index++) {
      kit.box("wood", kit.oneOf([PAINT.oak, PAINT.walnut]), [kit.any(0.08, 0.3), 0.02, 0.035], [kit.any(-0.7, 0.7), 0, kit.any(-0.75, 0.75)], { turn: [0, kit.any(0, 180), 0] });
    }
  },
  desk: (kit) => {
    kit.box("wood", PAINT.walnut, [1.6, 0.05, 0.82], [0, TABLE - 0.05, -0.2]);
    kit.box("cloth", "#3f5a3f", [1.36, 0.004, 0.6], [0, TABLE, -0.19], { bevel: 0 });
    for (const side of [-1, 1]) {
      kit.box("wood", shade(PAINT.walnut, 0.88), [0.42, TABLE - 0.05, 0.72], [side * 0.55, 0, -0.2]);
      for (const y of [0.05, 0.18, 0.31]) {
        kit.box("wood", PAINT.walnut, [0.36, 0.11, 0.02], [side * 0.55, y, 0.165]);
        kit.ball("metal", PAINT.brass, 0.018, [side * 0.55, y + 0.055, 0.185], { sides: 8 });
      }
    }
    kit.box("wood", shade(PAINT.walnut, 0.8), [0.7, 0.34, 0.03], [0, 0.08, -0.52]);
    for (const [x, z, turn] of [[-0.12, -0.12, 8], [0.08, -0.2, -12], [0.02, -0.02, 3]] as const) {
      kit.box("plain", PAINT.paper, [0.2, 0.003, 0.27], [x, TABLE + 0.005, z], { bevel: 0, turn: [0, turn, 0] });
    }
    book(kit, [-0.52, TABLE, -0.36], 14, SPINES[0]);
    book(kit, [-0.5, TABLE + 0.04, -0.36], -9, SPINES[1]);
    kit.turned("glass", "#30364a", [[0, 0], [0.04, 0], [0.045, 0.04], [0.02, 0.06], [0.025, 0.07]], [0.32, TABLE, -0.36]);
    kit.tube("plain", "#f7f0e0", [[0.32, TABLE + 0.04, -0.36], [0.35, TABLE + 0.18, -0.38], [0.42, TABLE + 0.3, -0.42]], [0.004, 0.02], { sides: 4 });
    candle(kit, [0.58, TABLE, -0.34], 0.12, { lit: false });
    kit.rest(TABLE);
  },
  "table-war": (kit) => {
    trestle(kit, 1.76, 1.24, PAINT.walnut);
    const y = TABLE + 0.002;
    kit.sheet("plain", PAINT.paper, [1.5, 1], (x, z) => 0.012 * Math.max(0, Math.abs(x) - 0.62) * 8 + 0.002 * Math.sin(z * 9), [0, y, 0], { pieces: [20, 6] });
    kit.patch("plain", "#8fb0a8", [0.26, 0.2], [0.42, y + 0.004, 0.24], { thick: 0.004 });
    kit.patch("plain", "#a9b27a", [0.32, 0.22], [-0.36, y + 0.004, -0.16], { thick: 0.004 });
    kit.tube("plain", "#7f9fa8", [[-0.7, y + 0.006, 0.4], [-0.3, y + 0.006, 0.22], [0.05, y + 0.006, 0.3], [0.3, y + 0.006, 0.24]], 0.009, { sides: 5 });
    kit.tube("plain", "#9a4636", [[-0.5, y + 0.008, -0.3], [-0.1, y + 0.008, 0], [0.2, y + 0.008, -0.2], [0.55, y + 0.008, -0.3]], 0.005, { sides: 4 });
    for (let index = 0; index < 6; index++) kit.rod("plain", "#8a7a5a", [0.045, 0.003], 0.06, [-0.52 + index * 0.075, y, -0.28 + (index % 2) * 0.07], { sides: 5 });
    for (const [x, z, color] of [[-0.1, 0.02, PAINT.red], [0.04, 0.08, PAINT.red], [0.22, -0.18, PAINT.blue], [0.34, -0.12, PAINT.blue], [0.5, -0.3, PAINT.blue]] as const) {
      kit.turned("plain", color, [[0, 0], [0.03, 0], [0.018, 0.02], [0.014, 0.055], [0.022, 0.07], [0.012, 0.09], [0, 0.095]], [x, y, z], { sides: 10 });
    }
    for (const [x, z] of [[-0.68, -0.44], [0.68, 0.44]] as const) candle(kit, [x, TABLE, z], 0.1, { lit: false });
    sword(kit, [0.72, TABLE + 0.02, -0.4], [90, 120, 0], 0.5);
    kit.rest(TABLE);
  },
  "table-alchemy": (kit) => {
    trestle(kit, 1.72, 0.92, PAINT.gray);
    const y = TABLE;
    for (const [x, z, color] of [[-0.3, 0.2, "#5d8a4a"], [0.35, 0.28, "#8a3f6a"], [0.6, -0.1, "#4a6f9a"]] as const) kit.patch("plain", color, [0.09, 0.07], [x, y, z], { thick: 0.003, uneven: 0.35 });
    // The still: a round flask over a burner, and its neck down to another one.
    kit.ring("metal", PAINT.dark, 0.09, 0.01, [-0.3, y + 0.13, -0.12]);
    kit.at([-0.3, y, -0.12], 0, () => kit.around(3, 0.09, () => kit.rod("metal", PAINT.dark, 0.008, 0.13, [0, 0, 0], { sides: 6 })));
    candle(kit, [-0.3, y, -0.12], 0.05, { lit: true });
    kit.ball("glass", "#bfe8c8", 0.12, [-0.3, y + 0.25, -0.12]);
    kit.ball("plain", "#59b84f", [0.1, 0.06, 0.1], [-0.3, y + 0.21, -0.12]);
    kit.tube("glass", "#dff2ea", [[-0.3, y + 0.35, -0.12], [-0.27, y + 0.47, -0.12], [-0.08, y + 0.42, -0.1], [0.06, y + 0.2, -0.08]], [0.03, 0.014], { sides: 8, steps: 18 });
    bottle(kit, [0.06, y, -0.08], ["#59b84f", "flask"], 1.1);
    for (const [index, brew] of BREWS.slice(0, 5).entries()) bottle(kit, [0.26 + (index % 3) * 0.17, y, -0.26 + Math.floor(index / 3) * 0.18], brew, kit.any(0.9, 1.15));
    openBook(kit, [0.42, y, 0.24], 12, PAINT.violet, 0.8);
    kit.turned("stone", PAINT.stone, [[0, 0], [0.05, 0], [0.085, 0.09], [0.07, 0.09], [0.03, 0.03], [0, 0.025]], [-0.66, y, 0.16]);
    kit.rod("stone", PAINT.marble, [0.012, 0.02], 0.16, [-0.67, y + 0.03, 0.16], { turn: [0, 0, 28] });
    kit.ball("plain", PAINT.bone, [0.06, 0.065, 0.075], [-0.66, y + 0.06, -0.2]);
    kit.rest(TABLE);
  },
  workbench: (kit) => {
    planks(kit, PAINT.pine, [1.8, 0.075, 0.7], [0, TABLE - 0.075, -0.42], 4);
    for (const x of [-0.78, 0.78]) for (const z of [-0.7, -0.14]) kit.box("wood", PAINT.oak, [0.1, TABLE - 0.07, 0.1], [x, 0, z]);
    planks(kit, PAINT.oak, [1.6, 0.03, 0.5], [0, 0.14, -0.42], 3);
    boards(kit, PAINT.oak, [1.76, 0.52, 0.03], [0, TABLE, -0.8], 8);
    // Tools on the board.
    kit.at([-0.6, 0.62, -0.77], 0, () => {
      kit.rod("wood", PAINT.walnut, 0.014, 0.28, [0, 0, 0]);
      kit.box("metal", PAINT.dark, [0.15, 0.06, 0.05], [0, 0.26, 0]);
    });
    kit.slab("metal", PAINT.steel, [[0, 0], [0.42, 0.03], [0.42, 0.06], [0, 0.13]], 0.008, [-0.4, 0.78, -0.77]);
    kit.box("wood", PAINT.walnut, [0.1, 0.13, 0.03], [-0.44, 0.78, -0.77]);
    for (const [index, x] of [0.2, 0.3, 0.4].entries()) {
      kit.rod("wood", PAINT.pine, 0.016, 0.1, [x, 0.8, -0.77]);
      kit.box("metal", PAINT.steel, [0.02 + index * 0.008, 0.16, 0.008], [x, 0.64, -0.77], { bevel: 0 });
    }
    kit.ring("metal", PAINT.iron, 0.09, 0.012, [0.64, 0.8, -0.77], { turn: [90, 0, 0] });
    // The vise, a board being worked and its shavings.
    kit.box("metal", PAINT.dark, [0.2, 0.12, 0.08], [0.6, TABLE - 0.05, -0.04]);
    kit.bar("metal", PAINT.iron, 0.012, 0.2, [0.6, TABLE - 0.02, 0.05]);
    kit.box("wood", PAINT.pine, [0.75, 0.035, 0.2], [-0.16, TABLE, -0.36], { turn: [0, 4, 0] });
    kit.box("wood", PAINT.walnut, [0.22, 0.07, 0.07], [0.02, TABLE + 0.035, -0.36], { turn: [0, 4, 0] });
    for (let index = 0; index < 12; index++) kit.ring("wood", "#e6c48e", 0.022, 0.005, [kit.any(-0.8, 0.6), index % 3 ? 0.01 : TABLE + 0.01, index % 3 ? kit.any(0, 0.3) : kit.any(-0.6, -0.2)], { arc: 270, sides: 9, turn: [kit.any(-20, 20), kit.any(0, 360), 0] });
    kit.rest(TABLE);
  },
  "table-stone": (kit) => {
    kit.box("stone", PAINT.stone, [1.7, 0.12, 0.98], [0, TABLE - 0.12, 0], { bevel: 0.03 });
    for (const x of [-0.55, 0.55]) kit.box("stone", shade(PAINT.stone, 0.85), [0.3, TABLE - 0.12, 0.74], [x, 0, 0], { bevel: 0.03 });
    kit.box("stone", shade(PAINT.stone, 0.6), [1.5, 0.003, 0.02], [0, TABLE, 0.4], { bevel: 0 });
    kit.box("stone", shade(PAINT.stone, 0.6), [1.5, 0.003, 0.02], [0, TABLE, -0.4], { bevel: 0 });
    kit.rest(TABLE);
  },
  counter: (kit) => {
    bar(kit, 2);
    mug(kit, [-0.6, BAR, 0.03], 50);
    mug(kit, [0.34, BAR, -0.05], 200);
    kit.box("cloth", PAINT.linen, [0.26, 0.012, 0.18], [0.02, BAR, 0.02], { turn: [0, 24, 0] });
  },
  "counter-corner": (kit) => {
    kit.at([-0.105, 0, 0], 0, () => bar(kit, 0.79));
    kit.at([0, 0, -0.105], 270, () => bar(kit, 0.79));
    kit.box("wood", shade(PAINT.walnut, 1.12), [0.585, 0.062, 0.585], [0, BAR - 0.056, 0], { bevel: 0.015 });
  },
};

const BAR = 0.62;
/** Boards below and a polished top that goes a little beyond them. */
function bar(kit: Kit, width: number) {
  boards(kit, PAINT.oak, [width, BAR - 0.08, 0.05], [0, 0.03, 0.16], Math.round(width * 6));
  boards(kit, shade(PAINT.oak, 0.85), [width, BAR - 0.08, 0.04], [0, 0.03, -0.18], Math.round(width * 4));
  kit.box("wood", PAINT.walnut, [width, 0.07, 0.42], [0, 0, 0], { bevel: 0.01 });
  kit.box("wood", PAINT.walnut, [width, 0.05, 0.4], [0, BAR - 0.1, 0], { bevel: 0.01 });
  kit.box("wood", shade(PAINT.walnut, 1.12), [width, 0.055, 0.58], [0, BAR - 0.055, 0], { bevel: 0.015 });
  kit.bar("metal", PAINT.brass, 0.016, width, [0, 0.13, 0.27]);
  kit.rest(BAR);
}

const SEAT = 0.29;
function chairFrame(kit: Kit, color: string) {
  const dark = shade(color, 0.8);
  for (const x of [-0.15, 0.15]) {
    kit.box("wood", dark, [0.045, SEAT, 0.045], [x, 0, 0.14]);
    kit.box("wood", dark, [0.045, 0.72, 0.045], [x, 0, -0.16], { turn: [-5, 0, 0] });
    kit.box("wood", dark, [0.025, 0.03, 0.28], [x, 0.12, 0]);
  }
  kit.box("wood", dark, [0.28, 0.03, 0.025], [0, 0.15, 0.14]);
}

function chair(kit: Kit) {
  chairFrame(kit, PAINT.oak);
  planks(kit, PAINT.oak, [0.38, 0.035, 0.36], [0, SEAT - 0.01, 0], 3, 0);
  for (const y of [0.42, 0.53, 0.64]) kit.box("wood", PAINT.oak, [0.32, 0.06, 0.022], [0, y, -0.2 - (y - 0.4) * 0.09]);
}

const seats: Models = {
  chair,
  "chair-noble": (kit) => {
    chairFrame(kit, PAINT.walnut);
    kit.box("wood", PAINT.walnut, [0.4, 0.05, 0.38], [0, SEAT - 0.03, 0]);
    kit.box("cloth", kit.tint, [0.34, 0.05, 0.32], [0, SEAT + 0.015, 0.01], { bevel: 0.022 });
    kit.box("wood", PAINT.walnut, [0.38, 0.56, 0.04], [0, SEAT + 0.04, -0.2], { turn: [-5, 0, 0] });
    kit.box("cloth", kit.tint, [0.28, 0.42, 0.045], [0, SEAT + 0.1, -0.185], { turn: [-5, 0, 0], bevel: 0.018 });
    for (const x of [-0.17, 0.17]) kit.ball("metal", PAINT.brass, 0.03, [x, 0.9, -0.255], { sides: 8 });
    nails(kit, [-0.13, 0, 0.13].flatMap((x) => [[x, 0.4, -0.166], [x, 0.79, -0.2]] as Spot[]), 0.01, PAINT.brass);
  },
  stool: (kit) => {
    kit.rod("wood", PAINT.oak, [0.17, 0.18], 0.045, [0, SEAT - 0.02, 0], { sides: 18 });
    kit.around(3, 0.12, () => kit.rod("wood", PAINT.walnut, [0.022, 0.028], SEAT, [0, 0, 0], { turn: [-9, 0, 0], sides: 8 }));
    kit.ring("wood", PAINT.walnut, 0.11, 0.012, [0, 0.11, 0]);
  },
  bench: (kit) => {
    planks(kit, PAINT.oak, [1.7, 0.05, 0.36], [0, SEAT - 0.03, 0], 2);
    for (const x of [-0.62, 0.62]) {
      kit.box("wood", PAINT.walnut, [0.06, SEAT - 0.03, 0.3], [x, 0, 0]);
      kit.box("wood", PAINT.walnut, [0.09, 0.04, 0.36], [x, 0, 0]);
    }
    kit.box("wood", PAINT.walnut, [1.2, 0.06, 0.04], [0, 0.13, 0]);
  },
  pew: (kit) => {
    planks(kit, PAINT.walnut, [1.8, 0.045, 0.42], [0, SEAT - 0.02, 0.06], 2);
    kit.at([0, SEAT + 0.02, -0.16], [-8, 0, 0], () => boards(kit, PAINT.walnut, [1.8, 0.44, 0.035], [0, 0, 0], 9));
    kit.box("wood", shade(PAINT.walnut, 0.85), [1.86, 0.05, 0.08], [0, 0.75, -0.23]);
    for (const x of [-0.9, 0.9]) {
      kit.slab("wood", shade(PAINT.walnut, 0.85), [[-0.26, 0], [0.28, 0], [0.26, 0.36], [0.06, 0.5], [-0.1, 0.8], [-0.22, 0.8]], 0.05, [x, 0, 0], { turn: [0, -90, 0] });
    }
    kit.box("wood", shade(PAINT.walnut, 0.8), [1.7, 0.18, 0.03], [0, 0.04, -0.1]);
  },
  armchair: (kit) => {
    const cloth = kit.tint;
    kit.box("cloth", shade(cloth, 0.85), [0.72, 0.2, 0.62], [0, 0.07, 0], { bevel: 0.03 });
    kit.box("cloth", mix(cloth, "#ffffff", 0.08), [0.46, 0.1, 0.5], [0, 0.25, 0.05], { bevel: 0.045 });
    kit.box("cloth", cloth, [0.68, 0.62, 0.17], [0, 0.17, -0.26], { turn: [-9, 0, 0], bevel: 0.06 });
    for (const x of [-0.31, 0.31]) {
      kit.box("cloth", cloth, [0.14, 0.34, 0.6], [x, 0.1, 0.02], { bevel: 0.05 });
      kit.bar("cloth", cloth, 0.075, 0.6, [x, 0.44, 0.02], 90);
      kit.ball("wood", PAINT.walnut, 0.035, [x, 0.44, 0.325], { sides: 8 });
      for (const z of [-0.22, 0.24]) kit.rod("wood", PAINT.walnut, [0.02, 0.035], 0.08, [x, 0, z]);
    }
    nails(kit, [-0.16, 0, 0.16].flatMap((x) => [0.52, 0.66].map((y) => [x + (y > 0.6 ? 0.08 : 0), y, -0.215 - (y - 0.5) * 0.16] as Spot)), 0.012, PAINT.brass);
  },
  throne: (kit) => {
    kit.box("stone", PAINT.stone, [0.94, 0.09, 0.9], [0, 0, 0], { bevel: 0.02 });
    kit.box("stone", PAINT.slate, [0.72, 0.26, 0.56], [0, 0.09, -0.06], { bevel: 0.02 });
    kit.box("cloth", kit.tint, [0.5, 0.07, 0.48], [0, 0.34, -0.02], { bevel: 0.03 });
    kit.slab("stone", PAINT.slate, [[-0.36, 0], [0.36, 0], [0.36, 0.86], [0.2, 1.02], [0, 1.2], [-0.2, 1.02], [-0.36, 0.86]], 0.12, [0, 0.09, -0.34]);
    kit.slab("cloth", kit.tint, [[-0.24, 0], [0.24, 0], [0.24, 0.5], [0, 0.72], [-0.24, 0.5]], 0.03, [0, 0.4, -0.27]);
    for (const x of [-1, 1]) {
      kit.box("stone", PAINT.slate, [0.13, 0.24, 0.52], [x * 0.33, 0.35, -0.04], { bevel: 0.02 });
      kit.ball("metal", PAINT.gold, 0.07, [x * 0.33, 0.62, 0.2]);
      kit.rod("metal", PAINT.gold, [0.05, 0.002], 0.26, [x * 0.33, 0.98, -0.34]);
      kit.box("metal", PAINT.gold, [0.03, 0.78, 0.02], [x * 0.3, 0.2, -0.275], { bevel: 0 });
    }
    kit.ball("metal", PAINT.gold, [0.09, 0.09, 0.04], [0, 1.1, -0.27]);
    kit.ball("plain", "#c8342f", 0.045, [0, 1.1, -0.235]);
  },
  "throne-bone": (kit) => {
    for (let index = 0; index < 12; index++) skull(kit, [kit.any(-0.38, 0.38), kit.any(0.05, 0.2), index % 2 ? 0.3 : kit.any(-0.35, 0.28)], kit.any(-40, 40), 0.9);
    kit.box("stone", PAINT.obsidian, [0.8, 0.22, 0.6], [0, 0, -0.06]);
    kit.box("cloth", "#3a2430", [0.5, 0.06, 0.46], [0, 0.26, -0.02], { bevel: 0.025 });
    kit.box("plain", shade(PAINT.bone, 0.9), [0.56, 0.05, 0.5], [0, 0.22, -0.03]);
    for (const [index, x] of [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].entries()) {
      const high = 1.15 - Math.abs(3 - index) * 0.12;
      kit.tube("plain", PAINT.bone, [[x, 0.2, -0.28], [x * 1.15, high * 0.6, -0.34], [x * 1.5, high, -0.26]], [0.035, 0.012], { sides: 7 });
    }
    skull(kit, [0, 0.98, -0.24], 0, 1.35);
    for (const x of [-0.32, 0.32]) {
      kit.tube("plain", PAINT.bone, [[x, 0.2, -0.22], [x * 1.1, 0.46, -0.1], [x, 0.46, 0.24]], [0.035, 0.03]);
      skull(kit, [x, 0.42, 0.26], 0, 0.8);
    }
  },
  "chair-broken": (kit) => {
    kit.at([0, 0.03, 0], [0, 25, 68], () => {
      chairFrame(kit, PAINT.oak);
      planks(kit, PAINT.oak, [0.38, 0.035, 0.36], [0, SEAT - 0.01, 0], 3, 0);
      kit.box("wood", PAINT.oak, [0.32, 0.06, 0.022], [0, 0.53, -0.21]);
    });
    for (let index = 0; index < 5; index++) kit.box("wood", PAINT.oak, [kit.any(0.1, 0.22), 0.022, 0.03], [kit.any(-0.35, 0.35), 0, kit.any(-0.3, 0.4)], { turn: [0, kit.any(0, 180), 0] });
  },
};

export function skull(kit: Kit, [x, y, z]: Spot, turn: number, size = 1, color: string = PAINT.bone) {
  kit.at([x, y, z], turn, () => {
    kit.ball("plain", color, [0.075, 0.075, 0.09], [0, 0.095, -0.01], { sides: 12 });
    kit.box("plain", shade(color, 0.95), [0.085, 0.055, 0.07], [0, 0.015, 0.04], { bevel: 0.015 });
    for (const side of [-1, 1]) kit.ball("plain", "#2a1d18", [0.021, 0.022, 0.014], [side * 0.032, 0.088, 0.072], { sides: 7 });
    kit.ball("plain", "#2a1d18", [0.009, 0.014, 0.008], [0, 0.06, 0.077], { sides: 5 });
    for (const tooth of [-0.024, -0.008, 0.008, 0.024]) kit.box("plain", "#f6eeda", [0.012, 0.018, 0.006], [tooth, 0.016, 0.075], { bevel: 0 });
  }, size);
}

/** Pillow and blankets over a mattress of that size, with its head at the back. */
function bedding(kit: Kit, [width, depth]: readonly [number, number], y: number, pillows: number, blanket: string) {
  kit.box("cloth", PAINT.linen, [width, 0.12, depth], [0, y, 0], { bevel: 0.03 });
  for (let index = 0; index < pillows; index++) {
    const each = width / pillows;
    kit.box("cloth", "#f4ecdc", [each * 0.8, 0.08, 0.26], [-width / 2 + each * (index + 0.5), y + 0.11, -depth / 2 + 0.2], { bevel: 0.038, turn: [6, kit.any(-6, 6), 0] });
  }
  const long = depth * 0.62;
  kit.sheet("cloth", blanket, [width + 0.16, long], (x, z) => {
    const over = Math.max(0, Math.abs(x) - width / 2);
    return y + 0.135 - over * 1.6 + Math.sin(x * 9 + z * 5) * 0.007 + Math.sin(z * 13) * 0.005;
  }, [0, 0, depth / 2 - long / 2 + 0.02], { pieces: [22, 14] });
  kit.box("cloth", mix(blanket, "#ffffff", 0.6), [width + 0.02, 0.022, 0.13], [0, y + 0.13, depth / 2 - long + 0.06], { bevel: 0.009 });
}

function bedFrame(kit: Kit, width: number, depth: number, color: string, head = 0.62, foot = 0.38) {
  for (const x of [-1, 1]) {
    kit.box("wood", color, [0.07, head, 0.07], [(x * width) / 2, 0, -depth / 2]);
    kit.box("wood", color, [0.07, foot, 0.07], [(x * width) / 2, 0, depth / 2]);
    kit.box("wood", shade(color, 0.9), [0.045, 0.12, depth], [(x * width) / 2, 0.14, 0]);
    kit.ball("wood", color, 0.045, [(x * width) / 2, head + 0.02, -depth / 2], { sides: 8 });
  }
  boards(kit, color, [width - 0.06, head - 0.2, 0.035], [0, 0.14, -depth / 2], Math.max(4, Math.round(width * 7)));
  boards(kit, color, [width - 0.06, foot - 0.17, 0.035], [0, 0.12, depth / 2], Math.max(4, Math.round(width * 7)));
  kit.box("wood", shade(color, 0.85), [width, 0.05, 0.055], [0, head - 0.08, -depth / 2]);
}

const beds: Models = {
  bed: (kit) => {
    bedFrame(kit, 0.86, 1.62, PAINT.oak);
    bedding(kit, [0.78, 1.54], 0.18, 1, kit.tint);
  },
  "bed-double": (kit) => {
    bedFrame(kit, 1.5, 1.66, PAINT.walnut, 0.7);
    bedding(kit, [1.42, 1.58], 0.18, 2, kit.tint);
    kit.box("cloth", mix(kit.tint, PAINT.gold, 0.5), [1.6, 0.02, 0.3], [0, 0.32, 0.5], { bevel: 0.008 });
  },
  "bed-canopy": (kit) => {
    bedFrame(kit, 1.5, 1.66, PAINT.walnut, 0.8, 0.4);
    bedding(kit, [1.42, 1.58], 0.2, 2, kit.tint);
    for (const x of [-0.75, 0.75]) {
      for (const z of [-0.83, 0.83]) {
        kit.turned("wood", PAINT.walnut, [[0.035, 0], [0.035, 0.4], [0.05, 0.45], [0.028, 0.52], [0.024, 1.3], [0.04, 1.34]], [x, 0, z], { sides: 10 });
        kit.ball("metal", PAINT.brass, 0.045, [x, 1.44, z], { sides: 8 });
        // Curtains gathered at each post.
        kit.tube("cloth", kit.tint, [[x * 0.86, 1.34, z], [x * 0.97, 0.85, z * 0.99], [x * 1.0, 0.55, z], [x * 0.97, 0.08, z * 0.97]], [0.1, 0.09], { sides: 9, steps: 14 });
        kit.ring("metal", PAINT.brass, 0.085, 0.012, [x, 0.62, z]);
      }
      kit.box("wood", PAINT.walnut, [0.05, 0.05, 1.66], [x, 1.33, 0]);
    }
    for (const z of [-0.83, 0.83]) kit.box("wood", PAINT.walnut, [1.5, 0.05, 0.05], [0, 1.33, z]);
    // Only a strip of the roof, so that whoever sleeps there can be seen from above.
    kit.sheet("cloth", kit.tint, [1.5, 0.5], (_x, z) => 1.39 - Math.abs(z) * 0.1, [0, 0, -0.6], { pieces: [6, 6] });
    kit.box("cloth", mix(kit.tint, PAINT.gold, 0.5), [1.52, 0.1, 0.02], [0, 1.27, -0.35], { bevel: 0 });
  },
  bunk: (kit) => {
    for (const x of [-0.42, 0.42]) for (const z of [-0.8, 0.8]) kit.box("wood", PAINT.pine, [0.075, 1.16, 0.075], [x, 0, z]);
    for (const y of [0.12, 0.72]) {
      for (const x of [-0.42, 0.42]) kit.box("wood", PAINT.pine, [0.04, 0.12, 1.6], [x, y, 0]);
      for (const z of [-0.8, 0.8]) kit.box("wood", PAINT.pine, [0.84, 0.12, 0.04], [0, y, z]);
      bedding(kit, [0.78, 1.52], y + 0.05, 1, y < 0.5 ? kit.tint : mix(kit.tint, PAINT.red, 0.55));
    }
    kit.at([0.5, 0, 0.45], 0, () => {
      for (const z of [-0.14, 0.14]) kit.box("wood", PAINT.oak, [0.035, 0.98, 0.035], [0, 0, z]);
      for (const y of [0.18, 0.38, 0.58, 0.78]) kit.bar("wood", PAINT.oak, 0.014, 0.28, [0, y, 0], 90);
    });
  },
  cot: (kit) => {
    for (const x of [-0.36, 0.36]) kit.bar("wood", PAINT.oak, 0.028, 1.66, [x, 0.28, 0], 90);
    for (const z of [-0.62, 0, 0.62]) for (const turn of [38, -38]) kit.at([0, 0.14, z], [0, 0, turn], () => kit.box("wood", PAINT.oak, [0.78, 0.035, 0.03], [0, -0.017, turn > 0 ? 0.018 : -0.018]));
    kit.sheet("cloth", kit.tint, [0.72, 1.6], (x) => 0.29 - Math.cos((x / 0.36) * (Math.PI / 2)) * 0.05, [0, 0, 0], { pieces: [10, 4] });
    kit.box("cloth", "#efe6d2", [0.44, 0.09, 0.24], [0, 0.25, -0.6], { bevel: 0.04 });
    kit.box("cloth", "#7d6a55", [0.5, 0.07, 0.3], [0, 0.25, 0.52], { bevel: 0.03 });
  },
  bedroll: (kit) => {
    kit.box("cloth", shade(kit.tint, 0.75), [0.74, 0.04, 1.6], [0, 0, 0], { bevel: 0.018 });
    kit.box("cloth", kit.tint, [0.7, 0.06, 1.12], [0.02, 0.035, 0.22], { bevel: 0.028 });
    kit.box("cloth", PAINT.linen, [0.68, 0.035, 0.14], [0.01, 0.075, -0.3], { bevel: 0.015 });
    kit.bar("cloth", "#efe6d2", 0.075, 0.46, [0, 0.11, -0.62], 0);
    backpack(kit, [0.6, 0, -0.55], -20, "#7a5a3a");
    kit.at([-0.58, 0.05, 0.5], [90, 0, 0], () => kit.rod("metal", PAINT.steel, 0.05, 0.03, [0, 0, 0]));
  },
  "straw-bed": (kit) => {
    kit.rock("earth", PAINT.straw, [0.98, 0.2, 1.74], [0, 0, 0], { smooth: true, rough: 0.12 });
    straws(kit, 90, [0.48, 0.84], 0.05, 0.13);
    kit.sheet("cloth", kit.tint, [0.8, 1.1], (x, z) => 0.235 + Math.sin(x * 8 + z * 6) * 0.015 - (Math.abs(x) / 0.4) ** 4 * 0.09, [0.02, 0, 0.12], { pieces: [14, 14] });
  },
  hammock: (kit) => {
    for (const z of [-0.9, 0.9]) {
      kit.rod("wood", PAINT.oak, [0.06, 0.05], 0.95, [0, 0, z]);
      kit.rock("stone", PAINT.stone, [0.3, 0.12, 0.3], [0, 0, z]);
      rope(kit, [[0, 0.82, z], [0, 0.66, z * 0.78]], 0.012);
      for (const x of [-0.18, 0, 0.18]) rope(kit, [[0, 0.67, z * 0.79], [x, 0.56, z * 0.68]], 0.007);
    }
    kit.sheet("cloth", kit.tint, [0.56, 1.24], (x, z) => 0.3 + (z / 0.62) ** 2 * 0.27 + (x / 0.28) ** 2 * 0.12, [0, 0, 0], { pieces: [12, 16] });
    for (const z of [-0.3, 0, 0.3]) kit.sheet("cloth", mix(kit.tint, "#ffffff", 0.6), [0.55, 0.06], (x) => 0.306 + (z / 0.62) ** 2 * 0.27 + (x / 0.28) ** 2 * 0.12, [0, 0, z], { pieces: [12, 1] });
  },
  crib: (kit) => {
    for (const x of [-0.26, 0.26]) {
      kit.box("wood", PAINT.pine, [0.03, 0.04, 0.68], [x, 0.44, 0]);
      kit.box("wood", PAINT.pine, [0.03, 0.04, 0.68], [x, 0.18, 0]);
      for (let index = 0; index < 8; index++) kit.rod("wood", PAINT.pine, 0.012, 0.26, [x, 0.2, -0.28 + index * 0.08], { sides: 6 });
    }
    for (const z of [-0.34, 0.34]) {
      kit.slab("wood", PAINT.oak, [[-0.28, 0], [0.28, 0], [0.29, 0.34], [0.12, z < 0 ? 0.5 : 0.4], [-0.12, z < 0 ? 0.5 : 0.4], [-0.29, 0.34]], 0.035, [0, 0.12, z]);
      kit.tube("wood", PAINT.walnut, [[-0.38, 0.12, z], [-0.2, 0.045, z], [0, 0.025, z], [0.2, 0.045, z], [0.38, 0.12, z]], 0.025, { sides: 6 });
    }
    kit.box("cloth", "#f4ecdc", [0.46, 0.1, 0.62], [0, 0.2, 0], { bevel: 0.03 });
    kit.box("cloth", kit.tint, [0.47, 0.05, 0.38], [0, 0.29, 0.1], { bevel: 0.022 });
    kit.box("cloth", "#ffffff", [0.24, 0.05, 0.14], [0, 0.29, -0.2], { bevel: 0.022 });
  },
};

/** Loose straw over something. */
export function straws(kit: Kit, count: number, [wide, deep]: readonly [number, number], y: number, high = 0.1) {
  for (let index = 0; index < count; index++) {
    const [x, z] = [kit.any(-1, 1), kit.any(-1, 1)];
    const up = Math.sqrt(Math.max(0, 1 - Math.max(x * x, z * z)));
    kit.bar("plain", kit.oneOf([PAINT.straw, "#c9a247", "#ecd086"]), 0.005, kit.any(0.1, 0.26), [x * wide, y + up * high * kit.any(0.8, 1.15), z * deep], kit.any(0, 180), { sides: 3, vary: 0.15 });
  }
}

export function backpack(kit: Kit, spot: Spot, turn: number, color: string) {
  kit.at(spot, turn, () => {
    kit.box("cloth", color, [0.32, 0.34, 0.2], [0, 0, 0], { bevel: 0.05 });
    kit.box("cloth", shade(color, 0.8), [0.34, 0.14, 0.22], [0, 0.22, 0.008], { bevel: 0.045 });
    kit.box("cloth", shade(color, 0.9), [0.22, 0.15, 0.07], [0, 0.04, 0.11], { bevel: 0.025 });
    for (const x of [-0.09, 0.09]) {
      kit.box("plain", PAINT.leather, [0.028, 0.2, 0.012], [x, 0.14, 0.122], { bevel: 0 });
      kit.box("metal", PAINT.brass, [0.036, 0.03, 0.016], [x, 0.16, 0.124], { bevel: 0.004 });
    }
    kit.bar("cloth", PAINT.linen, 0.062, 0.4, [0, 0.41, 0], 0);
    for (const x of [-0.12, 0.12]) kit.at([x, 0.41, 0], [0, 0, 90], () => kit.ring("plain", PAINT.leather, 0.064, 0.008, [0, 0, 0], { sides: 12 }));
  });
}

const HIGH = 1.15;
/** A case with its back to the wall: `inside` fills each shelf. */
function shelving(
  kit: Kit,
  width: number,
  levels: number,
  inside: (y: number, room: number, level: number) => void,
  { height = HIGH, depth = 0.3, half = 1, color = PAINT.walnut as string } = {},
) {
  const z = -half + depth / 2 + 0.1;
  kit.at([0, 0, z], 0, () => {
    boards(kit, shade(color, 0.7), [width - 0.04, height - 0.04, 0.02], [0, 0.02, -depth / 2 + 0.01]);
    for (const x of [-1, 1]) kit.box("wood", color, [0.045, height, depth], [(x * width) / 2, 0, 0]);
    kit.box("wood", color, [width + 0.1, 0.05, depth + 0.05], [0, height - 0.02, 0]);
    kit.box("wood", shade(color, 0.85), [width, 0.07, depth - 0.02], [0, 0, 0]);
    const room = (height - 0.09) / levels;
    for (let level = 0; level < levels; level++) {
      const y = 0.07 + level * room;
      if (level > 0) kit.box("wood", color, [width - 0.03, 0.025, depth - 0.02], [0, y - 0.025, 0]);
      inside(y, room - 0.03, level);
    }
  });
}

const shelves: Models = {
  bookshelf: (kit) => {
    shelving(kit, 1.8, 4, (y, room) => {
      for (const x of [-0.45, 0.45]) books(kit, 0.84, room, [x, y, 0.02]);
      kit.box("wood", PAINT.walnut, [0.03, room + 0.02, 0.27], [0, y, 0]);
    });
    book(kit, [-0.4, HIGH + 0.03, -0.75], 20, SPINES[2]);
    book(kit, [0.5, HIGH + 0.03, -0.76], -8, SPINES[4]);
    book(kit, [0.5, HIGH + 0.07, -0.76], 12, SPINES[0]);
  },
  "bookshelf-narrow": (kit) => shelving(kit, 0.82, 5, (y, room) => books(kit, 0.74, room, [0, y, 0.02]), { half: 0.5, height: 1.25 }),
  "bookshelf-empty": (kit) => {
    shelving(kit, 1.8, 4, (y, _room, level) => {
      if (level === 1) book(kit, [0.4, y, 0], 30, SPINES[3]);
      if (level === 2) kit.sheet("cloth", "#d8d8d8", [0.18, 0.18], (x, z) => y + 0.2 - (x + z) * 0.6, [-0.76, 0, 0.02], { pieces: [2, 2] });
    });
  },
  "bookshelf-fallen": (kit) => {
    kit.at([0, 0, -0.7], [90, 0, 0], () => kit.at([0, 0, 0.59], 0, () => shelving(kit, 1.7, 4, (y, room) => books(kit, 1.4, room, [0, y, 0.0], 0.17, 0.5))));
    for (let index = 0; index < 13; index++) {
      const spot: Spot = [kit.any(-0.8, 0.8), index % 4 ? 0 : 0.03, kit.any(0.56, 0.82)];
      if (index % 5 === 0) openBook(kit, spot, kit.any(0, 360), kit.oneOf(SPINES), 0.7);
      else book(kit, spot, kit.any(0, 360), kit.oneOf(SPINES));
    }
  },
  "shelf-potions": (kit) =>
    shelving(kit, 1.8, 4, (y, _room, level) => {
      for (let index = 0; index < 9; index++) if (kit.any() > 0.12) bottle(kit, [-0.76 + index * 0.19, y, kit.any(-0.03, 0.05)], BREWS[(index * 3 + level * 2) % BREWS.length], kit.any(0.72, 0.95));
    }, { color: PAINT.oak }),
  "shelf-goods": (kit) =>
    shelving(kit, 1.8, 3, (y, _room, level) => {
      if (level === 0) {
        crate(kit, [-0.6, y, 0], 0.26, 4);
        sack(kit, [-0.18, y, 0], 0.62);
        sack(kit, [0.12, y, 0.02], 0.58, "#cdb48a");
        cask(kit, [0.6, y, 0], 0.12, 0.27);
      } else if (level === 1) {
        for (let index = 0; index < 4; index++) kit.bar("cloth", [PAINT.red, PAINT.blue, PAINT.green, PAINT.cream][index] ?? PAINT.red, 0.055, 0.28, [-0.66 + (index % 3) * 0.13 + (index === 3 ? 0.065 : 0), y + (index === 3 ? 0.15 : 0.055), 0], 90);
        for (const x of [0.02, 0.24]) kit.turned("plain", "#b5714a", [[0, 0], [0.06, 0], [0.09, 0.08], [0.05, 0.17], [0.065, 0.2], [0.05, 0.2]], [x, y, 0]);
        for (const up of [0.02, 0.055]) kit.ring("cloth", PAINT.rope, 0.09, 0.02, [0.58, y + up, 0]);
      } else {
        for (const x of [-0.68, -0.52, -0.36]) candle(kit, [x, y, 0.02], 0.16, { lit: false, radius: 0.03 });
        kit.turned("metal", PAINT.copper, [[0, 0], [0.09, 0], [0.11, 0.05], [0.1, 0.14], [0.09, 0.14]], [0, y, 0]);
        book(kit, [0.3, y, 0], 10, SPINES[1]);
        kit.box("wood", PAINT.pine, [0.26, 0.15, 0.2], [0.62, y, 0]);
      }
    }, { color: PAINT.oak }),
  "shelf-bottles": (kit) =>
    shelving(kit, 1.8, 4, (y, _room, level) => {
      if (level === 0) for (const x of [-0.6, -0.3, 0.3, 0.6]) lyingCask(kit, [x, y, 0.02], 0.115, 0.22);
      else for (let index = 0; index < 15; index++) if (kit.any() > 0.15) wine(kit, [-0.8 + index * 0.115, y, kit.any(-0.02, 0.05)], kit.oneOf(["#3f6a3a", "#5a3a22", "#7a2f2a", "#30506a", "#8a6a2a"]));
    }),
  wardrobe: (kit) => {
    const [z, front] = [-0.66, -0.44];
    kit.box("wood", PAINT.walnut, [1.24, 1.2, 0.44], [0, 0.06, z]);
    kit.box("wood", shade(PAINT.walnut, 0.8), [1.34, 0.08, 0.52], [0, 0, z]);
    kit.box("wood", shade(PAINT.walnut, 0.8), [1.36, 0.09, 0.54], [0, 1.23, z]);
    kit.slab("wood", PAINT.walnut, [[-0.62, 0], [0.62, 0], [0.4, 0.09], [0, 0.17], [-0.4, 0.09]], 0.06, [0, 1.31, front]);
    for (const side of [-1, 1]) {
      kit.box("wood", shade(PAINT.walnut, 1.15), [0.56, 1.08, 0.03], [side * 0.295, 0.12, front + 0.01]);
      for (const y of [0.18, 0.68]) kit.box("wood", shade(PAINT.walnut, 0.75), [0.4, 0.44, 0.02], [side * 0.295, y, front + 0.024], { bevel: 0.01 });
      kit.ball("metal", PAINT.brass, 0.024, [side * 0.05, 0.62, front + 0.045], { sides: 8 });
    }
  },
  dresser: (kit) => {
    const z = -0.66;
    kit.box("wood", PAINT.oak, [1.3, 0.54, 0.44], [0, 0.06, z]);
    kit.box("wood", PAINT.walnut, [1.38, 0.045, 0.5], [0, 0.6, z]);
    for (const x of [-0.6, 0.6]) for (const deep of [-0.16, 0.16]) kit.rod("wood", PAINT.walnut, [0.025, 0.04], 0.07, [x, 0, z + deep]);
    for (const y of [0.09, 0.26, 0.43]) {
      kit.box("wood", shade(PAINT.oak, 1.1), [1.2, 0.145, 0.025], [0, y, z + 0.225]);
      for (const x of [-0.35, 0.35]) kit.ring("metal", PAINT.brass, 0.035, 0.008, [x, y + 0.07, z + 0.245], { turn: [90, 0, 0], sides: 12 });
    }
    kit.at([0, 0.64, z - 0.12], [-7, 0, 0], () => {
      kit.box("wood", PAINT.walnut, [0.62, 0.6, 0.035], [0, 0, 0]);
      kit.box("metal", "#cfe0e6", [0.5, 0.48, 0.012], [0, 0.06, 0.02], { bevel: 0, vary: 0 });
    });
    candle(kit, [-0.5, 0.645, z], 0.12, { lit: false });
    kit.box("wood", PAINT.ebony, [0.2, 0.1, 0.14], [0.48, 0.645, z + 0.04]);
    kit.box("metal", PAINT.brass, [0.04, 0.04, 0.01], [0.48, 0.68, z + 0.115], { bevel: 0 });
  },
  "weapon-rack": (kit) => {
    const z = -0.74;
    for (const x of [-0.86, 0.86]) kit.box("wood", PAINT.walnut, [0.08, 1.02, 0.08], [x, 0, z]);
    for (const x of [-0.86, 0.86]) kit.box("wood", PAINT.walnut, [0.1, 0.06, 0.42], [x, 0, z + 0.08]);
    for (const y of [0.34, 0.86]) kit.box("wood", PAINT.oak, [1.72, 0.07, 0.06], [0, y, z]);
    kit.box("wood", PAINT.oak, [1.72, 0.05, 0.24], [0, 0.05, z + 0.1]);
    spear(kit, [-0.7, 0.1, z + 0.12], [-7, 0, 0]);
    spear(kit, [-0.52, 0.1, z + 0.12], [-7, 0, 0]);
    axe(kit, [-0.32, 0.1, z + 0.12], [-7, 0, 0], 1.15);
    axe(kit, [-0.04, 0.1, z + 0.12], [-7, 0, 0], 1.05);
    for (const x of [0.24, 0.44]) kit.at([x, 0.92, z + 0.06], [-5, 0, 180], () => sword(kit, [0, 0, 0], [0, 0, 0], 1.1));
    shield(kit, [0.66, 0.46, z + 0.12], [0, 0, 0], PAINT.blue, 0.17);
  },
  "armor-stand": (kit) => {
    kit.rod("wood", PAINT.walnut, [0.24, 0.2], 0.05, [0, 0, 0], { sides: 18 });
    kit.rod("wood", PAINT.walnut, 0.032, 0.7, [0, 0.05, 0]);
    kit.turned("metal", PAINT.steel, [[0.12, 0], [0.19, 0.02], [0.17, 0.13], [0.21, 0.28], [0.2, 0.38], [0.09, 0.44], [0, 0.45]], [0, 0.5, 0], { sides: 16 });
    kit.box("metal", PAINT.brass, [0.018, 0.4, 0.02], [0, 0.52, 0.195], { bevel: 0.004 });
    for (const side of [-1, 1]) {
      for (const [index, y] of [0.93, 0.87, 0.81].entries()) kit.ball("metal", PAINT.steel, [0.105 - index * 0.01, 0.06, 0.11], [side * (0.24 + index * 0.022), y, 0], { sides: 12 });
      kit.rod("metal", PAINT.iron, [0.045, 0.055], 0.3, [side * 0.29, 0.5, 0]);
      kit.box("metal", PAINT.steel, [0.09, 0.1, 0.1], [side * 0.29, 0.42, 0.01], { bevel: 0.025 });
      kit.box("metal", PAINT.iron, [0.15, 0.2, 0.035], [side * 0.1, 0.34, 0.12], { turn: [-10, side * 12, 0], bevel: 0.012 });
    }
    kit.ball("metal", PAINT.steel, [0.115, 0.14, 0.125], [0, 1.08, 0], { sides: 16 });
    kit.box("metal", PAINT.dark, [0.17, 0.02, 0.04], [0, 1.08, 0.1], { bevel: 0.004 });
    kit.box("metal", PAINT.brass, [0.016, 0.24, 0.02], [0, 0.98, 0.112], { bevel: 0.004 });
    kit.tube("cloth", PAINT.red, [[0, 1.2, 0.04], [0, 1.32, -0.03], [0, 1.27, -0.16], [0, 1.06, -0.2]], [0.022, 0.055], { sides: 8 });
  },
  "scroll-rack": (kit) =>
    shelving(kit, 1.8, 4, (y, room) => {
      for (let index = 0; index <= 8; index++) kit.box("wood", PAINT.oak, [0.018, room + 0.02, 0.25], [-0.86 + index * 0.215, y, 0], { bevel: 0 });
      for (let index = 0; index < 8; index++) {
        const middle = -0.753 + index * 0.215;
        for (const [dx, dy] of [[-0.05, 0.04], [0.05, 0.04], [0, 0.115]] as const) {
          if (kit.any() < 0.2) continue;
          kit.bar("plain", PAINT.paper, 0.036, 0.22 + kit.any(0, 0.05), [middle + dx, y + dy, 0.02], 90, { vary: 0.15 });
          if (kit.any() < 0.4) kit.bar("cloth", PAINT.red, 0.038, 0.02, [middle + dx, y + dy, 0.08], 90);
        }
      }
    }, { color: PAINT.oak }),
};

const barrels: Models = {
  barrel: (kit) => {
    cask(kit, [0, 0, 0], 0.27, 0.62);
    kit.rest(0.62);
  },
  "barrel-water": (kit) => {
    cask(kit, [0, 0, 0], 0.28, 0.6, { lid: false });
    kit.rod("water", PAINT.water, 0.215, 0.01, [0, 0.5, 0], { sides: 18 });
  },
  "barrel-lying": (kit) => {
    lyingCask(kit, [0, 0.02, 0], 0.27, 0.64);
    for (const z of [-0.18, 0.18]) for (const side of [-1, 1]) kit.slab("wood", PAINT.walnut, [[0, 0], [side * 0.18, 0], [side * 0.18, 0.13]].sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0)) as [number, number][], 0.07, [side * 0.1, 0, z]);
  },
  "barrel-stack": (kit) => {
    for (const x of [-0.31, 0.31]) lyingCask(kit, [x, 0.02, 0], 0.3, 0.72);
    lyingCask(kit, [0, 0.52, 0], 0.3, 0.72, PAINT.pine);
    for (const x of [-0.66, 0.66]) kit.box("wood", PAINT.walnut, [0.09, 0.14, 0.6], [x, 0, 0], { turn: [0, 0, x > 0 ? 18 : -18] });
  },
  keg: (kit) => {
    for (const z of [-0.18, 0.16]) {
      for (const turn of [35, -35]) kit.at([0, 0, z], [0, 0, 0], () => kit.box("wood", PAINT.walnut, [0.05, 0.42, 0.05], [turn > 0 ? 0.16 : -0.16, 0, 0], { turn: [0, 0, turn > 0 ? 12 : -12] }));
      kit.box("wood", PAINT.walnut, [0.42, 0.06, 0.05], [0, 0.22, z]);
    }
    lyingCask(kit, [0, 0.3, -0.02], 0.22, 0.56);
    kit.bar("metal", PAINT.brass, 0.016, 0.12, [0, 0.39, 0.3], 90);
    kit.rod("metal", PAINT.brass, 0.012, 0.06, [0, 0.33, 0.35]);
    kit.box("metal", PAINT.brass, [0.07, 0.014, 0.018], [0, 0.42, 0.33]);
    mug(kit, [0, 0, 0.36], 60);
  },
  "barrel-powder": (kit) => {
    cask(kit, [0, 0, 0], 0.26, 0.58, { color: PAINT.ebony, hoops: PAINT.copper });
    kit.rod("cloth", PAINT.red, 0.259, 0.15, [0, 0.215, 0], { sides: 20, open: true });
    kit.at([0, 0.2, 0.262], 0, () => skull(kit, [0, 0, -0.07], 0, 0.95));
    rope(kit, [[0, 0.56, 0], [0.03, 0.66, 0.02], [0.1, 0.68, 0.06], [0.16, 0.62, 0.1]], 0.012, PAINT.linen);
  },
  "barrel-fish": (kit) => {
    cask(kit, [0, 0, 0], 0.28, 0.52, { lid: false });
    kit.rod("water", "#7fa3a8", 0.21, 0.01, [0, 0.42, 0], { sides: 18 });
    for (let index = 0; index < 6; index++) kit.at([0, 0.38, 0], [0, index * 60 + 15, 0], () => fish(kit, [0.1, 0.04, 0], [0, 0, 58 + kit.any(-9, 9)]));
  },
  "barrel-broken": (kit) => {
    for (let index = 0; index < 9; index++) {
      const angle = index * 42;
      kit.at([Math.sin(angle) * 0.2, 0.01, Math.cos(angle * 1.7) * 0.22], [0, angle * 2, 0], () => kit.box("wood", PAINT.oak, [0.085, 0.02, 0.55], [0, 0, 0], { turn: [kit.any(0, 9), 0, 0] }));
    }
    kit.ring("metal", PAINT.dark, 0.24, 0.012, [0.12, 0.05, -0.1], { turn: [9, 0, 6] });
    kit.ring("metal", PAINT.dark, 0.22, 0.012, [-0.16, 0.07, 0.12], { turn: [-14, 0, 10] });
    kit.patch("water", "#7a3b4a", [0.3, 0.24], [0.06, 0.002, 0.12], { thick: 0.006 });
  },
  bucket: (kit) => {
    kit.turned("wood", PAINT.oak, [[0.12, 0], [0.165, 0.27], [0.145, 0.27], [0.13, 0.16], [0, 0.16]], [0, 0, 0], { sides: 14 });
    for (const [y, radius] of [[0.04, 0.131], [0.2, 0.158]] as const) kit.rod("metal", PAINT.iron, radius, 0.025, [0, y, 0], { sides: 16, open: true });
    kit.rod("water", PAINT.water, 0.14, 0.006, [0, 0.2, 0], { sides: 14 });
    kit.ring("metal", PAINT.dark, 0.158, 0.008, [0, 0.27, 0], { arc: 180, turn: [-35, 0, 0], sides: 14 });
  },
  tub: (kit) => {
    kit.turned("wood", PAINT.pine, [[0.36, 0], [0.42, 0.36], [0.385, 0.36], [0.37, 0.28], [0, 0.28]], [0, 0, 0], { sides: 24 });
    for (const [y, radius] of [[0.06, 0.378], [0.27, 0.412]] as const) kit.rod("metal", PAINT.copper, radius, 0.035, [0, y, 0], { sides: 26, open: true });
    kit.rod("water", "#8fc0c8", 0.375, 0.008, [0, 0.29, 0], { sides: 24 });
    for (let index = 0; index < 13; index++) kit.ball("plain", "#f7fbfb", kit.any(0.02, 0.045), [kit.any(-0.2, 0.05), 0.3, kit.any(-0.2, 0.1)], { sides: 7 });
    kit.box("cloth", "#f1e7d4", [0.2, 0.2, 0.03], [0.28, 0.2, 0.33], { turn: [0, 40, 0], bevel: 0.012 });
  },
};

export function fish(kit: Kit, spot: Spot, turn: Spot, size = 1, color = "#9fb4bd") {
  kit.at(spot, turn, () => {
    kit.ball("metal", color, [0.12, 0.042, 0.026], [0, 0, 0], { sides: 10 });
    kit.slab("metal", shade(color, 0.8), [[-0.1, 0], [-0.17, 0.05], [-0.15, 0], [-0.17, -0.05]], 0.008, [0, 0, 0], { bevel: 0 });
    kit.ball("plain", "#20262a", 0.008, [0.085, 0.01, 0.018], { sides: 5 });
  }, size);
}

/** A box of boards with a frame and a diagonal. Placed by the middle of its base. */
export function crate(kit: Kit, spot: Spot, side: number, turn = 0, { lid = true, height = side, long = side, color = PAINT.pine as string } = {}) {
  kit.at(spot, turn, () => {
    const [thick, dark] = [side * 0.06, shade(color, 0.78)];
    for (const [angle, width, deep] of [[0, long, side], [180, long, side], [90, side, long], [270, side, long]] as const) {
      kit.at([0, 0, 0], angle, () => {
        kit.at([0, 0, deep / 2 - thick], 0, () => {
          const rows = Math.max(3, Math.round(height / (side * 0.24)));
          for (let row = 0; row < rows; row++) kit.box("wood", color, [width - thick * 2, height / rows - 0.006, thick * 0.7], [0, (row * height) / rows, 0], { vary: 0.14 });
          for (const x of [-1, 1]) kit.box("wood", dark, [side * 0.13, height, thick], [x * (width / 2 - side * 0.065), 0, thick * 0.55]);
          for (const y of [0, height - side * 0.13]) kit.box("wood", dark, [width - side * 0.26, side * 0.13, thick], [0, y, thick * 0.55]);
          const across = width - side * 0.26;
          const rise = height - side * 0.26;
          if (rise > side * 0.3) kit.at([0, height / 2, thick * 0.4], [0, 0, (Math.atan2(rise, across) * 180) / Math.PI], () => kit.box("wood", dark, [Math.hypot(across, rise) * 0.94, side * 0.1, thick * 0.9], [0, -side * 0.05, 0]));
        });
      });
    }
    if (lid) {
      planks(kit, color, [long - 0.01, thick, side - 0.01], [0, height - thick, 0], Math.max(3, Math.round(side / 0.13)), 0);
      for (const x of [-1, 1]) kit.box("wood", dark, [side * 0.12, thick, side], [x * (long / 2 - side * 0.12), height, 0]);
      nails(kit, [-1, 1].flatMap((x) => [-1, 1].map((z) => [x * (long / 2 - side * 0.12), height + thick, z * side * 0.4] as Spot)), side * 0.018);
    } else planks(kit, dark, [long - thick * 2, 0.02, side - thick * 2], [0, 0.02, 0], 3, 0);
  });
}

const crates: Models = {
  crate: (kit) => {
    crate(kit, [0, 0, 0], 0.66, 0);
    kit.rest(0.7);
  },
  "crate-open": (kit) => {
    crate(kit, [0, 0, 0], 0.66, 0, { lid: false, height: 0.5 });
    straws(kit, 70, [0.24, 0.24], 0.26, 0.1);
    kit.at([0.2, 0.24, 0.42], [62, 0, 0], () => planks(kit, PAINT.pine, [0.64, 0.035, 0.6], [0, 0, 0], 4, 0.01));
  },
  "crate-stack": (kit) => {
    crate(kit, [-0.42, 0, -0.2], 0.72, 4);
    crate(kit, [0.4, 0, -0.34], 0.66, -8, { color: PAINT.oak });
    crate(kit, [0.36, 0, 0.44], 0.56, 14);
    crate(kit, [-0.12, 0.74, -0.26], 0.56, 22, { color: PAINT.oak });
    crate(kit, [-0.52, 0, 0.5], 0.42, -20, { color: PAINT.gray });
  },
  "crate-long": (kit) => {
    crate(kit, [0, 0, 0], 0.6, 0, { long: 1.7, height: 0.46 });
    for (const x of [-0.5, 0.5]) for (const z of [-0.31, 0.31]) rope(kit, [[x - 0.1, 0.3, z], [x - 0.07, 0.2, z * 1.1], [x + 0.07, 0.2, z * 1.1], [x + 0.1, 0.3, z]], 0.015);
  },
  "crate-fruit": (kit) => {
    crate(kit, [0, 0, 0], 0.66, 0, { lid: false, height: 0.34 });
    heapOf(kit, 38, [0.26, 0.26], 0.27, 0.12, (spot) => apple(kit, spot, kit.oneOf(["#c23a2c", "#d2552f", "#b8322f", "#8fae3f"])));
  },
  "crate-vegetables": (kit) => {
    crate(kit, [0, 0, 0], 0.7, 0, { lid: false, height: 0.32 });
    for (const [x, z] of [[-0.18, -0.16], [0.02, -0.2], [-0.2, 0.06]] as const) cabbage(kit, [x, 0.27, z], 0.1);
    for (let index = 0; index < 7; index++) carrot(kit, [0.18 + kit.any(-0.07, 0.07), 0.29 + index * 0.012, -0.02 + kit.any(-0.12, 0.12)], kit.any(70, 110));
    pumpkin(kit, [-0.02, 0.22, 0.2], 0.12);
    pumpkin(kit, [-0.22, 0.22, 0.24], 0.085);
  },
  "crate-covered": (kit) => {
    const [halfX, halfZ] = [0.72, 0.56];
    const top = (x: number, z: number) => 0.62 + 0.13 * Math.sin(x * 3.2 + 0.7) + 0.06 * Math.cos(z * 6);
    kit.sheet("cloth", kit.tint, [1.86, 1.52], (x, z) => {
      const over = Math.max(Math.abs(x) - halfX, Math.abs(z) - halfZ, 0);
      const inside = top(Math.max(-halfX, Math.min(halfX, x)), Math.max(-halfZ, Math.min(halfZ, z)));
      return Math.max(0.01, inside - over * 4.4 + Math.sin(x * 16 + z * 11) * 0.016 * Math.min(1, over * 8));
    }, [0, 0, 0], { pieces: [40, 34] });
    crate(kit, [-0.4, 0, 0], 0.6);
    crate(kit, [0.36, 0, 0.04], 0.55);
    for (const x of [-0.36, 0.38]) rope(kit, [[x, 0.02, -0.72], [x, top(x, -0.5) - 0.02, -0.57], [x, top(x, 0) + 0.025, 0], [x, top(x, 0.5) - 0.02, 0.57], [x, 0.02, 0.72]], 0.018);
    rope(kit, [[-0.86, 0.02, 0.03], [-0.73, top(-0.7, 0) + 0.01, 0.03], [0, top(0, 0) + 0.03, 0.03], [0.73, top(0.7, 0) + 0.01, 0.03], [0.86, 0.02, 0.03]], 0.018);
  },
  sack: (kit) => sack(kit, [0, 0, 0], 1.25),
  sacks: (kit) => {
    sack(kit, [-0.2, 0, -0.14], 1.15);
    sack(kit, [0.22, 0, -0.18], 1.1, "#cdb48a");
    sack(kit, [0.02, 0, 0.2], 1.05, "#d8c7a4", true);
    kit.ball("earth", "#e8c878", [0.17, 0.05, 0.17], [0.02, 0.235, 0.2], { sides: 12 });
    sack(kit, [0.02, 0.3, -0.18], 0.85, "#bfa57c");
  },
  basket: (kit) => {
    basket(kit, [0, 0, 0], 0.21, 0.2);
    for (const [x, z, turn] of [[-0.07, -0.04, 20], [0.07, 0.02, 70], [-0.02, 0.09, -30]] as const) bread(kit, [x, 0.16, z], turn, 0.85);
    kit.at([0.06, 0.16, -0.08], [55, 20, 0], () => kit.rod("plain", "#d09a55", 0.026, 0.3, [0, 0, 0], { sides: 8 }));
    kit.ring("wood", PAINT.straw, 0.21, 0.014, [0, 0.2, 0], { arc: 180, turn: [90, 0, 0] });
  },
};

export function basket(kit: Kit, spot: Spot, radius: number, height: number) {
  kit.at(spot, 0, () => {
    kit.turned("wood", "#b98d4e", [[radius * 0.72, 0], [radius, height], [radius * 0.88, height], [radius * 0.66, height * 0.5], [0, height * 0.5]], [0, 0, 0], { sides: 18 });
    for (let row = 0; row < 5; row++) kit.ring("wood", row % 2 ? "#a87b3f" : "#cda161", radius * (0.76 + row * 0.058), height * 0.09, [0, height * (0.1 + row * 0.2), 0], { sides: 18 });
  });
}

/** Round things in a heap. */
export function heapOf(kit: Kit, count: number, [wide, deep]: readonly [number, number], y: number, high: number, put: (spot: Spot) => void) {
  for (let index = 0; index < count; index++) {
    const far = Math.sqrt((index + 0.5) / count);
    const angle = index * 2.39996;
    put([Math.cos(angle) * far * wide, y + (1 - far * far) * high, Math.sin(angle) * far * deep]);
  }
}

export function apple(kit: Kit, [x, y, z]: Spot, color: string, size = 0.045) {
  kit.ball("plain", color, [size, size * 0.92, size], [x, y + size, z], { sides: 9 });
  kit.rod("wood", PAINT.bark, 0.004, size * 0.6, [x, y + size * 1.8, z], { sides: 4 });
}

/** `isPlain` is for a field of them. */
export function cabbage(kit: Kit, [x, y, z]: Spot, size: number, isPlain = false) {
  const sides = isPlain ? 6 : 10;
  kit.ball("leaf", "#a9c46a", size * 0.8, [x, y + size * 0.8, z], { sides });
  kit.at([x, y + size * 0.15, z], 0, () => kit.around(isPlain ? 5 : 6, size * 0.5, () => kit.ball("leaf", "#7fa550", [size * 0.62, size * 0.75, size * 0.16], [0, size * 0.5, size * 0.12], { sides: isPlain ? 5 : 8, turn: [28, 0, 0], vary: 0.18 }), kit.any(0, 60)));
}

export function carrot(kit: Kit, spot: Spot, turn: number, size = 1) {
  kit.at(spot, [0, turn, 90], () => {
    kit.rod("plain", "#e07b2c", [0.026, 0.004], 0.2, [0, 0, 0], { sides: 8 });
    for (const lean of [-22, 0, 22]) kit.rod("leaf", "#5f8f3d", [0.008, 0.003], 0.11, [0, 0, 0], { sides: 4, turn: [180, 0, lean] });
  }, size);
}

export function pumpkin(kit: Kit, spot: Spot, size: number) {
  kit.at(spot, kit.any(0, 90), () => {
    kit.around(8, size * 0.45, () => kit.ball("plain", "#dd8430", [size * 0.42, size * 0.68, size * 0.52], [0, size * 0.66, 0], { sides: 9 }));
    kit.tube("wood", "#6d7a3a", [[0, size * 1.2, 0], [0.01, size * 1.5, 0], [0.04, size * 1.65, 0.01]], [0.02, 0.012], { sides: 6 });
  });
}

/** A cloth that hangs, with folds. Placed by the middle of its lower edge. */
export function drape(kit: Kit, color: string, width: number, height: number, [x, y, z]: Spot, folds: number, deep: number) {
  kit.at([x, y, z], [90, 0, 0], () => {
    // It lies down first: its height runs from z = -height, the top, to 0.
    kit.at([0, 0, -height / 2], 0, () => {
      kit.sheet("cloth", color, [width, height], (across, down) => Math.sin((across / width) * folds * Math.PI * 2) * deep * (0.35 + 0.65 * (down / height + 0.5)), [0, 0, 0], { pieces: [Math.max(12, Math.round(folds * 8)), 8] });
    });
  });
}

function emblemOf(kit: Kit, [x, y, z]: Spot, size: number, color: string) {
  kit.slab("cloth", color, [[-size, size], [-size, 0], [0, -size * 1.2], [size, 0], [size, size]], 0.008, [x, y, z], { bevel: 0 });
  kit.slab("cloth", kit.tint, [[-size * 0.24, size * 0.7], [-size * 0.24, -size * 0.5], [0, -size * 0.8], [size * 0.24, -size * 0.5], [size * 0.24, size * 0.7]], 0.01, [x, y, z + 0.004], { bevel: 0 });
  kit.box("cloth", kit.tint, [size * 1.6, size * 0.32, 0.01], [x, y + size * 0.12, z + 0.004], { bevel: 0 });
}

const swallow = (width: number, height: number, cut: number) =>
  [[-width / 2, height], [-width / 2, 0], [0, cut], [width / 2, 0], [width / 2, height]] as [number, number][];

const textiles: Models = {
  banner: (kit) => {
    kit.box("wood", PAINT.walnut, [0.5, 0.05, 0.09], [0, 0, 0]);
    kit.box("wood", PAINT.walnut, [0.09, 0.05, 0.5], [0, 0, 0]);
    kit.rod("wood", PAINT.walnut, 0.026, 1.6, [0, 0.03, 0]);
    kit.rod("metal", PAINT.gold, [0.045, 0.002], 0.17, [0, 1.63, 0]);
    kit.bar("wood", PAINT.walnut, 0.02, 0.76, [0, 1.48, 0.03]);
    for (const x of [-0.38, 0.38]) kit.ball("metal", PAINT.gold, 0.032, [x, 1.48, 0.03], { sides: 8 });
    kit.slab("cloth", kit.tint, swallow(0.66, 1.06, 0.18), 0.014, [0, 0.42, 0.045]);
    kit.box("cloth", PAINT.gold, [0.66, 0.045, 0.02], [0, 1.38, 0.045], { bevel: 0 });
    for (const x of [-0.31, 0.31]) kit.box("cloth", PAINT.gold, [0.026, 0.9, 0.019], [x, 0.48, 0.045], { bevel: 0 });
    emblemOf(kit, [0, 1.0, 0.057], 0.17, PAINT.gold);
  },
  "banner-wall": (kit) => {
    const z = -0.36;
    kit.bar("wood", PAINT.walnut, 0.022, 0.72, [0, 1.06, z]);
    for (const x of [-0.36, 0.36]) kit.ball("metal", PAINT.gold, 0.035, [x, 1.06, z], { sides: 8 });
    kit.slab("cloth", kit.tint, swallow(0.62, 0.94, 0.16), 0.016, [0, 0.11, z + 0.02]);
    kit.box("cloth", PAINT.gold, [0.62, 0.04, 0.022], [0, 0.93, z + 0.02], { bevel: 0 });
    emblemOf(kit, [0, 0.62, z + 0.033], 0.15, PAINT.gold);
  },
  "banner-torn": (kit) => {
    kit.at([0, 0, -0.08], 20, () => {
      kit.bar("wood", PAINT.walnut, 0.026, 0.9, [-0.02, 0.03, -0.24], 12);
      kit.sheet("cloth", kit.tint, [0.62, 0.8], (x, z) => 0.03 + Math.max(0, Math.sin(x * 8 + z * 5) * 0.035 + Math.sin(z * 11) * 0.02), [0, 0, 0.16], { pieces: [16, 18] });
      kit.slab("cloth", PAINT.gold, [[-0.15, 0.15], [-0.15, 0], [0, -0.18], [0.15, 0], [0.15, 0.15]], 0.008, [0, 0.075, 0.14], { bevel: 0, turn: [-90, 0, 0] });
      for (let index = 0; index < 6; index++) kit.patch("cloth", "#33231f", [kit.any(0.03, 0.07), kit.any(0.03, 0.07)], [kit.any(-0.25, 0.25), 0.074, kit.any(-0.1, 0.45)], { uneven: 0.4, thick: 0.004, sides: 12 });
    }, 0.86);
  },
  flag: (kit) => {
    kit.rock("stone", PAINT.stone, [0.34, 0.16, 0.34], [0, 0, 0]);
    kit.rod("wood", PAINT.oak, [0.03, 0.02], 1.85, [-0.12, 0.04, 0]);
    kit.ball("metal", PAINT.gold, 0.045, [-0.12, 1.92, 0], { sides: 10 });
    kit.at([0.25, 1.5, 0], [90, 0, 0], () => {
      kit.sheet("cloth", kit.tint, [0.72, 0.5], (x) => Math.sin(x * 9 + 1.2) * 0.05 * (x + 0.5), [0, 0, 0], { pieces: [26, 6] });
      kit.sheet("cloth", mix(kit.tint, "#ffffff", 0.8), [0.72, 0.13], (x) => Math.sin(x * 9 + 1.2) * 0.05 * (x + 0.5) + 0.004, [0, 0, 0], { pieces: [26, 2] });
      kit.sheet("cloth", mix(kit.tint, "#ffffff", 0.8), [0.72, 0.13], (x) => Math.sin(x * 9 + 1.2) * 0.05 * (x + 0.5) - 0.004, [0, 0, 0], { pieces: [26, 2] });
    });
  },
  tapestry: (kit) => {
    const z = -0.86;
    kit.bar("wood", PAINT.walnut, 0.025, 1.76, [0, 1.06, z]);
    for (const x of [-0.88, 0.88]) kit.ball("metal", PAINT.gold, 0.04, [x, 1.06, z], { sides: 8 });
    drape(kit, kit.tint, 1.6, 0.96, [0, 0.09, z + 0.03], 3, 0.012);
    kit.box("cloth", PAINT.gold, [1.62, 0.05, 0.03], [0, 0.95, z + 0.035], { bevel: 0.006 });
    kit.box("cloth", PAINT.gold, [1.62, 0.05, 0.03], [0, 0.11, z + 0.045], { bevel: 0.006 });
    // The hunt: hills, trees, a stag and a rider.
    kit.slab("cloth", "#5c7a4a", [[-0.72, 0], [0.72, 0], [0.72, 0.16], [0.4, 0.24], [0.1, 0.17], [-0.25, 0.27], [-0.72, 0.17]], 0.01, [0, 0.19, z + 0.05], { bevel: 0 });
    for (const [x, high] of [[-0.6, 0.38], [-0.46, 0.3], [0.58, 0.4], [0.02, 0.28]] as const) kit.slab("cloth", "#8aa05a", [[-0.09, 0], [0.09, 0], [0, high]], 0.01, [x, 0.38, z + 0.053], { bevel: 0 });
    kit.slab("cloth", PAINT.cream, [[-0.1, 0], [-0.08, 0], [-0.07, 0.1], [0.06, 0.1], [0.07, 0], [0.09, 0], [0.09, 0.16], [0.14, 0.24], [0.19, 0.24], [0.15, 0.29], [0.17, 0.38], [0.12, 0.31], [0.08, 0.37], [0.1, 0.28], [0.06, 0.18], [-0.1, 0.17]], 0.012, [-0.24, 0.42, z + 0.058], { bevel: 0 });
    kit.slab("cloth", "#3a2a2a", [[-0.12, 0], [-0.09, 0], [-0.08, 0.11], [0.06, 0.11], [0.08, 0], [0.11, 0], [0.1, 0.17], [0.17, 0.26], [0.13, 0.3], [0.07, 0.2], [0.03, 0.2], [0.04, 0.34], [-0.03, 0.34], [-0.03, 0.2], [-0.12, 0.18]], 0.012, [0.28, 0.4, z + 0.058], { bevel: 0 });
    kit.ball("cloth", PAINT.gold, [0.07, 0.07, 0.008], [0.3, 0.86, z + 0.056]);
  },
  curtain: (kit) => {
    const z = -0.84;
    kit.bar("metal", PAINT.brass, 0.02, 1.9, [0, 1.08, z]);
    for (const x of [-0.95, 0.95]) kit.ball("metal", PAINT.brass, 0.04, [x, 1.08, z], { sides: 8 });
    for (const x of [-0.47, 0.47]) drape(kit, kit.tint, 0.92, 1.04, [x, 0.02, z + 0.02], 6, 0.045);
    for (let index = 0; index < 12; index++) kit.ring("metal", PAINT.brass, 0.032, 0.006, [-0.88 + index * 0.16, 1.07, z], { turn: [0, 0, 90], sides: 10 });
    kit.box("cloth", PAINT.gold, [1.84, 0.035, 0.1], [0, 0.05, z + 0.03], { bevel: 0.01 });
  },
  sign: (kit) => {
    kit.rod("wood", PAINT.walnut, 0.045, 1.5, [-0.34, 0, 0]);
    kit.rock("stone", PAINT.stone, [0.26, 0.14, 0.26], [-0.34, 0, 0]);
    kit.box("wood", PAINT.walnut, [0.86, 0.055, 0.055], [0, 1.36, 0]);
    kit.at([-0.22, 1.2, 0], [0, 0, 45], () => kit.box("wood", PAINT.walnut, [0.3, 0.035, 0.035], [0, 0, 0]));
    for (const x of [-0.06, 0.32]) for (const y of [1.34, 1.29]) kit.ring("metal", PAINT.dark, 0.025, 0.007, [x, y, 0], { turn: [90, y > 1.3 ? 0 : 90, 0], sides: 8 });
    kit.box("wood", PAINT.oak, [0.56, 0.42, 0.045], [0.13, 0.84, 0]);
    kit.box("wood", kit.tint, [0.48, 0.34, 0.055], [0.13, 0.88, 0]);
    // A mug, on both faces.
    for (const side of [-1, 1]) {
      kit.at([0.12, 0.93, side * 0.03], [0, side > 0 ? 0 : 180, 0], () => {
        kit.box("wood", PAINT.walnut, [0.14, 0.17, 0.02], [0, 0, 0]);
        kit.ball("plain", "#fff8e8", [0.08, 0.035, 0.014], [0, 0.18, 0], { sides: 10 });
        kit.ring("wood", PAINT.walnut, 0.045, 0.012, [0.09, 0.09, 0], { turn: [90, 0, 0], sides: 12 });
      });
    }
  },
  rug: (kit) => {
    kit.grounded = false;
    kit.rest(0.018);
    carpet(kit, 2.8, 1.8);
  },
  "rug-round": (kit) => {
    kit.grounded = false;
    kit.rest(0.021);
    for (let ring = 7; ring >= 1; ring--) kit.rod("cloth", ring % 2 ? kit.tint : mix(kit.tint, PAINT.cream, 0.7), ring * 0.128, 0.012 + (8 - ring) * 0.0012, [0, 0, 0], { sides: 36 });
    kit.around(44, 0.93, () => kit.box("cloth", PAINT.cream, [0.02, 0.008, 0.08], [0, 0, 0], { bevel: 0 }));
  },
  "rug-runner": (kit) => {
    kit.grounded = false;
    kit.rest(0.016);
    kit.box("cloth", kit.tint, [1, 0.014, 4], [0, 0, 0], { bevel: 0, vary: 0.03 });
    for (const x of [-1, 1]) {
      kit.box("cloth", PAINT.gold, [0.05, 0.016, 4], [x * 0.44, 0, 0], { bevel: 0 });
      kit.box("cloth", shade(kit.tint, 0.6), [0.03, 0.016, 4], [x * 0.36, 0, 0], { bevel: 0 });
    }
    for (let index = 0; index < 8; index++) kit.box("cloth", mix(kit.tint, PAINT.gold, 0.7), [0.2, 0.016, 0.2], [0, 0, -1.75 + index * 0.5], { bevel: 0, turn: [0, 45, 0] });
  },
  "rug-bear": (kit) => {
    kit.grounded = false;
    kit.rest(0.045);
    const fur = kit.tint;
    const half = [[0.1, 0.62], [0.2, 0.55], [0.5, 0.76], [0.66, 0.7], [0.68, 0.56], [0.44, 0.3], [0.38, 0.05], [0.42, -0.25], [0.46, -0.42], [0.7, -0.66], [0.66, -0.82], [0.5, -0.86], [0.26, -0.62], [0.1, -0.68]] as const;
    const skin = (by: number) => [...half.map(([x, y]) => [x * by, y * by] as const), ...half.toReversed().map(([x, y]) => [-x * by, y * by] as const)];
    kit.slab("cloth", shade(fur, 0.7), skin(1), 0.016, [0, 0.01, 0.05], { turn: [-90, 0, 0] });
    kit.slab("cloth", fur, skin(0.93), 0.03, [0, 0.018, 0.05], { turn: [-90, 0, 0], bevel: 0.012 });
    for (let index = 0; index < 150; index++) kit.box("cloth", shade(fur, kit.any(0.7, 1.4)), [0.012, 0.01, 0.1], [kit.any(-0.32, 0.32), 0.031, kit.any(-0.42, 0.58)], { bevel: 0, turn: [kit.any(3, 9), kit.any(-25, 25), 0] });
    for (const x of [-1, 1]) {
      for (const [far, z] of [[0.6, -0.68], [0.6, 0.86]] as const) for (const step of [-0.05, 0, 0.05]) kit.rod("plain", PAINT.bone, [0.01, 0.002], 0.06, [x * (far + step * 0.6), 0.03, z + step * x * 0.4], { turn: [Math.sign(z) * 80, 0, 0], sides: 5 });
      kit.ball("cloth", fur, [0.055, 0.055, 0.025], [x * 0.12, 0.2, -0.58], { sides: 8 });
      kit.ball("cloth", mix(fur, PAINT.cream, 0.4), [0.03, 0.03, 0.02], [x * 0.12, 0.2, -0.565], { sides: 8 });
      kit.ball("plain", "#1c1310", 0.017, [x * 0.065, 0.15, -0.755], { sides: 6 });
    }
    kit.ball("cloth", fur, [0.16, 0.13, 0.18], [0, 0.1, -0.64]);
    kit.ball("cloth", mix(fur, PAINT.cream, 0.4), [0.085, 0.065, 0.11], [0, 0.075, -0.8]);
    kit.ball("plain", "#1c1310", [0.03, 0.022, 0.02], [0, 0.11, -0.9], { sides: 7 });
  },
};

/** A rug with borders, a pattern and fringes. */
function carpet(kit: Kit, width: number, depth: number) {
  const [dark, light] = [shade(kit.tint, 0.6), mix(kit.tint, PAINT.cream, 0.75)];
  const layers = [[0, dark], [0.07, light], [0.11, kit.tint], [0.28, light], [0.31, dark], [0.35, mix(kit.tint, dark, 0.35)]] as const;
  for (const [index, [edge, color]] of layers.entries()) kit.box("cloth", color, [width - edge * 2, 0.012 + index * 0.0014, depth - edge * 2], [0, 0, 0], { bevel: 0, vary: 0.02 });
  const top = 0.02;
  kit.box("cloth", light, [0.68, top, 0.68], [0, 0, 0], { bevel: 0, turn: [0, 45, 0] });
  kit.box("cloth", kit.tint, [0.52, top + 0.002, 0.52], [0, 0, 0], { bevel: 0, turn: [0, 45, 0] });
  kit.box("cloth", PAINT.gold, [0.22, top + 0.004, 0.22], [0, 0, 0], { bevel: 0, turn: [0, 45, 0] });
  for (const x of [-0.72, 0.72]) kit.box("cloth", light, [0.26, top, 0.26], [x, 0, 0], { bevel: 0, turn: [0, 45, 0] });
  for (let index = 0; index < 13; index++) for (const z of [-1, 1]) kit.box("cloth", PAINT.gold, [0.075, top, 0.075], [-width / 2 + 0.2 + (index * (width - 0.4)) / 12, 0, z * (depth / 2 - 0.2)], { bevel: 0, turn: [0, 45, 0] });
  for (let index = 0; index < 7; index++) for (const x of [-1, 1]) kit.box("cloth", PAINT.gold, [0.075, top, 0.075], [x * (width / 2 - 0.2), 0, -depth / 2 + 0.32 + (index * (depth - 0.64)) / 6], { bevel: 0, turn: [0, 45, 0] });
  for (const x of [-1, 1]) for (let index = 0; index < 34; index++) kit.box("cloth", PAINT.cream, [0.09, 0.008, 0.02], [x * (width / 2 + 0.04), 0, -depth / 2 + ((index + 0.5) * depth) / 34], { bevel: 0, turn: [0, kit.any(-9, 9), 0] });
}

/** Bed of boards over an axle, with its shafts to the front. */
function wagon(kit: Kit, width: number, depth: number, side: number, wheelSize: number) {
  const y = wheelSize + 0.03;
  planks(kit, PAINT.oak, [width, 0.05, depth], [0, y, 0], Math.round(depth / 0.18), 0);
  for (const x of [-1, 1]) {
    for (let row = 0; row < 2; row++) kit.box("wood", PAINT.pine, [0.035, side / 2 - 0.015, depth], [x * (width / 2 - 0.02), y + 0.05 + (row * side) / 2, 0], { vary: 0.13 });
    for (const z of [-0.42, 0, 0.42]) kit.box("wood", PAINT.walnut, [0.05, side + 0.06, 0.06], [(x * width) / 2, y, z * depth]);
  }
  for (let row = 0; row < 2; row++) kit.box("wood", PAINT.pine, [width - 0.06, side / 2 - 0.015, 0.035], [0, y + 0.05 + (row * side) / 2, -depth / 2 + 0.02], { vary: 0.13 });
  for (const x of [-0.24, 0.24]) kit.box("wood", PAINT.walnut, [0.07, 0.06, depth], [x, y - 0.06, 0]);
  return y + 0.05;
}

function cart(kit: Kit): number {
  const y = wagon(kit, 0.86, 1.16, 0.24, 0.3);
  kit.bar("wood", PAINT.walnut, 0.03, 1.12, [0, 0.3, -0.05]);
  for (const x of [-0.53, 0.53]) wheel(kit, [x, 0, -0.05], 0.3);
  for (const x of [-0.3, 0.3]) kit.box("wood", PAINT.walnut, [0.05, 0.05, 0.75], [x, y - 0.09, 0.86], { turn: [7, 0, 0] });
  kit.bar("wood", PAINT.walnut, 0.022, 0.66, [0, y - 0.13, 1.18]);
  return y;
}

const vehicles: Models = {
  cart: (kit) => {
    kit.at([0, 0, -0.26], 0, () => {
      const y = cart(kit);
      crate(kit, [-0.18, y, -0.3], 0.34, 5);
      sack(kit, [0.2, y, -0.28], 0.8);
      cask(kit, [0.14, y, 0.22], 0.15, 0.34);
    });
  },
  "cart-hay": (kit) => {
    kit.at([0, 0, -0.26], 0, () => {
      const y = cart(kit);
      kit.rock("earth", PAINT.straw, [1, 0.55, 1.3], [0, y - 0.02, 0], { smooth: true, rough: 0.12 });
      straws(kit, 170, [0.42, 0.55], y + 0.06, 0.48);
      kit.at([0.2, y + 0.3, 0.1], [0, 30, 28], () => {
        kit.rod("wood", PAINT.oak, 0.014, 0.75, [0, 0, 0]);
      });
    });
  },
  "cart-covered": (kit) => {
    const y = wagon(kit, 1.24, 2.05, 0.34, 0.36);
    for (const z of [-0.68, 0.68]) {
      kit.bar("wood", PAINT.walnut, 0.035, 1.5, [0, 0.36, z]);
      for (const x of [-0.72, 0.72]) wheel(kit, [x, 0, z], z > 0 ? 0.32 : 0.36);
    }
    hood(kit, 1.24, 2.0, y + 0.3, 0.7);
    kit.box("wood", PAINT.oak, [1.1, 0.05, 0.3], [0, y + 0.14, 1.2]);
    kit.box("wood", PAINT.walnut, [0.07, 0.07, 0.3], [0, y - 0.14, 1.25]);
    kit.at([0.76, y + 0.1, 0.3], 0, () => cask(kit, [0, 0, 0], 0.1, 0.24));
  },
  "cart-merchant": (kit) => {
    const y = wagon(kit, 1.2, 1.9, 0.12, 0.34);
    for (const z of [-0.6, 0.6]) {
      kit.bar("wood", PAINT.walnut, 0.035, 1.44, [0, 0.34, z]);
      for (const x of [-0.7, 0.7]) wheel(kit, [x, 0, z], 0.34);
    }
    kit.at([0, 0, 0], 90, () => {
      boards(kit, mix(kit.tint, PAINT.oak, 0.35), [1.84, 0.84, 0.04], [0, y, 0.56], 10);
      planks(kit, PAINT.pine, [1.6, 0.03, 0.4], [0, y + 0.2, -0.78], 2);
      for (const x of [-0.7, 0.7]) kit.at([x, y + 0.1, -0.68], [-40, 0, 0], () => kit.box("wood", PAINT.walnut, [0.03, 0.22, 0.03], [0, 0, 0]));
      for (const [index, x] of [-0.6, -0.35, -0.1, 0.15, 0.4, 0.62].entries()) index % 2 ? bottle(kit, [x, y + 0.23, -0.78]) : apple(kit, [x, y + 0.23, -0.78], PAINT.red);
      awning(kit, 1.9, 0.62, [0, y + 0.92, -0.62], kit.tint, 14);
    });
    kit.slab("wood", kit.tint, [[-0.72, 0], [0.72, 0], [0.62, 0.16], [0, 0.32], [-0.62, 0.16]], 0.05, [0, y + 0.84, 0.94]);
    kit.at([0, y + 0.84, 0], 0, () => {
      for (const side of [-1, 1]) kit.at([side * 0.34, 0.16, 0], [0, 0, side * -25], () => planksAlong(kit, PAINT.walnut, 0.8, 2));
    });
  },
  "cart-broken": (kit) => {
    kit.at([0.1, -0.1, -0.2], [0, 12, 13], () => {
      const y = wagon(kit, 0.86, 1.16, 0.24, 0.24);
      wheel(kit, [-0.53, 0.02, 0], 0.3);
      kit.bar("wood", PAINT.walnut, 0.03, 1.05, [0, 0.26, 0]);
      sack(kit, [-0.1, y, -0.2], 0.8);
    });
    kit.at([0.74, 0.05, 0.4], [6, 0, 0], () => {
      kit.ring("wood", PAINT.walnut, 0.26, 0.03, [0, 0, 0], { arc: 250 });
      kit.around(5, 0.13, () => kit.box("wood", PAINT.oak, [0.034, 0.03, 0.22], [0, -0.015, 0]));
      kit.rod("wood", PAINT.walnut, 0.06, 0.1, [0, -0.05, 0]);
    });
    crate(kit, [-0.55, 0, 0.62], 0.36, 30);
    cask(kit, [0.2, 0, 0.72], 0.14, 0.32);
    for (let index = 0; index < 9; index++) apple(kit, [kit.any(-0.2, 0.7), 0, kit.any(0.4, 0.9)], "#c23a2c");
  },
  wheelbarrow: (kit) => {
    wheel(kit, [0, 0, -0.34], 0.15, 6);
    for (const x of [-0.17, 0.17]) {
      kit.at([x, 0.17, 0.02], [-6, x > 0 ? 6 : -6, 0], () => kit.box("wood", PAINT.walnut, [0.04, 0.04, 0.96], [0, 0, 0.03]));
      kit.box("wood", PAINT.walnut, [0.04, 0.2, 0.04], [x, 0, 0.2]);
    }
    planks(kit, PAINT.oak, [0.4, 0.03, 0.5], [0, 0.2, -0.02], 3, 0);
    for (const x of [-1, 1]) kit.box("wood", PAINT.pine, [0.025, 0.16, 0.5], [x * 0.23, 0.21, -0.02], { turn: [0, 0, x * -14] });
    kit.box("wood", PAINT.pine, [0.42, 0.18, 0.025], [0, 0.21, -0.28], { turn: [-14, 0, 0] });
    kit.rock("earth", PAINT.dirt, [0.44, 0.2, 0.48], [0, 0.24, -0.02], { smooth: true });
    kit.at([0.08, 0.26, 0], [-52, 20, 0], () => shovel(kit));
  },
  boat: (kit) => hull(kit),
  raft: (kit) => {
    for (let index = 0; index < 9; index++) {
      const long = 2.5 + kit.any(-0.2, 0.2);
      kit.bar("wood", kit.oneOf([PAINT.bark, PAINT.oak, PAINT.gray]), 0.12, long, [-0.96 + index * 0.24, 0.12, kit.any(-0.06, 0.06)], 90);
    }
    for (const z of [-0.86, 0, 0.86]) {
      kit.bar("wood", PAINT.walnut, 0.05, 2.2, [0, 0.27, z]);
      for (let index = 0; index < 9; index++) kit.at([-0.96 + index * 0.24, 0.26, z], 90, () => kit.ring("cloth", PAINT.rope, 0.066, 0.016, [0, 0, 0], { turn: [90, 0, 0], sides: 10 }));
    }
    kit.bar("wood", PAINT.oak, 0.025, 2.2, [0.5, 0.36, 0.1], 80);
    crate(kit, [-0.5, 0.24, -0.4], 0.36, 10);
  },
};

function planksAlong(kit: Kit, color: string, width: number, long: number) {
  kit.at([0, 0, 0], 90, () => planks(kit, color, [long, 0.035, width], [0, 0, 0], 4, 0));
}

export function shovel(kit: Kit) {
  kit.rod("wood", PAINT.oak, 0.014, 0.75, [0, 0.14, 0]);
  kit.bar("wood", PAINT.oak, 0.014, 0.12, [0, 0.89, 0]);
  kit.slab("metal", PAINT.iron, [[0, -0.12], [0.08, -0.04], [0.08, 0.14], [-0.08, 0.14], [-0.08, -0.04]], 0.014, [0, 0.03, 0]);
}

/** Canvas over hoops, open at both ends. */
function hood(kit: Kit, width: number, depth: number, y: number, high: number) {
  const across = 18;
  kit.at([0, y, 0], 0, () => {
    kit.sheet("cloth", kit.tint, [width + 0.04, depth], (x, z) => {
      const part = Math.min(1, Math.abs(x) / (width / 2 + 0.02));
      return high * Math.sqrt(Math.max(0, 1 - part ** 2.4)) + Math.abs(Math.sin((z / depth) * Math.PI * 4)) * -0.02;
    }, [0, 0, 0], { pieces: [across, 24] });
    for (const z of [-0.5, -0.25, 0, 0.25, 0.5]) {
      const points = Array.from({ length: 11 }, (_, index) => {
        const x = -1 + index * 0.2;
        return [x * (width / 2 + 0.03), high * Math.sqrt(Math.max(0, 1 - Math.abs(x) ** 2.4)) + 0.012, z * (depth - 0.03)] as const;
      });
      kit.tube("wood", PAINT.oak, points, 0.017, { sides: 6, steps: 24 });
    }
  });
}

/** A striped cloth that slopes to the front, with a scalloped edge. Placed by the middle of its high side. */
export function awning(kit: Kit, width: number, depth: number, [x, y, z]: Spot, color: string, stripes = 10, slope = 22) {
  const each = width / stripes;
  kit.at([x, y, z], [-slope, 180, 0], () => {
    for (let index = 0; index < stripes; index++) {
      const tone = index % 2 ? "#f3ead6" : color;
      const at = -width / 2 + each * (index + 0.5);
      kit.box("cloth", tone, [each, 0.014, depth], [at, 0, depth / 2], { bevel: 0, vary: 0.03 });
      kit.slab("cloth", tone, [[-each / 2, 0], [each / 2, 0], [each / 2, -0.07], [0, -0.13], [-each / 2, -0.07]], 0.012, [at, 0.012, depth - 0.004], { bevel: 0, vary: 0.03, turn: [slope, 0, 0] });
    }
  });
}

/** A rowing boat, with its bow to the back. */
function hull(kit: Kit) {
  const ribs = 15;
  const at = (part: number) => {
    // From the bow, 0, to the stern, 1.
    const wide = 0.62 * Math.sin(Math.min(1, part * 1.5 + 0.02) * (Math.PI / 2)) * (part > 0.75 ? 1 - (part - 0.75) * 0.7 : 1);
    const keel = 0.03 + 0.34 * Math.max(0, 0.22 - part) ** 1.1 * 3;
    const edge = 0.42 + 0.2 * (1 - part) ** 3;
    return { z: -1.35 + part * 2.6, wide, keel, edge };
  };
  for (let row = 0; row < 5; row++) {
    for (const side of [-1, 1]) {
      const points = Array.from({ length: ribs }, (_, index) => {
        const { z, wide, keel, edge } = at(index / (ribs - 1));
        const up = (row + 0.5) / 5;
        return [side * wide * Math.sin(up * (Math.PI / 2)) ** 0.75, keel + (edge - keel) * up, z] as const;
      });
      kit.tube("wood", row === 4 ? PAINT.walnut : PAINT.oak, points, row === 4 ? 0.05 : 0.066, { sides: 6, steps: 26, vary: 0.13 });
    }
  }
  const floor = Array.from({ length: 11 }, (_, index) => at(0.1 + index * 0.09));
  kit.slab("wood", PAINT.gray, [...floor.map(({ z, wide }) => [wide * 0.62, -z] as [number, number]), ...floor.toReversed().map(({ z, wide }) => [-wide * 0.62, -z] as [number, number])], 0.03, [0, 0.12, 0], { turn: [-90, 0, 0] });
  const stern = at(1);
  kit.slab("wood", PAINT.oak, [[-stern.wide * 0.96, stern.edge], [-stern.wide * 0.6, 0.06], [stern.wide * 0.6, 0.06], [stern.wide * 0.96, stern.edge]], 0.05, [0, 0, stern.z]);
  for (const part of [0.32, 0.55, 0.8]) {
    const { z, wide } = at(part);
    kit.box("wood", PAINT.pine, [wide * 1.86, 0.035, 0.22], [0, 0.3, z]);
  }
  for (const side of [-1, 1]) kit.at([side * 0.3, 0.37, 0.1], [0, side * 7, 0], () => {
    kit.bar("wood", PAINT.pine, 0.02, 1.6, [0, 0, 0], 90);
    kit.box("wood", PAINT.pine, [0.13, 0.02, 0.4], [0, -0.01, -0.95]);
  });
  rope(kit, [[0, 0.62, -1.3], [0.05, 0.4, -1.1], [0.12, 0.17, -0.8], [0, 0.17, -0.7]], 0.016);
}

export const FURNITURE: Models = { ...tables, ...seats, ...beds, ...shelves, ...barrels, ...crates, ...textiles, ...vehicles };
