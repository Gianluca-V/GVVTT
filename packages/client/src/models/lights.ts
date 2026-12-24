import { skull } from "./furniture";
import { FLAMES, type Kit, mix, PAINT, shade, type Spot } from "./kit";
import { bread, candle, chain, coals, log, masonry, rope, shard, stoneRing, torchHead } from "./parts";

type Models = Record<string, (kit: Kit) => void>;

/** Logs that lean on each other, with their burning ends in the middle. */
function woodpile(kit: Kit, count: number, radius: number, length: number, thick: number) {
  kit.around(count, radius, () => {
    kit.at([0, thick * 0.7, 0], [0, 90, 0], () => log(kit, [0, length * 0.2, 0], thick, length, 0, { lean: 24 }));
    kit.ball("fire", "#ff8a2a", [thick * 0.9, thick * 0.6, thick * 0.9], [0, length * 0.34, -length * 0.42], { sides: 7 });
  }, 20);
}

function pot(kit: Kit, spot: Spot, size = 1) {
  kit.at(spot, 0, () => {
    kit.turned("metal", PAINT.dark, [[0, 0], [0.1, 0.01], [0.165, 0.08], [0.17, 0.15], [0.14, 0.21], [0.16, 0.225], [0.145, 0.23], [0.125, 0.21], [0.13, 0.18], [0, 0.18]], [0, 0, 0], { sides: 18 });
    kit.rod("plain", "#a8642e", 0.128, 0.006, [0, 0.185, 0], { sides: 16 });
    for (const [x, z, color] of [[0.04, 0.03, "#e08a3a"], [-0.05, 0.02, "#7f9a45"], [0.01, -0.06, "#d9b27a"], [-0.02, 0.07, "#e08a3a"]] as const) kit.ball("plain", color, 0.022, [x, 0.193, z], { sides: 6 });
    kit.ring("metal", PAINT.iron, 0.16, 0.007, [0, 0.215, 0], { arc: 180, turn: [90, 0, 0], sides: 16 });
  }, size);
}

const MANTEL = 0.92;
/** The opening of a fireplace against the wall, with its fire. */
function hearth(kit: Kit, z: number, width: number, size: number) {
  kit.box("stone", "#2e2826", [width, 0.72, 0.03], [0, 0, z - 0.14], { bevel: 0 });
  kit.box("stone", "#3a322e", [width, 0.03, 0.5], [0, 0, z + 0.06], { bevel: 0 });
  for (const x of [-0.17, 0.17]) {
    kit.bar("metal", PAINT.dark, 0.014, 0.34, [x, 0.09, z + 0.08], 90);
    kit.rod("metal", PAINT.dark, 0.014, 0.18, [x, 0.02, z + 0.25], { sides: 7 });
    kit.ball("metal", PAINT.brass, 0.026, [x, 0.21, z + 0.25], { sides: 8 });
  }
  for (const [y, deep] of [[0.14, 0], [0.14, 0.12], [0.24, 0.06]] as const) log(kit, [0, y, z + deep + 0.02], 0.055, 0.52, kit.any(-7, 7));
  coals(kit, [0, 0.03, z + 0.08], 0.2, { count: 12, size: 0.05 });
  kit.flame([0, 0.2, z + 0.08], size);
  kit.light([0, 0.5, z + 0.5]);
}

