import { backpack, skull } from "./furniture";
import { type Kit, mix, PAINT, shade, type Spot } from "./kit";
import { boards, book, bottle, bread, candle, chain, coinStack, gem, hoard, legs, mug, nails, openBook, planks, shield, SPINES, sword } from "./parts";

type Models = Record<string, (kit: Kit) => void>;

interface Look { wood: string; iron: string; size?: Spot; arched?: boolean }

/** The body of a chest without its lid. */
function chestBody(kit: Kit, { wood, iron, size = [0.62, 0.27, 0.42] }: Look) {
  const [width, height, depth] = size;
  const wall = 0.03;
  for (const z of [-1, 1]) for (let row = 0; row < 3; row++) kit.box("wood", wood, [width, height / 3 - 0.004, wall], [0, (row * height) / 3, z * (depth / 2 - wall / 2)], { vary: 0.12 });
  for (const x of [-1, 1]) kit.box("wood", wood, [wall, height, depth - wall * 2], [x * (width / 2 - wall / 2), 0, 0]);
  kit.box("wood", shade(wood, 0.6), [width - wall * 2, 0.02, depth - wall * 2], [0, 0.01, 0], { bevel: 0 });
  for (const x of [-0.38, 0.38]) {
    for (const z of [-1, 1]) kit.box("metal", iron, [0.055, height + 0.004, 0.012], [x * width, 0, z * (depth / 2 + 0.004)], { bevel: 0.004 });
  }
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) kit.box("metal", iron, [0.05, height * 0.98, 0.05], [x * (width / 2 - 0.018), 0, z * (depth / 2 - 0.018)], { bevel: 0.006 });
    kit.ring("metal", iron, 0.045, 0.009, [x * (width / 2 + 0.018), height * 0.55, 0], { turn: [90, 90, 0], sides: 12 });
  }
  nails(kit, [-0.38, 0.38].flatMap((x) => [0.2, 0.8].map((y) => [x * width, y * height, depth / 2 + 0.012] as Spot)), 0.009, shade(iron, 1.3));
}

/** The lid, hinged at the back. It is closed at 0 degrees. */
function chestLid(kit: Kit, { wood, iron, size = [0.62, 0.27, 0.42], arched = true }: Look, open: number) {
  const [width, height, depth] = size;
  const high = arched ? depth * 0.36 : 0.045;
  kit.at([0, height, -depth / 2], [-open, 0, 0], () => {
    if (!arched) {
      kit.box("wood", wood, [width + 0.02, high, depth + 0.02], [0, 0, depth / 2]);
    } else {
      const slats = 7;
      for (let index = 0; index < slats; index++) {
        const angle = (Math.PI * (index + 0.5)) / slats;
        const each = (Math.PI * (depth / 2 + high)) / 2 / slats;
        kit.box("wood", wood, [width, 0.026, each + 0.012], [0, Math.sin(angle) * high - 0.013, depth / 2 - Math.cos(angle) * (depth / 2 - 0.012)], { turn: [(Math.atan2(Math.cos(angle) * high, Math.sin(angle) * (depth / 2)) * -180) / Math.PI, 0, 0], vary: 0.12 });
      }
      for (const x of [-1, 1]) kit.slab("wood", shade(wood, 0.9), Array.from({ length: 11 }, (_, index) => [Math.cos((index * Math.PI) / 10) * (depth / 2 - 0.01), Math.sin((index * Math.PI) / 10) * (high - 0.012)] as const), 0.028, [x * (width / 2 - 0.016), 0, depth / 2], { turn: [0, 90, 0] });
    }
    for (const x of [-0.38, 0, 0.38]) {
      if (!arched) {
        if (x !== 0) kit.box("metal", iron, [0.055, high + 0.012, depth + 0.04], [x * width, -0.002, depth / 2], { bevel: 0.004 });
        continue;
      }
      if (x === 0) continue;
      kit.tube("metal", iron, Array.from({ length: 9 }, (_, index) => {
        const angle = (index * Math.PI) / 8;
        return [x * width, Math.sin(angle) * (high + 0.004), depth / 2 - Math.cos(angle) * (depth / 2 + 0.006)] as const;
      }), 0.021, { sides: 5, steps: 12 });
    }
    kit.box("metal", iron, [0.1, 0.07, 0.022], [0, -0.03, depth + 0.012], { bevel: 0.006 });
  });
}

function lock(kit: Kit, x: number, y: number, z: number, color: string = PAINT.brass, size = 1) {
  kit.at([x, y, z], 0, () => {
    kit.box("metal", color, [0.095, 0.11, 0.024], [0, 0, 0], { bevel: 0.008 });
    kit.ball("plain", "#1d1714", [0.014, 0.014, 0.006], [0, 0.065, 0.013], { sides: 8 });
    kit.box("plain", "#1d1714", [0.01, 0.035, 0.006], [0, 0.025, 0.012], { bevel: 0 });
  }, size);
}

const PLAIN: Look = { wood: PAINT.oak, iron: PAINT.dark };

