import { glyph } from "./danger";
import { apple, backpack, basket, cabbage, carrot, crate, drape, heapOf, pumpkin, shovel, skull, straws } from "./furniture";
import { FLAMES, type Kit, mix, type Outline, PAINT, shade, type Spot } from "./kit";
import { axe, boards, bottle, BREWS, candle, cask, chain, coinStack, gem, log, nails, planks, rope, sack, shard, shield, spear, sword, tuft } from "./parts";

type Models = Record<string, (kit: Kit) => void>;

const TABLE = 0.48;

/** A slab on two feet, with a border of carved lines. */
function altarStone(kit: Kit, color: string) {
  kit.box("stone", shade(color, 0.92), [1.8, 0.07, 1.06], [0, 0, 0], { bevel: 0.015 });
  kit.box("stone", color, [1.42, 0.34, 0.66], [0, 0.07, 0], { bevel: 0.02 });
  for (const x of [-0.62, 0.62]) for (const z of [-0.29, 0.29]) kit.turned("stone", shade(color, 1.05), [[0.09, 0], [0.065, 0.04], [0.06, 0.28], [0.09, 0.34]], [x, 0.07, z], { sides: 12 });
  kit.box("stone", color, [1.7, 0.09, 0.94], [0, TABLE - 0.07, 0], { bevel: 0.022 });
  for (const side of [-1, 1]) for (let index = 0; index < 4; index++) kit.box("stone", shade(color, 0.68), [0.2, 0.2, 0.012], [-0.36 + index * 0.24, 0.13, side * 0.331], { bevel: 0.004 });
  kit.rest(TABLE + 0.02);
}

const grave = (width: number, height: number): Outline => [
  [-width / 2, 0], [width / 2, 0], [width / 2, height * 0.68],
  ...Array.from({ length: 9 }, (_, index) => [Math.cos((index * Math.PI) / 8) * (width / 2), height * 0.68 + Math.sin((index * Math.PI) / 8) * height * 0.32] as const),
];

function engraved(kit: Kit, [x, y, z]: Spot, width: number, rows: number, color: string) {
  for (let row = 0; row < rows; row++) kit.box("plain", color, [width * kit.any(0.6, 1), 0.014, 0.004], [x, y - row * 0.05, z], { bevel: 0 });
}

function mound(kit: Kit, size: Spot, spot: Spot, color: string = PAINT.dirt) {
  kit.rock("earth", color, size, spot, { smooth: true, rough: 0.1, detail: 3 });
  for (let index = 0; index < 12; index++) kit.rock("earth", color, [0.07, 0.05, 0.06], [spot[0] + kit.any(-0.5, 0.5) * size[0], 0, spot[2] + kit.any(-0.5, 0.5) * size[2]], { detail: 0, vary: 0.2 });
}

function coffinBox(kit: Kit, surface: "wood" | "stone", color: string, height: number, length: number, thick: number) {
  const half = length / 2;
  const outline = (by: number): Outline => [[-0.2 - by, half + by], [0.2 + by, half + by], [0.33 + by, half * 0.45], [0.22 + by, -half - by], [-0.22 - by, -half - by], [-0.33 - by, half * 0.45]];
  kit.slab(surface, color, outline(0), height, [0, height / 2, 0], { turn: [-90, 0, 0], holes: [outline(-thick)] });
  kit.slab(surface, shade(color, 0.5), outline(-thick), 0.02, [0, 0.02, 0], { turn: [-90, 0, 0], bevel: 0 });
  return outline;
}

function sarcophagus(kit: Kit, open: boolean) {
  const color = PAINT.stone;
  kit.box("stone", shade(color, 0.9), [0.98, 0.07, 1.92], [0, 0, 0], { bevel: 0.015 });
  const wall = 0.09;
  for (const x of [-1, 1]) {
    kit.box("stone", color, [wall, 0.36, 1.74], [x * (0.42 - wall / 2), 0.07, 0], { bevel: 0.014 });
    for (let index = 0; index < 5; index++) kit.box("stone", shade(color, 0.72), [0.012, 0.22, 0.22], [x * 0.421, 0.14, -0.64 + index * 0.32], { bevel: 0.004 });
  }
  for (const z of [-1, 1]) kit.box("stone", color, [0.84 - wall * 2, 0.36, wall], [0, 0.07, z * (0.87 - wall / 2)], { bevel: 0.014 });
  if (open) kit.box("plain", "#0f0c0b", [0.68, 0.01, 1.58], [0, 0.12, 0], { bevel: 0 });
  kit.at(open ? [0.5, 0.2, 0.12] : [0, 0.43, 0], open ? [0, -13, -38] : 0, () => {
    kit.box("stone", shade(color, 1.05), [0.92, 0.08, 1.82], [0, 0, 0], { bevel: 0.02 });
    if (open) {
      for (const [x, z, turn] of [[0, 0, 0], [0, -0.38, 90]] as const) kit.box("stone", shade(color, 0.8), [0.05, 0.012, turn ? 0.4 : 1.4], [x, 0.08, z], { turn: [0, turn, 0], bevel: 0.004 });
      return;
    }
    // The knight that sleeps on the lid, with the head at the back.
    const figure = shade(color, 1.12);
    kit.box("stone", figure, [0.32, 0.07, 0.24], [0, 0.08, -0.7], { bevel: 0.03 });
    kit.ball("stone", figure, [0.1, 0.1, 0.12], [0, 0.18, -0.66], { sides: 12 });
    kit.ball("stone", figure, [0.2, 0.12, 0.32], [0, 0.13, -0.28], { sides: 14 });
    for (const x of [-1, 1]) {
      kit.tube("stone", figure, [[x * 0.18, 0.16, -0.46], [x * 0.24, 0.14, -0.22], [x * 0.06, 0.24, -0.12]], 0.048, { sides: 8 });
      kit.tube("stone", figure, [[x * 0.08, 0.13, 0.02], [x * 0.09, 0.14, 0.4], [x * 0.08, 0.12, 0.74]], [0.085, 0.055], { sides: 9 });
      kit.box("stone", figure, [0.08, 0.15, 0.07], [x * 0.08, 0.08, 0.78], { bevel: 0.025 });
    }
    kit.at([0, 0.25, -0.17], [90, 0, 0], () => sword(kit, [0, 0, 0], [0, 0, 0], 1.25, figure));
    kit.slab("stone", figure, [[-0.12, 0.16], [0.12, 0.16], [0.12, 0], [0, -0.14], [-0.12, 0]], 0.03, [0, 0.22, 0.3], { turn: [-90, 0, 0] });
  });
}

const altars: Models = {
  altar: (kit) => {
    altarStone(kit, PAINT.stone);
    kit.box("stone", shade(PAINT.stone, 0.62), [1.36, 0.003, 0.012], [0, TABLE + 0.02, 0.34], { bevel: 0 });
    kit.box("stone", shade(PAINT.stone, 0.62), [1.36, 0.003, 0.012], [0, TABLE + 0.02, -0.34], { bevel: 0 });
    kit.ring("stone", shade(PAINT.stone, 0.62), 0.2, 0.007, [0, TABLE + 0.02, 0], { sides: 26 });
    for (const x of [-0.5, 0.5]) kit.ring("stone", shade(PAINT.stone, 0.62), 0.1, 0.006, [x, TABLE + 0.02, 0], { sides: 20 });
    kit.patch("leaf", PAINT.moss, [0.17, 0.1], [0.6, TABLE + 0.02, 0.3], { uneven: 0.4 });
  },
  "altar-holy": (kit) => {
    altarStone(kit, PAINT.marble);
    const y = TABLE + 0.02;
    kit.box("cloth", "#fbf6ea", [1.2, 0.012, 0.98], [0, y, 0], { bevel: 0.004 });
    for (const z of [-1, 1]) {
      kit.box("cloth", "#fbf6ea", [1.2, 0.26, 0.012], [0, y - 0.25, z * 0.488], { bevel: 0.004 });
      kit.box("cloth", PAINT.gold, [1.2, 0.035, 0.016], [0, y - 0.24, z * 0.49], { bevel: 0 });
    }
    kit.at([0, y + 0.012, -0.24], 0, () => {
      kit.turned("metal", PAINT.gold, [[0.12, 0], [0.11, 0.02], [0.03, 0.05], [0.022, 0.16]], [0, 0, 0], { sides: 14 });
      kit.ball("metal", PAINT.gold, [0.1, 0.1, 0.03], [0, 0.28, 0], { sides: 18 });
      for (let index = 0; index < 12; index++) kit.at([0, 0.28, 0], [0, 0, index * 30], () => kit.rod("metal", PAINT.gold, [0.018, 0.002], index % 2 ? 0.06 : 0.1, [0, 0.1, 0], { sides: 5 }));
    });
    for (const x of [-0.46, 0.46]) {
      kit.turned("metal", PAINT.gold, [[0.07, 0], [0.06, 0.014], [0.016, 0.03], [0.014, 0.12], [0.05, 0.145], [0, 0.145]], [x, y + 0.012, -0.2], { sides: 14 });
      candle(kit, [x, y + 0.157, -0.2], 0.2, { radius: 0.028 });
      candle(kit, [x * 1.5, y, 0.12], 0.13, { radius: 0.032 });
    }
    kit.turned("metal", PAINT.gold, [[0.05, 0], [0.045, 0.01], [0.012, 0.025], [0.012, 0.07], [0.05, 0.1], [0.055, 0.16], [0.045, 0.16], [0, 0.11]], [0.2, y + 0.012, 0.16], { sides: 14 });
    kit.light([0, y + 0.5, 0.15]);
  },
  "altar-dark": (kit) => {
    const stone = PAINT.obsidian;
    altarStone(kit, stone);
    const y = TABLE + 0.02;
    // Channels that lead to the edge, and what ran in them.
    kit.ring("plain", PAINT.blood, 0.24, 0.018, [0, y, 0], { sides: 30 });
    for (const turn of [45, 135, 225, 315]) kit.at([0, y, 0], turn, () => kit.box("plain", PAINT.blood, [0.03, 0.006, 0.36], [0, 0, 0.42], { bevel: 0 }));
    kit.patch("water", "#7f1512", [0.2, 0.17], [0, y, 0], { thick: 0.006, uneven: 0.3 });
    for (const x of [-0.3, 0.3]) kit.box("plain", PAINT.blood, [0.045, 0.2, 0.006], [x, TABLE - 0.14, 0.473], { bevel: 0 });
    for (const x of [-0.72, 0.72]) for (const z of [-0.34, 0.34]) {
      kit.tube("stone", shade(stone, 1.3), [[x, y, z], [x * 1.12, y + 0.14, z * 1.15], [x * 1.05, y + 0.32, z * 1.05]], [0.05, 0.006], { sides: 7 });
    }
    skull(kit, [-0.45, y, -0.22], 24, 1);
    skull(kit, [0.46, y, -0.24], -18, 1);
    kit.at([0.42, y + 0.02, 0.14], [90, 70, 0], () => {
      kit.rod("plain", "#2a1a1a", 0.013, 0.11, [0, 0, 0], { sides: 7 });
      kit.box("metal", PAINT.dark, [0.11, 0.016, 0.02], [0, 0.11, 0]);
      kit.slab("metal", PAINT.steel, [[-0.018, 0], [-0.03, 0.08], [-0.01, 0.15], [-0.024, 0.21], [0.004, 0.3], [0.012, 0.2], [0.03, 0.13], [0.012, 0.07], [0.018, 0]], 0.01, [0, 0.12, 0], { bevel: 0.003 });
    });
    for (const [x, z] of [[-0.6, 0.2], [-0.52, 0.28]] as const) candle(kit, [x, y, z], 0.1, { lit: false, color: "#3a2f36", radius: 0.03 });
  },
  shrine: (kit) => {
    const stone = PAINT.stone;
    kit.box("stone", stone, [0.8, 0.1, 0.62], [0, 0, -0.12], { bevel: 0.02 });
    kit.box("stone", shade(stone, 0.92), [0.66, 0.22, 0.46], [0, 0.1, -0.16], { bevel: 0.015 });
    for (const x of [-0.26, 0.26]) kit.box("stone", stone, [0.09, 0.5, 0.36], [x, 0.32, -0.19], { bevel: 0.014 });
    kit.box("stone", shade(stone, 0.75), [0.48, 0.5, 0.06], [0, 0.32, -0.34], { bevel: 0.008 });
    for (const side of [-1, 1]) kit.at([0, 1.03, -0.18], [0, 0, side * -30], () => kit.box("stone", shade(PAINT.brick, 0.9), [0.48, 0.05, 0.5], [side * 0.21, -0.03, 0], { bevel: 0.012 }));
    kit.slab("stone", stone, [[-0.3, 0], [0.3, 0], [0, 0.18]], 0.32, [0, 0.82, -0.19]);
    figure(kit, [0, 0.32, -0.17], PAINT.marble, 0.42);
    for (const [x, z] of [[-0.18, 0.02], [0.2, 0.03]] as const) candle(kit, [x, 0.32, z], 0.09);
    apple(kit, [-0.05, 0.32, 0.03], PAINT.red);
    apple(kit, [0.06, 0.32, 0.01], "#8fae3f");
    coinStack(kit, [0.26, 0.1, 0.13], 4);
    for (let index = 0; index < 9; index++) kit.ball("plain", kit.oneOf(["#e8637a", "#f2c23c", "#ffffff"]), 0.026, [-0.34 + index * 0.075, 0.115, 0.15 + kit.any(-0.02, 0.02)], { sides: 6 });
    kit.light([0, 0.55, 0.16]);
  },
  sarcophagus: (kit) => sarcophagus(kit, false),
  "sarcophagus-open": (kit) => {
    kit.at([-0.24, 0, 0], 0, () => sarcophagus(kit, true));
    for (const [x, z] of [[0.62, 0.7], [0.5, -0.7], [0.82, 0.3]] as const) kit.rock("stone", PAINT.stone, [0.13, 0.09, 0.11], [x, 0, z], { detail: 1 });
  },
  coffin: (kit) => {
    const outline = coffinBox(kit, "wood", PAINT.oak, 0.3, 1.72, 0.04);
    kit.slab("wood", PAINT.walnut, outline(0.02), 0.045, [0, 0.32, 0], { turn: [-90, 0, 0] });
    kit.slab("wood", PAINT.oak, outline(-0.07), 0.03, [0, 0.355, 0], { turn: [-90, 0, 0] });
    kit.box("metal", PAINT.brass, [0.05, 0.012, 0.56], [0, 0.368, -0.16], { bevel: 0.004 });
    kit.box("metal", PAINT.brass, [0.26, 0.012, 0.05], [0, 0.368, -0.28], { bevel: 0.004 });
    nails(kit, [[-0.17, 0.344, -0.84], [0.17, 0.344, -0.84], [-0.31, 0.344, -0.38], [0.31, 0.344, -0.38], [-0.19, 0.344, 0.84], [0.19, 0.344, 0.84]], 0.017);
    for (const x of [-1, 1]) for (const z of [-0.2, 0.35]) kit.tube("metal", PAINT.dark, [[x * 0.3, 0.2, z - 0.09], [x * 0.38, 0.16, z - 0.07], [x * 0.37, 0.16, z + 0.07], [x * 0.28, 0.2, z + 0.09]], 0.012, { sides: 6 });
  },
  tombstone: (kit) => {
    kit.box("stone", shade(PAINT.stone, 0.88), [0.68, 0.1, 0.28], [0, 0, -0.24], { bevel: 0.02 });
    kit.slab("stone", PAINT.stone, grave(0.54, 0.74), 0.13, [0, 0.09, -0.24], { bevel: 0.02 });
    kit.slab("stone", shade(PAINT.stone, 0.88), grave(0.42, 0.58), 0.02, [0, 0.15, -0.172], { bevel: 0.004 });
    engraved(kit, [0, 0.42, -0.158], 0.27, 4, shade(PAINT.stone, 0.5));
    kit.ring("stone", shade(PAINT.stone, 0.55), 0.06, 0.009, [0, 0.58, -0.158], { turn: [90, 0, 0], sides: 18 });
    kit.rock("leaf", PAINT.moss, [0.26, 0.07, 0.15], [-0.14, 0.76, -0.24], { smooth: true, detail: 1 });
    for (const [x, z] of [[-0.3, 0], [0.28, -0.06], [0.05, -0.02], [-0.12, 0.3], [0.2, 0.26]] as const) tuft(kit, [x, 0, z], 0.15, 9, 0.07);
  },
  "tombstone-cross": (kit) => {
    kit.at([0, 0, -0.7], [0, 0, 3], () => {
      kit.box("stone", shade(PAINT.stone, 0.88), [0.5, 0.11, 0.3], [0, 0, 0], { bevel: 0.02 });
      kit.box("stone", PAINT.stone, [0.14, 0.92, 0.12], [0, 0.1, 0], { bevel: 0.02 });
      kit.box("stone", PAINT.stone, [0.56, 0.14, 0.12], [0, 0.66, 0], { bevel: 0.02 });
      kit.ring("stone", PAINT.stone, 0.18, 0.033, [0, 0.73, 0], { turn: [90, 0, 0], sides: 26 });
    });
    mound(kit, [0.86, 0.24, 1.5], [0, -0.03, 0.22], "#6d4c34");
    kit.around(9, 0, (index) => kit.rock("stone", PAINT.stone, [0.13, 0.09, 0.11], [0, 0, index % 2 ? 0.5 : 0.62], { detail: 1 }));
    for (const [x, color] of [[-0.07, "#e8637a"], [0.03, "#ffffff"], [0.1, "#f2c23c"]] as const) {
      kit.bar("leaf", "#5f8f3d", 0.008, 0.26, [x, 0.16, -0.1], 90 + x * 160, { sides: 4 });
      kit.ball("plain", color, 0.036, [x * 1.5, 0.175, -0.24], { sides: 7 });
    }
  },
  "tombstone-broken": (kit) => {
    kit.box("stone", shade(PAINT.stone, 0.88), [0.68, 0.1, 0.28], [0, 0, -0.26], { bevel: 0.02 });
    kit.slab("stone", PAINT.stone, [[-0.27, 0], [0.27, 0], [0.27, 0.22], [0.14, 0.3], [0.05, 0.24], [-0.1, 0.38], [-0.27, 0.33]], 0.13, [0, 0.09, -0.26], { bevel: 0.016 });
    engraved(kit, [-0.02, 0.24, -0.19], 0.26, 2, shade(PAINT.stone, 0.5));
    kit.at([0.08, 0.065, 0.2], [-88, 0, 24], () => {
      kit.slab("stone", PAINT.stone, [[-0.27, -0.12], [-0.1, -0.04], [0.05, -0.18], [0.14, -0.12], [0.27, -0.2], [0.27, 0.05], [0.17, 0.2], [0, 0.26], [-0.17, 0.2], [-0.27, 0.05]], 0.12, [0, 0, 0], { bevel: 0.016 });
      kit.ring("stone", shade(PAINT.stone, 0.55), 0.06, 0.009, [0, 0.08, 0.062], { turn: [90, 0, 0], sides: 18 });
    });
    for (let index = 0; index < 8; index++) kit.rock("stone", PAINT.stone, [kit.any(0.05, 0.12), 0.06, 0.07], [kit.any(-0.4, 0.4), 0, kit.any(-0.06, 0.44)], { detail: 0 });
    for (const [x, z] of [[-0.32, 0.02], [0.36, -0.04], [-0.24, 0.34]] as const) tuft(kit, [x, 0, z], 0.16, 9, 0.07);
  },
  "grave-open": (kit) => {
    for (const [index, color] of ["#6a4a34", "#49331f", "#2c1f16", "#150f0b"].entries()) kit.box(index < 2 ? "earth" : "plain", color, [0.76 - index * 0.12, 0.004 + index * 0.002, 1.5 - index * 0.14], [-0.24, 0, 0.1], { bevel: 0, vary: 0.02 });
    mound(kit, [0.72, 0.42, 1.5], [0.56, -0.03, 0.08], "#6d4c34");
    kit.at([-0.24, 0, -0.84], [0, 0, 0], () => kit.slab("stone", PAINT.stone, grave(0.46, 0.6), 0.1, [0, 0, 0], { bevel: 0.016 }));
    kit.at([0.6, 0.34, 0.2], [-14, 0, 12], () => shovel(kit), 1.0);
    kit.around(20, 0, (index) => kit.rock("earth", "#6d4c34", [0.1, 0.06, 0.09], [index % 2 ? 0.03 : -0.02, 0, 0.44 + Math.abs(Math.cos(((index * 18) * Math.PI) / 180)) * 0.42], { detail: 0, vary: 0.2 }));
  },
};