const fires: Models = {
  campfire: (kit) => {
    stoneRing(kit, 0.3, 10, 0.15);
    coals(kit, [0, 0, 0], 0.24, { count: 14 });
    woodpile(kit, 5, 0.12, 0.34, 0.034);
    kit.flame([0, 0.07, 0], 0.42);
  },
  "campfire-pot": (kit) => {
    stoneRing(kit, 0.28, 10, 0.14);
    coals(kit, [0, 0, 0], 0.23, { count: 14 });
    woodpile(kit, 5, 0.11, 0.3, 0.03);
    kit.flame([0, 0.06, 0], 0.27);
    kit.around(3, 0.4, () => kit.rod("wood", PAINT.walnut, [0.022, 0.016], 0.98, [0, 0, 0], { turn: [-25, 0, 0], sides: 8 }), 30);
    rope(kit, [[-0.03, 0.88, 0], [0.03, 0.9, 0.02], [0.03, 0.86, -0.02], [-0.03, 0.89, -0.02]], 0.013);
    chain(kit, [0, 0.87, 0], [0, 0.55, 0], 0.03);
    pot(kit, [0, 0.33, 0]);
    kit.light([0, 0.45, 0.32]);
  },
  "campfire-embers": (kit) => {
    stoneRing(kit, 0.3, 10, 0.15);
    kit.patch("earth", "#6b645e", [0.26, 0.25], [0, 0, 0], { thick: 0.02 });
    coals(kit, [0, 0.01, 0], 0.18, { count: 20, color: "#e2421a", size: 0.055 });
    for (const [x, z, turn] of [[-0.08, 0.05, 30], [0.1, -0.04, 110], [0.02, 0.11, -20]] as const) log(kit, [x, 0.045, z], 0.028, 0.26, turn, { color: "#2e2623" });
    kit.light([0, 0.3, 0]);
  },
  bonfire: (kit) => {
    kit.patch("earth", "#4a4039", [0.86, 0.84], [0, 0, 0], { thick: 0.015 });
    stoneRing(kit, 0.78, 17, 0.24);
    coals(kit, [0, 0.01, 0], 0.6, { count: 30, size: 0.1 });
    for (const [y, turn] of [[0.08, 0], [0.22, 90], [0.36, 0], [0.5, 90]] as const) {
      for (const side of [-0.32, 0.32]) kit.at([0, 0, 0], turn + 12, () => log(kit, [0, y, side * (1 - y * 0.4)], 0.075, 1 - y * 0.35, 0));
    }
    kit.around(7, 0.44, () => kit.at([0, 0, 0], [-27, 0, 0], () => kit.rod("wood", PAINT.bark, [0.06, 0.035], 1.02, [0, 0, 0], { sides: 8, vary: 0.15 })), 14);
    kit.flame([0, 0.16, 0], 1.2);
  },
  fireplace: (kit) => {
    const z = -0.72;
    for (const x of [-0.62, 0.62]) masonry(kit, PAINT.stone, [0.42, 0.74, 0.52], [x, 0, z + 0.02], { rows: 4, long: 0.3 });
    masonry(kit, PAINT.stone, [1.66, 0.18, 0.52], [0, 0.72, z + 0.02], { rows: 1, long: 0.27 });
    kit.box("wood", PAINT.walnut, [1.82, 0.075, 0.6], [0, 0.9, z + 0.04], { bevel: 0.02 });
    masonry(kit, shade(PAINT.stone, 0.92), [1.06, 0.38, 0.4], [0, MANTEL + 0.055, z - 0.04], { rows: 2, long: 0.3 });
    kit.box("stone", PAINT.slate, [1.7, 0.035, 0.36], [0, 0, z + 0.44]);
    hearth(kit, z, 0.86, 0.36);
    candle(kit, [-0.7, 0.975, z + 0.12], 0.13, { lit: false });
    candle(kit, [-0.6, 0.975, z + 0.1], 0.08, { lit: false });
    kit.turned("plain", "#5f7f8a", [[0, 0], [0.05, 0], [0.08, 0.07], [0.035, 0.15], [0.05, 0.19], [0.04, 0.19]], [0.68, 0.975, z + 0.1]);
    kit.at([0.66, 0, z + 0.36], [-9, 0, 0], () => {
      kit.rod("metal", PAINT.dark, 0.012, 0.62, [0, 0.03, 0], { sides: 7 });
      kit.ring("metal", PAINT.dark, 0.03, 0.009, [0, 0.67, 0], { turn: [90, 0, 0], sides: 10 });
    });
    kit.light([0, 0.5, z + 0.62]);
  },
  "fireplace-noble": (kit) => {
    const z = -0.72;
    const marble = PAINT.marble;
    kit.box("stone", marble, [1.72, 0.05, 0.84], [0, 0, z + 0.16], { bevel: 0.012 });
    for (const x of [-0.62, 0.62]) {
      kit.box("stone", marble, [0.36, 0.76, 0.46], [x, 0.04, z], { bevel: 0.015 });
      kit.box("stone", shade(marble, 0.9), [0.32, 0.09, 0.2], [x, 0.05, z + 0.3], { bevel: 0.012 });
      kit.turned("stone", marble, [[0.085, 0], [0.065, 0.04], [0.06, 0.45], [0.085, 0.51], [0.1, 0.54]], [x, 0.14, z + 0.3], { sides: 14 });
      for (let index = 0; index < 8; index++) kit.at([x, 0.18, z + 0.3], index * 45, () => kit.box("stone", shade(marble, 0.78), [0.008, 0.4, 0.008], [0, 0, 0.062], { bevel: 0 }));
      kit.box("stone", shade(marble, 0.95), [0.3, 0.09, 0.2], [x, 0.68, z + 0.3], { bevel: 0.012 });
    }
    kit.box("stone", marble, [1.6, 0.16, 0.5], [0, 0.74, z + 0.02], { bevel: 0.012 });
    kit.box("metal", PAINT.gold, [1.5, 0.018, 0.012], [0, 0.81, z + 0.275], { bevel: 0 });
    kit.box("stone", shade(marble, 1.05), [1.88, 0.07, 0.74], [0, 0.89, z + 0.08], { bevel: 0.022 });
    kit.box("stone", shade(marble, 0.94), [1.18, 0.62, 0.3], [0, 0.95, z - 0.08], { bevel: 0.02 });
    kit.slab("metal", PAINT.gold, [[-0.21, 0.42], [-0.21, 0.17], [0, 0], [0.21, 0.17], [0.21, 0.42]], 0.03, [0, 1.03, z + 0.085]);
    kit.slab("plain", PAINT.red, [[-0.17, 0.38], [-0.17, 0.18], [0, 0.045], [0.17, 0.18], [0.17, 0.38]], 0.03, [0, 1.03, z + 0.096]);
    kit.slab("metal", PAINT.gold, [[-0.03, 0.05], [0.03, 0.05], [0.03, 0.18], [0.12, 0.18], [0.12, 0.24], [0.03, 0.24], [0.03, 0.34], [-0.03, 0.34], [-0.03, 0.24], [-0.12, 0.24], [-0.12, 0.18], [-0.03, 0.18]], 0.02, [0, 1.04, z + 0.118], { bevel: 0.004 });
    hearth(kit, z, 0.86, 0.36);
    for (const x of [-0.74, 0.74]) {
      kit.turned("metal", PAINT.gold, [[0.07, 0], [0.06, 0.015], [0.015, 0.03], [0.012, 0.14], [0.045, 0.16], [0, 0.16]], [x, 0.96, z + 0.16], { sides: 12 });
      candle(kit, [x, 1.12, z + 0.16], 0.12, { lit: false });
    }
    kit.light([0, 0.5, z + 0.62]);
  },
  forge: (kit) => {
    const z = -0.4;
    masonry(kit, PAINT.slate, [1.3, 0.5, 0.96], [-0.24, 0, z], { rows: 3, long: 0.32 });
    kit.box("stone", shade(PAINT.slate, 0.8), [1.36, 0.05, 1.02], [-0.24, 0.49, z]);
    for (const [x, deep, wide, long] of [[-0.24, 0.46, 1.36, 0.1], [-0.24, -0.46, 1.36, 0.1], [-0.87, 0, 0.1, 0.84], [0.39, 0, 0.1, 0.84]] as const) kit.box("stone", PAINT.slate, [wide, 0.09, long], [x, 0.53, z + deep]);
    coals(kit, [-0.24, 0.535, z], 0.4, { count: 46, color: "#ff5a14", size: 0.1 });
    kit.flame([-0.24, 0.57, z - 0.05], 0.24);
    // The hood that takes the smoke.
    kit.box("stone", PAINT.slate, [1.34, 0.09, 0.5], [-0.24, 1.02, -0.68], { bevel: 0.02 });
    kit.at([-0.24, 1.1, -0.72], 45, () => kit.rod("stone", shade(PAINT.brick, 0.8), [0.34, 0.17], 0.36, [0, 0, 0], { sides: 4 }));
    for (const x of [-0.8, 0.32]) kit.box("stone", PAINT.slate, [0.14, 0.5, 0.16], [x, 0.54, -0.84]);
    // Bellows at the side.
    kit.at([0.72, 0.36, -0.42], [0, 90, 0], () => {
      for (const y of [0, 0.2]) kit.slab("wood", PAINT.oak, [[-0.4, 0], [-0.24, -0.17], [0.1, -0.2], [0.26, 0], [0.1, 0.2], [-0.24, 0.17]], 0.035, [0, y, 0], { turn: [-90, 0, y ? 8 : 0] });
      kit.box("cloth", PAINT.leather, [0.44, 0.17, 0.3], [-0.04, 0.02, 0], { bevel: 0.05 });
      kit.rod("metal", PAINT.dark, [0.035, 0.018], 0.24, [-0.38, 0.05, 0], { turn: [0, 0, 90] });
      kit.box("wood", PAINT.walnut, [0.26, 0.035, 0.05], [0.36, 0.24, 0]);
    });
    for (const deep of [-0.6, -0.24]) kit.box("wood", PAINT.walnut, [0.34, 0.36, 0.05], [0.72, 0, deep]);
    // Iron in the fire, and tongs.
    kit.at([0.06, 0.63, z + 0.22], [0, 62, 0], () => {
      kit.bar("metal", PAINT.dark, 0.018, 0.5, [0.22, 0, 0]);
      kit.bar("fire", "#ff9a3a", 0.019, 0.16, [-0.1, 0, 0]);
    });
    for (const x of [-0.7, -0.56]) kit.at([x, 0.12, 0.1], [0, 0, 4], () => kit.rod("metal", PAINT.dark, 0.012, 0.36, [0, 0, 0], { sides: 6 }));
    kit.light([-0.24, 0.95, z + 0.2]);
  },
  oven: (kit) => {
    const clay = "#c08a5c";
    masonry(kit, PAINT.stone, [1.5, 0.36, 1.4], [0, 0, -0.16], { rows: 2, long: 0.36 });
    kit.turned("earth", clay, [[0.68, 0], [0.68, 0.16], [0.6, 0.36], [0.42, 0.53], [0.18, 0.61], [0, 0.62]], [0, 0.35, -0.2], { sides: 24 });
    kit.rod("earth", shade(clay, 0.85), [0.13, 0.11], 0.34, [0, 0.86, -0.5], { sides: 14 });
    kit.ring("earth", shade(clay, 0.7), 0.1, 0.03, [0, 1.2, -0.5], { sides: 14 });
    const arch = (radius: number) => Array.from({ length: 11 }, (_, index) => [Math.cos((index * Math.PI) / 10) * radius, 0.12 + Math.sin((index * Math.PI) / 10) * radius] as const);
    kit.slab("stone", PAINT.brick, [[0.34, 0], ...arch(0.34), [-0.34, 0]], 0.24, [0, 0.35, 0.42], { holes: [[[0.23, 0], ...arch(0.23), [-0.23, 0]]] });
    kit.slab("stone", "#2a201c", [[0.24, 0], ...arch(0.24), [-0.24, 0]], 0.03, [0, 0.35, 0.36], { bevel: 0 });
    kit.box("stone", PAINT.slate, [0.8, 0.045, 0.34], [0, 0.345, 0.5]);
    coals(kit, [0, 0.39, 0.42], 0.1, { count: 9, size: 0.055 });
    kit.flame([0, 0.41, 0.42], 0.2);
    bread(kit, [-0.28, 0.39, 0.58], 20, 0.9);
    bread(kit, [0.28, 0.39, 0.58], -30, 0.9);
    for (const [x, y, turn] of [[-0.45, 0.09, 0], [-0.28, 0.09, 0], [-0.36, 0.2, 0]] as const) log(kit, [x, y, 0.66], 0.07, 0.34, 90 + turn);
    kit.at([0.66, 0, 0.62], [-13, 0, 6], () => {
      kit.rod("wood", PAINT.oak, 0.014, 0.95, [0, 0.2, 0], { sides: 7 });
      kit.box("wood", PAINT.pine, [0.2, 0.26, 0.02], [0, 0, 0]);
    });
    kit.light([0, 0.55, 0.85]);
  },
};