const chests: Models = {
  chest: (kit) => {
    chestBody(kit, PLAIN);
    chestLid(kit, PLAIN, 0);
    lock(kit, 0, 0.13, 0.222);
  },
  "chest-open": (kit) => {
    chestBody(kit, PLAIN);
    chestLid(kit, PLAIN, 104);
    lock(kit, 0, 0.12, 0.222);
    kit.sheet("cloth", "#d9d9d9", [0.12, 0.12], (x, z) => 0.24 - (x - z) * 0.4, [-0.21, 0, -0.12], { pieces: [2, 2] });
    kit.rod("metal", PAINT.gold, 0.03, 0.008, [0.12, 0.03, 0.05], { sides: 10 });
  },
  "chest-treasure": (kit) => {
    chestBody(kit, PLAIN);
    chestLid(kit, PLAIN, 106);
    lock(kit, 0, 0.12, 0.222);
    kit.box("metal", shade(PAINT.gold, 0.7), [0.55, 0.14, 0.35], [0, 0.06, 0], { bevel: 0.02 });
    kit.at([0, 0.18, 0], 0, () => {
      for (const x of [-0.13, 0.13]) hoard(kit, [x, 0, 0], 0.17, 0.12, 60, 0.03);
    });
    for (const [x, y, z, color] of [[-0.16, 0.29, 0.08, "#d0382f"], [0.05, 0.27, 0.12, "#3f8fd8"], [0.2, 0.29, 0.03, "#59b84f"], [-0.05, 0.28, -0.05, "#a45bd6"]] as const) gem(kit, [x, y, z], color, 0.032);
    goblet(kit, [0.17, 0.26, -0.08], [20, 0, -34], 0.8);
    kit.tube("plain", "#f6efe2", [[-0.24, 0.27, 0.05], [-0.2, 0.28, 0.2], [-0.14, 0.2, 0.235], [-0.08, 0.27, 0.2]], 0.012, { sides: 6 });
    for (const [x, z] of [[-0.3, 0.33], [0.1, 0.36], [0.28, 0.31], [0.02, 0.29]] as const) kit.rod("metal", PAINT.gold, 0.03, 0.008, [x, 0.001, z], { sides: 10, turn: [kit.any(0, 8), 0, 0] });
  },
  "chest-iron": (kit) => {
    const iron = "#6d757d";
    kit.box("metal", iron, [0.66, 0.34, 0.46], [0, 0.02, 0], { bevel: 0.02 });
    kit.box("metal", shade(iron, 0.9), [0.7, 0.06, 0.5], [0, 0.355, 0], { bevel: 0.018 });
    kit.box("metal", PAINT.dark, [0.7, 0.05, 0.5], [0, 0, 0], { bevel: 0.012 });
    for (const x of [-0.29, 0, 0.29]) {
      kit.box("metal", PAINT.dark, [0.06, 0.37, 0.49], [x, 0.03, 0], { bevel: 0.008 });
      kit.box("metal", PAINT.dark, [0.06, 0.012, 0.51], [x, 0.412, 0], { bevel: 0.004 });
      nails(kit, [0.08, 0.2, 0.32].map((y) => [x, y, 0.248] as Spot), 0.013, PAINT.iron);
      nails(kit, [-0.18, 0, 0.18].map((z) => [x, 0.424, z] as Spot), 0.013, PAINT.iron);
    }
    for (const x of [-0.145, 0.145]) lock(kit, x, 0.17, 0.242, PAINT.brass, 0.95);
    for (const x of [-1, 1]) kit.ring("metal", PAINT.dark, 0.06, 0.012, [x * 0.355, 0.2, 0], { turn: [90, 90, 0], sides: 12 });
  },
  "chest-ornate": (kit) => {
    const look = { wood: mix(kit.tint, "#3a1c18", 0.62), iron: PAINT.gold, size: [0.66, 0.28, 0.44] as Spot };
    kit.at([0, 0.06, 0], 0, () => {
      chestBody(kit, look);
      chestLid(kit, look, 0);
      lock(kit, 0, 0.12, 0.232, PAINT.gold, 1.15);
      for (const x of [-0.14, 0.14]) {
        kit.ring("metal", PAINT.gold, 0.045, 0.008, [x, 0.14, 0.222], { turn: [90, 0, 0], sides: 14 });
        gem(kit, [x, 0.115, 0.215], x < 0 ? "#d0382f" : "#3f8fd8", 0.024);
      }
      kit.box("metal", PAINT.gold, [0.67, 0.026, 0.45], [0, 0.262, 0], { bevel: 0.006 });
      kit.box("metal", PAINT.gold, [0.68, 0.03, 0.46], [0, 0, 0], { bevel: 0.008 });
    });
    for (const x of [-0.29, 0.29]) for (const z of [-0.18, 0.18]) kit.ball("metal", PAINT.gold, [0.045, 0.036, 0.045], [x, 0.036, z], { sides: 9 });
  },
  "chest-small": (kit) => {
    const look = { wood: PAINT.walnut, iron: PAINT.brass, size: [0.34, 0.15, 0.22] as Spot, arched: false };
    chestBody(kit, look);
    chestLid(kit, look, 0);
    lock(kit, 0, 0.055, 0.12, PAINT.gold, 0.66);
    gem(kit, [0, 0.18, 0], "#3f8fd8", 0.03);
    kit.ring("metal", PAINT.brass, 0.036, 0.006, [0, 0.198, 0], { sides: 14 });
  },
  "chest-broken": (kit) => {
    chestBody(kit, PLAIN);
    kit.at([0.08, 0.02, -0.34], [28, 18, 7], () => chestLid(kit, PLAIN, 0));
    // The blows of the axe on the front.
    for (const [x, y, lean] of [[-0.1, 0.12, 38], [0.02, 0.18, -30], [0.11, 0.08, 20]] as const) kit.box("plain", "#20150f", [0.13, 0.022, 0.012], [x, y, 0.21], { turn: [0, 0, lean], bevel: 0 });
    for (let index = 0; index < 13; index++) kit.box("wood", kit.oneOf([PAINT.oak, PAINT.pine]), [kit.any(0.06, 0.2), 0.016, 0.03], [kit.any(-0.4, 0.4), 0, kit.any(0.24, 0.46)], { turn: [0, kit.any(0, 180), 0], vary: 0.15 });
    kit.at([-0.18, 0.01, 0.36], [-90, 0, 20], () => lock(kit, 0, 0, 0, PAINT.iron));
  },
  trunk: (kit) => {
    const hide = "#8a5a35";
    kit.box("wood", hide, [0.84, 0.34, 0.5], [0, 0.03, 0], { bevel: 0.02 });
    kit.box("wood", shade(hide, 1.08), [0.86, 0.13, 0.52], [0, 0.375, 0], { bevel: 0.035 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [0.03, 0.44]) kit.box("metal", PAINT.brass, [0.09, 0.07, 0.09], [x * 0.39, y, z * 0.22], { bevel: 0.015 });
    for (const x of [-0.22, 0.22]) {
      kit.box("plain", PAINT.leather, [0.065, 0.51, 0.545], [x, 0.012, 0], { bevel: 0.014 });
      kit.box("metal", PAINT.brass, [0.09, 0.06, 0.016], [x, 0.29, 0.275], { bevel: 0.005 });
    }
    kit.tube("plain", PAINT.leather, [[-0.09, 0.3, 0.262], [-0.06, 0.25, 0.3], [0.06, 0.25, 0.3], [0.09, 0.3, 0.262]], 0.014, { sides: 6 });
    for (const [x, color] of [[0.02, "#4f7a4c"], [-0.1, "#b53a32"]] as const) kit.box("plain", color, [0.09, 0.004, 0.12], [x, 0.505, kit.any(-0.1, 0.1)], { turn: [0, kit.any(-25, 25), 0], bevel: 0 });
    kit.rest(0.5);
  },
  mimic: (kit) => {
    chestBody(kit, PLAIN);
    chestLid(kit, PLAIN, 34);
    kit.box("plain", "#5a1420", [0.54, 0.18, 0.34], [0, 0.05, 0], { bevel: 0.02 });
    kit.ball("plain", "#3a0d16", [0.25, 0.1, 0.15], [0, 0.27, -0.03], { sides: 14 });
    // Teeth from the edges, up and down.
    for (let index = 0; index < 10; index++) {
      const x = -0.27 + index * 0.06;
      kit.rod("plain", "#f4ead2", [0.022, 0.002], kit.any(0.06, 0.1), [x, 0.265, 0.19], { sides: 6, turn: [kit.any(-4, 12), 0, 0] });
      kit.rod("plain", "#f4ead2", [0.002, 0.022], kit.any(0.05, 0.08), [x + 0.02, 0.4, 0.125], { sides: 6, turn: [-30, 0, 0] });
    }
    for (const x of [-1, 1]) for (let index = 0; index < 4; index++) kit.rod("plain", "#f4ead2", [0.02, 0.002], 0.07, [x * 0.29, 0.265, -0.05 + index * 0.06], { sides: 6 });
    kit.tube("plain", "#c4405a", [[0, 0.24, 0.02], [0.03, 0.31, 0.2], [0.06, 0.18, 0.31], [0.1, 0.035, 0.36], [0.2, 0.025, 0.42]], [0.07, 0.022], { sides: 9, steps: 18 });
    for (const x of [-0.11, 0.12]) {
      kit.ball("plain", "#f2d64a", 0.04, [x, 0.36, 0.02], { sides: 10 });
      kit.box("plain", "#17100c", [0.01, 0.05, 0.012], [x, 0.337, 0.058], { bevel: 0 });
    }
    lock(kit, 0, 0.08, 0.222);
    for (let index = 0; index < 4; index++) kit.ball("glass", "#d8f0e0", [0.03, 0.012, 0.03], [kit.any(-0.2, 0.3), 0.008, kit.any(0.3, 0.45)], { sides: 8 });
  },
};

export function goblet(kit: Kit, spot: Spot, turn: Spot = [0, 0, 0], size = 1, color: string = PAINT.gold) {
  kit.at(spot, turn, () => {
    kit.turned("metal", color, [[0, 0], [0.055, 0], [0.05, 0.01], [0.013, 0.025], [0.012, 0.08], [0.045, 0.1], [0.062, 0.14], [0.058, 0.19], [0.05, 0.19], [0.05, 0.14], [0, 0.11]], [0, 0, 0], { sides: 14 });
    kit.around(5, 0.06, () => gem(kit, [0, 0.13, -0.008], "#d0382f", 0.011));
  }, size);
}

function crown(kit: Kit, spot: Spot, size = 1, turn: Spot = [0, 0, 0]) {
  kit.at(spot, turn, () => {
    kit.rod("metal", PAINT.gold, [0.1, 0.104], 0.055, [0, 0, 0], { sides: 24, open: true });
    kit.rod("metal", shade(PAINT.gold, 0.7), [0.097, 0.1], 0.055, [0, 0, 0], { sides: 24 });
    for (const y of [0.003, 0.052]) kit.ring("metal", PAINT.gold, 0.103, 0.007, [0, y, 0], { sides: 24 });
    kit.around(8, 0.101, (index) => {
      kit.slab("metal", PAINT.gold, [[-0.036, 0], [0, index % 2 ? 0.07 : 0.1], [0.036, 0]], 0.01, [0, 0.05, 0], { turn: [6, 0, 0] });
      kit.ball("metal", PAINT.gold, 0.013, [0, index % 2 ? 0.125 : 0.156, index % 2 ? 0.008 : 0.011], { sides: 7 });
      kit.ball("plain", ["#d0382f", "#3f8fd8", "#59b84f", "#a45bd6"][index % 4] ?? "#d0382f", [0.015, 0.018, 0.008], [0, 0.028, 0.006], { sides: 7 });
    });
  }, size);
}

function ingot(kit: Kit, spot: Spot, turn: number, color: string = PAINT.gold) {
  kit.at(spot, turn, () => {
    kit.at([0, 0, 0], [0, 90, 0], () => kit.slab("metal", color, [[-0.06, 0], [0.06, 0], [0.045, 0.062], [-0.045, 0.062]], 0.26, [0, 0, 0], { bevel: 0.006 }));
    kit.box("metal", shade(color, 0.72), [0.09, 0.003, 0.045], [0, 0.0615, 0], { bevel: 0 });
  });
}

const riches: Models = {
  "gold-pile": (kit) => {
    hoard(kit, [0, 0, 0], 0.32, 0.2, 240);
    for (const [x, z, count] of [[0.34, 0.16, 7], [-0.34, 0.12, 5], [0.2, 0.34, 9]] as const) coinStack(kit, [x, 0, z], count);
    for (const [x, y, z, color] of [[0.05, 0.18, 0.1, "#d0382f"], [-0.12, 0.14, 0.09, "#3f8fd8"]] as const) gem(kit, [x, y, z], color, 0.036);
  },
  coins: (kit) => {
    for (let index = 0; index < 15; index++) {
      const [angle, far] = [index * 2.4, Math.sqrt((index + 0.5) / 15) * 0.26];
      kit.rod("metal", index % 5 ? PAINT.gold : PAINT.silver, 0.032, 0.009, [Math.cos(angle) * far, index % 4 ? 0 : 0.009, Math.sin(angle) * far], { sides: 12, turn: [kit.any(0, 7), 0, kit.any(0, 7)], vary: 0.12 });
    }
    coinStack(kit, [0.05, 0, -0.04], 4);
  },
  "gold-hoard": (kit) => {
    hoard(kit, [0, 0, 0], 1.12, 0.62, 330, 0.056);
    hoard(kit, [0.72, 0, 0.52], 0.6, 0.3, 90, 0.056);
    hoard(kit, [-0.76, 0, 0.44], 0.58, 0.34, 90, 0.056);
    hoard(kit, [-0.3, 0, -0.86], 0.5, 0.26, 70, 0.056);
    sword(kit, [0.24, 0.3, 0.5], [22, 0, -14], 1.1, PAINT.gold);
    sword(kit, [-0.5, 1.0, 0.02], [180, 20, 8], 1.15);
    goblet(kit, [0.42, 0.42, 0.24], [0, 0, 0], 1.7);
    goblet(kit, [-0.3, 0.4, 0.52], [58, 30, 0], 1.6, PAINT.silver);
    crown(kit, [0.02, 0.62, 0.02], 1.7, [10, 0, 6]);
    shield(kit, [-0.92, 0.36, 0.56], [-34, -20, 0], PAINT.red, 0.27);
    kit.at([0.82, 0.12, -0.36], [8, -38, -10], () => {
      chestBody(kit, PLAIN);
      chestLid(kit, PLAIN, 108);
      hoard(kit, [0, 0.14, 0], 0.24, 0.16, 70, 0.04);
    });
    for (let index = 0; index < 16; index++) {
      const [angle, far] = [index * 2.4, 0.3 + (index % 5) * 0.16];
      gem(kit, [Math.cos(angle) * far, 0.62 * Math.max(0, 1 - (far / 1.12) ** 2) ** 1.2 + 0.03, Math.sin(angle) * far], ["#d0382f", "#3f8fd8", "#59b84f", "#a45bd6"][index % 4] ?? "#d0382f", 0.05);
    }
    kit.around(26, 1.2, () => kit.rod("metal", PAINT.gold, 0.05, 0.012, [kit.any(-0.1, 0.1), 0, kit.any(-0.12, 0.1)], { sides: 9 }));
  },
  "gold-bars": (kit) => {
    for (const [row, count] of [[0, 3], [2, 2], [4, 1]] as const) {
      for (let index = 0; index < count; index++) ingot(kit, [0, row * 0.064, (index - (count - 1) / 2) * 0.128], 0);
      if (count > 1) for (const x of [-0.065, 0.065]) kit.at([x, (row + 1) * 0.064, 0], 90, () => ingot(kit, [0, 0, 0], 0));
    }
    ingot(kit, [0.26, 0, 0.16], 40);
    for (const z of [-0.14, 0.14]) kit.box("wood", PAINT.walnut, [0.42, 0.001, 0.05], [0, 0, z], { bevel: 0 });
  },
  gems: (kit) => {
    kit.sheet("cloth", mix(kit.tint, "#3a1420", 0.45), [0.46, 0.42], (x, z) => 0.012 + Math.sin(x * 14) * Math.cos(z * 12) * 0.008, [0, 0, 0], { pieces: [14, 14] });
    for (const [index, [x, z, size]] of ([[0, 0, 0.05], [0.1, 0.06, 0.036], [-0.1, 0.04, 0.042], [0.05, -0.1, 0.034], [-0.07, -0.09, 0.03], [0.14, -0.05, 0.028], [-0.02, 0.12, 0.032], [-0.15, -0.03, 0.025]] as const).entries()) gem(kit, [x, 0.03, z], ["#d0382f", "#3f8fd8", "#59b84f", "#a45bd6", "#f0ede0", "#e0a52e"][index % 6] ?? "#d0382f", size);
  },
  "urn-gold": (kit) => {
    kit.turned("metal", PAINT.gold, [[0, 0], [0.13, 0], [0.125, 0.025], [0.06, 0.05], [0.055, 0.075], [0.15, 0.18], [0.185, 0.3], [0.165, 0.4], [0.095, 0.47], [0.09, 0.51], [0.125, 0.535], [0.12, 0.55], [0, 0.55]], [0, 0, 0], { sides: 24 });
    kit.turned("metal", PAINT.gold, [[0.11, 0.55], [0.09, 0.59], [0.03, 0.615], [0, 0.62]], [0, 0, 0], { sides: 18 });
    kit.ball("metal", PAINT.gold, 0.03, [0, 0.64, 0], { sides: 10 });
    for (const y of [0.24, 0.35]) kit.ring("metal", shade(PAINT.gold, 0.72), y < 0.3 ? 0.172 : 0.181, 0.007, [0, y, 0], { sides: 28 });
    kit.around(10, 0.184, () => kit.ball("plain", "#2f7fa8", [0.02, 0.03, 0.008], [0, 0.295, 0], { sides: 7 }));
    for (const side of [-1, 1]) kit.tube("metal", PAINT.gold, [[side * 0.1, 0.48, 0], [side * 0.22, 0.51, 0], [side * 0.26, 0.42, 0], [side * 0.17, 0.35, 0]], 0.015, { sides: 7, steps: 14 });
  },
  crown: (kit) => {
    cushion(kit, [0, 0, 0], 0.38, kit.tint);
    crown(kit, [0, 0.1, 0], 1.25, [4, 0, 0]);
  },
};

function cushion(kit: Kit, [x, y, z]: Spot, side: number, color: string) {
  kit.ball("cloth", color, [side * 0.55, side * 0.17, side * 0.55], [x, y + side * 0.16, z], { sides: 4, turn: [0, 45, 0] });
  kit.box("cloth", color, [side, side * 0.28, side], [x, y + 0.004, z], { bevel: side * 0.13 });
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
    kit.ball("metal", PAINT.gold, side * 0.055, [x + dx * side * 0.49, y + side * 0.15, z + dz * side * 0.49], { sides: 7 });
    kit.rod("cloth", PAINT.gold, [side * 0.055, side * 0.02], side * 0.13, [x + dx * side * 0.52, y + 0.003, z + dz * side * 0.52], { sides: 7 });
  }
}