/** Somebody made of stone, in a long robe. `size` is the whole height. */
function figure(kit: Kit, spot: Spot, color: string, size: number, { arms = true, head = true } = {}) {
  kit.at(spot, 0, () => {
    kit.turned("stone", color, [[0.17, 0], [0.165, 0.05], [0.12, 0.3], [0.1, 0.5], [0.135, 0.66], [0.13, 0.74], [0.05, 0.8], [0, 0.8]], [0, 0, 0], { sides: 16 });
    // The folds of the robe.
    kit.around(11, 0, () => kit.tube("stone", shade(color, 0.93), [[0, 0.01, 0.166], [0.01, 0.24, 0.128], [0, 0.48, 0.098]], [0.018, 0.006], { sides: 5 }));
    if (head) {
      kit.ball("stone", color, [0.07, 0.085, 0.078], [0, 0.89, 0.005], { sides: 13 });
      kit.ball("stone", shade(color, 0.93), [0.079, 0.08, 0.075], [0, 0.905, -0.018], { sides: 12 });
      kit.ball("stone", color, [0.012, 0.02, 0.015], [0, 0.885, 0.083], { sides: 6 });
    }
    if (arms) for (const x of [-1, 1]) {
      kit.tube("stone", color, [[x * 0.13, 0.71, 0], [x * 0.175, 0.54, 0.03], [x * 0.03, 0.5, 0.14]], [0.044, 0.03], { sides: 8 });
      kit.ball("stone", color, 0.03, [x * 0.02, 0.51, 0.145], { sides: 8 });
    }
  }, size);
}

function plinth(kit: Kit, color: string, side = 0.62, height = 0.2) {
  kit.box("stone", shade(color, 0.92), [side, height * 0.36, side], [0, 0, 0], { bevel: 0.015 });
  kit.box("stone", color, [side * 0.86, height * 0.4, side * 0.86], [0, height * 0.36, 0], { bevel: 0.012 });
  kit.box("stone", shade(color, 0.96), [side * 0.94, height * 0.24, side * 0.94], [0, height * 0.76, 0], { bevel: 0.012 });
}

const feather = (long: number, wide: number): Outline => [[-wide * 0.4, 0], [-wide * 0.5, -long * 0.6], [0, -long], [wide * 0.5, -long * 0.6], [wide * 0.4, 0]];

/** A wing with three rows of feathers. It opens to the side that it says. */
function wing(kit: Kit, color: string, side: number, size: number) {
  kit.tube("stone", color, [[0, 0, 0], [side * 0.18 * size, 0.24 * size, 0], [side * 0.42 * size, 0.3 * size, 0], [side * 0.56 * size, 0.16 * size, 0]], [0.045 * size, 0.022 * size], { sides: 8, steps: 12 });
  for (const [row, count, long] of [[0, 9, 0.62], [1, 8, 0.42], [2, 7, 0.26]] as const) {
    for (let index = 0; index < count; index++) {
      const part = index / (count - 1);
      const [x, y] = [side * (0.05 + part * 0.5) * size, (0.05 + Math.sin(part * 2.2) * 0.25) * size];
      kit.slab("stone", shade(color, 1 - row * 0.03), feather(long * size * (0.75 + Math.sin(part * 2.6) * 0.45), 0.095 * size), 0.018 * size, [x, y, (row + 1) * 0.013 * size], { turn: [0, 0, side * (4 + part * 34)], bevel: 0.004 });
    }
  }
}

function swirl(kit: Kit, color: string, radius: number, arms = 5) {
  const light = mix(color, "#ffffff", 0.45);
  for (const [index, by] of [1, 0.82, 0.64, 0.45, 0.26].entries()) kit.rod("fire", mix(shade(color, 0.42 + index * 0.14), light, index * 0.1), radius * by, 0.004 + index * 0.002, [0, 0, 0], { sides: 34, vary: 0 });
  for (let arm = 0; arm < arms; arm++) {
    for (const [offset, tone, wide] of [[0, light, 0.034], [0.35, color, 0.05]] as const) {
      kit.tube("fire", tone, Array.from({ length: 13 }, (_, index) => {
        const part = index / 12;
        const angle = (arm / arms) * Math.PI * 2 + offset + part * 3.3;
        const far = radius * 0.94 * (1 - part) ** 0.85;
        return [Math.cos(angle) * far, 0.014, Math.sin(angle) * far] as const;
      }), [radius * wide, 0.004], { sides: 5, steps: 26, vary: 0 });
    }
  }
  kit.ball("fire", mix(color, "#ffffff", 0.8), [radius * 0.1, 0.02, radius * 0.1], [0, 0.014, 0], { sides: 12, vary: 0 });
}