/** An iron arm on the wall. */
function bracket(kit: Kit, y: number, z = -0.47) {
  kit.box("metal", PAINT.dark, [0.09, 0.2, 0.025], [0, y - 0.12, z], { bevel: 0.006 });
  kit.box("metal", PAINT.dark, [0.026, 0.026, 0.2], [0, y - 0.06, z + 0.1], { bevel: 0.005 });
  kit.ring("metal", PAINT.dark, 0.046, 0.011, [0, y - 0.045, z + 0.2], { sides: 14 });
}

function wallTorch(kit: Kit, flame: readonly [string, string, string]) {
  bracket(kit, 0.72);
  torchHead(kit, [0, 0.4, -0.33], [13, 0, 0], 0.52, 0.3, flame);
}

const torches: Models = {
  torch: (kit) => wallTorch(kit, FLAMES.fire),
  "torch-blue": (kit) => {
    wallTorch(kit, FLAMES.blue);
    for (const [x, y, z] of [[0.09, 1.14, -0.22], [-0.08, 1.24, -0.2], [0.03, 1.33, -0.24]] as const) kit.ball("fire", FLAMES.blue[1], [0.012, 0.022, 0.012], [x, y, z], { sides: 6 });
  },
  "torch-green": (kit) => {
    wallTorch(kit, FLAMES.green);
    // Ivy climbs along the handle.
    kit.tube("leaf", "#4f8a3f", [[0.02, 0.42, -0.31], [-0.04, 0.55, -0.27], [0.045, 0.68, -0.25], [-0.03, 0.8, -0.23]], 0.008, { sides: 5 });
    for (const [x, y] of [[-0.045, 0.54], [0.05, 0.66], [-0.04, 0.78], [0.03, 0.47]] as const) kit.ball("leaf", "#6fb04c", [0.032, 0.026, 0.01], [x, y, -0.25], { sides: 6, turn: [0, 0, 40] });
  },
  "torch-standing": (kit) => {
    torchHead(kit, [0.02, 0, 0], [0, 0, 5], 0.86, 0.32);
    kit.rock("earth", PAINT.dirt, [0.26, 0.09, 0.24], [0.02, 0, 0], { smooth: true });
    for (const [x, z] of [[0.13, 0.05], [-0.1, 0.07], [0.02, -0.13]] as const) kit.rock("stone", PAINT.stone, [0.11, 0.08, 0.1], [x, 0, z], { detail: 1 });
  },
  "torch-iron": (kit) => {
    kit.around(3, 0.02, () => kit.tube("metal", PAINT.dark, [[0, 0.2, 0], [0, 0.13, 0.09], [0, 0.03, 0.17], [0, 0.02, 0.21]], [0.018, 0.012], { sides: 7 }));
    kit.rod("metal", PAINT.dark, 0.019, 0.72, [0, 0.14, 0], { sides: 9 });
    kit.ball("metal", PAINT.iron, 0.035, [0, 0.5, 0], { sides: 10 });
    kit.turned("metal", PAINT.dark, [[0.025, 0], [0.075, 0.06], [0.08, 0.1], [0.066, 0.1], [0.05, 0.05]], [0, 0.82, 0], { sides: 14 });
    kit.around(4, 0.078, () => kit.rod("metal", PAINT.dark, [0.008, 0.002], 0.09, [0, 0.92, 0], { sides: 5, turn: [10, 0, 0] }));
    torchHead(kit, [0, 0.78, 0], [0, 0, 0], 0.26, 0.32);
  },
  "torch-fallen": (kit) => {
    kit.patch("earth", "#3a302a", [0.2, 0.17], [0.2, 0, 0.02], { thick: 0.004, uneven: 0.35 });
    kit.at([-0.28, 0.045, 0.08], [0, 14, 0], () => torchHead(kit, [0, 0, 0], [0, 0, -88], 0.56, 0.26));
    for (let index = 0; index < 7; index++) kit.rock("fire", "#ff7a2a", [0.022, 0.02, 0.022], [kit.any(0.1, 0.4), 0.004, kit.any(-0.12, 0.2)], { detail: 0 });
  },
};