const STAND = 0.62;
function pedestal(kit: Kit, color: string = PAINT.stone) {
  kit.box("stone", color, [0.56, 0.07, 0.56], [0, 0, 0], { bevel: 0.015 });
  kit.box("stone", shade(color, 0.95), [0.47, 0.05, 0.47], [0, 0.07, 0], { bevel: 0.015 });
  kit.box("stone", color, [0.36, 0.38, 0.36], [0, 0.12, 0], { bevel: 0.012 });
  for (const turn of [0, 90, 180, 270]) kit.at([0, 0, 0], turn, () => kit.box("stone", shade(color, 0.76), [0.24, 0.27, 0.012], [0, 0.17, 0.178], { bevel: 0.004 }));
  kit.box("stone", shade(color, 0.95), [0.44, 0.05, 0.44], [0, 0.5, 0], { bevel: 0.015 });
  kit.box("stone", color, [0.52, 0.07, 0.52], [0, 0.55, 0], { bevel: 0.015 });
  kit.rest(STAND);
}

const pedestals: Models = {
  pedestal: (kit) => {
    pedestal(kit);
    cushion(kit, [0, STAND, 0], 0.3, PAINT.violet);
    gem(kit, [0, STAND + 0.07, 0], "#4fd0c0", 0.085);
    kit.around(4, 0.24, () => kit.ball("metal", PAINT.gold, 0.022, [0, STAND, 0], { sides: 7 }), 45);
  },
  "pedestal-empty": (kit) => {
    pedestal(kit);
    kit.box("stone", "#c9c2b6", [0.46, 0.004, 0.46], [0, STAND, 0], { bevel: 0 });
    kit.rod("stone", shade(PAINT.stone, 0.62), 0.12, 0.006, [0, STAND, 0], { sides: 6 });
    // Cobwebs between the steps.
    for (const [x, turn] of [[0.27, 0], [-0.27, 90]] as const) kit.at([0, 0, 0], turn, () => kit.tube("plain", "#dcd9d2", [[x, 0.55, 0.2], [x, 0.4, 0.23], [x * 0.7, 0.2, 0.19]], 0.002, { sides: 3 }));
  },
  "pedestal-orb": (kit) => {
    pedestal(kit);
    kit.around(3, 0.1, () => kit.tube("metal", PAINT.gold, [[0, STAND, 0.03], [0, STAND + 0.05, 0.05], [0, STAND + 0.13, 0.055]], [0.018, 0.008], { sides: 6 }));
    kit.ring("metal", PAINT.gold, 0.1, 0.014, [0, STAND + 0.02, 0], { sides: 20 });
    orb(kit, [0, STAND + 0.19, 0], 0.15, kit.tint);
    kit.light([0, STAND + 0.42, 0.1]);
  },
  "pedestal-sword": (kit) => {
    kit.rock("stone", kit.tint, [0.8, 0.44, 0.72], [0, -0.02, 0], { detail: 3 });
    kit.rock("stone", shade(kit.tint, 0.9), [0.3, 0.2, 0.26], [0.32, 0, 0.26]);
    kit.at([0, 1.16, 0], [180, 0, 4], () => sword(kit, [0, 0, 0], [0, 0, 0], 1.25, PAINT.gold));
    kit.ball("plain", "#3f8fd8", [0.02, 0.02, 0.014], [0.0, 0.965, 0.03], { sides: 8 });
    kit.patch("stone", shade(kit.tint, 0.5), [0.06, 0.03], [0.05, 0.4, 0], { thick: 0.006 });
    for (const [x, z] of [[-0.34, 0.22], [0.1, 0.38], [-0.3, -0.24]] as const) kit.rock("leaf", PAINT.moss, [0.2, 0.08, 0.17], [x, 0, z], { smooth: true, detail: 1 });
  },
  "pedestal-book": (kit) => {
    pedestal(kit);
    book(kit, [0, STAND, 0], 12, mix(kit.tint, "#2a1838", 0.5), [0.3, 0.1, 0.38]);
    kit.at([0, STAND, 0], 12, () => {
      for (const x of [-0.12, 0.13]) for (const z of [-0.16, 0.16]) kit.box("metal", PAINT.gold, [0.06, 0.012, 0.06], [x, 0.094, z], { bevel: 0.003 });
      kit.ring("metal", PAINT.gold, 0.055, 0.008, [0, 0.105, 0], { sides: 18 });
      gem(kit, [0, 0.085, 0], "#a45bd6", 0.03);
      for (const turn of [35, -35]) kit.at([0, 0, 0], turn, () => {
        chain(kit, [-0.21, 0.02, 0], [-0.16, 0.118, 0], 0.034);
        chain(kit, [-0.16, 0.118, 0], [0.16, 0.118, 0], 0.034);
        chain(kit, [0.16, 0.118, 0], [0.21, 0.02, 0], 0.034);
      });
    });
    chain(kit, [0.2, STAND - 0.01, 0.262], [0.18, 0.2, 0.275], 0.034);
    chain(kit, [-0.2, STAND - 0.01, 0.262], [-0.17, 0.3, 0.275], 0.034);
  },
  "pedestal-idol": (kit) => {
    pedestal(kit);
    kit.at([0, STAND, 0], 0, () => {
      const gold = PAINT.gold;
      kit.rod("metal", gold, [0.13, 0.115], 0.05, [0, 0, 0], { sides: 8 });
      kit.ball("metal", gold, [0.12, 0.1, 0.1], [0, 0.13, 0], { sides: 14 });
      kit.ball("metal", gold, [0.085, 0.11, 0.075], [0, 0.23, 0], { sides: 14 });
      for (const x of [-1, 1]) {
        kit.tube("metal", gold, [[x * 0.08, 0.28, 0.01], [x * 0.14, 0.2, 0.03], [x * 0.06, 0.15, 0.09]], [0.026, 0.02], { sides: 7 });
        kit.ball("metal", gold, [0.06, 0.036, 0.07], [x * 0.07, 0.085, 0.07], { sides: 10 });
        kit.ball("metal", gold, [0.018, 0.045, 0.02], [x * 0.105, 0.37, 0], { sides: 7 });
        kit.ball("plain", "#59b84f", [0.022, 0.013, 0.01], [x * 0.04, 0.395, 0.083], { sides: 7 });
      }
      kit.ball("metal", gold, [0.1, 0.095, 0.09], [0, 0.38, 0], { sides: 14 });
      kit.tube("plain", "#3a2410", [[-0.045, 0.355, 0.082], [0, 0.338, 0.09], [0.045, 0.355, 0.082]], 0.007, { sides: 5 });
      kit.rod("metal", gold, [0.1, 0.03], 0.09, [0, 0.45, 0], { sides: 8 });
      kit.around(7, 0.085, () => kit.rod("metal", gold, [0.016, 0.003], 0.1, [0, 0.44, 0], { turn: [22, 0, 0], sides: 6 }));
    });
  },
  "display-case": (kit) => {
    const y = 0.42;
    legs(kit, PAINT.walnut, 1.46, 0.6, y - 0.1, 0.075);
    kit.box("wood", PAINT.walnut, [1.6, 0.12, 0.74], [0, y - 0.12, 0], { bevel: 0.015 });
    kit.box("cloth", "#6d2a34", [1.46, 0.02, 0.6], [0, y, 0], { bevel: 0.006 });
    kit.box("glass", "#dff2f6", [1.5, 0.36, 0.64], [0, y, 0], { bevel: 0 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) kit.box("metal", PAINT.brass, [0.024, 0.37, 0.024], [x * 0.75, y, z * 0.32], { bevel: 0.004 });
    for (const z of [-1, 1]) kit.box("metal", PAINT.brass, [1.52, 0.024, 0.024], [0, y + 0.355, z * 0.32], { bevel: 0.004 });
    for (const x of [-0.75, 0.75]) kit.box("metal", PAINT.brass, [0.024, 0.024, 0.64], [x, y + 0.355, 0], { bevel: 0.004 });
    kit.at([-0.48, y + 0.02, 0], 0, () => {
      cushion(kit, [0, 0, 0], 0.22, PAINT.blue);
      crown(kit, [0, 0.06, 0], 0.85);
    });
    sword(kit, [-0.22, y + 0.05, 0.12], [0, 14, -90], 0.62, PAINT.gold);
    skull(kit, [0.52, y + 0.02, -0.02], -14, 0.95, "#ece3cc");
  },
};

/** A ball of glass with clouds inside. */
function orb(kit: Kit, spot: Spot, radius: number, color: string) {
  kit.at(spot, 0, () => {
    kit.ball("fire", mix(color, "#ffffff", 0.15), radius * 0.74, [0, 0, 0], { sides: 18, vary: 0 });
    for (let index = 0; index < 7; index++) {
      const [angle, up] = [index * 2.4, kit.any(-0.5, 0.6)];
      kit.ball("fire", mix(color, "#ffffff", kit.any(0.45, 0.8)), [radius * 0.34, radius * 0.13, radius * 0.26], [Math.cos(angle) * radius * 0.56, up * radius * 0.7, Math.sin(angle) * radius * 0.56], { sides: 8, turn: [0, kit.any(0, 180), kit.any(-20, 20)] });
    }
    kit.ball("glass", mix(color, "#ffffff", 0.75), radius, [0, 0, 0], { sides: 22, vary: 0 });
  });
}

function scroll(kit: Kit, [x, y, z]: Spot, turn: number, long: number, { ribbon = PAINT.red as string, seal = false } = {}) {
  kit.at([x, y, z], turn, () => {
    kit.bar("plain", PAINT.paper, 0.034, long, [0, 0.034, 0], 0, { sides: 12, vary: 0.05 });
    for (const end of [-1, 1]) {
      kit.bar("plain", shade(PAINT.paper, 0.7), 0.02, 0.004, [(end * long) / 2, 0.034, 0], 0, { sides: 10 });
      kit.bar("wood", PAINT.walnut, 0.012, 0.03, [end * (long / 2 + 0.012), 0.034, 0], 0, { sides: 8 });
    }
    kit.bar("cloth", ribbon, 0.0355, 0.022, [0, 0.034, 0], 0, { sides: 12 });
    if (seal) kit.ball("plain", "#b5262a", [0.024, 0.01, 0.024], [0, 0.068, 0.006], { sides: 10 });
  });
}

/** Lines of writing on a page that lies down. */
function lines(kit: Kit, [x, y, z]: Spot, width: number, count: number, gap: number, color = "#5d4a3a") {
  for (let index = 0; index < count; index++) {
    const long = width * (index === count - 1 ? 0.5 : kit.any(0.82, 1));
    kit.box("plain", color, [long, 0.0015, gap * 0.28], [x - (width - long) / 2, y, z + index * gap], { bevel: 0 });
  }
}

const writings: Models = {
  "scroll-case": (kit) => scroll(kit, [0, 0, 0], 18, 0.36, { seal: true }),
  scrolls: (kit) => {
    scroll(kit, [0, 0, 0.05], 8, 0.36);
    scroll(kit, [0.02, 0, -0.035], -4, 0.33, { ribbon: PAINT.blue });
    scroll(kit, [0, 0.06, 0.01], 24, 0.34, { ribbon: PAINT.green });
    scroll(kit, [-0.13, 0, 0.18], -38, 0.26, { ribbon: PAINT.violet });
  },
  letter: (kit) => {
    kit.at([0, 0, 0], 14, () => {
      kit.sheet("plain", PAINT.paper, [0.27, 0.36], (_x, z) => 0.004 + 0.02 * Math.abs(Math.sin(z * 8.7)), [0, 0, 0], { pieces: [2, 18], vary: 0.02 });
      lines(kit, [0, 0.022, -0.13], 0.2, 8, 0.026);
      kit.tube("plain", "#3a4a6a", [[0.02, 0.02, 0.1], [0.05, 0.02, 0.085], [0.06, 0.02, 0.11], [0.1, 0.02, 0.095]], 0.0025, { sides: 4 });
    });
    kit.at([0.17, 0, 0.16], -28, () => {
      kit.box("plain", "#e2d2ab", [0.24, 0.004, 0.15], [0, 0, 0], { bevel: 0 });
      kit.slab("plain", "#d6c497", [[-0.12, 0], [0.12, 0], [0, 0.09]], 0.003, [0, 0.0055, -0.075], { turn: [90, 0, 0], bevel: 0 });
      for (const x of [-0.014, 0.018]) kit.ball("plain", "#b5262a", [0.017, 0.008, 0.02], [x, 0.008, 0.012], { sides: 7 });
    });
  },
  "book-open": (kit) => openBook(kit, [0, 0, 0], 10, "#6d2f2a", 1.05),
  "books-pile": (kit) => {
    let y = 0;
    for (const [index, [turn, thick]] of ([[8, 0.075], [-12, 0.055], [22, 0.065], [-4, 0.045], [34, 0.05]] as const).entries()) {
      book(kit, [index % 2 ? 0.015 : -0.01, y, 0], turn, SPINES[(index * 2 + 1) % SPINES.length] ?? SPINES[0], [0.24 - index * 0.012, thick, 0.32 - index * 0.012]);
      kit.at([0, y + thick * 0.5, 0], turn, () => kit.box("cloth", kit.oneOf([PAINT.red, PAINT.gold, PAINT.blue]), [0.016, 0.002, 0.05], [0.03, 0, 0.17], { bevel: 0 }));
      y += thick;
    }
    kit.at([0.2, 0, 0.14], [0, 0, 0], () => book(kit, [0, 0, 0], 60, SPINES[4], [0.19, 0.045, 0.26]));
    openBook(kit, [-0.18, 0, 0.27], -16, SPINES[1], 0.62);
    kit.rest(y);
  },
  map: (kit) => {
    kit.at([0, 0, 0], -8, () => {
      const [wide, deep] = [0.7, 0.5];
      kit.sheet("plain", "#e6d2a0", [wide, deep], (x, z) => 0.006 + 0.05 * Math.max(0, Math.abs(x) - 0.27) ** 1.2 * 6 + 0.003 * Math.sin(z * 20), [0, 0, 0], { pieces: [22, 8], vary: 0.02 });
      const y = 0.012;
      kit.patch("plain", "#9db8a8", [0.12, 0.1], [0.17, y, 0.12], { thick: 0.003 });
      kit.tube("plain", "#7f9fa8", [[-0.26, y + 0.002, -0.18], [-0.1, y + 0.002, -0.08], [0, y + 0.002, 0.03], [0.12, y + 0.002, 0.08]], 0.004, { sides: 4 });
      for (const [x, z] of [[-0.18, 0.06], [-0.14, 0.02], [-0.1, 0.07], [-0.22, 0.01]] as const) kit.slab("plain", "#8a6f4a", [[-0.025, 0], [0, 0.045], [0.025, 0]], 0.003, [x, y + 0.002, z], { turn: [-90, 0, 0], bevel: 0 });
      for (const [x, z] of [[0.02, -0.14], [0.06, -0.17], [0.1, -0.13]] as const) kit.rod("plain", "#6f8a4a", 0.018, 0.003, [x, y, z], { sides: 8 });
      for (let index = 0; index < 8; index++) kit.box("plain", "#9a3a2c", [0.022, 0.003, 0.006], [-0.2 + index * 0.045, y + 0.002, 0.16 - index * 0.028 + (index % 2) * 0.008], { turn: [0, 30, 0], bevel: 0 });
      for (const turn of [45, -45]) kit.box("plain", "#c22a22", [0.075, 0.004, 0.015], [0.2, y + 0.003, -0.08], { turn: [0, turn, 0], bevel: 0 });
      kit.ring("plain", "#5d4a3a", 0.035, 0.003, [-0.24, y, 0.18], { sides: 16 });
      for (const [x, z] of [[-0.33, -0.23], [0.33, 0.23]] as const) kit.rock("stone", PAINT.slate, [0.08, 0.06, 0.07], [x, 0.02, z], { detail: 1 });
    });
  },
  lectern: (kit) => {
    kit.box("wood", PAINT.walnut, [0.46, 0.05, 0.46], [0, 0, 0], { bevel: 0.015 });
    kit.box("wood", PAINT.walnut, [0.34, 0.05, 0.34], [0, 0.05, 0], { bevel: 0.015 });
    kit.turned("wood", PAINT.oak, [[0.09, 0], [0.06, 0.05], [0.075, 0.12], [0.045, 0.2], [0.045, 0.42], [0.08, 0.5], [0.1, 0.55]], [0, 0.1, 0], { sides: 14 });
    kit.at([0, 0.66, 0], [24, 0, 0], () => {
      kit.box("wood", PAINT.walnut, [0.66, 0.035, 0.46], [0, 0, 0], { bevel: 0.01 });
      kit.box("wood", PAINT.walnut, [0.66, 0.05, 0.03], [0, 0.03, 0.22], { bevel: 0.008 });
      openBook(kit, [0, 0.036, -0.02], 0, "#6d2f2a", 1.28);
    });
    kit.at([0.33, 0.7, -0.1], 0, () => {
      kit.rod("metal", PAINT.brass, 0.035, 0.012, [0, 0, 0]);
      candle(kit, [0, 0.01, 0], 0.12, { lit: false });
    });
  },
  "notice-board": (kit) => {
    const z = -0.05;
    for (const x of [-0.78, 0.78]) {
      kit.box("wood", PAINT.walnut, [0.1, 1.24, 0.1], [x, 0, z]);
      kit.rock("stone", PAINT.stone, [0.28, 0.12, 0.26], [x, 0, z]);
    }
    boards(kit, PAINT.oak, [1.48, 0.74, 0.045], [0, 0.36, z], 9);
    for (const y of [0.33, 1.08]) kit.box("wood", PAINT.walnut, [1.58, 0.065, 0.085], [0, y, z]);
    for (const side of [-1, 1]) kit.at([0, 1.42, z], [side * 34, 0, 0], () => planks(kit, PAINT.walnut, [1.86, 0.028, 0.32], [0, -0.03, side * 0.155], 3, 0.015));
    const papers = [[-0.54, 0.74, 0.24, 0.3, 4], [-0.24, 0.8, 0.2, 0.24, -7], [0.06, 0.7, 0.28, 0.34, 3], [0.4, 0.82, 0.22, 0.22, 8], [0.6, 0.6, 0.18, 0.24, -5], [-0.4, 0.42, 0.22, 0.26, -4], [-0.1, 0.4, 0.2, 0.22, 9], [0.3, 0.44, 0.24, 0.3, -3]] as const;
    for (const [index, [x, y, wide, high, lean]] of papers.entries()) {
      kit.at([x, y, z + 0.028 + index * 0.0012], [0, 0, lean], () => {
        kit.box("plain", PAINT.paper, [wide, high, 0.003], [0, 0, 0], { bevel: 0, vary: 0.08 });
        kit.ball("metal", index % 2 ? PAINT.red : PAINT.brass, 0.012, [0, high - 0.025, 0.006], { sides: 6 });
        if (index === 2) {
          // The wanted one.
          kit.ball("plain", "#4a3a2e", [0.05, 0.06, 0.003], [0, high * 0.52, 0.004], { sides: 10 });
          kit.ball("plain", "#4a3a2e", [0.085, 0.04, 0.003], [0, high * 0.26, 0.004], { sides: 10 });
          kit.box("plain", "#b5262a", [wide * 0.8, 0.026, 0.003], [0, high * 0.8, 0.002], { bevel: 0 });
        } else for (let row = 0; row < Math.floor(high / 0.036) - 2; row++) kit.box("plain", "#6a5644", [wide * kit.any(0.5, 0.78), 0.008, 0.002], [0, high - 0.07 - row * 0.034, 0.002], { bevel: 0 });
      });
    }
  },
  tablet: (kit) => {
    kit.rock("stone", shade(kit.tint, 0.85), [0.62, 0.14, 0.5], [0, -0.01, 0]);
    kit.at([0, 0.08, 0.05], [-14, 0, 0], () => {
      const outline = [[-0.27, 0], [0.27, 0], [0.28, 0.52], [0.22, 0.62], [0.1, 0.6], [0.04, 0.67], [-0.12, 0.66], [-0.26, 0.55]] as const;
      kit.slab("stone", mix(kit.tint, PAINT.sand, 0.35), outline, 0.09, [0, 0, 0], { bevel: 0.016 });
      for (let row = 0; row < 7; row++) for (let column = 0; column < 7; column++) {
        if (row === 0 && column > 4) continue;
        const [x, y] = [-0.195 + column * 0.065, 0.51 - row * 0.066];
        const kind = Math.floor(kit.any(0, 4));
        const color = shade(kit.tint, 0.42);
        if (kind === 0) kit.ring("plain", color, 0.016, 0.0035, [x, y, 0.046], { turn: [90, 0, 0], sides: 8 });
        else kit.box("plain", color, [0.007, 0.04, 0.004], [x, y - 0.02, 0.046], { turn: [0, 0, kind * 28 - 50], bevel: 0 });
        if (kind > 1) kit.box("plain", color, [0.032, 0.007, 0.004], [x, y - 0.004, 0.046], { bevel: 0 });
      }
    });
    for (const [x, z] of [[0.3, 0.26], [-0.32, 0.2]] as const) kit.rock("stone", kit.tint, [0.1, 0.07, 0.09], [x, 0, z], { detail: 1 });
  },
};

function key(kit: Kit, color: string, turn: number, size: number, ornate: boolean) {
  kit.at([0, 0.016, 0], turn, () => {
    kit.bar("metal", color, 0.014, 0.28, [0.05, 0, 0], 0, { sides: 9 });
    for (const x of [-0.08, 0.12]) kit.at([x, 0, 0], [0, 0, 90], () => kit.ring("metal", color, 0.015, 0.006, [0, 0, 0], { sides: 10 }));
    kit.box("metal", color, [0.022, 0.014, 0.07], [0.17, -0.007, 0.04], { bevel: 0.003 });
    kit.box("metal", color, [0.022, 0.014, 0.052], [0.13, -0.007, 0.032], { bevel: 0.003 });
    if (ornate) {
      for (const [x, z] of [[-0.13, 0.036], [-0.13, -0.036], [-0.185, 0]] as const) kit.ring("metal", color, 0.034, 0.01, [x, 0, z], { sides: 16 });
      gem(kit, [-0.147, -0.012, 0], "#d0382f", 0.02);
    } else kit.ring("metal", color, 0.055, 0.014, [-0.145, 0, 0], { sides: 18 });
  }, size);
}

const trinkets: Models = {
  key: (kit) => key(kit, PAINT.iron, 24, 1.15, false),
  "key-gold": (kit) => key(kit, PAINT.gold, -18, 1.05, true),
  potion: (kit) => bottle(kit, [0, 0, 0], [kit.tint, "round"], 1.8),
  potions: (kit) => {
    bottle(kit, [-0.13, 0, 0.03], ["#d0382f", "round"], 1.5);
    bottle(kit, [0.13, 0, 0.05], ["#3f8fd8", "flask"], 1.4);
    bottle(kit, [0.01, 0, -0.12], ["#59b84f", "tall"], 1.5);
  },
  mug: (kit) => kit.at([0, 0, 0], 20, () => mug(kit, [0, 0, 0]), 1.9),
  meal: (kit) => {
    kit.box("wood", PAINT.oak, [0.52, 0.025, 0.36], [0, 0, 0], { bevel: 0.008 });
    kit.at([-0.06, 0.025, 0], 0, () => {
      kit.turned("plain", "#d8cdb6", [[0, 0.006], [0.12, 0.006], [0.165, 0.028], [0.158, 0.032], [0.116, 0.014], [0, 0.014]], [0, 0, 0], { sides: 22 });
      kit.ball("plain", "#b8713a", [0.095, 0.062, 0.075], [0, 0.062, 0], { sides: 12 });
      for (const z of [-1, 1]) {
        kit.ball("plain", "#a8622e", [0.05, 0.034, 0.03], [0.055, 0.05, z * 0.055], { sides: 9, turn: [0, z * -24, 12] });
        kit.bar("plain", PAINT.bone, 0.008, 0.05, [0.115, 0.066, z * 0.078], z * 24, { sides: 6 });
        kit.ball("plain", PAINT.bone, 0.013, [0.14, 0.068, z * 0.088], { sides: 6 });
      }
      for (let index = 0; index < 6; index++) kit.ball("plain", "#6f9a45", 0.016, [Math.cos(index * 0.5 + 2.2) * 0.115, 0.026, Math.sin(index * 0.5 + 2.2) * 0.115], { sides: 6 });
    });
    bread(kit, [0.18, 0.025, -0.08], 70, 0.85);
    kit.slab("plain", "#f0c24a", [[0, 0], [0.12, 0], [0, 0.09]], 0.05, [0.13, 0.05, 0.1], { turn: [-90, 0, 0] });
    for (const [x, z] of [[0.155, 0.075], [0.19, 0.088]] as const) kit.ball("plain", "#c99526", [0.011, 0.004, 0.011], [x, 0.076, z], { sides: 6 });
  },
  sword: (kit) => sword(kit, [-0.33, 0.026, -0.11], [90, 0, -70], 0.95),
  shield: (kit) => {
    kit.at([0, 0.03, 0], [-90, 0, 0], () => shield(kit, [0, 0, 0], [0, 0, 0], kit.tint, 0.3));
    for (const [x, z, turn] of [[0.12, 0.13, 30], [-0.15, 0.08, -40], [-0.03, -0.18, 12]] as const) kit.box("plain", "#2b241e", [0.09, 0.004, 0.008], [x, 0.052, z], { turn: [0, turn, 0], bevel: 0 });
  },
  backpack: (kit) => backpack(kit, [0, 0, 0], 12, mix(kit.tint, "#7a5a3a", 0.5)),
  lute: (kit) => {
    kit.at([0, 0, 0.05], -28, () => {
      kit.at([0.13, 0.085, 0], 0, () => {
        kit.ball("wood", PAINT.walnut, [0.17, 0.05, 0.125], [0, -0.035, 0], { sides: 18 });
        kit.slab("wood", PAINT.pine, Array.from({ length: 22 }, (_, index) => [Math.cos((index / 22) * Math.PI * 2) * 0.172 - (Math.cos((index / 22) * Math.PI * 2) < -0.6 ? 0.03 : 0), Math.sin((index / 22) * Math.PI * 2) * 0.126] as const), 0.012, [0, 0.012, 0], { turn: [-90, 0, 0], bevel: 0.003 });
        kit.rod("plain", "#2a1a10", 0.036, 0.002, [-0.03, 0.0185, 0], { sides: 18 });
        kit.ring("wood", PAINT.brass, 0.038, 0.004, [-0.03, 0.019, 0], { sides: 20 });
        kit.box("wood", PAINT.ebony, [0.018, 0.016, 0.09], [0.09, 0.018, 0], { bevel: 0.004 });
        kit.box("wood", PAINT.walnut, [0.3, 0.022, 0.044], [-0.29, 0.006, 0], { bevel: 0.006 });
        for (let index = 0; index < 6; index++) kit.box("metal", PAINT.brass, [0.004, 0.003, 0.044], [-0.41 + index * 0.045, 0.028, 0], { bevel: 0 });
        kit.at([-0.44, 0.01, 0], [0, 0, 24], () => {
          kit.box("wood", PAINT.ebony, [0.11, 0.018, 0.056], [-0.045, 0, 0], { bevel: 0.005 });
          for (const x of [-0.08, -0.05, -0.02]) for (const z of [-1, 1]) kit.rod("wood", PAINT.oak, 0.006, 0.03, [x, 0.008, z * 0.028], { turn: [z * 90, 0, 0], sides: 6 });
        });
        for (const z of [-0.015, -0.005, 0.015]) kit.bar("plain", "#efe6d0", 0.0012, 0.53, [-0.175, 0.035, z], 0, { sides: 3 });
        kit.tube("plain", "#efe6d0", [[0.09, 0.036, 0.006], [0.0, 0.045, 0.06], [-0.05, 0.03, 0.1]], 0.0014, { sides: 3 });
      });
    }, 1.25);
  },
  "crystal-ball": (kit) => {
    kit.turned("wood", PAINT.ebony, [[0, 0], [0.12, 0], [0.13, 0.02], [0.085, 0.045], [0.1, 0.075], [0.085, 0.08], [0, 0.05]], [0, 0, 0], { sides: 20 });
    kit.around(4, 0.115, () => kit.ball("metal", PAINT.gold, 0.018, [0, 0.022, 0], { sides: 7 }));
    orb(kit, [0, 0.2, 0], 0.145, kit.tint);
    kit.light([0, 0.42, 0.12]);
  },
};

export const TREASURE: Models = { ...chests, ...riches, ...pedestals, ...writings, ...trinkets };