const statues: Models = {
  statue: (kit) => {
    const color = PAINT.stone;
    plinth(kit, color);
    kit.at([0, 0.2, 0], 0, () => {
      for (const x of [-1, 1]) {
        kit.tube("stone", color, [[x * 0.075, 0.03, 0.02], [x * 0.075, 0.24, 0.02], [x * 0.055, 0.5, 0]], [0.052, 0.072], { sides: 10 });
        kit.box("stone", color, [0.09, 0.06, 0.17], [x * 0.075, 0, 0.045], { bevel: 0.022 });
        kit.ball("stone", shade(color, 1.05), [0.095, 0.075, 0.095], [x * 0.17, 0.89, 0], { sides: 11 });
        kit.tube("stone", color, [[x * 0.18, 0.86, 0], [x * 0.235, 0.68, 0.04], [x * 0.035, 0.62, 0.18]], [0.052, 0.038], { sides: 8 });
        kit.ball("stone", color, 0.042, [x * 0.022, 0.625, 0.185], { sides: 8 });
      }
      kit.turned("stone", color, [[0.17, 0], [0.13, 0.13], [0.155, 0.32], [0.15, 0.42], [0.06, 0.48], [0, 0.48]], [0, 0.42, 0], { sides: 16 });
      kit.ring("stone", shade(color, 0.8), 0.135, 0.018, [0, 0.55, 0], { sides: 18 });
      kit.ball("stone", color, [0.082, 0.1, 0.09], [0, 1.0, 0.01], { sides: 13 });
      kit.turned("stone", shade(color, 1.05), [[0.095, 0], [0.098, 0.05], [0.075, 0.11], [0, 0.135]], [0, 1.0, 0], { sides: 14 });
      kit.box("stone", shade(color, 1.05), [0.02, 0.1, 0.02], [0, 0.93, 0.095]);
      kit.at([0, 0.72, 0.19], [180, 0, 0], () => sword(kit, [0, 0, 0], [0, 0, 0], 0.92, shade(color, 1.05)));
      kit.sheet("stone", shade(color, 0.9), [0.34, 0.8], (x) => Math.sin(x * 34) * 0.018, [0, 0.46, -0.17], { pieces: [16, 4], turn: [82, 0, 0] });
      kit.sheet("stone", shade(color, 0.9), [0.34, 0.8], (x) => Math.sin(x * 34) * 0.018, [0, 0.46, -0.172], { pieces: [16, 4], turn: [-98, 0, 0] });
    });
  },
  "statue-mage": (kit) => {
    const color = PAINT.stone;
    plinth(kit, color);
    kit.at([0, 0.2, 0], 0, () => {
      figure(kit, [0, 0, 0], color, 1.05, { arms: false });
      // Hat and beard.
      kit.turned("stone", shade(color, 0.94), [[0.17, 0], [0.165, 0.018], [0.085, 0.03], [0.07, 0.1], [0.035, 0.2], [0, 0.27]], [0, 0.985, 0], { sides: 16, turn: [-7, 0, 0] });
      kit.slab("stone", shade(color, 1.08), [[-0.055, 0], [0.055, 0], [0.035, -0.17], [0, -0.26], [-0.035, -0.17]], 0.045, [0, 0.9, 0.085], { turn: [-7, 0, 0], bevel: 0.015 });
      kit.tube("stone", color, [[-0.13, 0.75, 0], [-0.2, 0.58, 0.05], [-0.08, 0.52, 0.17]], [0.05, 0.034], { sides: 8 });
      kit.tube("stone", color, [[0.13, 0.75, 0], [0.24, 0.8, 0.06], [0.27, 0.98, 0.1]], [0.055, 0.034], { sides: 8 });
      kit.ball("stone", color, 0.04, [0.27, 1.0, 0.1], { sides: 8 });
      kit.at([0.27, 0.32, 0.1], [0, 0, 0], () => {
        kit.rod("stone", shade(color, 0.85), 0.018, 1.12, [0, 0, 0], { sides: 8 });
        kit.ring("stone", shade(color, 0.85), 0.055, 0.014, [0, 1.17, 0], { turn: [90, 0, 0], sides: 16 });
        kit.ball("glass", "#a9c8ff", 0.042, [0, 1.17, 0], { sides: 10 });
      });
      kit.box("stone", shade(color, 1.05), [0.16, 0.04, 0.12], [-0.05, 0.52, 0.2], { turn: [18, 0, 0], bevel: 0.01 });
    });
  },
  "statue-angel": (kit) => {
    const color = mix(PAINT.stone, PAINT.marble, 0.55);
    plinth(kit, color);
    kit.at([0, 0.2, 0], 0, () => {
      figure(kit, [0, 0, 0], color, 1.02, { arms: false });
      for (const x of [-1, 1]) {
        kit.tube("stone", color, [[x * 0.13, 0.74, 0], [x * 0.18, 0.62, 0.12], [x * 0.05, 0.86, 0.12]], [0.046, 0.028], { sides: 8, steps: 10 });
        for (let index = 0; index < 4; index++) kit.box("stone", color, [0.017, 0.085, 0.016], [x * (0.014 + index * 0.018), 0.87, 0.105 - index * 0.006], { bevel: 0.006 });
        kit.at([x * 0.05, 0.66, -0.09], [0, x * -22, 0], () => wing(kit, color, x, 0.64));
      }
      kit.around(12, 0, () => kit.ball("stone", shade(color, 0.92), 0.026, [0, 0.95, 0.07], { sides: 6 }));
    });
  },
  "statue-gargoyle": (kit) => {
    const color = PAINT.slate;
    plinth(kit, shade(PAINT.stone, 0.95), 0.66, 0.36);
    kit.at([0, 0.36, 0], 0, () => {
      kit.ball("stone", color, [0.17, 0.2, 0.2], [0, 0.2, -0.05], { sides: 14, turn: [28, 0, 0] });
      for (const x of [-1, 1]) {
        kit.ball("stone", color, [0.085, 0.14, 0.15], [x * 0.17, 0.13, 0], { sides: 11, turn: [-16, 0, 0] });
        kit.tube("stone", color, [[x * 0.13, 0.33, 0.06], [x * 0.18, 0.2, 0.17], [x * 0.11, 0.03, 0.23]], [0.055, 0.04], { sides: 8 });
        for (const step of [-0.03, 0, 0.03]) {
          kit.rod("stone", shade(color, 1.35), [0.013, 0.002], 0.07, [x * 0.11 + step, 0.018, 0.25], { turn: [100, 0, 0], sides: 5 });
          kit.rod("stone", shade(color, 1.35), [0.014, 0.002], 0.07, [x * 0.19 + step, 0.018, 0.13], { turn: [100, 0, 0], sides: 5 });
        }
        // Folded wings.
        kit.at([x * 0.1, 0.36, -0.13], [0, x * 34, x * 6], () => {
          kit.slab("stone", shade(color, 0.88), [[0, 0.06], [x * 0.13, 0.32], [x * 0.25, 0.1], [x * 0.24, -0.2], [x * 0.17, -0.08], [x * 0.13, -0.28], [x * 0.07, -0.12], [x * 0.03, -0.26]], 0.035, [0, 0, 0], { bevel: 0.01 });
          kit.tube("stone", color, [[0, 0.02, 0.01], [x * 0.13, 0.33, 0.02], [x * 0.25, 0.08, 0.02]], [0.026, 0.014], { sides: 6 });
        });
        kit.tube("stone", shade(color, 1.2), [[x * 0.05, 0.56, 0.12], [x * 0.11, 0.66, 0.08], [x * 0.1, 0.74, 0.0]], [0.027, 0.004], { sides: 7 });
        kit.slab("stone", color, [[0, -0.03], [x * 0.12, 0.05], [0, 0.04]], 0.02, [x * 0.075, 0.5, 0.12]);
        kit.ball("plain", "#e8b04a", [0.018, 0.01, 0.01], [x * 0.04, 0.505, 0.237], { sides: 7 });
      }
      kit.ball("stone", color, [0.1, 0.095, 0.11], [0, 0.49, 0.14], { sides: 13 });
      kit.ball("stone", color, [0.065, 0.05, 0.075], [0, 0.45, 0.23], { sides: 10 });
      for (const x of [-0.035, 0.035]) kit.rod("stone", shade(color, 1.5), [0.002, 0.01], 0.04, [x, 0.4, 0.28], { sides: 5 });
      kit.tube("stone", color, [[0, 0.06, -0.2], [0.14, 0.03, -0.27], [0.26, 0.02, -0.14], [0.29, 0.03, 0.02]], [0.04, 0.01], { sides: 7 });
    });
  },
  "statue-broken": (kit) => {
    const color = PAINT.stone;
    plinth(kit, color);
    kit.at([0, 0.2, 0], 0, () => {
      for (const [x, high] of [[-0.09, 0.3], [0.09, 0.18]] as const) {
        kit.rod("stone", color, [0.055, 0.066], high, [x, 0.02, 0], { sides: 10 });
        kit.rock("stone", shade(color, 0.85), [0.13, 0.07, 0.13], [x, high - 0.01, 0], { detail: 1 });
        kit.box("stone", color, [0.1, 0.07, 0.19], [x, 0, 0.04], { bevel: 0.022 });
      }
    });
    // The head, on its side, and pieces of the rest.
    kit.at([0.32, 0.09, 0.32], [10, 30, 96], () => {
      kit.ball("stone", color, [0.092, 0.115, 0.1], [0, 0, 0], { sides: 14 });
      kit.ball("stone", shade(color, 0.92), [0.1, 0.1, 0.098], [0, 0.028, -0.022], { sides: 12 });
      kit.ball("stone", color, [0.016, 0.028, 0.024], [0, -0.005, 0.1], { sides: 6 });
      for (const x of [-0.036, 0.036]) kit.ball("stone", shade(color, 0.6), [0.018, 0.011, 0.01], [x, 0.018, 0.091], { sides: 6 });
      kit.box("stone", shade(color, 0.6), [0.045, 0.008, 0.008], [0, -0.055, 0.087], { bevel: 0 });
    });
    kit.at([-0.33, 0.07, 0.3], [90, 40, 0], () => kit.rod("stone", color, [0.045, 0.036], 0.3, [0, -0.15, 0], { sides: 9 }));
    for (let index = 0; index < 13; index++) kit.rock("stone", color, [kit.any(0.05, 0.15), 0.08, kit.any(0.05, 0.13)], [kit.any(-0.44, 0.44), 0, (index % 2 ? 1 : -1) * kit.any(0.34, 0.46)], { detail: 1 });
  },
  "statue-dragon": (kit) => {
    const color = mix(PAINT.stone, PAINT.slate, 0.4);
    kit.rod("stone", shade(PAINT.stone, 0.9), [1.36, 1.3], 0.12, [0, 0, 0], { sides: 12 });
    kit.rod("stone", PAINT.stone, [1.18, 1.14], 0.1, [0, 0.12, 0], { sides: 12 });
    const spine: Spot[] = [];
    for (let index = 0; index <= 22; index++) {
      // The tail goes around, and the body rises from the middle.
      const part = index / 22;
      const angle = -0.6 + part * 5.6;
      const far = 0.98 - part * 0.62;
      spine.push([Math.cos(angle) * far, 0.27 + Math.max(0, part - 0.45) * 0.75, Math.sin(angle) * far]);
    }
    kit.tube("stone", color, spine, [0.03, 0.27], { sides: 12, steps: 60 });
    const top = spine.at(-1) ?? [0, 0.7, 0];
    const neck: Spot[] = [top, [0.1, 0.95, -0.12], [-0.02, 1.3, 0.02], [0, 1.5, 0.3], [0, 1.44, 0.52]];
    kit.tube("stone", color, neck, [0.27, 0.1], { sides: 12, steps: 24 });
    for (let index = 3; index < 21; index++) {
      const [x, y, z] = spine[index] ?? [0, 0, 0];
      const size = 0.07 + index * 0.006;
      kit.rod("stone", shade(color, 1.2), [size * 0.4, 0.004], size * 1.5, [x, y + 0.02 + index * 0.0105, z], { sides: 5 });
    }
    kit.at([0, 1.42, 0.56], [10, 0, 0], () => {
      kit.ball("stone", color, [0.14, 0.12, 0.18], [0, 0, 0], { sides: 13 });
      kit.box("stone", color, [0.17, 0.08, 0.28], [0, -0.03, 0.2], { bevel: 0.035 });
      kit.box("stone", color, [0.14, 0.045, 0.24], [0, -0.11, 0.17], { turn: [16, 0, 0], bevel: 0.02 });
      for (const x of [-1, 1]) {
        kit.tube("stone", shade(color, 1.25), [[x * 0.08, 0.08, -0.06], [x * 0.14, 0.18, -0.2], [x * 0.13, 0.22, -0.38]], [0.04, 0.005], { sides: 7 });
        kit.ball("plain", "#e8b04a", [0.018, 0.02, 0.03], [x * 0.115, 0.045, 0.09], { sides: 8 });
        kit.ball("stone", shade(color, 0.6), 0.014, [x * 0.045, 0.04, 0.33], { sides: 6 });
        for (let index = 0; index < 4; index++) kit.rod("stone", "#d8d2c6", [0.002, 0.013], 0.045, [x * 0.07, -0.07, 0.13 + index * 0.055], { sides: 5 });
      }
    });
    for (const side of [-1, 1]) {
      kit.at([side * 0.16, 0.86, -0.12], [-24, side * 14, 0], () => {
        const tips = [[0.42, 0.62], [1.02, 0.42], [1.06, -0.02], [0.74, -0.34], [0.34, -0.42]] as const;
        const web: [number, number][] = [[0, 0.02], [0.2, 0.44]];
        for (const [index, [x, y]] of tips.entries()) {
          web.push([x, y]);
          const next = tips[index + 1];
          if (next) web.push([((x + next[0]) / 2) * 0.84, ((y + next[1]) / 2) * 0.84]);
        }
        kit.slab("stone", shade(color, 0.86), web.map(([x, y]) => [x * side, y] as const), 0.04, [0, 0, 0], { bevel: 0.012 });
        kit.tube("stone", color, [[0, 0, 0], [side * 0.2, 0.44, 0.01], [side * 0.42, 0.62, 0]], [0.07, 0.03], { sides: 8 });
        for (const [x, y] of tips.slice(1)) kit.tube("stone", color, [[side * 0.2, 0.44, 0.01], [side * x * 0.65, (y + 0.44) / 2 + 0.05, 0.02], [side * x, y, 0]], [0.035, 0.012], { sides: 6 });
      });
      // Front legs on the edge of the stone.
      kit.tube("stone", color, [[side * 0.2, 0.72, 0.1], [side * 0.36, 0.52, 0.34], [side * 0.3, 0.26, 0.62]], [0.12, 0.06], { sides: 9 });
      for (const step of [-0.07, 0, 0.07]) kit.rod("stone", shade(color, 1.35), [0.026, 0.003], 0.13, [side * 0.3 + step, 0.245, 0.65], { turn: [100, 0, 0], sides: 6 });
    }
  },
  bust: (kit) => {
    const color = PAINT.marble;
    kit.box("stone", PAINT.stone, [0.4, 0.06, 0.4], [0, 0, 0], { bevel: 0.012 });
    kit.box("stone", PAINT.stone, [0.29, 0.5, 0.29], [0, 0.06, 0], { bevel: 0.012 });
    kit.box("stone", shade(PAINT.stone, 0.95), [0.37, 0.055, 0.37], [0, 0.56, 0], { bevel: 0.012 });
    kit.box("metal", PAINT.brass, [0.17, 0.06, 0.01], [0, 0.34, 0.146], { bevel: 0.003 });
    kit.at([0, 0.615, 0], 0, () => {
      kit.turned("stone", color, [[0.075, 0], [0.07, 0.02], [0.035, 0.045], [0.04, 0.07]], [0, 0, 0], { sides: 14 });
      kit.ball("stone", color, [0.17, 0.1, 0.09], [0, 0.14, 0], { sides: 14 });
      kit.rod("stone", color, [0.055, 0.045], 0.1, [0, 0.2, 0], { sides: 11 });
      kit.ball("stone", color, [0.075, 0.095, 0.085], [0, 0.36, 0.008], { sides: 14 });
      kit.ball("stone", shade(color, 0.93), [0.083, 0.083, 0.082], [0, 0.385, -0.018], { sides: 12 });
      kit.ball("stone", color, [0.013, 0.024, 0.02], [0, 0.352, 0.09], { sides: 6 });
      for (const x of [-0.03, 0.03]) kit.ball("stone", shade(color, 0.7), [0.013, 0.008, 0.008], [x, 0.373, 0.083], { sides: 6 });
      kit.ball("stone", shade(color, 0.93), [0.05, 0.06, 0.035], [0, 0.285, 0.065], { sides: 9 });
      for (let index = 0; index < 11; index++) kit.ball("leaf", PAINT.gold, [0.02, 0.012, 0.01], [Math.cos(index * 0.42 + 0.95 + Math.PI) * 0.09, 0.42, Math.sin(index * 0.42 + 0.95 + Math.PI) * -0.087], { sides: 6 });
    });
  },
  column: (kit) => {
    column(kit, 1.5);
    kit.box("stone", shade(PAINT.stone, 0.95), [0.66, 0.08, 0.66], [0, 1.6, 0], { bevel: 0.015 });
    kit.turned("stone", PAINT.stone, [[0.215, 0], [0.24, 0.04], [0.3, 0.1], [0.31, 0.13], [0, 0.13]], [0, 1.48, 0], { sides: 24 });
  },
  "column-broken": (kit) => {
    column(kit, 0.62);
    kit.rock("stone", shade(PAINT.stone, 0.85), [0.4, 0.2, 0.4], [0.02, 0.56, 0], { detail: 2 });
    kit.at([0.24, 0.14, 0.35], [0, 24, 90], () => kit.at([0, -0.18, 0], 0, () => drum(kit, 0.36, 0.14)));
    for (let index = 0; index < 13; index++) kit.rock("stone", PAINT.stone, [kit.any(0.06, 0.17), kit.any(0.05, 0.1), 0.1], [kit.any(-0.45, 0.45), 0, (index % 3 ? -1 : 1) * kit.any(0.3, 0.46)], { detail: 1 });
  },
  obelisk: (kit) => {
    const color = mix(PAINT.slate, PAINT.sand, 0.25);
    kit.box("stone", shade(color, 0.9), [1.3, 0.12, 1.3], [0, 0, 0], { bevel: 0.02 });
    kit.box("stone", color, [0.98, 0.14, 0.98], [0, 0.12, 0], { bevel: 0.02 });
    kit.at([0, 0.26, 0], 45, () => {
      kit.rod("stone", color, [0.46, 0.3], 1.75, [0, 0, 0], { sides: 4 });
      kit.rod("metal", PAINT.gold, [0.3, 0.003], 0.3, [0, 1.75, 0], { sides: 4 });
    });
    for (const turn of [0, 90, 180, 270]) kit.at([0, 0.26, 0], turn, () => {
      for (let index = 0; index < 6; index++) {
        const y = 0.24 + index * 0.25;
        const far = (0.46 - (0.16 * y) / 1.75) * Math.SQRT1_2;
        kit.at([0, y, far + 0.002], [86, 0, 0], () => glyph(kit, [0, 0, 0], 0, 0.17, mix(kit.tint, "#ffe9b0", 0.7), index * 3 + turn / 90, 0.13, 0.006));
      }
    });
  },
  totem: (kit) => {
    const wood = PAINT.oak;
    kit.rock("stone", PAINT.stone, [0.62, 0.12, 0.58], [0, -0.01, 0]);
    const face = (y: number, color: string, mouth: "teeth" | "flat" | "beak") => kit.at([0, y, 0], 0, () => {
      kit.rod("wood", wood, 0.2, 0.46, [0, 0, 0], { sides: 14 });
      kit.rod("wood", color, 0.208, 0.05, [0, 0.41, 0], { sides: 14 });
      kit.box("wood", color, [0.3, 0.05, 0.08], [0, 0.315, 0.17], { bevel: 0.015 });
      for (const x of [-1, 1]) {
        kit.ball("wood", PAINT.cream, [0.055, 0.05, 0.03], [x * 0.085, 0.27, 0.178], { sides: 10 });
        kit.ball("plain", "#1c1410", [0.022, 0.024, 0.014], [x * 0.085, 0.27, 0.205], { sides: 8 });
        kit.box("wood", color, [0.05, 0.15, 0.09], [x * 0.215, 0.18, 0.02], { bevel: 0.02 });
      }
      if (mouth === "beak") {
        kit.rod("wood", PAINT.gold, [0.075, 0.006], 0.2, [0, 0.19, 0.16], { turn: [100, 0, 0], sides: 8 });
        return;
      }
      kit.box("wood", shade(wood, 0.8), [0.06, 0.1, 0.09], [0, 0.17, 0.19], { bevel: 0.02 });
      kit.box("wood", "#4a1f1a", [0.22, 0.08, 0.04], [0, 0.06, 0.175], { bevel: 0.015 });
      if (mouth === "teeth") for (const x of [-0.075, -0.025, 0.025, 0.075]) kit.box("wood", PAINT.cream, [0.032, 0.032, 0.015], [x, 0.108, 0.194], { bevel: 0.005 });
      else kit.box("wood", PAINT.cream, [0.19, 0.022, 0.012], [0, 0.09, 0.194], { bevel: 0.004 });
    });
    face(0.08, "#b0432f", "teeth");
    face(0.54, "#3f7f8a", "flat");
    face(1.0, "#c98a2e", "beak");
    for (const x of [-1, 1]) kit.slab("wood", "#b0432f", [[0, 0], [x * 0.36, 0.14], [x * 0.42, 0.04], [x * 0.33, 0.02], [x * 0.35, -0.08], [x * 0.24, -0.06], [x * 0.22, -0.15], [0, -0.13]], 0.04, [x * 0.16, 1.3, -0.04]);
    for (const [x, lean] of [[-0.08, 14], [0, 0], [0.08, -14]] as const) kit.slab("wood", kit.oneOf(["#3f7f8a", "#c98a2e", "#b0432f"]), feather(-0.24, 0.07), 0.016, [x, 1.44, 0], { turn: [0, 0, lean] });
  },
};

function drum(kit: Kit, height: number, radius: number) {
  kit.rod("stone", shade(PAINT.stone, 0.8), radius * 0.93, height, [0, 0, 0], { sides: 20 });
  kit.around(14, radius * 0.93, () => kit.rod("stone", PAINT.stone, radius * 0.16, height, [0, 0, 0], { sides: 6 }));
}

function column(kit: Kit, height: number) {
  kit.box("stone", shade(PAINT.stone, 0.92), [0.68, 0.09, 0.68], [0, 0, 0], { bevel: 0.018 });
  kit.turned("stone", PAINT.stone, [[0.3, 0], [0.31, 0.03], [0.28, 0.06], [0.27, 0.09], [0.24, 0.11], [0, 0.11]], [0, 0.09, 0], { sides: 26 });
  kit.at([0, 0.19, 0], 0, () => drum(kit, height - 0.19, 0.22));
}