function bowl(kit: Kit, surface: "metal" | "stone", color: string, radius: number, height: number, y: number) {
  kit.turned(surface, color, [[radius * 0.28, 0], [radius * 0.72, height * 0.3], [radius, height * 0.86], [radius * 1.05, height], [radius * 0.93, height], [radius * 0.84, height * 0.74], [0, height * 0.7]], [0, y, 0], { sides: 24 });
}

const braziers: Models = {
  brazier: (kit) => {
    kit.around(4, 0.24, () => {
      kit.tube("metal", PAINT.dark, [[0, 0.4, 0.02], [0, 0.2, 0.0], [0, 0.03, 0.06], [0, 0.02, 0.1]], 0.018, { sides: 7 });
      kit.rod("metal", PAINT.dark, [0.013, 0.003], 0.14, [0, 0.5, 0.06], { sides: 6 });
    }, 45);
    kit.ring("metal", PAINT.dark, 0.23, 0.014, [0, 0.16, 0], { sides: 24 });
    bowl(kit, "metal", PAINT.dark, 0.3, 0.2, 0.34);
    kit.ring("metal", PAINT.iron, 0.31, 0.016, [0, 0.53, 0], { sides: 28 });
    coals(kit, [0, 0.49, 0], 0.25, { count: 24, size: 0.085 });
    kit.flame([0, 0.53, 0], 0.46);
  },
  "brazier-tripod": (kit) => {
    kit.around(3, 0.3, () => {
      kit.rod("metal", PAINT.dark, [0.017, 0.013], 0.94, [0, 0, 0], { turn: [-15, 0, 0], sides: 8 });
      kit.rod("metal", PAINT.dark, 0.034, 0.02, [0, 0, 0], { sides: 9 });
    });
    kit.ring("metal", PAINT.copper, 0.11, 0.014, [0, 0.76, 0], { sides: 16 });
    kit.ring("metal", PAINT.dark, 0.21, 0.01, [0, 0.33, 0], { sides: 20 });
    kit.around(3, 0.13, () => chain(kit, [0, 0.72, -0.03], [0, 0.6, 0.09], 0.026), 60);
    bowl(kit, "metal", PAINT.copper, 0.24, 0.17, 0.43);
    coals(kit, [0, 0.555, 0], 0.2, { count: 18, size: 0.075 });
    kit.flame([0, 0.58, 0], 0.38);
  },
  "brazier-stone": (kit) => {
    kit.box("stone", PAINT.stone, [0.52, 0.09, 0.52], [0, 0, 0], { bevel: 0.02 });
    kit.turned("stone", PAINT.stone, [[0.21, 0], [0.18, 0.05], [0.1, 0.12], [0.085, 0.25], [0.13, 0.32]], [0, 0.08, 0], { sides: 18 });
    bowl(kit, "stone", PAINT.stone, 0.32, 0.2, 0.36);
    kit.around(10, 0.317, () => kit.box("stone", shade(PAINT.stone, 0.72), [0.07, 0.035, 0.012], [0, 0.49, 0], { bevel: 0.004 }));
    coals(kit, [0, 0.52, 0], 0.27, { count: 26, size: 0.085 });
    kit.flame([0, 0.55, 0], 0.5);
  },
  "brazier-gold": (kit) => {
    kit.turned("metal", PAINT.gold, [[0.24, 0], [0.25, 0.03], [0.13, 0.07], [0.05, 0.14], [0.07, 0.2], [0.045, 0.26], [0.05, 0.36], [0.12, 0.42]], [0, 0, 0], { sides: 20 });
    kit.around(9, 0.1, () => {
      kit.slab("metal", PAINT.gold, [[-0.03, 0], [-0.1, 0.16], [-0.075, 0.27], [0, 0.36], [0.075, 0.27], [0.1, 0.16], [0.03, 0]], 0.018, [0, 0.36, 0.0], { turn: [40, 0, 0], bevel: 0.006 });
      kit.slab("metal", shade(PAINT.gold, 0.7), [[-0.004, 0.02], [-0.004, 0.3], [0.004, 0.3], [0.004, 0.02]], 0.024, [0, 0.36, 0.0], { turn: [40, 0, 0], bevel: 0 });
    });
    coals(kit, [0, 0.5, 0], 0.21, { count: 18, size: 0.08 });
    kit.flame([0, 0.53, 0], 0.46);
  },
  "brazier-hanging": (kit) => {
    kit.around(3, 0.27, () => chain(kit, [0, 0.62, 0], [0, 1.42, -0.25], 0.042));
    kit.ring("metal", PAINT.dark, 0.05, 0.014, [0, 1.45, 0], { turn: [90, 0, 0], sides: 14 });
    chain(kit, [0, 1.5, 0], [0, 1.72, 0], 0.045);
    bowl(kit, "metal", PAINT.dark, 0.28, 0.19, 0.44);
    kit.ring("metal", PAINT.brass, 0.29, 0.015, [0, 0.62, 0], { sides: 26 });
    kit.rod("metal", PAINT.brass, [0.004, 0.045], 0.09, [0, 0.36, 0], { sides: 10 });
    kit.around(3, 0.29, () => kit.ball("metal", PAINT.brass, 0.028, [0, 0.62, 0], { sides: 8 }));
    coals(kit, [0, 0.58, 0], 0.23, { count: 20, size: 0.08 });
    kit.flame([0, 0.6, 0], 0.42);
  },
  "brazier-skull": (kit) => {
    const flame = FLAMES.green;
    for (const [count, far, y, size] of [[8, 0.25, 0, 1.25], [7, 0.2, 0.15, 1.2], [6, 0.155, 0.3, 1.1]] as const) kit.around(count, far, () => skull(kit, [0, y, 0], kit.any(-14, 14), size), y * 130);
    kit.rod("stone", "#2f2a28", 0.17, 0.4, [0, 0, 0]);
    bowl(kit, "metal", PAINT.dark, 0.26, 0.14, 0.42);
    kit.around(6, 0.285, () => kit.rod("plain", PAINT.bone, [0.022, 0.003], 0.18, [0, 0.52, 0], { turn: [16, 0, 0], sides: 7 }), 30);
    kit.rod("fire", flame[0], 0.21, 0.012, [0, 0.53, 0], { sides: 18 });
    kit.flame([0, 0.53, 0], 0.48, flame);
  },
  "brazier-arcane": (kit) => {
    const flame = FLAMES.violet;
    kit.rod("stone", PAINT.obsidian, [0.3, 0.25], 0.08, [0, 0, 0], { sides: 6 });
    kit.rod("stone", PAINT.obsidian, [0.12, 0.09], 0.34, [0, 0.08, 0], { sides: 6 });
    kit.around(6, 0.115, () => kit.box("fire", flame[1], [0.018, 0.2, 0.006], [0, 0.14, -0.012], { bevel: 0, turn: [-4, 0, 0] }), 30);
    kit.rod("stone", PAINT.obsidian, [0.12, 0.3], 0.16, [0, 0.42, 0], { sides: 6 });
    kit.rod("fire", flame[0], 0.24, 0.006, [0, 0.578, 0], { sides: 6 });
    kit.ring("metal", PAINT.silver, 0.4, 0.012, [0, 0.72, 0], { sides: 40, turn: [12, 0, 8] });
    kit.around(5, 0.4, () => shard(kit, flame[1], 0.026, 0.12, [0, 0.66, 0], [0, 0, 0]), 10);
    kit.flame([0, 0.58, 0], 0.5, flame);
  },
};