/** A stone arch that looks to the front, with a round or a pointed hole. */
function gate(kit: Kit, color: string, inner: number, y: number, thick: number, deep: number, stones = 13, lowest = -0.32) {
  for (let index = 0; index <= stones; index++) {
    const angle = Math.PI * (lowest + (index / stones) * (1 - lowest * 2));
    const wide = ((inner + thick / 2) * Math.PI * (1 - lowest * 2)) / stones - 0.012;
    kit.at([Math.cos(angle) * inner, y + Math.sin(angle) * inner, 0], [0, 0, (angle * 180) / Math.PI - 90], () => kit.box("stone", color, [wide, thick * kit.any(0.95, 1.06), deep], [0, 0, 0], { vary: 0.13, bevel: 0.02 }));
  }
}

const standing = (kit: Kit, spot: Spot, build: () => void) => kit.at(spot, [90, 0, 0], build);

const portals: Models = {
  portal: (kit) => {
    const color = PAINT.stone;
    for (const [z, y] of [[0.34, 0.06], [0.16, 0.12]] as const) kit.box("stone", shade(color, 0.92), [1.7 - z * 0.4, y, 0.4], [0, 0, z], { bevel: 0.016 });
    kit.box("stone", shade(color, 0.92), [1.7, 0.12, 0.6], [0, 0, -0.1], { bevel: 0.016 });
    gate(kit, color, 0.66, 0.8, 0.2, 0.3);
    for (const [index, angle] of [-22, 30, 90, 150, 202].entries()) {
      const at = (angle * Math.PI) / 180;
      kit.at([Math.cos(at) * 0.76, 0.8 + Math.sin(at) * 0.76, 0.155], [90, 0, 0], () => glyph(kit, [0, 0, 0], 0, 0.13, mix(kit.tint, "#ffffff", 0.45), index * 2, 0.15, 0.01));
    }
    standing(kit, [0, 0.8, 0], () => swirl(kit, kit.tint, 0.67));
    standing(kit, [0, 0.8, -0.006], () => kit.at([0, 0, 0], [180, 0, 0], () => swirl(kit, kit.tint, 0.67)));
    kit.light([0, 0.8, 0.45]);
  },
  "portal-ring": (kit) => {
    const metal = PAINT.brass;
    kit.rod("stone", PAINT.slate, [0.62, 0.56], 0.08, [0, 0, 0], { sides: 8 });
    kit.rod("fire", mix(kit.tint, "#ffffff", 0.3), 0.36, 0.006, [0, 0.08, 0], { sides: 28, vary: 0 });
    standing(kit, [0, 0.98, 0], () => {
      kit.ring("metal", metal, 0.76, 0.055, [0, 0, 0], { sides: 48 });
      kit.ring("metal", PAINT.steel, 0.66, 0.024, [0, 0, 0], { sides: 44 });
      kit.around(12, 0.76, (index) => {
        kit.box("metal", index % 3 ? PAINT.steel : metal, [0.09, 0.15, 0.07], [0, -0.075, 0], { bevel: 0.015 });
        if (index % 3 === 0) kit.rod("fire", mix(kit.tint, "#ffffff", 0.5), 0.026, 0.17, [0, -0.085, 0], { sides: 8, vary: 0 });
      });
      swirl(kit, kit.tint, 0.63, 6);
      kit.at([0, -0.006, 0], [180, 0, 0], () => swirl(kit, kit.tint, 0.63, 6));
    });
    kit.ring("metal", metal, 0.92, 0.014, [0, 0.98, 0], { turn: [24, 0, 18], sides: 54 });
    kit.light([0, 0.98, 0.45]);
  },
  "portal-infernal": (kit) => {
    const rock = PAINT.obsidian;
    kit.rock("stone", rock, [1.86, 0.2, 0.96], [0, -0.03, 0], { detail: 3 });
    for (const side of [-1, 1]) {
      kit.tube("stone", rock, [[side * 0.62, 0, 0], [side * 0.86, 0.6, 0], [side * 0.74, 1.24, 0], [side * 0.3, 1.66, 0.04], [side * 0.08, 1.9, 0.08]], [0.2, 0.02], { sides: 8, steps: 22 });
      for (const [y, x, long, lean] of [[0.4, 0.94, 0.3, -58], [0.82, 0.96, 0.34, -40], [1.22, 0.86, 0.3, -18]] as const) kit.rod("stone", shade(rock, 1.4), [0.06, 0.004], long, [side * (x - 0.05), y, 0], { turn: [0, 0, side * lean], sides: 6 });
      kit.tube("fire", "#ff6a1e", [[side * 0.56, 0.2, 0.15], [side * 0.72, 0.6, 0.155], [side * 0.62, 1.0, 0.13], [side * 0.5, 1.3, 0.1]], [0.016, 0.005], { sides: 4, vary: 0 });
      kit.flame([side * 0.7, 0.1, 0.36], 0.24);
    }
    skull(kit, [0, 1.5, 0.05], 0, 1.7, "#d8ccb0");
    for (const side of [-1, 1]) kit.tube("stone", "#5a4a44", [[side * 0.09, 1.72, 0.05], [side * 0.26, 1.82, 0.05], [side * 0.28, 2.0, 0.09]], [0.045, 0.005], { sides: 7 });
    for (const back of [0, 180]) kit.at([0, 0.76, back ? -0.004 : 0], back, () => {
      for (const [index, color] of ["#7a1408", "#c2320e", "#f0641a", "#ffa03a", "#ffe08a"].entries()) {
        const by = 1 - index * 0.19;
        kit.slab("fire", color, [[0, -0.68], [0.46, -0.6], [0.68, -0.1], [0.62, 0.36], [0.28, 0.72], [0, 0.86], [-0.28, 0.72], [-0.62, 0.36], [-0.68, -0.1], [-0.46, -0.6]].map(([x, y]) => [(x ?? 0) * by + Math.sin(index * 2 + (y ?? 0) * 7) * 0.03 * index, (y ?? 0) * by] as const), 0.004, [0, 0, index * 0.004], { bevel: 0, vary: 0 });
      }
    });
    kit.light([0, 0.75, 0.55]);
  },
  "portal-fey": (kit) => {
    const bark = "#7a6248";
    for (const side of [-1, 1]) {
      kit.tube("wood", bark, [[side * 0.72, 0, 0], [side * 0.86, 0.5, 0.02], [side * 0.7, 1.1, -0.02], [side * 0.2, 1.56, 0.04], [side * -0.3, 1.66, 0]], [0.16, 0.03], { sides: 9, steps: 26 });
      kit.tube("wood", shade(bark, 0.85), [[side * 0.6, 0, 0.08], [side * 0.92, 0.42, -0.08], [side * 0.76, 0.9, 0.1], [side * 0.5, 1.32, -0.04]], [0.07, 0.03], { sides: 7, steps: 20 });
      kit.at([side * 0.74, 0, 0], 0, () => kit.around(5, 0, () => kit.tube("wood", bark, [[0, 0.24, 0.1], [0.02, 0.08, 0.22], [0, 0, 0.36]], [0.07, 0.015], { sides: 6 }), 40));
      for (const [x, y, size] of [[0.92, 0.82, 0.2], [0.74, 1.26, 0.26], [0.36, 1.62, 0.26]] as const) kit.foliage(kit.tint, [size, size * 0.8, size], [side * x, y, 0], { leaves: 90, leaf: 0.075 });
    }
    const inside = Array.from({ length: 22 }, (_, index) => {
      const angle = (index / 22) * Math.PI * 2;
      return [Math.cos(angle) * 0.68, 0.76 + Math.sin(angle) * 0.72] as const;
    });
    for (const back of [0, 180]) kit.at([0, 0, back ? -0.004 : 0], back, () => {
      // The other forest: sky, hills and trees.
      kit.slab("fire", mix(kit.tint, "#ffffff", 0.62), inside, 0.004, [0, 0, 0], { bevel: 0, vary: 0 });
      kit.slab("fire", mix(kit.tint, "#ffffcc", 0.75), Array.from({ length: 16 }, (_, index) => [0.16 + Math.cos(index * 0.3927) * 0.13, 1.06 + Math.sin(index * 0.3927) * 0.13] as const), 0.004, [0, 0, 0.004], { bevel: 0, vary: 0 });
      kit.slab("fire", mix(kit.tint, "#9ad0c0", 0.4), [[-0.66, 0.6], [-0.62, 0.42], [-0.4, 0.17], [0, 0.05], [0.4, 0.17], [0.62, 0.42], [0.67, 0.68], [0.3, 0.8], [-0.1, 0.62], [-0.4, 0.74]], 0.004, [0, 0, 0.007], { bevel: 0, vary: 0 });
      kit.slab("fire", shade(kit.tint, 0.62), [[-0.62, 0.42], [-0.4, 0.17], [0, 0.05], [0.4, 0.17], [0.6, 0.4], [0.2, 0.46], [-0.2, 0.38]], 0.004, [0, 0, 0.01], { bevel: 0, vary: 0 });
      for (const [x, y, high] of [[-0.42, 0.4, 0.5], [-0.24, 0.36, 0.36], [0.36, 0.4, 0.46], [0.5, 0.42, 0.3]] as const) {
        kit.slab("fire", "#2f5a3a", [[x - 0.014, y], [x + 0.014, y], [x + 0.014, y + high * 0.4], [x - 0.014, y + high * 0.4]], 0.003, [0, 0, 0.013], { bevel: 0, vary: 0 });
        kit.slab("fire", shade(kit.tint, 0.8), [[x - high * 0.2, y + high * 0.3], [x + high * 0.2, y + high * 0.3], [x, y + high]], 0.003, [0, 0, 0.015], { bevel: 0, vary: 0 });
      }
    });
    for (let index = 0; index < 16; index++) kit.ball("fire", mix(kit.tint, "#ffffff", 0.7), 0.012, [kit.any(-0.7, 0.7), kit.any(0.2, 1.4), kit.any(0.1, 0.5)], { sides: 5 });
    for (const [x, z] of [[-0.6, 0.4], [0.62, 0.36], [0, 0.26], [-0.2, 0.34], [0.3, 0.3]] as const) tuft(kit, [x, 0, z], 0.16, 9, 0.08);
    kit.light([0, 0.78, 0.45]);
  },
  "portal-floor": (kit) => {
    kit.grounded = false;
    kit.around(18, 0.86, () => kit.box("stone", PAINT.slate, [0.29, 0.05, 0.18], [0, 0, 0], { vary: 0.16, bevel: 0.012 }));
    kit.at([0, 0.012, 0], 0, () => swirl(kit, kit.tint, 0.8, 7));
    kit.around(9, 0.86, (index) => glyph(kit, [0, 0.051, 0], 180, 0.1, mix(kit.tint, "#ffffff", 0.45), index * 2 + 1, 0.16));
    kit.around(6, 0.55, () => shard(kit, kit.tint, 0.02, 0.1, [0, kit.any(0.15, 0.4), 0], [kit.any(-20, 20), 0, kit.any(-20, 20)]), 15);
    kit.light([0, 0.45, 0]);
  },
  mirror: (kit) => {
    for (const x of [-1, 1]) {
      kit.box("wood", PAINT.walnut, [0.07, 0.06, 0.44], [x * 0.36, 0, 0], { bevel: 0.018 });
      kit.turned("wood", PAINT.walnut, [[0.035, 0], [0.028, 0.1], [0.036, 0.3], [0.024, 0.6], [0.034, 0.7]], [x * 0.36, 0.05, 0], { sides: 10 });
      kit.ball("metal", PAINT.gold, 0.035, [x * 0.36, 0.78, 0], { sides: 9 });
    }
    kit.at([0, 0.72, 0], [-6, 0, 0], () => {
      const oval = (by: number): Outline => Array.from({ length: 30 }, (_, index) => [Math.cos((index / 30) * Math.PI * 2) * 0.3 * by, Math.sin((index / 30) * Math.PI * 2) * 0.54 * by] as const);
      kit.slab("metal", PAINT.gold, oval(1.1), 0.07, [0, 0, 0], { bevel: 0.022 });
      for (const [index, color] of [shade(kit.tint, 0.62), kit.tint, mix(kit.tint, "#ffffff", 0.45)].entries()) kit.slab("fire", color, oval(0.92 - index * 0.2).map(([x, y]) => [x - index * 0.03, y + index * 0.05] as const), 0.004, [0, 0, 0.037 + index * 0.003], { bevel: 0, vary: 0 });
      // The other room: a door with light behind.
      kit.slab("fire", "#33505e", [[-0.07, -0.26], [0.09, -0.26], [0.09, 0.06], [0.01, 0.14], [-0.07, 0.06]], 0.003, [0, 0, 0.046], { bevel: 0, vary: 0 });
      kit.slab("fire", "#fff0c0", [[-0.03, -0.26], [0.055, -0.26], [0.055, 0.03], [0.012, 0.08], [-0.03, 0.03]], 0.003, [0, 0, 0.049], { bevel: 0, vary: 0 });
      for (let index = 0; index < 16; index++) {
        const angle = (index / 16) * Math.PI * 2;
        kit.ball("metal", PAINT.gold, 0.03, [Math.cos(angle) * 0.33, Math.sin(angle) * 0.58, 0.02], { sides: 7 });
      }
      gem(kit, [0, 0.58, 0.02], "#7fd0e8", 0.05);
    });
    kit.light([0, 0.72, 0.4]);
  },
};

const RISE = 1.12;
const stairs: Models = {
  stairs: (kit) => {
    // Painted as a hole: each step is darker than the last one.
    const steps = 8;
    for (let index = 0; index < steps; index++) {
      const z = 0.86 - index * 0.215;
      const tone = Math.max(0.06, 0.95 - index * 0.125);
      kit.box(index < 5 ? "stone" : "plain", shade(PAINT.stone, tone), [1.52, 0.012, 0.2], [0, 0, z - 0.1], { bevel: 0, vary: 0.02 });
      kit.box("plain", shade(PAINT.stone, tone * 0.32), [1.52, 0.013, 0.05], [0, 0, z - 0.2], { bevel: 0, vary: 0 });
    }
    for (const x of [-1, 1]) for (let index = 0; index < 5; index++) kit.box("stone", PAINT.stone, [0.2, 0.13, 0.37], [x * 0.86, 0, -0.74 + index * 0.38], { vary: 0.14, bevel: 0.018 });
    for (let index = 0; index < 4; index++) kit.box("stone", PAINT.stone, [0.47, 0.13, 0.16], [-0.72 + index * 0.48, 0, -0.9], { vary: 0.14, bevel: 0.018 });
  },
  "stairs-up": (kit) => {
    const steps = 7;
    for (let index = 0; index < steps; index++) {
      const [high, deep] = [RISE / steps, 1.8 / steps];
      const z = 0.9 - index * deep;
      kit.box("stone", shade(PAINT.stone, 0.92), [1.5, high * (index + 1) - 0.04, deep], [0, 0, z - deep / 2], { bevel: 0, vary: 0.05 });
      for (let stone = 0; stone < 3; stone++) kit.box("stone", PAINT.stone, [0.5 - 0.008, 0.05, deep + 0.035], [-0.5 + stone * 0.5, high * (index + 1) - 0.045, z - deep / 2 + 0.012], { bevel: 0.012, vary: 0.12 });
    }
    for (const x of [-1, 1]) {
      kit.slab("stone", shade(PAINT.stone, 0.96), [[-0.95, 0], [0.95, 0], [0.95, 0.2], [-0.7, RISE + 0.16], [-0.95, RISE + 0.16]], 0.18, [x * 0.84, 0, 0], { turn: [0, -90, 0], bevel: 0.02 });
      kit.box("stone", PAINT.stone, [0.24, 0.34, 0.24], [x * 0.84, 0, 0.84], { bevel: 0.02 });
      kit.ball("stone", PAINT.stone, 0.1, [x * 0.84, 0.42, 0.84], { sides: 12 });
    }
    kit.rest(RISE);
  },
  "stairs-wood": (kit) => {
    const steps = 8;
    for (let index = 0; index < steps; index++) {
      const y = (RISE / steps) * (index + 1);
      const z = 0.86 - index * 0.232;
      kit.box("wood", PAINT.oak, [1.14, 0.045, 0.27], [0, y - 0.045, z - 0.1], { vary: 0.13 });
      kit.box("wood", shade(PAINT.oak, 0.55), [1.1, RISE / steps - 0.045, 0.02], [0, y - RISE / steps, z - 0.02], { bevel: 0 });
    }
    for (const x of [-1, 1]) {
      kit.slab("wood", PAINT.walnut, [[-0.95, RISE - 0.18], [-0.95, RISE + 0.03], [0.93, 0.13], [0.93, 0], [0.82, 0]], 0.06, [x * 0.6, 0, 0], { turn: [0, -90, 0] });
      for (let index = 0; index < 5; index++) {
        const z = 0.82 - index * 0.42;
        const y = ((0.93 - z) / 1.88) * (RISE - 0.1);
        kit.box("wood", PAINT.walnut, [index % 4 ? 0.035 : 0.075, 0.46, index % 4 ? 0.035 : 0.075], [x * 0.6, y, z]);
      }
      kit.at([x * 0.6, 0.54, 0.82], [((Math.atan2(RISE - 0.1, 1.88)) * 180) / Math.PI, 0, 0], () => kit.box("wood", PAINT.walnut, [0.07, 0.05, 1.98], [0, -0.02, -0.92]));
    }
    for (const x of [-0.5, 0.5]) kit.box("wood", PAINT.walnut, [0.08, RISE - 0.05, 0.08], [x, 0, -0.88]);
    kit.rest(RISE);
  },
  "stairs-spiral": (kit) => {
    const steps = 15;
    kit.rod("stone", shade(PAINT.stone, 0.9), 0.95, 0.03, [0, 0, 0], { sides: 34 });
    kit.rod("stone", PAINT.stone, 0.13, 1.62, [0, 0, 0], { sides: 16 });
    kit.ball("stone", PAINT.stone, 0.15, [0, 1.66, 0], { sides: 14 });
    for (let index = 0; index < steps; index++) {
      const [turn, y] = [index * 22, ((index + 1) / steps) * 1.16];
      kit.at([0, 0, 0], turn, () => {
        const half = (12.5 * Math.PI) / 180;
        const wedge = (radius: number) => [[Math.sin(-half) * radius, -Math.cos(half) * radius], [0, -radius], [Math.sin(half) * radius, -Math.cos(half) * radius]] as const;
        kit.slab("stone", PAINT.stone, [[-0.05, -0.1], ...wedge(0.92), [0.05, -0.1]], 0.07, [0, y - 0.035, 0], { turn: [-90, 0, 0], vary: 0.12, bevel: 0.01 });
        kit.slab("stone", shade(PAINT.stone, 0.62), [[-0.05, -0.1], ...wedge(0.84), [0.05, -0.1]], Math.max(0.02, Math.min(0.26, y - 0.07)), [0, y - 0.07 - Math.max(0.02, Math.min(0.26, y - 0.07)) / 2, 0], { turn: [-90, 0, 0], bevel: 0 });
        kit.rod("metal", PAINT.dark, 0.012, 0.42, [0, y, 0.86], { sides: 6 });
      });
    }
    kit.tube("metal", PAINT.dark, Array.from({ length: steps }, (_, index) => {
      const turn = (index * 22 * Math.PI) / 180;
      return [-Math.sin(turn) * 0.86, ((index + 1) / steps) * 1.16 + 0.42, Math.cos(turn) * 0.86] as const;
    }), 0.022, { sides: 7, steps: 60 });
  },
  ladder: (kit) => {
    kit.at([0, 0, 0.06], [-20, 0, 0], () => {
      for (const x of [-0.19, 0.19]) kit.box("wood", PAINT.oak, [0.05, 1.4, 0.05], [x, 0, 0]);
      for (let index = 0; index < 7; index++) {
        kit.bar("wood", PAINT.pine, 0.02, 0.42, [0, 0.14 + index * 0.19, 0], 0);
        for (const x of [-0.19, 0.19]) kit.at([x, 0.14 + index * 0.19, 0], [0, 0, 90], () => kit.ring("cloth", PAINT.rope, 0.03, 0.008, [0, 0, 0], { sides: 8 }));
      }
    });
  },
  trapdoor: (kit) => {
    kit.box("wood", PAINT.walnut, [0.94, 0.025, 0.94], [0, 0, 0], { bevel: 0.008 });
    kit.box("plain", "#1c140f", [0.8, 0.027, 0.8], [0, 0, 0], { bevel: 0 });
    kit.at([0, 0.012, 0], 90, () => planks(kit, PAINT.oak, [0.78, 0.03, 0.78], [0, 0, 0], 5, 0));
    for (const z of [-0.24, 0.24]) {
      kit.box("metal", PAINT.dark, [0.68, 0.012, 0.075], [-0.04, 0.04, z], { bevel: 0.004 });
      kit.bar("metal", PAINT.dark, 0.022, 0.1, [-0.4, 0.045, z], 90);
      nails(kit, [-0.26, -0.04, 0.18].map((x) => [x, 0.053, z] as Spot), 0.013, PAINT.iron);
    }
    kit.box("metal", PAINT.dark, [0.09, 0.01, 0.09], [0.26, 0.04, 0], { bevel: 0.003 });
    kit.ring("metal", PAINT.iron, 0.075, 0.013, [0.2, 0.058, 0], { sides: 18 });
  },
  stage: (kit) => {
    const y = 0.3;
    kit.rest(y, [-1.93, -1.98, 1.93, 1.28]);
    kit.box("wood", shade(PAINT.walnut, 0.6), [3.7, y - 0.05, 3.1], [0, 0, -0.35], { bevel: 0 });
    for (let index = 0; index < 13; index++) kit.box("wood", PAINT.pine, [0.29, y - 0.05, 0.03], [-1.77 + index * 0.295, 0, 1.215], { vary: 0.14 });
    planks(kit, PAINT.oak, [3.86, 0.055, 3.26], [0, y - 0.05, -0.35], 15, 0.02);
    for (const x of [-1.86, 1.86]) for (const z of [-1.9, 1.2]) kit.box("wood", PAINT.walnut, [0.13, y + 0.04, 0.13], [x, 0, z]);
    for (const [z, high] of [[1.42, 0.2], [1.64, 0.1]] as const) kit.box("wood", PAINT.oak, [0.95, high, 0.24], [0, 0, z], { bevel: 0.01 });
    // A curtain that is open.
    for (const x of [-1.86, 1.86]) kit.box("wood", PAINT.walnut, [0.1, 1.42, 0.1], [x, y, -1.86]);
    kit.box("wood", PAINT.walnut, [3.9, 0.09, 0.09], [0, y + 1.38, -1.86]);
    for (const x of [-1.42, 1.42]) drape(kit, PAINT.red, 0.84, 1.36, [x, y + 0.01, -1.8], 5, 0.06);
    kit.box("cloth", PAINT.red, [3.76, 0.2, 0.05], [0, y + 1.2, -1.78], { bevel: 0.015 });
    kit.box("cloth", PAINT.gold, [3.76, 0.03, 0.055], [0, y + 1.2, -1.78], { bevel: 0 });
  },
};

/** The two sides of a tent with its ridge from the back to the front. */
function ridge(kit: Kit, color: string, width: number, depth: number, height: number, z = 0) {
  for (const side of [-1, 1]) {
    const slope = (Math.atan2(height, width / 2) * 180) / Math.PI;
    const long = Math.hypot(height, width / 2);
    kit.at([0, height, z], [0, 0, side * -slope], () => {
      kit.sheet("cloth", color, [long, depth], (x, deep) => -Math.sin(((x / long) + 0.5) * Math.PI) * Math.sin(((deep / depth) + 0.5) * Math.PI) * 0.035, [(side * long) / 2, 0, 0], { pieces: [10, 10] });
      for (const at of [-0.5, 0.5]) kit.box("cloth", shade(color, 0.75), [long, 0.014, 0.05], [(side * long) / 2, -0.005, depth * at * 0.97], { bevel: 0 });
    });
  }
}

function pegs(kit: Kit, spots: readonly (readonly [from: Spot, x: number, z: number])[]) {
  for (const [from, x, z] of spots) {
    rope(kit, [from, [(from[0] + x) / 2, from[1] / 2 - 0.02, (from[2] + z) / 2], [x, 0.03, z]], 0.008);
    kit.rod("wood", PAINT.walnut, [0.012, 0.018], 0.09, [x, 0, z], { sides: 6 });
  }
}

function roundWall(kit: Kit, radius: number, height: number, color: (index: number) => string, count: number, open: number) {
  for (let index = 0; index < count; index++) {
    const turn = (index + 0.5) * (360 / count);
    // The door looks to the front.
    if (turn < open / 2 || turn > 360 - open / 2) continue;
    kit.at([0, 0, 0], turn, () => kit.box("cloth", color(index), [(radius * Math.PI * 2) / count + 0.004, height, 0.03], [0, 0, radius], { bevel: 0, vary: 0.05 }));
  }
}

function roundRoof(kit: Kit, radius: number, y: number, height: number, color: (index: number) => string, count: number, flare = 0) {
  for (let index = 0; index < count; index++) {
    const half = Math.PI / count;
    kit.at([0, 0, 0], (index + 0.5) * (360 / count), () => {
      const slope = Math.atan2(height, radius);
      const long = Math.hypot(height, radius);
      kit.at([0, y + height, 0], [(slope * 180) / Math.PI, 0, 0], () => {
        kit.slab("cloth", color(index), [[0, 0], [Math.tan(half) * radius * 1.01, -long], [-Math.tan(half) * radius * 1.01, -long]], 0.02, [0, 0, 0], { turn: [-90, 0, 0], bevel: 0, vary: 0.05 });
        if (flare > 0) kit.slab("cloth", color(index), [[-Math.tan(half) * radius, 0], [Math.tan(half) * radius, 0], [Math.tan(half) * radius, -flare * 0.6], [0, -flare], [-Math.tan(half) * radius, -flare * 0.6]], 0.016, [0, -0.005, long], { turn: [(-slope * 180) / Math.PI, 0, 0], bevel: 0, vary: 0.05 });
      });
    });
  }
}

/** A counter under an awning, with room for somebody behind it. */
function stall(kit: Kit, goods: () => void) {
  for (const x of [-1.24, 1.24]) for (const [z, high] of [[-0.95, 1.46], [0.5, 1.1]] as const) kit.box("wood", PAINT.walnut, [0.09, high, 0.09], [x, 0, z]);
  for (const [z, high] of [[-0.95, 1.44], [0.5, 1.07]] as const) kit.box("wood", PAINT.walnut, [2.6, 0.07, 0.07], [0, high, z]);
  kit.at([0, 1.6, -1.05], 0, () => {
    const stripes = 12;
    const [width, depth, slope] = [2.76, 2.02, 13];
    kit.at([0, 0, 0], [slope, 0, 0], () => {
      for (let index = 0; index < stripes; index++) {
        const tone = index % 2 ? "#f3ead6" : kit.tint;
        const x = -width / 2 + (width / stripes) * (index + 0.5);
        kit.sheet("cloth", tone, [width / stripes, depth], (_x, z) => -Math.sin((z / depth + 0.5) * Math.PI) * 0.05, [x, 0, depth / 2], { pieces: [1, 8], vary: 0.03 });
        kit.at([x, 0, depth], [-slope, 0, 0], () => kit.slab("cloth", tone, [[-width / stripes / 2, 0], [width / stripes / 2, 0], [width / stripes / 2, -0.1], [0, -0.18], [-width / stripes / 2, -0.1]], 0.012, [0, 0, 0], { bevel: 0, vary: 0.03 }));
      }
    });
  });
  boards(kit, PAINT.pine, [2.5, TABLE - 0.06, 0.04], [0, 0.02, 0.62], 13);
  for (const x of [-1.2, 1.2]) boards(kit, PAINT.pine, [0.04, TABLE - 0.06, 0.56], [x, 0.02, 0.34], 1);
  planks(kit, PAINT.oak, [2.62, 0.05, 0.72], [0, TABLE - 0.05, 0.36], 4, 0.01);
  kit.at([0, 0, -0.86], 0, () => {
    planks(kit, PAINT.oak, [2.3, 0.035, 0.3], [0, 0.4, 0], 2, 0);
    for (const x of [-1.05, 1.05]) kit.box("wood", PAINT.walnut, [0.06, 0.4, 0.26], [x, 0, 0]);
  });
  kit.at([0, TABLE, 0.36], 0, goods);
  kit.rest(TABLE, [-1.3, 0, 1.3, 0.72]);
}

/** What is on the shelf at the back of a stall. */
const behind = (kit: Kit, build: () => void) => kit.at([0, 0.435 - TABLE, -1.22], 0, build);