/** A pool of wax under some candles. */
function wax(kit: Kit, spot: Spot, radius: number, color: string = PAINT.wax) {
  kit.patch("plain", shade(color, 0.93), [radius, radius * 0.86], spot, { thick: 0.008, uneven: 0.28 });
}

const candles: Models = {
  candles: (kit) => {
    wax(kit, [0, 0, 0], 0.2);
    for (const [x, z, height, radius] of [[0, 0, 0.26, 0.042], [-0.11, 0.04, 0.17, 0.036], [0.1, 0.05, 0.13, 0.04], [0.05, -0.1, 0.2, 0.034], [-0.06, -0.09, 0.09, 0.038]] as const) candle(kit, [x, 0, z], height, { radius });
    kit.light([0, 0.42, 0]);
  },
  candle: (kit) => {
    kit.turned("metal", PAINT.brass, [[0, 0], [0.1, 0], [0.135, 0.025], [0.128, 0.03], [0.095, 0.01], [0, 0.01]], [0, 0, 0], { sides: 22 });
    kit.ring("metal", PAINT.brass, 0.034, 0.009, [0.16, 0.022, 0], { turn: [90, 0, 0], sides: 12 });
    kit.rod("metal", PAINT.brass, 0.045, 0.03, [0, 0.008, 0], { sides: 14 });
    candle(kit, [0, 0.02, 0], 0.2, { radius: 0.034 });
  },
  candelabra: (kit) => {
    kit.turned("metal", PAINT.silver, [[0.12, 0], [0.115, 0.018], [0.04, 0.05], [0.022, 0.1], [0.035, 0.13], [0.018, 0.18], [0.018, 0.3], [0.04, 0.33], [0.05, 0.345], [0, 0.345]], [0, 0, 0], { sides: 16 });
    for (const side of [-1, 1]) {
      kit.tube("metal", PAINT.silver, [[0, 0.2, 0], [side * 0.08, 0.17, 0], [side * 0.16, 0.2, 0], [side * 0.17, 0.28, 0]], 0.012, { sides: 7 });
      kit.turned("metal", PAINT.silver, [[0.014, 0], [0.044, 0.025], [0, 0.025]], [side * 0.17, 0.27, 0], { sides: 12 });
      candle(kit, [side * 0.17, 0.29, 0], 0.14);
    }
    candle(kit, [0, 0.34, 0], 0.16);
    kit.light([0, 0.62, 0]);
  },
  "candelabra-standing": (kit) => {
    kit.around(3, 0.02, () => kit.tube("metal", PAINT.dark, [[0, 0.16, 0], [0, 0.12, 0.1], [0, 0.03, 0.18], [0, 0.018, 0.23]], [0.02, 0.014], { sides: 7 }));
    kit.rod("metal", PAINT.dark, 0.018, 0.94, [0, 0.12, 0], { sides: 9 });
    for (const y of [0.36, 0.7]) kit.ball("metal", PAINT.iron, [0.034, 0.024, 0.034], [0, y, 0], { sides: 10 });
    kit.around(5, 0, () => {
      kit.tube("metal", PAINT.dark, [[0, 0.8, 0], [0, 0.76, 0.1], [0, 0.82, 0.21], [0, 0.93, 0.22]], 0.012, { sides: 7 });
      kit.turned("metal", PAINT.dark, [[0.014, 0], [0.05, 0.022], [0, 0.022]], [0, 0.92, 0.22], { sides: 12 });
      candle(kit, [0, 0.94, 0.22], 0.13);
    });
    kit.turned("metal", PAINT.dark, [[0.014, 0], [0.05, 0.022], [0, 0.022]], [0, 1.05, 0], { sides: 12 });
    candle(kit, [0, 1.07, 0], 0.15);
    kit.light([0, 1.36, 0]);
  },
  "candle-skull": (kit) => {
    wax(kit, [0, 0, 0.03], 0.13);
    skull(kit, [0, 0.004, 0], 0, 1.35);
    kit.ball("plain", PAINT.wax, [0.062, 0.02, 0.062], [0, 0.228, -0.01], { sides: 12 });
    for (const [x, long] of [[-0.052, 0.1], [0.03, 0.13], [0.062, 0.07]] as const) kit.tube("plain", PAINT.wax, [[x * 0.6, 0.235, 0.03], [x, 0.215, 0.075], [x * 1.12, 0.215 - long, 0.095]], [0.012, 0.015], { sides: 6 });
    candle(kit, [0, 0.235, -0.01], 0.13, { radius: 0.032 });
  },
  "candles-ritual": (kit) => {
    const line = kit.tint;
    kit.ring("plain", line, 0.72, 0.012, [0, 0.002, 0], { sides: 48 });
    kit.ring("plain", line, 0.52, 0.009, [0, 0.002, 0], { sides: 40 });
    const corner = (index: number): Spot => [Math.sin((index * Math.PI * 2) / 5) * 0.72, 0.006, Math.cos((index * Math.PI * 2) / 5) * 0.72];
    for (let index = 0; index < 5; index++) kit.tube("plain", line, [corner(index), corner(index + 2)], 0.009, { sides: 4, steps: 2 });
    kit.around(10, 0.72, (index) => {
      wax(kit, [0, 0, 0], 0.075, "#3a2f36");
      candle(kit, [0, 0.004, 0], index % 2 ? 0.12 : 0.22, { color: "#352a32", radius: 0.032 });
    });
    kit.light([0, 0.45, 0]);
  },
  chandelier: (kit) => {
    const y = 1.05;
    kit.ring("wood", PAINT.walnut, 0.62, 0.05, [0, y, 0], { sides: 36 });
    kit.rod("metal", PAINT.dark, 0.672, 0.05, [0, y - 0.025, 0], { sides: 36, open: true });
    for (const turn of [0, 90]) kit.at([0, y, 0], turn, () => kit.box("wood", PAINT.walnut, [1.24, 0.06, 0.07], [0, -0.03, 0]));
    kit.ball("metal", PAINT.iron, 0.08, [0, y, 0], { sides: 12 });
    kit.around(4, 0.62, () => chain(kit, [0, y + 0.05, 0], [0, y + 0.66, -0.58], 0.05), 45);
    kit.ring("metal", PAINT.dark, 0.06, 0.016, [0, y + 0.71, 0], { turn: [90, 0, 0], sides: 14 });
    kit.around(8, 0.62, () => {
      kit.turned("metal", PAINT.dark, [[0.02, 0], [0.075, 0.025], [0.06, 0.028], [0, 0.02]], [0, y + 0.045, 0], { sides: 12 });
      candle(kit, [0, y + 0.06, 0], kit.any(0.09, 0.15), { radius: 0.03 });
    });
    kit.light([0, y + 0.2, 0]);
  },
};