const tents: Models = {
  tent: (kit) => {
    const color = kit.tint;
    ridge(kit, color, 1.5, 1.6, 0.98, -0.1);
    kit.slab("cloth", shade(color, 0.85), [[-0.75, 0], [0.75, 0], [0, 0.98]], 0.012, [0, 0, -0.89], { bevel: 0 });
    // The two flaps of the door, folded back.
    for (const side of [-1, 1]) kit.slab("cloth", shade(color, 1.12), [[side * 0.74, 0], [side * 0.36, 0], [side * 0.26, 0.3], [0, 0.96], [side * 0.12, 0.8]], 0.014, [0, 0, 0.7], { turn: [0, side * -10, 0], bevel: 0 });
    kit.box("cloth", "#4a3a30", [1.3, 0.012, 1.5], [0, 0, -0.1], { bevel: 0 });
    for (const z of [-0.92, 0.72]) kit.rod("wood", PAINT.oak, 0.025, 1.08, [0, 0, z], { sides: 8 });
    kit.box("cloth", PAINT.red, [0.3, 0.07, 1.0], [-0.28, 0.01, -0.2], { bevel: 0.03 });
    pegs(kit, [[[0, 1.02, 0.72], 0.5, 0.96], [[0, 1.02, 0.72], -0.5, 0.96], [[0, 1.02, -0.92], 0.6, -0.98], [[0, 1.02, -0.92], -0.6, -0.98]]);
  },
  "tent-large": (kit) => {
    const color = (index: number) => (index % 2 ? "#f3ead6" : kit.tint);
    kit.rod("cloth", "#5a4a3c", 1.56, 0.012, [0, 0, 0], { sides: 40 });
    roundWall(kit, 1.55, 0.92, color, 24, 60);
    roundRoof(kit, 1.66, 0.9, 0.92, color, 24, 0.16);
    kit.rod("wood", PAINT.walnut, 0.045, 2.0, [0, 0, 0], { sides: 9 });
    kit.ball("metal", PAINT.gold, 0.07, [0, 1.98, 0], { sides: 10 });
    kit.slab("cloth", kit.tint, [[0, 0], [0.42, 0.08], [0, 0.18]], 0.01, [0.02, 2.03, 0], { bevel: 0 });
    for (const side of [-1, 1]) {
      kit.rod("wood", PAINT.walnut, 0.035, 0.98, [side * 0.8, 0, 1.36], { sides: 8 });
      kit.tube("cloth", kit.tint, [[side * 0.74, 0.9, 1.36], [side * 0.66, 0.5, 1.42], [side * 0.76, 0.04, 1.4]], [0.05, 0.1], { sides: 8 });
    }
    kit.around(10, 0, () => pegs(kit, [[[0, 0.9, 1.6], 0, 1.93]]), 36);
  },
  "tent-lean": (kit) => {
    for (const x of [-0.8, 0.8]) kit.rod("wood", PAINT.oak, [0.034, 0.026], 1.0, [x, 0, 0.42], { sides: 8 });
    kit.bar("wood", PAINT.oak, 0.026, 1.74, [0, 0.97, 0.42]);
    const [low, high] = [-0.82, 0.44];
    kit.sheet("cloth", kit.tint, [1.72, high - low], (x, z) => {
      const part = z / (high - low) + 0.5;
      return part * 0.98 - Math.sin(part * Math.PI) * 0.06 * (1 - (x / 1.1) ** 2) + 0.01;
    }, [0, 0, (low + high) / 2], { pieces: [12, 12] });
    kit.box("cloth", shade(kit.tint, 0.7), [1.74, 0.03, 0.05], [0, 0.97, 0.45], { bevel: 0.008 });
    pegs(kit, [[[-0.8, 0.98, 0.42], -0.92, 0.93], [[0.8, 0.98, 0.42], 0.92, 0.93]]);
    for (const x of [-0.84, 0, 0.84]) kit.rock("stone", PAINT.stone, [0.17, 0.12, 0.15], [x, 0, -0.84], { detail: 1 });
    kit.box("cloth", "#7d5a45", [0.5, 0.05, 1.02], [-0.32, 0, -0.1], { bevel: 0.022 });
    kit.bar("cloth", PAINT.linen, 0.065, 0.42, [-0.32, 0.1, -0.5]);
    backpack(kit, [0.44, 0, -0.24], -16, "#7a5a3a");
  },
  yurt: (kit) => {
    const color = (index: number) => shade(kit.tint, index % 2 ? 0.96 : 1.02);
    kit.rod("cloth", "#6a4a36", 1.6, 0.012, [0, 0, 0], { sides: 40 });
    roundWall(kit, 1.6, 0.8, color, 26, 28);
    roundRoof(kit, 1.74, 0.78, 0.6, color, 26, 0.1);
    for (const y of [0.2, 0.6]) kit.ring("cloth", PAINT.red, 1.62, 0.022, [0, y, 0], { sides: 56, turn: [0, -76, 0], arc: 332 });
    kit.ring("wood", PAINT.walnut, 0.24, 0.035, [0, 1.36, 0], { sides: 22 });
    kit.rod("plain", "#2a201a", 0.22, 0.01, [0, 1.345, 0], { sides: 20 });
    for (const turn of [0, 60, 120]) kit.bar("wood", PAINT.walnut, 0.016, 0.46, [0, 1.37, 0], turn);
    // A frame and a carpet for the door.
    kit.at([0, 0, 1.58], 0, () => {
      for (const x of [-0.42, 0.42]) kit.box("wood", PAINT.brick, [0.09, 0.84, 0.12], [x, 0, 0]);
      kit.box("wood", PAINT.brick, [0.96, 0.1, 0.14], [0, 0.8, 0]);
      kit.sheet("cloth", mix(PAINT.red, PAINT.gold, 0.2), [0.74, 0.8], (x) => Math.sin(x * 20) * 0.01, [0.02, 0.41, -0.02], { turn: [90, 0, 0], pieces: [12, 4] });
      for (const y of [0.24, 0.5]) kit.box("cloth", PAINT.gold, [0.74, 0.03, 0.03], [0.02, y, -0.015], { bevel: 0 });
    });
    for (let index = 0; index < 13; index++) kit.at([0, 0, 0], index * 27.7 + 14, () => rope(kit, [[0, 1.33, 0.26], [0, 1.08, 1.0], [0, 0.82, 1.76]], 0.011));
  },
  stall: (kit) => stall(kit, () => {
    for (const [index, color] of ["#b53a32", "#3c5f9c", "#4c7d4f", "#d6a548"].entries()) kit.box("cloth", color, [0.26, 0.05, 0.36], [-1.02, index * 0.05, 0], { bevel: 0.02, turn: [0, kit.any(-5, 5), 0] });
    basket(kit, [-0.58, 0, 0.04], 0.17, 0.15);
    heapOf(kit, 9, [0.1, 0.1], 0.1, 0.04, (spot) => apple(kit, [spot[0] - 0.58, spot[1], spot[2] + 0.04], PAINT.red));
    for (const x of [-0.22, -0.04]) kit.turned("plain", "#b5714a", [[0, 0], [0.06, 0], [0.09, 0.08], [0.05, 0.17], [0.065, 0.2], [0.05, 0.2]], [x, 0, -0.08]);
    kit.turned("metal", PAINT.copper, [[0, 0], [0.09, 0], [0.11, 0.05], [0.1, 0.12], [0.09, 0.12]], [-0.12, 0, 0.17]);
    // Scales.
    kit.at([0.42, 0, 0], 0, () => {
      kit.turned("metal", PAINT.brass, [[0.08, 0], [0.07, 0.015], [0.014, 0.03], [0.012, 0.3]], [0, 0, 0], { sides: 12 });
      kit.bar("metal", PAINT.brass, 0.009, 0.4, [0, 0.3, 0]);
      for (const x of [-0.19, 0.19]) {
        for (const lean of [-1, 1]) kit.rod("metal", PAINT.brass, 0.003, 0.16, [x, 0.14, 0], { turn: [0, 0, lean * 20], sides: 4 });
        kit.turned("metal", PAINT.brass, [[0, 0], [0.05, 0.005], [0.075, 0.03], [0.07, 0.032]], [x, 0.11, 0], { sides: 14 });
      }
    });
    for (const x of [0.78, 0.86, 0.94]) coinStack(kit, [x, 0, 0.18], Math.round(kit.any(3, 8)));
    crate(kit, [0.98, 0, -0.1], 0.22, 8);
    behind(kit, () => {
      for (const [x, color] of [[-0.8, "#cdb48a"], [-0.5, PAINT.linen]] as const) sack(kit, [x, 0, 0], 0.62, color);
      cask(kit, [0.1, 0, 0], 0.12, 0.27);
      crate(kit, [0.62, 0, 0], 0.26, -6);
    });
  }),
  "stall-fruit": (kit) => stall(kit, () => {
    const bins: readonly ((x: number) => void)[] = [
      (x) => heapOf(kit, 13, [0.16, 0.16], 0.09, 0.05, (spot) => apple(kit, [spot[0] + x, spot[1], spot[2]], "#c23a2c", 0.058)),
      (x) => heapOf(kit, 13, [0.16, 0.16], 0.09, 0.05, (spot) => apple(kit, [spot[0] + x, spot[1], spot[2]], "#e8963a", 0.058)),
      (x) => { for (const [dx, z] of [[-0.09, -0.09], [0.1, -0.08], [-0.08, 0.1], [0.1, 0.1]] as const) cabbage(kit, [x + dx, 0.08, z], 0.09); },
      (x) => { for (let index = 0; index < 10; index++) carrot(kit, [x + kit.any(-0.06, 0.14), 0.12 + index * 0.008, kit.any(-0.14, 0.14)], kit.any(-14, 14)); },
      (x) => heapOf(kit, 13, [0.16, 0.16], 0.09, 0.05, (spot) => apple(kit, [spot[0] + x, spot[1], spot[2]], "#93b83f", 0.058)),
    ];
    for (const [index, fill] of bins.entries()) {
      const x = -1.0 + index * 0.5;
      crate(kit, [x, 0, 0], 0.47, 0, { lid: false, height: 0.15 });
      fill(x);
    }
    behind(kit, () => {
      for (const [x, size] of [[-0.7, 0.13], [-0.42, 0.1], [0.5, 0.12]] as const) pumpkin(kit, [x, 0, 0], size);
      basket(kit, [0.05, 0, 0], 0.14, 0.13);
    });
    kit.at([1.0, -TABLE, 0.66], 0, () => sack(kit, [0, 0, 0], 0.8));
    kit.at([-0.96, -TABLE, 0.62], 0, () => pumpkin(kit, [0, 0, 0], 0.18));
  }),
  "stall-weapons": (kit) => stall(kit, () => {
    kit.box("cloth", "#3a3f4a", [2.3, 0.01, 0.6], [0, 0, 0], { bevel: 0.003 });
    for (const [x, turn] of [[-0.86, 4], [-0.6, -3], [-0.34, 5]] as const) sword(kit, [x, 0.03, 0.24], [-90, turn, 0], 0.7);
    for (const [x, turn] of [[0, 8], [0.26, -6]] as const) axe(kit, [x, 0.03, 0.26], [-90, turn, 0], 0.66);
    kit.at([0.7, 0.03, 0], [-90, 0, 0], () => shield(kit, [0, 0, 0], [0, 0, 0], kit.tint, 0.22));
    for (let index = 0; index < 4; index++) kit.at([1.0 + (index % 2) * 0.08, 0.02, -0.12 + index * 0.08], [-90, 90, 0], () => {
      kit.rod("plain", PAINT.leather, 0.012, 0.07, [0, 0, 0], { sides: 6 });
      kit.slab("metal", PAINT.steel, [[-0.015, 0], [0, 0.16], [0.015, 0]], 0.01, [0, 0.07, 0]);
    });
    behind(kit, () => {
      for (const [x, color] of [[-0.8, PAINT.red], [-0.3, "#4c7d4f"], [0.2, PAINT.gold]] as const) shield(kit, [x, 0.24, 0.02], [-10, 0, 0], color, 0.21);
    });
    for (const x of [0.66, 0.84, 1.02]) kit.at([x, -TABLE, -1.18], [-6, 0, 0], () => spear(kit, [0, 0, 0], [0, 0, 0], 1.15));
  }),
  "stall-potions": (kit) => stall(kit, () => {
    kit.box("cloth", shade(kit.tint, 0.7), [2.4, 0.01, 0.64], [0, 0, 0], { bevel: 0.003 });
    kit.box("wood", PAINT.walnut, [1.5, 0.09, 0.18], [-0.4, 0, -0.2]);
    for (let index = 0; index < 8; index++) {
      bottle(kit, [-1.05 + index * 0.185, 0.09, -0.2], BREWS[index % BREWS.length], 0.85);
      bottle(kit, [-1.05 + index * 0.185, 0.01, 0.1 + (index % 2) * 0.1], BREWS[(index * 2 + 3) % BREWS.length], kit.any(0.85, 1.15));
    }
    kit.at([0.86, 0.01, 0.02], 0, () => {
      kit.turned("metal", PAINT.dark, [[0, 0.02], [0.1, 0.03], [0.15, 0.1], [0.14, 0.18], [0.155, 0.2], [0.14, 0.2], [0, 0.17]], [0, 0, 0], { sides: 18 });
      kit.rod("fire", "#8fe05a", 0.13, 0.006, [0, 0.175, 0], { sides: 16, vary: 0 });
      for (const [x, z] of [[0.04, 0.03], [-0.05, 0.02], [0, -0.05]] as const) kit.ball("glass", "#d8ffb0", 0.022, [x, 0.19, z], { sides: 7 });
    });
    behind(kit, () => {
      for (let index = 0; index < 10; index++) bottle(kit, [-1.0 + index * 0.22, 0, kit.any(-0.04, 0.04)], BREWS[(index * 3) % BREWS.length], 1.0);
    });
    for (const x of [-0.9, -0.2, 0.5]) kit.at([x, 0.66, 0.16], 0, () => {
      for (const lean of [-16, 0, 16]) kit.rod("leaf", "#6f8f4a", [0.03, 0.006], 0.2, [0, 0, 0], { turn: [180, 0, lean], sides: 6 });
      kit.ring("cloth", PAINT.rope, 0.02, 0.007, [0, 0, 0], { sides: 8 });
    });
  }),
};

function gear(kit: Kit, spot: Spot, turn: Spot, radius: number, teeth: number, color: string, thick = 0.07) {
  kit.at(spot, turn, () => {
    const outline: [number, number][] = [];
    for (let index = 0; index < teeth; index++) for (const [step, far] of [[0, 0.86], [0.18, 1], [0.44, 1], [0.62, 0.86]] as const) {
      const angle = ((index + step) / teeth) * Math.PI * 2;
      outline.push([Math.cos(angle) * radius * far, Math.sin(angle) * radius * far]);
    }
    const holes = radius > 0.16 ? Array.from({ length: 5 }, (_, hole) => {
      const middle = (hole / 5) * Math.PI * 2;
      return Array.from({ length: 9 }, (_unused, index) => [Math.cos(middle) * radius * 0.48 + Math.cos((index / 9) * Math.PI * 2) * radius * 0.17, Math.sin(middle) * radius * 0.48 + Math.sin((index / 9) * Math.PI * 2) * radius * 0.17] as const);
    }) : [];
    kit.slab("metal", color, outline, thick, [0, 0, 0], { bevel: 0.008, holes });
    kit.at([0, 0, -thick * 0.8], [90, 0, 0], () => kit.rod("metal", PAINT.dark, radius * 0.16, thick * 1.7, [0, 0, 0], { sides: 12 }));
  });
}

const mechanisms: Models = {
  lever: (kit) => {
    kit.box("metal", PAINT.dark, [0.34, 0.06, 0.24], [0, 0, 0], { bevel: 0.012 });
    for (const z of [-0.06, 0.06]) kit.slab("metal", PAINT.iron, [[-0.12, 0], [0.12, 0], [0.06, 0.13], [-0.06, 0.13]], 0.02, [0, 0.055, z]);
    kit.at([0, 0.1, 0], [0, 0, -32], () => {
      kit.rod("metal", "#8a5a3c", 0.018, 0.5, [0, 0, 0], { sides: 9 });
      kit.rod("wood", PAINT.red, 0.03, 0.14, [0, 0.44, 0], { sides: 10 });
      kit.ball("wood", PAINT.red, 0.032, [0, 0.58, 0], { sides: 9 });
    });
    kit.at([0, 0.11, -0.09], [90, 0, 0], () => kit.rod("metal", PAINT.dark, 0.026, 0.18, [0, 0, 0], { sides: 9 }));
    nails(kit, [[-0.14, 0.06, 0.085], [0.14, 0.06, 0.085], [-0.14, 0.06, -0.085], [0.14, 0.06, -0.085]], 0.014, PAINT.iron);
  },
  "lever-wall": (kit) => {
    const z = -0.46;
    kit.box("stone", PAINT.slate, [0.32, 0.54, 0.05], [0, 0.36, z], { bevel: 0.014 });
    kit.box("plain", "#17120f", [0.05, 0.38, 0.012], [0, 0.44, z + 0.024], { bevel: 0 });
    for (const x of [-0.11, 0.11]) for (const y of [0.41, 0.85]) kit.ball("metal", PAINT.dark, 0.018, [x, y, z + 0.028], { sides: 7 });
    kit.at([0, 0.62, z + 0.03], [52, 0, 0], () => {
      kit.rod("metal", PAINT.iron, 0.016, 0.3, [0, 0, 0], { sides: 8 });
      kit.ball("wood", PAINT.red, 0.042, [0, 0.31, 0], { sides: 10 });
    });
    kit.bar("metal", PAINT.dark, 0.026, 0.12, [0, 0.62, z + 0.04]);
  },
  wheel: (kit) => {
    kit.box("stone", PAINT.slate, [0.5, 0.09, 0.34], [0, 0, -0.1], { bevel: 0.015 });
    kit.box("stone", PAINT.slate, [0.3, 0.42, 0.2], [0, 0.09, -0.12], { bevel: 0.015 });
    kit.at([0, 0.5, -0.04], [90, 0, 0], () => {
      kit.rod("metal", PAINT.dark, 0.035, 0.18, [0, 0, 0], { sides: 10 });
      kit.at([0, 0.15, 0], 0, () => {
        kit.ring("metal", PAINT.iron, 0.29, 0.026, [0, 0, 0], { sides: 34 });
        kit.ball("metal", PAINT.brass, [0.06, 0.04, 0.06], [0, 0.01, 0], { sides: 12 });
        kit.around(6, 0, () => kit.box("metal", PAINT.iron, [0.03, 0.022, 0.29], [0, -0.011, 0.145]));
        kit.around(6, 0.29, () => kit.ball("metal", PAINT.dark, 0.036, [0, 0, 0], { sides: 8 }));
      });
    });
  },
  winch: (kit) => {
    for (const x of [-1, 1]) {
      kit.slab("wood", PAINT.walnut, [[-0.26, 0], [-0.17, 0], [0, 0.42], [0.17, 0], [0.26, 0], [0.05, 0.52], [-0.05, 0.52]], 0.07, [x * 0.32, 0, 0], { turn: [0, 90, 0] });
      kit.box("wood", PAINT.walnut, [0.1, 0.05, 0.64], [x * 0.32, 0, 0]);
    }
    kit.box("wood", PAINT.walnut, [0.62, 0.05, 0.06], [0, 0.1, 0.2]);
    kit.bar("wood", PAINT.oak, 0.075, 0.58, [0, 0.46, 0]);
    for (let index = 0; index < 12; index++) kit.at([-0.2 + index * 0.034, 0.46, 0], [0, 0, 90], () => kit.ring("cloth", PAINT.rope, 0.086, 0.017, [0, 0, 0], { sides: 16 }));
    rope(kit, [[0.17, 0.46, 0.09], [0.17, 0.28, 0.1], [0.17, 0.03, 0.1]], 0.017);
    for (const side of [-1, 1]) kit.at([side * 0.42, 0.46, 0], [side * 40, 0, 0], () => {
      kit.box("metal", PAINT.dark, [0.025, 0.24, 0.035], [0, 0, 0]);
      kit.bar("wood", PAINT.pine, 0.02, 0.13, [side * 0.06, 0.225, 0]);
    });
    kit.rod("plain", "#120e0c", 0.14, 0.006, [0.17, 0, 0.1], { sides: 20 });
    kit.ring("stone", PAINT.stone, 0.15, 0.022, [0.17, 0.008, 0.1], { sides: 20 });
  },
  gears: (kit) => {
    const z = -0.36;
    kit.box("wood", PAINT.ebony, [0.94, 0.92, 0.06], [0, 0.04, z - 0.07], { bevel: 0.012 });
    for (const [x, y, wide, high] of [[0, 0.02, 0.98, 0.06], [0, 0.94, 0.98, 0.06], [-0.46, 0.05, 0.06, 0.9], [0.46, 0.05, 0.06, 0.9]] as const) kit.box("metal", PAINT.dark, [wide, high, 0.1], [x, y, z - 0.06], { bevel: 0.01 });
    gear(kit, [-0.16, 0.6, z], [0, 0, 0], 0.27, 16, PAINT.brass);
    gear(kit, [0.23, 0.42, z], [0, 0, 11], 0.18, 11, PAINT.copper);
    gear(kit, [-0.18, 0.22, z], [0, 0, 4], 0.14, 9, PAINT.iron);
    gear(kit, [0.26, 0.76, z + 0.01], [0, 0, 5], 0.13, 8, PAINT.gold);
    gear(kit, [0.04, 0.045, 0.14], [-86, 0, 20], 0.17, 11, PAINT.brass, 0.05);
    kit.tube("metal", PAINT.copper, [[0.36, 0.05, z], [0.36, 0.22, z + 0.06], [0.42, 0.3, z + 0.02]], 0.02, { sides: 8 });
  },
  chain: (kit) => {
    kit.ring("metal", PAINT.dark, 0.07, 0.02, [0, 1.7, 0], { turn: [90, 0, 0], sides: 16 });
    chain(kit, [0, 1.65, 0], [0, 0.46, 0], 0.075, PAINT.iron);
    kit.ring("metal", PAINT.brass, 0.095, 0.018, [0, 0.38, 0], { turn: [90, 0, 0], sides: 20 });
    kit.ring("plain", "#3a322c", 0.17, 0.004, [0, 0.001, 0], { sides: 24 });
  },
  "control-stone": (kit) => {
    const stone = PAINT.slate;
    kit.box("stone", stone, [0.76, 0.09, 0.56], [0, 0, 0], { bevel: 0.016 });
    kit.slab("stone", stone, [[-0.2, 0], [0.2, 0], [0.16, 0.46], [-0.24, 0.6], [-0.24, 0.3]], 0.6, [0, 0.09, 0], { turn: [0, -90, 0], bevel: 0.016 });
    kit.at([0, 0.615, 0.035], [18, 0, 0], () => {
      kit.box("stone", shade(stone, 0.85), [0.72, 0.04, 0.46], [0, 0, 0], { bevel: 0.012 });
      kit.at([0, 0.04, 0], 0, () => {
        const light = mix(kit.tint, "#ffffff", 0.4);
        kit.ring("fire", kit.tint, 0.1, 0.006, [0, 0.002, 0.02], { sides: 26, vary: 0 });
        kit.rod("plain", "#15131a", 0.055, 0.004, [0, 0, 0.02], { sides: 6 });
        for (const [x, z, color] of [[-0.24, -0.12, "#ff7a5a"], [0.24, -0.12, "#7fe07a"], [-0.24, 0.14, "#ffd35a"], [0.24, 0.14, kit.tint]] as const) {
          kit.rod("metal", PAINT.brass, 0.052, 0.014, [x, 0, z], { sides: 12 });
          shard(kit, color, 0.03, 0.13, [x, 0.01, z], [0, 0, 0]);
          kit.tube("fire", light, [[x * 0.8, 0.002, z * 0.85], [x * 0.55, 0.002, z * 0.5 + 0.01], [x * 0.42, 0.002, 0.02]], 0.004, { sides: 4, vary: 0 });
        }
        for (const [index, x] of [-0.09, 0, 0.09].entries()) glyph(kit, [x, 0.001, -0.165], 0, 0.06, light, index * 2 + 1, 0.15);
      });
    });
    kit.light([0, 0.86, 0.1]);
  },
};