/** A lantern with its glass, placed by the middle of its base. */
function lamp(kit: Kit, spot: Spot, size: number, { color = PAINT.dark as string, sides = 6, flame = FLAMES.fire as readonly [string, string, string], glass = "#ffe0a0", ring = true } = {}) {
  kit.at(spot, 0, () => {
    kit.rod("metal", color, [0.1, 0.085], 0.03, [0, 0, 0], { sides });
    kit.rod("metal", color, 0.07, 0.025, [0, 0.03, 0], { sides });
    kit.rod("glass", glass, [0.072, 0.082], 0.17, [0, 0.05, 0], { sides });
    kit.around(sides, 0.078, () => kit.rod("metal", color, 0.007, 0.18, [0, 0.045, 0], { sides: 5 }), 180 / sides);
    kit.rod("metal", color, [0.105, 0.03], 0.07, [0, 0.22, 0], { sides });
    kit.rod("metal", color, 0.03, 0.02, [0, 0.285, 0], { sides: 8 });
    if (ring) kit.ring("metal", color, 0.038, 0.008, [0, 0.335, 0], { turn: [90, 0, 0], sides: 12 });
    kit.turned("fire", flame[1], [[0, 0], [0.026, 0.015], [0.034, 0.045], [0.018, 0.09], [0, 0.125]], [0, 0.06, 0], { sides: 9, vary: 0 });
    kit.turned("fire", flame[2], [[0, 0], [0.014, 0.012], [0.017, 0.03], [0, 0.065]], [0, 0.066, 0.02], { sides: 7, vary: 0 });
    kit.light([0, 0.13, 0]);
  }, size);
}