function arrow(kit: Kit, spot: Spot, turn: Spot, long = 0.4) {
  kit.at(spot, turn, () => {
    kit.bar("wood", PAINT.pine, 0.008, long, [0, 0, long / 2], 90, { sides: 6 });
    for (const lean of [0, 60, 120]) kit.box("plain", lean ? "#f0e8d8" : "#b53a32", [0.055, 0.003, 0.08], [0, -0.0015, long - 0.05], { turn: [0, 0, lean], bevel: 0 });
  });
}

const DECK = 0.16;

const outdoors: Models = {
  anvil: (kit) => {
    kit.rod("wood", PAINT.bark, [0.25, 0.23], 0.32, [0, 0, 0], { sides: 15 });
    kit.rod("wood", "#c79f68", 0.215, 0.006, [0, 0.32, 0], { sides: 16 });
    kit.ring("metal", PAINT.dark, 0.243, 0.014, [0, 0.22, 0], { sides: 20 });
    const iron = "#5a6168";
    kit.at([0, 0.325, 0], 0, () => {
      kit.box("metal", iron, [0.28, 0.05, 0.2], [0, 0, 0], { bevel: 0.014 });
      kit.box("metal", iron, [0.15, 0.1, 0.11], [0, 0.04, 0], { bevel: 0.022 });
      kit.box("metal", shade(iron, 1.15), [0.34, 0.085, 0.15], [0.02, 0.13, 0], { bevel: 0.01 });
      kit.rod("metal", shade(iron, 1.15), [0.07, 0.006], 0.2, [-0.14, 0.178, 0], { turn: [0, 0, 90], sides: 12 });
      kit.box("plain", "#1c1a1a", [0.025, 0.004, 0.025], [0.15, 0.2145, 0], { bevel: 0 });
    });
    kit.at([0.1, 0.545, 0.02], [0, 34, 0], () => {
      kit.bar("wood", PAINT.walnut, 0.014, 0.3, [0.08, 0.035, 0]);
      kit.box("metal", PAINT.iron, [0.06, 0.07, 0.13], [-0.07, 0, 0], { bevel: 0.01 });
    });
    kit.at([0.3, 0.02, 0.24], [0, 40, 0], () => kit.bar("metal", PAINT.dark, 0.012, 0.36, [0, 0, 0]));
  },
  grindstone: (kit) => {
    for (const z of [-0.13, 0.13]) {
      kit.slab("wood", PAINT.walnut, [[-0.4, 0], [-0.31, 0], [-0.13, 0.4], [0.13, 0.4], [0.31, 0], [0.4, 0], [0.2, 0.48], [-0.2, 0.48]], 0.055, [0, 0, z]);
    }
    kit.at([0, 0.48, -0.055], [90, 0, 0], () => {
      kit.rod("stone", "#b0a898", 0.27, 0.11, [0, 0, 0], { sides: 32 });
      kit.rod("metal", PAINT.dark, 0.03, 0.42, [0, -0.15, 0], { sides: 10 });
      kit.rod("wood", PAINT.oak, 0.08, 0.13, [0, -0.01, 0], { sides: 14 });
    });
    kit.at([0, 0.48, 0.24], [0, 0, 28], () => {
      kit.box("metal", PAINT.dark, [0.03, 0.17, 0.02], [0, 0, 0]);
      kit.bar("wood", PAINT.pine, 0.018, 0.11, [0, 0.16, 0.05], 90);
    });
    kit.box("wood", PAINT.oak, [0.5, 0.025, 0.1], [0.06, 0.05, 0.02], { turn: [0, 0, 5] });
    kit.box("water", PAINT.water, [0.34, 0.01, 0.14], [0, 0.19, 0], { bevel: 0 });
    for (const x of [-0.18, 0.18]) kit.box("wood", PAINT.oak, [0.02, 0.09, 0.18], [x, 0.13, 0]);
  },
  cauldron: (kit) => {
    for (const [index, turn] of [20, 70, 140, 200, 260, 320].entries()) kit.at([0, 0, 0], turn, () => log(kit, [0, 0.035, 0.2], 0.033, 0.3, 90 + (index % 2) * 16, { color: "#4a362a" }));
    kit.flame([0, 0.03, 0], 0.2, FLAMES.fire);
    kit.turned("metal", "#3f454b", [[0, 0.12], [0.18, 0.14], [0.32, 0.28], [0.35, 0.44], [0.3, 0.6], [0.35, 0.64], [0.33, 0.67], [0.27, 0.61], [0.29, 0.54], [0, 0.54]], [0, 0, 0], { sides: 28 });
    kit.around(3, 0.24, () => kit.rod("metal", "#3f454b", [0.025, 0.045], 0.2, [0, 0, 0], { sides: 8, turn: [-6, 0, 0] }), 30);
    const brew = mix(kit.tint, "#a8f04a", 0.5);
    kit.rod("fire", brew, 0.285, 0.008, [0, 0.55, 0], { sides: 26, vary: 0 });
    for (let index = 0; index < 10; index++) {
      const [angle, far, size] = [index * 2.4, Math.sqrt((index + 0.5) / 10) * 0.22, kit.any(0.02, 0.05)] as const;
      kit.ball("glass", mix(brew, "#ffffff", 0.5), size, [Math.cos(angle) * far, 0.56, Math.sin(angle) * far], { sides: 9 });
    }
    for (const x of [-1, 1]) kit.ring("metal", PAINT.iron, 0.07, 0.014, [x * 0.36, 0.5, 0], { turn: [90, 90, 0], sides: 14 });
    kit.at([0.08, 0.5, 0.04], [0, 30, -24], () => kit.rod("wood", PAINT.oak, 0.016, 0.52, [0, 0, 0], { sides: 7 }));
    kit.light([0, 0.86, 0]);
  },
  loom: (kit) => {
    for (const x of [-0.72, 0.72]) {
      kit.box("wood", PAINT.oak, [0.09, 1.12, 0.09], [x, 0, -0.3]);
      kit.box("wood", PAINT.oak, [0.09, 0.62, 0.09], [x, 0, 0.36]);
      kit.box("wood", PAINT.oak, [0.08, 0.08, 0.76], [x, 0.14, 0.03]);
      kit.box("wood", PAINT.oak, [0.08, 0.08, 0.76], [x, 0.52, 0.03]);
    }
    for (const [y, z, thick] of [[1.08, -0.3, 0.05], [0.56, 0.36, 0.055], [0.56, -0.3, 0.05]] as const) kit.bar("wood", PAINT.walnut, thick, 1.6, [0, y, z]);
    kit.box("cloth", kit.tint, [1.12, 0.014, 0.4], [0, 0.604, 0.18], { bevel: 0 });
    for (const [z, color] of [[0.3, PAINT.gold], [0.22, "#f3ead6"], [0.1, PAINT.gold], [0.04, "#f3ead6"]] as const) kit.box("cloth", color, [1.12, 0.017, 0.026], [0, 0.604, z], { bevel: 0 });
    for (let index = 0; index < 29; index++) {
      const x = -0.55 + index * 0.0393;
      kit.tube("cloth", "#efe6d0", [[x, 0.61, -0.02], [x, 0.612, -0.3], [x, 1.1, -0.3]], 0.0035, { sides: 3, steps: 4 });
    }
    kit.box("wood", PAINT.pine, [1.3, 0.22, 0.03], [0, 0.52, -0.09]);
    kit.box("wood", PAINT.pine, [1.24, 0.05, 0.2], [0, 0.03, 0.2]);
    kit.at([0.2, 0.63, -0.03], 12, () => kit.ball("wood", PAINT.walnut, [0.1, 0.015, 0.025], [0, 0, 0], { sides: 8 }));
    for (const [x, color] of [[0.5, PAINT.red], [0.64, kit.tint], [0.56, PAINT.gold]] as const) kit.ball("cloth", color, 0.075, [x, 0.07, color === PAINT.gold ? 0.74 : 0.62], { sides: 10 });
  },
  dummy: (kit) => {
    for (const turn of [0, 90]) kit.at([0, 0, 0], turn, () => kit.box("wood", PAINT.walnut, [0.62, 0.06, 0.08], [0, 0, 0]));
    kit.rod("wood", PAINT.walnut, 0.036, 0.5, [0, 0.04, 0], { sides: 9 });
    kit.turned("cloth", "#cfae78", [[0, 0], [0.13, 0.02], [0.17, 0.16], [0.18, 0.36], [0.13, 0.47], [0.05, 0.5]], [0, 0.42, 0], { sides: 15 });
    kit.bar("wood", PAINT.walnut, 0.028, 0.92, [0, 0.8, 0]);
    for (const x of [-1, 1]) {
      kit.bar("cloth", "#cfae78", 0.06, 0.24, [x * 0.29, 0.8, 0]);
      for (let index = 0; index < 5; index++) kit.bar("plain", PAINT.straw, 0.005, 0.1, [x * 0.45, 0.78 + index * 0.01, kit.any(-0.03, 0.03)], kit.any(-24, 24), { sides: 3 });
      kit.ring("cloth", PAINT.rope, 0.06, 0.01, [x * 0.4, 0.8, 0], { turn: [0, 0, 90], sides: 12 });
    }
    kit.ball("cloth", "#d9bd8a", [0.115, 0.135, 0.115], [0, 1.03, 0], { sides: 13 });
    kit.ring("cloth", PAINT.rope, 0.07, 0.014, [0, 0.92, 0], { sides: 13 });
    for (const y of [0.56, 0.7]) kit.ring("cloth", PAINT.rope, 0.176, 0.011, [0, y, 0], { sides: 18 });
    for (const x of [-0.04, 0.04]) for (const turn of [45, -45]) kit.box("plain", "#3a2a1e", [0.05, 0.01, 0.006], [x, 1.045, 0.107], { turn: [0, 0, turn], bevel: 0 });
    kit.box("plain", "#3a2a1e", [0.07, 0.008, 0.006], [0, 0.98, 0.103], { bevel: 0 });
    for (const [x, y, turn] of [[-0.05, 0.74, 30], [0.06, 0.62, -24], [0.02, 0.8, 12]] as const) {
      kit.box("plain", "#8a6a3c", [0.14, 0.018, 0.012], [x, y, 0.176], { turn: [0, 0, turn], bevel: 0 });
      for (let index = 0; index < 4; index++) kit.bar("plain", PAINT.straw, 0.004, 0.06, [x + kit.any(-0.05, 0.05), y, 0.19], kit.any(50, 130), { sides: 3 });
    }
    sword(kit, [-0.2, 0.62, 0.2], [170, 0, -58], 0.7);
    kit.patch("plain", PAINT.straw, [0.3, 0.28], [0, 0, 0], { thick: 0.004, uneven: 0.4 });
  },
  target: (kit) => {
    kit.rod("wood", PAINT.oak, 0.025, 1.12, [0, 0, -0.42], { turn: [20, 0, 0], sides: 8 });
    for (const x of [-1, 1]) kit.rod("wood", PAINT.oak, 0.027, 1.16, [x * 0.34, 0, 0.1], { turn: [-13, 0, x * 14], sides: 8 });
    kit.at([0, 0.62, 0.02], [77, 0, 0], () => {
      kit.rod("earth", PAINT.straw, 0.36, 0.11, [0, -0.06, 0], { sides: 32 });
      for (const [index, [radius, color]] of ([[0.34, "#f3ead6"], [0.265, kit.tint], [0.19, "#f3ead6"], [0.115, kit.tint], [0.045, PAINT.gold]] as const).entries()) kit.rod("cloth", color, radius, 0.008 + index * 0.002, [0, 0.05, 0], { sides: 30 });
      for (const y of [-0.04, 0.03]) kit.ring("cloth", PAINT.rope, 0.362, 0.012, [0, y, 0], { sides: 32 });
      for (const [x, z, lean] of [[0.005, 0.01, 4], [-0.15, -0.09, -7], [0.12, 0.17, 8]] as const) arrow(kit, [x, 0.02, z], [-90 + lean, 0, lean], 0.38);
    });
  },
  signpost: (kit) => {
    kit.rock("stone", PAINT.stone, [0.36, 0.15, 0.32], [0, 0, 0]);
    kit.box("wood", PAINT.walnut, [0.09, 1.34, 0.09], [0, 0, 0]);
    kit.rod("wood", PAINT.walnut, [0.075, 0.004], 0.09, [0, 1.34, 0], { sides: 4, turn: [0, 45, 0] });
    for (const [y, turn, lean] of [[1.08, 12, 0], [0.84, 164, 3], [0.62, -28, -9]] as const) {
      kit.at([0, y, 0], [0, turn, lean], () => {
        kit.slab("wood", PAINT.pine, [[-0.14, 0], [0.36, 0], [0.46, 0.08], [0.36, 0.16], [-0.14, 0.16], [-0.1, 0.08]], 0.032, [0, 0, 0.062]);
        for (const [x, long] of [[0.02, 0.07], [0.13, 0.1], [0.25, 0.08]] as const) kit.box("plain", "#4a3424", [long, 0.022, 0.004], [x, 0.068, 0.08], { bevel: 0 });
        nails(kit, [[0, 0.12, 0.08], [0, 0.035, 0.08]], 0.011);
      });
    }
    for (const [x, z] of [[0.18, 0.12], [-0.17, 0.1], [0.02, -0.18]] as const) tuft(kit, [x, 0, z], 0.15, 8, 0.06);
  },
  scarecrow: (kit) => {
    kit.rod("wood", PAINT.walnut, 0.03, 0.9, [0, 0, 0], { sides: 8 });
    kit.bar("wood", PAINT.walnut, 0.024, 0.96, [0, 0.76, 0]);
    const coat = "#6b5638";
    kit.turned("cloth", coat, [[0.23, 0], [0.18, 0.16], [0.13, 0.4], [0.12, 0.5], [0.04, 0.55]], [0, 0.3, 0], { sides: 13 });
    for (const x of [-1, 1]) {
      kit.at([x * 0.1, 0.78, 0], [0, 0, x * -88], () => kit.rod("cloth", coat, [0.055, 0.085], 0.3, [0, 0, 0], { sides: 10 }));
      for (let index = 0; index < 8; index++) kit.bar("plain", PAINT.straw, 0.006, 0.17, [x * 0.45, 0.76 + kit.any(-0.03, 0.03), kit.any(-0.04, 0.04)], kit.any(-26, 26), { sides: 3 });
    }
    for (const [x, y, color, turn] of [[0.06, 0.5, "#a8443a", 12], [-0.08, 0.62, "#4f7a8a", -14], [0.02, 0.38, "#c79a4a", 6]] as const) kit.box("cloth", color, [0.085, 0.09, 0.012], [x, y, 0.145 + (0.62 - y) * 0.16], { turn: [-14, 0, turn], bevel: 0 });
    for (let index = 0; index < 13; index++) kit.at([0, 0.3, 0], index * 28, () => kit.rod("plain", PAINT.straw, 0.005, 0.13, [0, -0.09, 0.19], { sides: 3, turn: [kit.any(-20, 10), 0, kit.any(-16, 16)] }));
    kit.ball("cloth", kit.tint, [0.12, 0.13, 0.12], [0, 0.96, 0], { sides: 13 });
    for (const x of [-0.045, 0.045]) kit.ball("plain", "#2a1d14", [0.02, 0.022, 0.01], [x, 0.975, 0.112], { sides: 7 });
    kit.tube("plain", "#3a2a1e", [[-0.06, 0.915, 0.105], [0, 0.895, 0.115], [0.06, 0.92, 0.105]], 0.006, { sides: 4 });
    kit.rod("plain", "#d98a3a", [0.016, 0.003], 0.06, [0, 0.945, 0.115], { turn: [90, 0, 0], sides: 6 });
    kit.turned("cloth", "#8a6a3a", [[0.23, 0], [0.22, 0.012], [0.12, 0.03], [0.105, 0.14], [0.05, 0.22], [0, 0.23]], [0, 1.03, 0], { sides: 16, turn: [-6, 0, 5] });
    kit.ring("cloth", PAINT.red, 0.118, 0.012, [0, 1.065, 0], { sides: 16, turn: [-6, 0, 5] });
  },
  haystack: (kit) => {
    kit.turned("earth", PAINT.straw, [[0.86, 0], [0.88, 0.2], [0.76, 0.56], [0.5, 0.92], [0.2, 1.13], [0, 1.17]], [0, 0, 0], { sides: 24 });
    for (let index = 0; index < 330; index++) {
      const y = kit.any(0, 1.1);
      const far = y < 0.2 ? 0.88 : 0.88 * Math.cos(((y - 0.2) / 0.97) * 1.45) ** 0.72 + 0.03;
      const angle = index * 2.39996;
      kit.at([0, 0, 0], (angle * 180) / Math.PI, () => kit.bar("plain", kit.oneOf([PAINT.straw, "#c9a247", "#ecd086"]), 0.007, kit.any(0.14, 0.32), [0, y, far], kit.any(-50, 50), { sides: 3, vary: 0.15, turn: [0, 0, 0] }));
    }
    straws(kit, 60, [0.96, 0.96], 0, 0.02);
    kit.at([0.5, 0.42, 0.62], [28, 0, 18], () => {
      kit.rod("wood", PAINT.oak, 0.017, 1.0, [0, 0, 0], { sides: 7 });
      kit.bar("metal", PAINT.dark, 0.012, 0.2, [0, 0, 0]);
      for (const x of [-0.09, 0, 0.09]) kit.rod("metal", PAINT.dark, [0.003, 0.01], 0.26, [x, -0.26, 0], { sides: 5 });
    });
    kit.rest(1.1);
  },
  "hay-bale": (kit) => {
    kit.box("earth", PAINT.straw, [0.9, 0.42, 0.52], [0, 0, 0], { bevel: 0.035 });
    for (let index = 0; index < 190; index++) {
      const face = index % 4;
      const spot: Spot = face < 2 ? [kit.any(-0.43, 0.43), 0.42, kit.any(-0.24, 0.24)] : face === 2 ? [kit.any(-0.43, 0.43), kit.any(0.03, 0.4), 0.262] : [kit.any(-0.43, 0.43), kit.any(0.03, 0.4), -0.262];
      kit.bar("plain", kit.oneOf([PAINT.straw, "#c9a247", "#ecd086"]), 0.005, kit.any(0.08, 0.2), spot, kit.any(-30, 30), { sides: 3, vary: 0.15 });
    }
    for (const x of [-0.22, 0.22]) rope(kit, [[x, 0.01, -0.27], [x, 0.3, -0.275], [x, 0.435, -0.18], [x, 0.44, 0], [x, 0.435, 0.18], [x, 0.3, 0.275], [x, 0.01, 0.27]], 0.013);
    straws(kit, 26, [0.48, 0.4], 0, 0.01);
    kit.rest(0.43);
  },
  woodpile: (kit) => {
    for (const x of [-0.84, 0.84]) for (const z of [-0.24, 0.24]) kit.box("wood", PAINT.walnut, [0.07, 0.78, 0.07], [x, 0, z]);
    for (const z of [-0.24, 0.24]) kit.box("wood", PAINT.walnut, [1.76, 0.06, 0.07], [0, 0, z]);
    let y = 0.12;
    for (let row = 0; row < 6; row++) {
      const count = row % 2 ? 12 : 13;
      for (let index = 0; index < count; index++) {
        const radius = kit.any(0.048, 0.062);
        log(kit, [-0.74 + index * 0.123 + (row % 2 ? 0.0615 : 0), y, kit.any(-0.03, 0.03)], radius, 0.66, 90, { color: kit.oneOf([PAINT.bark, PAINT.oak, PAINT.gray]), sides: 8 });
      }
      y += 0.105;
    }
    axe(kit, [0.62, 0, 0.5], [-24, 20, 0], 0.85);
    for (const [x, z, turn] of [[-0.5, 0.56, 10], [-0.16, 0.64, -30]] as const) log(kit, [x, 0.055, z], 0.055, 0.4, turn);
    kit.rest(y - 0.05);
  },
  "hitching-post": (kit) => {
    for (const x of [-0.74, 0.74]) {
      kit.rod("wood", PAINT.walnut, [0.06, 0.05], 0.72, [x, 0, 0], { sides: 10 });
      kit.ball("wood", PAINT.walnut, [0.055, 0.035, 0.055], [x, 0.72, 0], { sides: 9 });
    }
    kit.bar("wood", PAINT.oak, 0.045, 1.84, [0, 0.58, 0], 0);
    for (const x of [-0.4, 0, 0.4]) {
      kit.ring("metal", PAINT.dark, 0.045, 0.01, [x, 0.52, 0.05], { turn: [90, 0, 0], sides: 14 });
    }
    kit.at([0.2, 0.58, 0], [0, 0, 90], () => { for (const y of [-0.03, 0, 0.03]) kit.ring("plain", PAINT.leather, 0.052, 0.012, [0, y, 0], { sides: 12 }); });
    rope(kit, [[0.2, 0.54, 0.05], [0.24, 0.3, 0.1], [0.34, 0.03, 0.2], [0.5, 0.015, 0.34]], 0.012, PAINT.leather);
    for (const [x, z] of [[-0.7, 0.14], [0.74, 0.12], [-0.2, 0.24]] as const) tuft(kit, [x, 0, z], 0.14, 8, 0.07);
  },
  stocks: (kit) => {
    planks(kit, PAINT.oak, [1.5, 0.08, 1.1], [0, 0, 0.12], 6, 0.01);
    for (const x of [-0.62, 0.62]) kit.box("wood", PAINT.walnut, [0.12, 1.06, 0.12], [x, 0.07, -0.1]);
    const circle = (x: number, radius: number): Outline => Array.from({ length: 14 }, (_, index) => [x + Math.cos((index / 14) * Math.PI * 2) * radius, Math.sin((index / 14) * Math.PI * 2) * radius] as const);
    kit.slab("wood", PAINT.oak, [[-0.6, -0.17], [0.6, -0.17], [0.6, 0.17], [-0.6, 0.17]], 0.08, [0, 0.76, -0.02], { holes: [circle(0, 0.095), circle(-0.3, 0.05), circle(0.3, 0.05)] });
    kit.box("plain", "#2a1c12", [1.2, 0.008, 0.085], [0, 0.756, -0.02], { bevel: 0 });
    for (const x of [-0.48, 0.48]) kit.box("metal", PAINT.dark, [0.06, 0.36, 0.1], [x, 0.58, -0.02], { bevel: 0.006 });
    kit.box("metal", PAINT.brass, [0.09, 0.1, 0.04], [0.48, 0.68, 0.05], { bevel: 0.01 });
    for (const x of [-0.5, 0.5]) kit.box("wood", PAINT.walnut, [0.1, 0.04, 0.7], [x, 0.08, 0.2]);
    for (let index = 0; index < 5; index++) kit.patch("plain", kit.oneOf(["#a8322a", "#7a8a3a"]), [0.05, 0.04], [kit.any(-0.5, 0.5), 0.08, kit.any(0.1, 0.5)], { thick: 0.008, uneven: 0.4 });
  },
  cage: (kit) => {
    const iron = "#59606a";
    const [half, high] = [0.72, 1.1];
    kit.box("metal", iron, [half * 2 + 0.08, 0.06, half * 2 + 0.08], [0, 0, 0], { bevel: 0.012 });
    planks(kit, PAINT.walnut, [half * 2 - 0.06, 0.02, half * 2 - 0.06], [0, 0.055, 0], 7, 0);
    for (const x of [-1, 1]) for (const z of [-1, 1]) kit.box("metal", iron, [0.07, high, 0.07], [x * half, 0, z * half]);
    for (const turn of [0, 90, 180, 270]) kit.at([0, 0, 0], turn, () => {
      kit.box("metal", iron, [half * 2, 0.06, 0.06], [0, high - 0.03, half]);
      for (let index = 1; index < 11; index++) {
        const x = -half + (index * half * 2) / 11;
        if (turn === 0 && Math.abs(x) < 0.34) continue;
        kit.rod("metal", iron, 0.016, high - 0.06, [x, 0.04, half], { sides: 7 });
      }
      if (turn !== 0) kit.box("metal", iron, [half * 2, 0.04, 0.03], [0, high * 0.5, half]);
    });
    for (let index = 1; index < 8; index++) kit.bar("metal", iron, 0.014, half * 2, [-half + index * 0.18, high, 0], 90, { sides: 6 });
    // The door, open.
    kit.at([-0.34, 0, half + 0.05], [0, -172, 0], () => {
      for (const y of [0.08, 0.55, 1.0]) kit.box("metal", iron, [0.66, 0.045, 0.035], [0.33, y, 0]);
      for (let index = 0; index < 6; index++) kit.rod("metal", iron, 0.016, 0.94, [0.02 + index * 0.125, 0.08, 0], { sides: 7 });
      kit.box("metal", PAINT.brass, [0.1, 0.13, 0.05], [0.6, 0.5, 0]);
    });
    straws(kit, 50, [0.55, 0.55], 0.08, 0.02);
    chain(kit, [0.5, 0.1, -0.5], [0.12, 0.09, -0.1], 0.05);
  },
  bridge: (kit) => {
    const rise = (x: number) => 0.06 + 0.2 * Math.cos((x / 2) * (Math.PI / 2));
    for (let index = 0; index < 21; index++) {
      const x = -1.9 + index * 0.19;
      const lean = (Math.atan2(rise(x + 0.05) - rise(x - 0.05), 0.1) * 180) / Math.PI;
      kit.box("wood", PAINT.oak, [0.175, 0.05, 1.7 + kit.any(-0.05, 0.05)], [x, rise(x), 0], { turn: [0, kit.any(-1, 1), lean], vary: 0.16 });
    }
    for (const z of [-0.78, 0.78]) {
      const line = (up: number) => Array.from({ length: 11 }, (_, index) => [-1.94 + index * 0.388, rise(-1.94 + index * 0.388) + up, z] as const);
      kit.tube("wood", PAINT.walnut, line(-0.03), 0.06, { sides: 6, steps: 24 });
      kit.tube("wood", PAINT.walnut, line(0.5), 0.035, { sides: 7, steps: 24 });
      kit.tube("wood", PAINT.walnut, line(0.28), 0.022, { sides: 6, steps: 24 });
      for (let index = 0; index < 6; index++) {
        const x = -1.86 + index * 0.744;
        kit.box("wood", PAINT.walnut, [0.09, 0.6, 0.09], [x, rise(x) - 0.02, z]);
      }
    }
    kit.rest(0.3);
  },
  dock: (kit) => {
    for (const x of [-0.86, 0.86]) for (let index = 0; index < 4; index++) {
      const z = -1.72 + index * 1.15;
      kit.rod("wood", PAINT.bark, [0.09, 0.08], 0.44, [x, 0, z], { sides: 10 });
      kit.rod("wood", "#c79f68", 0.076, 0.004, [x, 0.44, z], { sides: 10 });
      if (index % 3 === 0) for (const y of [0.3, 0.33, 0.36]) kit.ring("cloth", PAINT.rope, 0.09, 0.015, [x, y, z], { sides: 14 });
    }
    for (const x of [-0.6, 0.6]) kit.box("wood", PAINT.walnut, [0.1, 0.09, 3.9], [x, DECK - 0.13, 0]);
    for (let index = 0; index < 20; index++) kit.box("wood", kit.oneOf([PAINT.oak, PAINT.gray]), [1.66 + kit.any(-0.06, 0.06), 0.045, 0.182], [kit.any(-0.02, 0.02), DECK - 0.045, -1.88 + index * 0.198], { turn: [0, kit.any(-1, 1), 0], vary: 0.14 });
    rope(kit, [[0.86, 0.33, 1.73], [0.6, 0.2, 1.6], [0.4, DECK + 0.02, 1.4]], 0.016);
    for (let index = 0; index < 4; index++) kit.ring("cloth", PAINT.rope, 0.12 - index * 0.012, 0.017, [0.34, DECK + 0.014 + index * 0.018, 1.32], { sides: 18 });
    kit.rest(DECK);
  },
};

export const PLACES: Models = { ...altars, ...statues, ...portals, ...stairs, ...tents, ...mechanisms, ...outdoors };