const lanterns: Models = {
  lantern: (kit) => {
    lamp(kit, [0, 0, 0], 1.35, { color: PAINT.brass, ring: false });
    kit.ring("metal", PAINT.dark, 0.125, 0.009, [0, 0.36, 0], { arc: 180, turn: [90, 0, 0], sides: 16 });
    kit.light([0, 0.42, 0.18]);
  },
  "lantern-post": (kit) => {
    kit.rock("stone", PAINT.stone, [0.3, 0.13, 0.28], [-0.16, 0, 0]);
    kit.box("wood", PAINT.walnut, [0.085, 1.42, 0.085], [-0.16, 0, 0]);
    kit.box("wood", PAINT.walnut, [0.52, 0.06, 0.06], [0.02, 1.27, 0]);
    kit.at([-0.13, 1.03, 0], [0, 0, -42], () => kit.box("wood", PAINT.walnut, [0.04, 0.33, 0.04], [0, 0, 0]));
    chain(kit, [0.2, 1.27, 0], [0.2, 1.16, 0], 0.03);
    lamp(kit, [0.2, 0.78, 0], 1.1);
  },
  "street-lamp": (kit) => {
    const iron = "#3d4448";
    kit.turned("metal", iron, [[0.17, 0], [0.17, 0.05], [0.11, 0.09], [0.1, 0.2], [0.06, 0.26], [0.045, 0.3], [0.036, 1.1], [0.06, 1.14], [0.03, 1.18]], [0, 0, 0], { sides: 14 });
    kit.ring("metal", iron, 0.05, 0.012, [0, 0.6, 0], { sides: 14 });
    kit.bar("metal", iron, 0.012, 0.36, [0, 1.06, 0]);
    for (const x of [-0.18, 0.18]) kit.ball("metal", iron, 0.022, [x, 1.06, 0], { sides: 8 });
    lamp(kit, [0, 1.17, 0], 1.45, { color: iron, sides: 4, ring: false });
    kit.rod("metal", iron, [0.024, 0.002], 0.1, [0, 1.6, 0], { sides: 8 });
  },
  "lantern-wall": (kit) => {
    const z = -0.47;
    kit.box("metal", PAINT.dark, [0.11, 0.26, 0.025], [0, 0.72, z], { bevel: 0.006 });
    kit.tube("metal", PAINT.dark, [[0, 0.76, z], [0, 0.82, z + 0.1], [0, 0.98, z + 0.13], [0, 1.0, z + 0.23], [0, 0.95, z + 0.25]], 0.013, { sides: 7 });
    lamp(kit, [0, 0.55, z + 0.25], 1.12);
  },
  "lantern-paper": (kit) => {
    const paper = mix(kit.tint, "#ff9a5a", 0.35);
    kit.turned("fire", mix(paper, "#ffd9a0", 0.25), [[0.07, 0.05], [0.14, 0.09], [0.185, 0.18], [0.185, 0.24], [0.14, 0.33], [0.07, 0.37]], [0, 0, 0], { sides: 20, vary: 0 });
    for (const [y, radius] of [[0.09, 0.142], [0.15, 0.176], [0.21, 0.19], [0.27, 0.176], [0.33, 0.142]] as const) kit.ring("wood", shade(paper, 0.62), radius, 0.005, [0, y, 0], { sides: 22 });
    for (const y of [0.02, 0.365]) kit.rod("wood", PAINT.ebony, 0.078, 0.035, [0, y, 0], { sides: 16 });
    kit.ring("wood", PAINT.ebony, 0.055, 0.008, [0, 0.42, 0], { turn: [90, 0, 0], sides: 12 });
    kit.around(4, 0.05, () => kit.rod("wood", PAINT.ebony, 0.012, 0.03, [0, 0, 0], { sides: 6 }));
    kit.light([0, 0.24, 0.24]);
  },
  "lantern-ghost": (kit) => {
    lamp(kit, [0, 0.0, 0], 1.45, { color: "#5a6a6a", flame: ["#3fc8c0", "#8ff5ea", "#f0fffc"], glass: "#bff5ee", sides: 6 });
    kit.tube("fire", "#7fe8e0", Array.from({ length: 14 }, (_, index) => [Math.cos(index * 0.9) * 0.07 * (1 - index / 20), 0.12 + index * 0.017, Math.sin(index * 0.9) * 0.07 * (1 - index / 20)] as const), [0.012, 0.004], { sides: 5, steps: 40 });
    kit.light([0, 0.3, 0.2]);
  },
  "lantern-string": (kit) => {
    const sag = (x: number) => 1.12 - 0.32 * (1 - (x / 1.85) ** 2);
    for (const x of [-1.85, 1.85]) {
      kit.rod("wood", PAINT.walnut, [0.05, 0.036], 1.22, [x, 0, 0], { sides: 9 });
      kit.rock("stone", PAINT.stone, [0.28, 0.12, 0.28], [x, 0, 0]);
      kit.ball("wood", PAINT.walnut, 0.05, [x, 1.23, 0], { sides: 8 });
    }
    rope(kit, Array.from({ length: 13 }, (_, index) => [-1.85 + index * 0.3083, sag(-1.85 + index * 0.3083), 0] as const), 0.012);
    const colors = ["#ff8a5a", "#ffd06a", "#8fd07a", "#7ab8ff", "#ff9ac0"] as const;
    for (let index = 0; index < 9; index++) {
      const x = -1.52 + index * 0.38;
      const [y, color] = [sag(x) - 0.17, colors[index % colors.length] ?? colors[0]];
      kit.ball("fire", mix(color, "#fff0c8", 0.3), [0.078, 0.088, 0.078], [x, y, 0], { sides: 12, vary: 0 });
      for (const up of [-0.04, 0, 0.04]) kit.ring("wood", shade(color, 0.65), Math.sqrt(0.0064 - up * up) * 1.0, 0.004, [x, y + up, 0], { sides: 14 });
      for (const up of [-0.095, 0.075]) kit.rod("wood", PAINT.ebony, 0.036, 0.02, [x, y + up, 0], { sides: 10 });
      kit.rod("cloth", PAINT.rope, 0.005, 0.08, [x, y + 0.09, 0], { sides: 4 });
    }
    kit.light([0, 0.75, 0.2]);
  },
};

/** Crystals that grow from the same rock. */
function cluster(kit: Kit, color: string, spread: number, height: number, count: number, rock: string = PAINT.slate) {
  kit.rock("stone", rock, [spread * 2.1, height * 0.24, spread * 1.9], [0, 0, 0]);
  shard(kit, color, height * 0.125, height, [0, 0.02, 0], [kit.any(-5, 5), kit.any(0, 60), kit.any(-6, 6)]);
  kit.around(count, spread * 0.5, (index) => {
    const high = height * kit.any(0.38, 0.72);
    shard(kit, mix(color, "#ffffff", kit.any(0, 0.15)), high * kit.any(0.13, 0.17), high, [0, 0, index % 2 ? spread * 0.2 : 0], [kit.any(20, 44), kit.any(0, 60), kit.any(-12, 12)]);
  }, kit.any(0, 40));
  for (let index = 0; index < count; index++) {
    const angle = kit.any(0, 6.28);
    const far = spread * kit.any(0.8, 1.15);
    kit.rock("plain", mix(color, "#ffffff", 0.2), [0.05, 0.05, 0.05], [Math.cos(angle) * far, 0, Math.sin(angle) * far], { detail: 0 });
  }
  kit.light([0, height * 0.75, 0]);
}

const crystals: Models = {
  crystal: (kit) => {
    kit.rock("stone", PAINT.slate, [0.5, 0.18, 0.46], [0, 0, 0]);
    shard(kit, kit.tint, 0.095, 0.72, [0, 0.04, 0], [3, 10, -5]);
    shard(kit, kit.tint, 0.055, 0.34, [0.11, 0.03, 0.05], [12, 0, -28]);
    shard(kit, kit.tint, 0.05, 0.28, [-0.11, 0.03, 0.04], [10, 20, 30]);
    kit.light([0, 0.55, 0]);
  },
  "crystal-cluster": (kit) => cluster(kit, kit.tint, 0.32, 0.86, 9),
  "crystal-giant": (kit) => {
    cluster(kit, kit.tint, 0.55, 2.0, 10);
    kit.light([0, 1.1, 0.5]);
  },
  "crystal-blue": (kit) => {
    cluster(kit, kit.tint, 0.33, 0.8, 11, "#c9dbe4");
    kit.patch("plain", "#eaf6fb", [0.46, 0.43], [0, 0, 0], { thick: 0.014, uneven: 0.25 });
  },
  "crystal-red": (kit) => {
    cluster(kit, kit.tint, 0.36, 0.74, 10, "#4a3436");
    kit.around(6, 0.1, () => kit.tube("plain", shade(kit.tint, 0.6), [[0, 0.03, 0.05], [kit.any(-0.05, 0.05), 0.02, 0.2], [kit.any(-0.1, 0.1), 0.008, 0.36]], [0.022, 0.005], { sides: 5 }));
  },
  "crystal-green": (kit) => {
    cluster(kit, kit.tint, 0.34, 0.78, 8, "#5b6a58");
    for (let index = 0; index < 5; index++) shard(kit, kit.tint, 0.022, 0.1, [Math.cos(index * 1.3) * 0.34, 0.5 + index * 0.1, Math.sin(index * 1.3) * 0.34], [kit.any(-30, 30), 0, kit.any(-30, 30)]);
  },
  "crystal-floating": (kit) => {
    kit.rod("stone", PAINT.stone, [0.25, 0.22], 0.07, [0, 0, 0], { sides: 8 });
    kit.rod("stone", PAINT.stone, [0.15, 0.13], 0.2, [0, 0.07, 0], { sides: 8 });
    kit.rod("stone", PAINT.stone, [0.16, 0.2], 0.06, [0, 0.27, 0], { sides: 8 });
    kit.rod("fire", mix(kit.tint, "#ffffff", 0.4), 0.13, 0.006, [0, 0.33, 0], { sides: 8 });
    kit.at([0, 0.46, 0], 15, () => {
      kit.rod("glass", mix(kit.tint, "#ffffff", 0.3), [0.004, 0.115], 0.2, [0, 0, 0], { sides: 6 });
      kit.rod("glass", mix(kit.tint, "#ffffff", 0.3), [0.115, 0.004], 0.32, [0, 0.2, 0], { sides: 6 });
      kit.rod("fire", mix(kit.tint, "#ffffff", 0.35), [0.002, 0.075], 0.15, [0, 0.05, 0], { sides: 6 });
      kit.rod("fire", mix(kit.tint, "#ffffff", 0.35), [0.075, 0.002], 0.24, [0, 0.2, 0], { sides: 6 });
    });
    kit.ring("metal", PAINT.gold, 0.19, 0.008, [0, 0.66, 0], { turn: [18, 0, 10], sides: 32 });
    kit.ring("metal", PAINT.gold, 0.22, 0.006, [0, 0.66, 0], { turn: [-24, 0, 30], sides: 32 });
    kit.light([0, 0.7, 0.28]);
  },
  geode: (kit) => {
    const color = kit.tint;
    for (const side of [-1, 1]) {
      kit.at([side * 0.2, 0.2, side * 0.05], [28, side * 16, side * -36], () => {
        kit.turned("stone", PAINT.slate, [[0, -0.21], [0.12, -0.19], [0.21, -0.12], [0.265, 0], [0.225, 0.012]], [0, 0, 0], { sides: 14 });
        kit.turned("plain", mix(color, "#ffffff", 0.7), [[0.232, 0.012], [0.2, -0.015]], [0, 0, 0], { sides: 14 });
        kit.turned("fire", shade(color, 0.8), [[0.205, -0.01], [0.15, -0.09], [0, -0.13]], [0, 0, 0], { sides: 14 });
        for (let index = 0; index < 22; index++) {
          const far = Math.sqrt((index + 0.5) / 22) * 0.18;
          const angle = index * 2.39996;
          shard(kit, color, 0.024, kit.any(0.08, 0.14), [Math.cos(angle) * far, -0.13 + far * far * 2.6, Math.sin(angle) * far], [Math.sin(angle) * far * -170, 0, Math.cos(angle) * far * 170], index % 3 === 0);
        }
      });
    }
    for (let index = 0; index < 8; index++) kit.rock("stone", PAINT.slate, [0.07, 0.06, 0.07], [kit.any(-0.42, 0.42), 0, kit.any(0.22, 0.42)], { detail: 0 });
    kit.light([0, 0.45, 0.2]);
  },
};

export const LIGHTS: Models = { ...fires, ...torches, ...braziers, ...candles, ...lanterns, ...crystals };

