import { cabbage } from "./furniture";
import { type Kit, mix, PAINT, shade, type Spot } from "./kit";
import { axe, log, masonry, planks, rope, trunk, tuft } from "./parts";

type Models = Record<string, (kit: Kit) => void>;
type Blob = readonly [x: number, y: number, z: number, radius: number];

function crown(kit: Kit, color: string, blobs: readonly Blob[], { leaves = 150, leaf = 0.1, vary = 0.28 } = {}) {
  for (const [x, y, z, radius] of blobs) {
    kit.foliage(shade(color, kit.any(0.9, 1.1)), [radius, radius * 0.8, radius], [x, y, z], { leaves: Math.round(leaves * (radius / 0.45) ** 2), leaf, vary });
  }
}

const ROUND_CROWN: readonly Blob[] = [
  [0, 1.85, 0, 0.56], [0.42, 1.55, 0.2, 0.44], [-0.42, 1.58, 0.16, 0.46], [0.1, 1.5, 0.46, 0.42], [-0.1, 1.55, -0.45, 0.45], [0.38, 1.7, -0.34, 0.38], [-0.4, 1.76, -0.26, 0.36],
];

/** Branches that leave the trunk towards the crown. */
function boughs(kit: Kit, color: string, count: number, from: number, reach: number, rise: number, thick: number) {
  kit.around(count, 0, () => {
    const at = from + kit.any(-0.1, 0.1);
    kit.tube("wood", color, [[0, at, 0], [kit.any(-0.05, 0.05), at + rise * 0.4, reach * 0.5], [kit.any(-0.1, 0.1), at + rise, reach]], [thick, thick * 0.4], { sides: 7 });
  }, kit.any(0, 60));
}

function leafyTree(kit: Kit, leaves: string, bark: string = PAINT.bark, blobs = ROUND_CROWN) {
  trunk(kit, bark, 0.15, 1.35);
  boughs(kit, bark, 5, 0.85, 0.42, 0.55, 0.06);
  crown(kit, leaves, blobs);
}

/** What fell from a tree, around it. */
function litter(kit: Kit, color: string, count: number, spread: number) {
  for (let index = 0; index < count; index++) {
    const [angle, far] = [kit.any(0, 6.28), Math.sqrt(kit.any(0.05, 1)) * spread];
    kit.slab("leaf", color, [[-0.03, 0], [0, 0.045], [0.03, 0], [0, -0.045]], 0.003, [Math.cos(angle) * far, 0.004, Math.sin(angle) * far], { turn: [-90, 0, kit.any(0, 180)], bevel: 0, vary: 0.25 });
  }
}

/** Tiers of needles over a dark heart. */
function conifer(kit: Kit, color: string, height: number, radius: number, snow = 0) {
  trunk(kit, "#5a4030", 0.1, height * 0.5, { roots: 4 });
  kit.rod("wood", "#5a4030", [0.06, 0.02], height * 0.6, [0, height * 0.35, 0]);
  const tiers = 7;
  for (let tier = 0; tier < tiers; tier++) {
    const part = tier / (tiers - 1);
    const far = radius * (1 - part * 0.84);
    const y = height * (0.2 + part * 0.66);
    const high = height * 0.24;
    const count = Math.round(14 - part * 7);
    kit.rod("leaf", shade(color, 0.55), [far * 0.72, 0.01], high, [0, y - high * 0.18, 0], { sides: 11 });
    for (const [layer, reach] of [[0, 1], [1, 0.72]] as const) {
      kit.around(count, 0, () => {
        const [long, wide] = [far * reach * kit.any(0.9, 1.08), (far * 2.9) / count];
        const bough = [[-0.03, 0], [-wide * 0.42, long * 0.45], [-wide * 0.5, long * 0.72], [-wide * 0.2, long * 0.8], [0, long * 1.05], [wide * 0.2, long * 0.8], [wide * 0.5, long * 0.72], [wide * 0.42, long * 0.45], [0.03, 0]] as const;
        const [up, lean] = [y + high * (0.42 + layer * 0.24), 118 - layer * 6 + part * 9];
        kit.slab("leaf", shade(color, 0.86 + layer * 0.16), bough, 0.012, [0, up, 0], { turn: [lean, 0, 0], bevel: 0, vary: 0.2 });
        if (snow > 0) kit.slab("plain", "#f3f8fc", bough.map(([x, z]) => [x * 0.8, z * snow] as const), 0.022, [0, up + 0.022, 0], { turn: [lean, 0, 0], bevel: 0.005, vary: 0.03 });
      }, tier * 23 + layer * 14 + kit.any(0, 8));
    }
  }
  kit.rod("leaf", snow ? "#f3f8fc" : color, [0.05, 0.002], height * 0.14, [0, height * 0.94, 0], { sides: 7 });
}

/** A leaf made of small ones on both sides of a stem that goes to the front and falls. */
function frond(kit: Kit, color: string, long: number, rise: number, fall: number, pairs: number, leaflet: number) {
  const at = (part: number): Spot => [0, rise * Math.sin(part * Math.PI * 0.62) - fall * part * part, long * part];
  kit.tube("leaf", shade(color, 0.7), [at(0), at(0.33), at(0.66), at(1)], [0.014, 0.004], { sides: 5, steps: 8 });
  for (let index = 1; index <= pairs; index++) {
    const part = index / (pairs + 0.4);
    const [, y, z] = at(part);
    const size = leaflet * Math.sin(Math.min(1, part * 1.15 + 0.12) * Math.PI) ** 0.7 + 0.02;
    const slope = (Math.atan2(at(Math.min(1, part + 0.05))[1] - y, long * 0.05) * 180) / Math.PI;
    for (const side of [-1, 1]) {
      kit.at([0, y, z], [-slope, 0, 0], () =>
        kit.slab("leaf", color, [[0, -0.12 * size], [side * size * 0.5, 0.16 * size], [side * size, 0.62 * size], [side * size * 0.45, 0.42 * size], [0, 0.16 * size]].map(([x, up]) => [x, up] as [number, number]), 0.003, [0, 0, 0], { turn: [90, 0, side * -9], bevel: 0, vary: 0.16 }),
      );
    }
  }
}

function crow(kit: Kit, spot: Spot, turn: number, size = 1) {
  kit.at(spot, turn, () => {
    kit.ball("plain", "#23242c", [0.045, 0.045, 0.08], [0, 0.075, 0], { sides: 9, turn: [-20, 0, 0] });
    kit.ball("plain", "#23242c", 0.036, [0, 0.135, 0.05], { sides: 8 });
    kit.rod("plain", "#4b4d57", [0.014, 0.002], 0.05, [0, 0.133, 0.08], { turn: [90, 0, 0], sides: 6 });
    kit.box("plain", "#191a20", [0.05, 0.01, 0.1], [0, 0.05, -0.1], { turn: [14, 0, 0], bevel: 0 });
    for (const x of [-0.015, 0.015]) kit.rod("plain", "#4b4d57", 0.004, 0.05, [x, 0, 0.01], { sides: 4 });
  }, size);
}

function bareTree(kit: Kit, color: string) {
  trunk(kit, color, 0.15, 1.1, { lean: 0.08 });
  const branch = (from: Spot, way: Spot, long: number, thick: number, depth: number) => {
    const tip: Spot = [from[0] + way[0] * long, from[1] + way[1] * long, from[2] + way[2] * long];
    const bend: Spot = [(from[0] + tip[0]) / 2 + kit.any(-0.06, 0.06), (from[1] + tip[1]) / 2 + kit.any(0, 0.06), (from[2] + tip[2]) / 2 + kit.any(-0.06, 0.06)];
    kit.tube("wood", color, [from, bend, tip], [thick, thick * 0.45], { sides: 6, steps: 5 });
    if (depth === 0) return;
    for (let index = 0; index < 3; index++) {
      const next = [way[0] + kit.any(-0.75, 0.75), Math.max(0.05, way[1] + kit.any(-0.35, 0.45)), way[2] + kit.any(-0.75, 0.75)] as const;
      const size = Math.hypot(...next);
      branch(index === 2 ? bend : tip, [next[0] / size, next[1] / size, next[2] / size], long * 0.62, thick * 0.5, depth - 1);
    }
  };
  for (let index = 0; index < 5; index++) {
    const angle = index * 1.256 + 0.3;
    branch([0.07, 0.8 + index * 0.07, 0], [Math.cos(angle) * 0.72, 0.6, Math.sin(angle) * 0.72], 0.5, 0.07, 2);
  }
}

const trees: Models = {
  tree: (kit) => {
    leafyTree(kit, kit.tint);
    tuft(kit, [0.24, 0, 0.26], 0.12, 9, 0.08);
  },
  "tree-young": (kit) => {
    kit.tube("wood", PAINT.bark, [[0, 0, 0], [0.02, 0.4, 0], [0, 0.9, 0.01]], [0.036, 0.02], { sides: 7 });
    boughs(kit, PAINT.bark, 4, 0.6, 0.2, 0.25, 0.016);
    crown(kit, mix(kit.tint, "#b8d060", 0.3), [[0, 1.12, 0, 0.27], [0.16, 0.9, 0.06, 0.2], [-0.15, 0.93, 0.05, 0.21], [0, 0.95, -0.15, 0.2]], { leaves: 260, leaf: 0.065 });
    kit.rod("wood", PAINT.pine, 0.022, 0.78, [0.12, 0, 0.02], { sides: 7 });
    kit.ring("cloth", PAINT.rope, 0.075, 0.01, [0.06, 0.55, 0.01], { sides: 12 });
    kit.rod("earth", PAINT.dirt, [0.24, 0.17], 0.03, [0, 0, 0], { sides: 16 });
  },
  "tree-ancient": (kit) => {
    const bark = "#6d553f";
    kit.tube("wood", bark, [[0, -0.05, 0], [0.04, 0.6, 0.03], [-0.03, 1.3, 0], [0.02, 1.9, 0]], [0.52, 0.34], { sides: 16, steps: 14 });
    kit.around(9, 0, () => {
      const far = kit.any(1.0, 1.45);
      kit.tube("wood", bark, [[0, 0.72, 0.3], [kit.any(-0.08, 0.08), 0.32, 0.6], [kit.any(-0.2, 0.2), 0.1, far * 0.8], [kit.any(-0.35, 0.35), 0, far]], [0.17, 0.035], { sides: 8, steps: 10 });
    }, 20);
    // The hollow, dark and large enough for somebody.
    kit.ball("wood", shade(bark, 0.75), [0.25, 0.36, 0.1], [0.02, 0.45, 0.44], { sides: 14 });
    kit.ball("plain", "#1c1410", [0.19, 0.3, 0.1], [0.02, 0.43, 0.465], { sides: 14, vary: 0 });
    boughs(kit, bark, 7, 1.3, 1.05, 0.8, 0.15);
    crown(kit, shade(kit.tint, 0.88), [[0, 2.6, 0, 0.86], [0.9, 2.15, 0.35, 0.72], [-0.92, 2.2, 0.3, 0.74], [0.3, 2.1, 1.0, 0.68], [-0.35, 2.15, -1.0, 0.72], [0.85, 2.35, -0.7, 0.66], [-0.85, 2.4, -0.62, 0.64], [-0.45, 2.1, 0.95, 0.62], [1.2, 1.95, -0.2, 0.52], [-1.25, 1.95, -0.15, 0.5]], { leaves: 95, leaf: 0.15 });
    for (const [x, z, long] of [[0.75, 0.6, 0.7], [-0.7, 0.75, 0.9], [0.2, 1.05, 0.6], [-1.1, 0.1, 0.8]] as const) kit.tube("leaf", "#5f8248", [[x, 1.95, z], [x + 0.03, 1.95 - long * 0.5, z], [x, 1.95 - long, z + 0.02]], [0.016, 0.006], { sides: 5 });
    kit.around(6, 0.85, () => kit.rock("leaf", PAINT.moss, [0.3, 0.1, 0.24], [0, 0, 0], { smooth: true }), 35);
    kit.around(5, 1.1, () => tuft(kit, [0, 0, 0], 0.16, 9, 0.1), 10);
  },
  pine: (kit) => conifer(kit, PAINT.pineleaf, 2.6, 0.86),
  "pine-snowy": (kit) => {
    conifer(kit, "#3a6a58", 2.5, 0.84, 0.78);
    kit.patch("plain", "#eef5fa", [0.7, 0.66], [0, 0, 0], { thick: 0.02, uneven: 0.22 });
  },
  birch: (kit) => {
    const bark = PAINT.birch;
    for (const [x, z, lean, high] of [[0, 0, 0.05, 1.7], [-0.16, 0.1, -0.2, 1.45]] as const) {
      kit.at([x, 0, z], 0, () => {
        kit.tube("plain", bark, [[0, 0, 0], [lean * 0.3, high * 0.4, 0], [lean, high, 0]], [0.075, 0.035], { sides: 10, steps: 10 });
        for (let index = 0; index < 13; index++) {
          const up = 0.08 + index * high * 0.065;
          const part = up / high;
          kit.at([lean * part * 0.95, up, 0], kit.any(0, 360), () => kit.box("plain", "#33302e", [kit.any(0.035, 0.07), 0.014, 0.012], [0, 0, 0.073 - part * 0.036], { bevel: 0 }));
        }
      });
    }
    boughs(kit, bark, 5, 1.0, 0.34, 0.42, 0.022);
    crown(kit, mix(kit.tint, "#c6d862", 0.4), [[0.05, 1.95, 0, 0.4], [0.28, 1.6, 0.16, 0.34], [-0.36, 1.66, 0.14, 0.36], [0, 1.5, -0.3, 0.34], [-0.05, 1.42, 0.34, 0.3], [0.26, 1.78, -0.2, 0.28]], { leaves: 200, leaf: 0.075 });
  },
  "tree-autumn": (kit) => {
    trunk(kit, PAINT.bark, 0.14, 1.3);
    boughs(kit, PAINT.bark, 5, 0.85, 0.42, 0.55, 0.055);
    for (const blob of ROUND_CROWN) crown(kit, mix(kit.tint, kit.oneOf(["#b8402c", "#e0a23a", kit.tint]), 0.5), [blob], { vary: 0.4 });
    litter(kit, kit.tint, 60, 0.92);
  },
  cherry: (kit) => {
    const bark = "#5b4038";
    trunk(kit, bark, 0.13, 1.0, { lean: 0.1 });
    boughs(kit, bark, 6, 0.75, 0.55, 0.6, 0.06);
    crown(kit, kit.tint, [[0.08, 1.65, 0, 0.48], [0.5, 1.4, 0.15, 0.4], [-0.44, 1.42, 0.2, 0.42], [0.1, 1.35, 0.5, 0.38], [0, 1.4, -0.5, 0.42], [-0.42, 1.55, -0.32, 0.34], [0.5, 1.5, -0.36, 0.32]], { leaves: 230, leaf: 0.07, vary: 0.2 });
    litter(kit, mix(kit.tint, "#ffffff", 0.3), 90, 0.94);
  },
  willow: (kit) => {
    const [bark, leaves] = ["#6b5a42", mix(kit.tint, "#b9c85a", 0.4)];
    trunk(kit, bark, 0.17, 1.4, { lean: 0.06 });
    boughs(kit, bark, 6, 1.0, 0.5, 0.55, 0.065);
    crown(kit, leaves, [[0, 1.85, 0, 0.5], [0.36, 1.68, 0.2, 0.4], [-0.36, 1.7, 0.18, 0.4], [0, 1.68, -0.38, 0.4], [0.05, 1.66, 0.4, 0.36]], { leaves: 120 });
    for (const [count, far, low] of [[24, 0.84, 0.16], [17, 0.62, 0.42]] as const) {
      kit.around(count, 0, () => {
        const [out, end] = [far * kit.any(0.88, 1.08), low + kit.any(0, 0.3)];
        kit.tube("leaf", shade(leaves, 0.75), [[0, 1.75, out * 0.45], [0, 1.72, out * 0.8], [0, 1.3, out], [0, end, out * 1.03]], [0.012, 0.004], { sides: 4, steps: 8 });
        for (let y = 1.55; y > end; y -= 0.1) {
          for (const side of [-1, 1]) kit.slab("leaf", leaves, [[0, 0], [side * 0.05, -0.03], [side * 0.065, -0.13], [side * 0.01, -0.06]], 0.003, [0, y, out * (y > 1.4 ? 0.95 : 1.01)], { bevel: 0, vary: 0.2, turn: [0, kit.any(-50, 50), 0] });
        }
      }, kit.any(0, 20));
    }
  },
  palm: (kit) => {
    const spine: Spot[] = [[-0.38, 0, 0], [-0.26, 0.6, 0], [-0.04, 1.2, 0], [0.1, 1.8, 0]];
    kit.tube("wood", "#a5835a", spine, [0.11, 0.07], { sides: 11, steps: 16 });
    for (let index = 0; index < 17; index++) {
      const part = index / 17;
      const x = -0.38 + 0.16 * part + 0.33 * part * part;
      kit.ring("wood", "#8a6a45", 0.108 - part * 0.036, 0.011, [x, 0.04 + part * 1.74, 0], { sides: 12, turn: [0, 0, -12] });
    }
    kit.rock("earth", "#cdb27c", [0.6, 0.12, 0.5], [-0.38, 0, 0], { smooth: true });
    kit.at([0.1, 1.8, 0], 0, () => {
      kit.around(11, 0, (index) => frond(kit, shade(kit.tint, index % 2 ? 1.05 : 0.85), kit.any(0.78, 0.92), 0.36, kit.any(0.55, 0.95), 12, 0.24), 8);
      for (const [x, z] of [[0.08, 0.05], [-0.07, 0.07], [0, -0.09]] as const) kit.ball("wood", "#7a5230", 0.066, [x, -0.07, z], { sides: 9 });
    });
  },
  "tree-dead": (kit) => {
    bareTree(kit, mix(PAINT.gray, kit.tint, 0.4));
    crow(kit, [0.42, 1.24, 0.24], 40, 1.3);
    crow(kit, [-0.44, 1.32, 0.12], -60, 1.25);
    crow(kit, [0.06, 1.12, -0.1], 160, 1.2);
    crow(kit, [0.5, 0, 0.55], 220, 1.2);
  },
  stump: (kit) => {
    kit.rod("wood", PAINT.bark, [0.29, 0.25], 0.36, [0, 0, 0], { sides: 15 });
    kit.around(6, 0, () => kit.tube("wood", PAINT.bark, [[0, 0.22, 0.2], [kit.any(-0.03, 0.03), 0.08, 0.32], [kit.any(-0.06, 0.06), 0, 0.44]], [0.085, 0.025], { sides: 7 }), 15);
    kit.rod("wood", "#d8b27c", 0.235, 0.008, [0, 0.36, 0], { sides: 18 });
    for (const radius of [0.05, 0.1, 0.15, 0.195]) kit.ring("wood", "#a87d4a", radius, 0.0035, [0.01, 0.368, 0], { sides: 22 });
    axe(kit, [0.36, 0.7, 0.06], [0, 0, 128], 0.8);
    for (const [x, z, turn] of [[-0.36, 0.3, 30], [-0.24, 0.4, -20], [0.32, 0.36, 70]] as const) log(kit, [x, 0.045, z], 0.045, 0.24, turn);
    kit.rest(0.37);
  },
  log: (kit) => {
    kit.at([0, 0.21, 0], [0, 7, 0], () => {
      log(kit, [0, 0, 0], 0.21, 1.76, 0, { sides: 14 });
      kit.rod("plain", "#2a1d14", 0.12, 0.012, [0.884, 0, 0], { turn: [0, 0, -90], sides: 12 });
      for (const [x, lean, long] of [[-0.4, 38, 0.24], [0.3, -46, 0.3]] as const) kit.rod("wood", PAINT.bark, [0.05, 0.032], long, [x, 0.12, 0.05], { turn: [30, 0, lean], sides: 7 });
      for (let index = 0; index < 13; index++) kit.rock("leaf", PAINT.moss, [kit.any(0.14, 0.32), 0.055, kit.any(0.13, 0.24)], [kit.any(-0.78, 0.78), 0.165, kit.any(-0.08, 0.1)], { smooth: true, detail: 1, vary: 0.18 });
    });
    for (const [x, z] of [[-0.7, 0.28], [0.1, 0.27], [0.62, -0.28], [-0.3, -0.27]] as const) tuft(kit, [x, 0, z], 0.16, 8, 0.07);
  },
  "log-seat": (kit) => {
    for (const z of [-0.28, 0.42]) {
      kit.at([0, 0.13, z], z > 0 ? 6 : -4, () => {
        log(kit, [0, 0, 0], 0.15, 1.6, 0, { sides: 12 });
        kit.box("wood", "#caa26b", [1.59, 0.02, 0.24], [0, 0.115, 0], { bevel: 0.006 });
        for (const x of [-0.5, 0.5]) for (const side of [-1, 1]) kit.rock("stone", PAINT.stone, [0.12, 0.1, 0.1], [x, -0.13, side * 0.17], { detail: 1 });
      });
    }
    kit.rest(0.26);
  },
};

const FLOWERS = ["#e8637a", "#f2c23c", "#8f6be0", "#ffffff", "#5b8fe0", "#ef8a3c"] as const;

/** A flower that looks upwards. */
function bloom(kit: Kit, spot: Spot, color: string, size = 0.045, petals = 5) {
  kit.at(spot, [kit.any(-22, 22), kit.any(0, 70), kit.any(-22, 22)], () => {
    kit.around(petals, size * 0.62, () => kit.ball("plain", color, [size * 0.46, size * 0.12, size * 0.6], [0, 0, 0], { sides: 6 }));
    kit.ball("plain", color === "#f2c23c" ? "#8a5a24" : "#f7cf4a", [size * 0.32, size * 0.24, size * 0.32], [0, size * 0.1, 0], { sides: 6 });
  });
}

/** Points spread over the upper side of a bush. */
function over(kit: Kit, count: number, [x, y, z]: Spot, radius: Spot, put: (spot: Spot) => void) {
  for (let index = 0; index < count; index++) {
    const up = kit.any(0.05, 0.98);
    const flat = Math.sqrt(1 - up * up);
    const angle = index * 2.39996;
    put([x + Math.cos(angle) * flat * radius[0], y + up * radius[1], z + Math.sin(angle) * flat * radius[2]]);
  }
}

function bush(kit: Kit, color: string, size = 1) {
  const blobs = [[0, 0.32, 0, 0.3], [0.2, 0.24, 0.09, 0.23], [-0.2, 0.24, 0.07, 0.24], [0.04, 0.22, 0.2, 0.2], [-0.03, 0.26, -0.18, 0.23]] as const;
  crown(kit, color, blobs.map(([x, y, z, radius]) => [x * size, y * size, z * size, radius * size] as const), { leaves: 200, leaf: 0.07 });
}

/** Bars of bamboo, wheat or cane, standing. */
function reed(kit: Kit, [x, y, z]: Spot, height: number, head: boolean) {
  const lean = [kit.any(-0.05, 0.05), kit.any(-0.05, 0.05)] as const;
  kit.tube("leaf", "#8aa050", [[x, y, z], [x + lean[0] * 0.4, y + height * 0.5, z + lean[1] * 0.4], [x + lean[0], y + height, z + lean[1]]], [0.009, 0.006], { sides: 5, steps: 4 });
  if (!head) return;
  kit.rod("plain", "#7a4a28", 0.021, 0.13, [x + lean[0], y + height - 0.02, z + lean[1]], { sides: 7 });
  kit.rod("leaf", "#c0a868", [0.006, 0.002], 0.06, [x + lean[0], y + height + 0.11, z + lean[1]], { sides: 4 });
}

const plants: Models = {
  bush: (kit) => bush(kit, kit.tint, 1.05),
  "bush-large": (kit) => {
    crown(kit, shade(kit.tint, 0.85), [[0, 0.36, 0, 0.4], [0.5, 0.28, 0.2, 0.34], [-0.52, 0.3, 0.12, 0.36], [0.12, 0.26, 0.55, 0.32], [-0.1, 0.3, -0.52, 0.36], [0.52, 0.3, -0.42, 0.3], [-0.5, 0.24, -0.45, 0.28], [-0.42, 0.22, 0.56, 0.27]], { leaves: 120, leaf: 0.09 });
    for (let index = 0; index < 15; index++) {
      const angle = index * 0.42;
      const far = kit.any(0.72, 0.92);
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      kit.tube("wood", "#6d4a3a", [[cos * 0.3, 0.2, sin * 0.3], [cos * far * 0.75, kit.any(0.5, 0.72), sin * far * 0.75], [cos * far, kit.any(0.08, 0.35), sin * far]], [0.018, 0.007], { sides: 5 });
      for (const part of [0.55, 0.72, 0.86]) kit.rod("plain", "#b99a70", [0.008, 0.001], 0.06, [cos * far * part, 0.56 - part * 0.2, sin * far * part], { sides: 4, turn: [kit.any(-70, 70), 0, kit.any(-70, 70)] });
    }
  },
  "bush-flowers": (kit) => {
    bush(kit, PAINT.leaf);
    over(kit, 44, [0, 0.26, 0], [0.41, 0.33, 0.38], (spot) => bloom(kit, spot, mix(kit.tint, "#ffffff", kit.any(0, 0.4)), 0.055));
  },
  "bush-berries": (kit) => {
    bush(kit, shade(kit.tint, 0.85));
    over(kit, 40, [0, 0.25, 0], [0.42, 0.34, 0.39], ([x, y, z]) => {
      for (let index = 0; index < 3; index++) kit.ball("plain", "#c8242e", 0.02, [x + kit.any(-0.025, 0.025), y + kit.any(-0.02, 0.02), z + kit.any(-0.025, 0.025)], { sides: 7 });
    });
  },
  hedge: (kit) => {
    kit.box("leaf", shade(kit.tint, 0.55), [1.94, 0.8, 0.44], [0, 0.02, 0], { bevel: 0.05 });
    for (let index = 0; index < 1100; index++) {
      // Leaves over the top and both faces.
      const face = index % 11;
      const spot: Spot = face < 4 ? [kit.any(-0.96, 0.96), 0.83, kit.any(-0.23, 0.23)] : face < 10 ? [kit.any(-0.96, 0.96), kit.any(0.03, 0.83), (face % 2 ? 1 : -1) * 0.235] : [(index % 2 ? 1 : -1) * 0.975, kit.any(0.03, 0.83), kit.any(-0.22, 0.22)];
      kit.slab("leaf", kit.tint, [[-0.032, 0], [0, 0.05], [0.032, 0], [0, -0.05]], 0.002, spot, { turn: [face < 4 ? kit.any(-120, -60) : kit.any(-38, 10), kit.any(-40, 40), kit.any(0, 180)], bevel: 0, vary: 0.26 });
    }
    for (let x = -0.85; x < 1; x += 0.42) kit.rod("wood", PAINT.bark, 0.03, 0.08, [x, 0, 0], { sides: 6 });
  },
  fern: (kit) => {
    for (const [x, z, size] of [[0, 0, 1], [0.24, 0.2, 0.7], [-0.25, 0.17, 0.75], [0.02, -0.26, 0.66]] as const) {
      kit.at([x, 0.02, z], kit.any(0, 60), () => kit.around(9, 0, (index) => frond(kit, shade(kit.tint, index % 2 ? 1.1 : 0.88), 0.34, 0.3, kit.any(0.1, 0.24), 9, 0.1)), size);
    }
  },
  grass: (kit) => {
    for (let index = 0; index < 24; index++) {
      const [angle, far] = [index * 2.39996, Math.sqrt((index + 0.5) / 24) * 0.42];
      tuft(kit, [Math.cos(angle) * far, 0, Math.sin(angle) * far], 0.44, 12, 0.06, kit.oneOf([PAINT.grass, kit.tint, "#a3b45a"]), 0.02);
    }
    for (let index = 0; index < 14; index++) {
      const [x, z] = [kit.any(-0.38, 0.38), kit.any(-0.38, 0.38)];
      kit.tube("leaf", "#c7b36a", [[x, 0, z], [x + 0.02, 0.3, z], [x + 0.07, 0.56, z + 0.02]], [0.006, 0.004], { sides: 4, steps: 4 });
      kit.ball("leaf", "#d8c27a", [0.014, 0.05, 0.014], [x + 0.08, 0.58, z + 0.02], { sides: 6, turn: [0, 0, -18] });
    }
  },
  flowers: (kit) => {
    for (let index = 0; index < 42; index++) {
      const [angle, far] = [index * 2.39996, Math.sqrt((index + 0.5) / 42) * 0.45];
      const [x, z, high] = [Math.cos(angle) * far, Math.sin(angle) * far, kit.any(0.12, 0.3)];
      kit.tube("leaf", "#6a9440", [[x, 0, z], [x + 0.01, high * 0.6, z], [x, high, z]], 0.006, { sides: 4, steps: 3 });
      bloom(kit, [x, high, z], index % 3 === 0 ? kit.tint : kit.oneOf(FLOWERS), kit.any(0.05, 0.072), index % 2 ? 5 : 7);
      if (index % 3 === 0) tuft(kit, [x, 0, z], 0.16, 6, 0.05);
    }
  },
  reeds: (kit) => {
    kit.patch("water", "#5f8f8a", [0.44, 0.36], [0, 0, 0], { thick: 0.008, uneven: 0.25 });
    for (let index = 0; index < 34; index++) {
      const [angle, far] = [index * 2.39996, Math.sqrt((index + 0.5) / 34) * 0.38];
      reed(kit, [Math.cos(angle) * far, 0, Math.sin(angle) * far * 0.8], kit.any(0.55, 0.95), index % 3 !== 0);
    }
    for (let index = 0; index < 8; index++) tuft(kit, [kit.any(-0.34, 0.34), 0, kit.any(-0.26, 0.26)], 0.58, 7, 0.05, "#7f9f4c", 0.026);
  },
  vines: (kit) => {
    const z = -0.47;
    for (let index = 0; index < 9; index++) {
      const x = -0.42 + index * 0.105;
      const low = kit.any(0, 0.5);
      const points = Array.from({ length: 6 }, (_, step) => [x + Math.sin(step * 1.7 + index) * 0.04, 1.12 - ((1.12 - low) * step) / 5, z + 0.02] as const);
      kit.tube("wood", "#5d5a38", points, [0.016, 0.007], { sides: 5, steps: 12 });
      for (let y = 1.1; y > low; y -= 0.075) {
        const side = kit.any(-0.075, 0.075);
        kit.slab("leaf", shade(kit.tint, kit.any(0.75, 1.15)), [[0, -0.07], [0.05, -0.015], [0.055, 0.03], [0.02, 0.028], [0, 0.045], [-0.02, 0.028], [-0.055, 0.03], [-0.05, -0.015]], 0.004, [x + side, y, z + kit.any(0.035, 0.08)], { turn: [kit.any(-35, 5), kit.any(-35, 35), kit.any(-30, 30)], bevel: 0, vary: 0.2 });
      }
    }
    crown(kit, kit.tint, [[-0.28, 1.1, z + 0.08, 0.14], [0.02, 1.13, z + 0.08, 0.16], [0.3, 1.1, z + 0.08, 0.14]], { leaves: 300, leaf: 0.055 });
  },
  planter: (kit) => {
    kit.turned("plain", "#b8694a", [[0, 0], [0.15, 0], [0.21, 0.22], [0.24, 0.23], [0.24, 0.29], [0.205, 0.29], [0.195, 0.24], [0, 0.24]], [0, 0, 0], { sides: 20 });
    kit.ring("plain", "#a05a3e", 0.188, 0.008, [0, 0.13, 0], { sides: 20 });
    kit.rod("earth", "#5a4030", 0.2, 0.01, [0, 0.245, 0], { sides: 16 });
    kit.at([0, 0.25, 0], 0, () => kit.around(9, 0.03, (index) => {
      const high = kit.any(0.3, 0.5);
      kit.slab("leaf", kit.tint, [[-0.015, 0], [-0.06, high * 0.45], [0, high], [0.06, high * 0.45], [0.015, 0]], 0.008, [0, 0, 0], { turn: [index % 2 ? 40 : 20, 0, 0], bevel: 0, vary: 0.2 });
    }));
    for (const [x, y, z] of [[0.05, 0.68, 0.06], [-0.09, 0.6, 0.02], [0.02, 0.62, -0.1]] as const) {
      kit.tube("leaf", "#6a9440", [[0, 0.25, 0], [x * 0.5, y * 0.7, z * 0.5], [x, y, z]], 0.007, { sides: 4 });
      bloom(kit, [x, y, z], "#f0ece0", 0.075, 6);
    }
  },
  crops: (kit) => {
    for (let row = 0; row < 5; row++) {
      const z = -1.14 + row * 0.57;
      kit.at([0, 0, z], 0, () => {
        kit.rock("earth", "#7a5638", [2.62, 0.13, 0.52], [0, -0.03, 0], { smooth: true, rough: 0.04 });
        for (let index = 0; index < 7; index++) cabbage(kit, [-1.2 + index * 0.4 + kit.any(-0.04, 0.04), 0.05, kit.any(-0.03, 0.03)], kit.any(0.1, 0.145), true);
      });
    }
  },
};

/** Moss over the upper part of a stone. */
function moss(kit: Kit, count: number, spot: Spot, radius: Spot, color: string = PAINT.moss) {
  over(kit, count, spot, radius, ([x, y, z]) => kit.rock("leaf", color, [kit.any(0.14, 0.3), 0.06, kit.any(0.14, 0.3)], [x, y - 0.03, z], { smooth: true, detail: 1, vary: 0.2 }));
}

function rubble(kit: Kit, count: number, spread: number, size: number, color: string, isBrick = false) {
  for (let index = 0; index < count; index++) {
    const far = Math.sqrt((index + 0.5) / count) * spread;
    const angle = index * 2.39996;
    const side = size * kit.any(0.55, 1.2) * (1.2 - (far / spread) * 0.5);
    const spot: Spot = [Math.cos(angle) * far, (1 - far / spread) * size * 0.7, Math.sin(angle) * far];
    if (isBrick && index % 2) kit.box("stone", color, [side * 1.4, side * 0.7, side * 0.8], spot, { turn: [kit.any(-32, 32), kit.any(0, 180), kit.any(-32, 32)], vary: 0.18, bevel: 0.02 });
    else kit.rock("stone", color, [side * 1.3, side, side * 1.2], spot, { vary: 0.18, detail: 1 });
  }
}

const rocks: Models = {
  boulder: (kit) => {
    kit.rock("stone", kit.tint, [1.5, 1.25, 1.35], [0, -0.03, 0], { detail: 3 });
    kit.rock("stone", shade(kit.tint, 0.92), [0.62, 0.42, 0.55], [0.6, 0, 0.45], { detail: 2 });
    kit.rock("stone", kit.tint, [0.36, 0.24, 0.34], [-0.68, 0, 0.48]);
    for (const [x, z] of [[0.32, 0.72], [-0.4, 0.68], [0.8, 0.1]] as const) tuft(kit, [x, 0, z], 0.15, 8, 0.06);
  },
  "boulder-mossy": (kit) => {
    kit.rock("stone", PAINT.stone, [1.55, 1.1, 1.4], [0, -0.03, 0], { detail: 3 });
    kit.rock("stone", PAINT.stone, [0.55, 0.36, 0.5], [-0.64, 0, 0.44]);
    moss(kit, 60, [0, 0.42, 0], [0.62, 0.58, 0.56], mix(PAINT.moss, kit.tint, 0.4));
    kit.at([0.52, 0, 0.56], 0, () => kit.around(7, 0, () => frond(kit, kit.tint, 0.24, 0.2, 0.16, 7, 0.08)));
    for (const [x, z] of [[0.05, 0.76], [-0.3, 0.72], [0.78, -0.1]] as const) tuft(kit, [x, 0, z], 0.16, 9, 0.07);
  },
  rocks: (kit) => {
    for (const [x, z, wide, high] of [[-0.14, -0.12, 0.6, 0.44], [0.25, 0.06, 0.42, 0.3], [-0.2, 0.26, 0.36, 0.22], [0.12, 0.32, 0.24, 0.16], [0.26, -0.28, 0.32, 0.2], [-0.4, 0.04, 0.2, 0.13]] as const) kit.rock("stone", kit.tint, [wide, high, wide * 0.88], [x, -0.01, z], { vary: 0.14 });
    for (let index = 0; index < 9; index++) kit.rock("stone", kit.tint, [0.07, 0.05, 0.06], [kit.any(-0.45, 0.45), 0, kit.any(-0.45, 0.45)], { detail: 0, vary: 0.2 });
  },
  "rock-spire": (kit) => {
    const color = mix(kit.tint, PAINT.sand, 0.45);
    let [x, z, y] = [0, 0, 0];
    for (const [wide, high] of [[1.15, 0.5], [0.86, 0.46], [0.68, 0.46], [0.52, 0.44], [0.4, 0.42], [0.26, 0.4]] as const) {
      kit.rock("stone", color, [wide * 1.15, high * 1.25, wide], [x, y, z], { rough: 0.14, vary: 0.12 });
      y += high * 0.8;
      x += kit.any(-0.05, 0.07);
      z += kit.any(-0.05, 0.05);
    }
    kit.rock("stone", color, [0.4, 0.62, 0.36], [0.5, 0, 0.3]);
    kit.rock("stone", color, [0.32, 0.36, 0.3], [-0.52, 0, 0.34]);
    rubbleRing(kit, color, 12, 0.76);
  },
  "rock-flat": (kit) => {
    const edge = Array.from({ length: 13 }, (_, index) => {
      const angle = (index / 13) * Math.PI * 2;
      const far = kit.any(0.86, 1.03);
      return [Math.cos(angle) * 0.88 * far, Math.sin(angle) * 0.72 * far] as const;
    });
    for (const [y, by, tone] of [[0.09, 0.95, 0.82], [0.22, 1, 1]] as const) kit.slab("stone", shade(kit.tint, tone), edge.map(([x, z]) => [x * by, z * by] as const), 0.15, [0, y, 0], { turn: [-90, 0, 0], bevel: 0.035 });
    for (const [x, z] of [[-0.2, 0.3], [0.34, -0.2], [0.4, 0.28]] as const) kit.patch("leaf", PAINT.moss, [0.14, 0.1], [x, 0.29, z], { thick: 0.012, uneven: 0.4 });
    kit.rest(0.3);
    rubbleRing(kit, kit.tint, 9, 0.86);
  },
  stalagmites: (kit) => {
    const color = mix(kit.tint, "#b39a82", 0.4);
    kit.rock("stone", color, [0.95, 0.12, 0.85], [0, -0.02, 0], { smooth: true });
    for (const [x, z, high, wide] of [[0, -0.05, 0.98, 0.15], [0.24, 0.1, 0.62, 0.11], [-0.24, 0.08, 0.72, 0.12], [0.08, 0.3, 0.38, 0.09], [-0.12, -0.3, 0.46, 0.1], [0.3, -0.22, 0.34, 0.085], [-0.36, -0.14, 0.26, 0.075]] as const) {
      kit.at([x, 0.02, z], [kit.any(-4, 4), 0, kit.any(-4, 4)], () => {
        kit.turned("stone", color, [[wide * 1.35, 0], [wide, high * 0.12], [wide * 0.78, high * 0.32], [wide * 0.66, high * 0.36], [wide * 0.42, high * 0.64], [wide * 0.34, high * 0.67], [0.006, high]], [0, 0, 0], { sides: 11, vary: 0.12 });
      });
    }
  },
  rubble: (kit) => {
    rubble(kit, 58, 0.86, 0.3, kit.tint, true);
    kit.at([-0.3, 0.16, -0.16], [16, 34, -20], () => masonry(kit, kit.tint, [0.68, 0.4, 0.22], [0, 0, 0], { rows: 2, long: 0.26 }));
    kit.at([0.34, 0.1, 0.2], [12, -28, 24], () => kit.box("wood", PAINT.walnut, [1.0, 0.1, 0.12], [0, 0.1, 0]));
  },
  "standing-stone": (kit) => {
    menhir(kit, [0, 0, 0], 0, 1.35, kit.tint, true);
    kit.rock("stone", kit.tint, [0.22, 0.13, 0.2], [0.34, 0, 0.24]);
    for (const [x, z] of [[-0.3, 0.2], [0.24, 0.3], [0.02, 0.26], [-0.28, -0.2]] as const) tuft(kit, [x, 0, z], 0.18, 9, 0.07);
  },
  "stone-circle": (kit) => {
    kit.around(7, 1.6, (index) => {
      if (index === 4) {
        kit.at([0, 0.18, 0], [-86, 0, 12], () => menhir(kit, [0, -0.35, 0], 0, 1.1, kit.tint, false));
        return;
      }
      menhir(kit, [0, 0, 0], kit.any(-12, 12), kit.any(0.95, 1.4), kit.tint, index % 2 === 0);
      tuft(kit, [0.24, 0, 0.14], 0.18, 9, 0.07);
      tuft(kit, [-0.22, 0, 0.18], 0.16, 8, 0.07);
    }, 180);
    kit.rock("stone", kit.tint, [1.0, 0.2, 0.8], [0, -0.03, 0], { rough: 0.1 });
    kit.ring("plain", mix(kit.tint, "#ffffff", 0.35), 0.22, 0.008, [0, 0.155, 0], { sides: 26 });
  },
  "rock-ice": (kit) => {
    const ice = mix(kit.tint, "#ffffff", 0.45);
    kit.rock("glass", ice, [1.5, 1.4, 1.2], [0, -0.03, 0], { rough: 0.16, vary: 0.03 });
    kit.rock("glass", mix(ice, "#ffffff", 0.3), [1.4, 1.3, 1.12], [0, -0.03, 0], { rough: 0.24, vary: 0.03 });
    // What is inside: somebody with an arm up.
    kit.at([0, 0.18, 0], 12, () => {
      kit.rod("plain", "#33485a", [0.17, 0.12], 0.56, [0, 0, 0], { sides: 10 });
      kit.ball("plain", "#33485a", 0.105, [0, 0.67, 0], { sides: 10 });
      kit.rod("plain", "#33485a", [0.05, 0.035], 0.38, [0.12, 0.46, 0.02], { turn: [0, 0, -28], sides: 7 });
      kit.rod("plain", "#33485a", [0.05, 0.035], 0.34, [-0.13, 0.48, 0.02], { turn: [0, 0, 158], sides: 7 });
    });
    for (const [x, z, size] of [[0.7, 0.42, 0.4], [-0.66, 0.44, 0.34], [0.2, 0.68, 0.26], [-0.68, -0.4, 0.3]] as const) kit.rock("glass", ice, [size, size * 0.8, size], [x, 0, z], { detail: 1 });
    kit.patch("plain", "#eef7fc", [0.92, 0.82], [0, 0, 0], { thick: 0.016, uneven: 0.22 });
  },
  "rock-lava": (kit) => {
    const rock = "#3a3032";
    kit.rock("fire", "#ff7a1e", [1.36, 0.92, 1.24], [0, -0.02, 0], { rough: 0.16, vary: 0 });
    // Plates of cold rock, with the fire between them.
    over(kit, 54, [0, 0.36, 0], [0.63, 0.61, 0.57], ([x, y, z]) => {
      const turn: Spot = [z * 90, 0, x * -90];
      kit.at([x, y - 0.06, z], turn, () => kit.rock("stone", rock, [kit.any(0.26, 0.38), 0.13, kit.any(0.24, 0.36)], [0, 0, 0], { detail: 1, vary: 0.2 }));
    });
    kit.around(15, 0.6, () => kit.rock("stone", rock, [0.36, kit.any(0.26, 0.42), 0.3], [0, 0, 0], { detail: 1, vary: 0.2 }));
    for (const [x, z, size] of [[0.76, 0.4, 0.28], [-0.74, 0.44, 0.24], [0.1, 0.86, 0.2]] as const) kit.rock("stone", rock, [size, size * 0.7, size], [x, 0, z], { detail: 1 });
    kit.light([0, 1.05, 0.1]);
  },
};

function rubbleRing(kit: Kit, color: string, count: number, radius: number) {
  kit.around(count, radius, () => {
    const side = kit.any(0.05, 0.14);
    kit.rock("stone", color, [side * 1.2, side * 0.8, side], [0, 0, kit.any(-0.06, 0.08)], { detail: 1, vary: 0.18 });
  }, kit.any(0, 30));
}

/** A stone that somebody put on its end. */
function menhir(kit: Kit, spot: Spot, turn: number, height: number, color: string, isMarked: boolean) {
  kit.at(spot, turn, () => {
    kit.rock("stone", color, [0.56, height, 0.4], [0, -0.04, 0], { rough: 0.13, detail: 3 });
    if (!isMarked) return;
    const mark = mix(color, "#ffffff", 0.4);
    kit.ring("plain", mark, 0.07, 0.009, [0, height * 0.66, 0.185], { turn: [84, 0, 0], sides: 18 });
    kit.ring("plain", mark, 0.032, 0.008, [0, height * 0.66, 0.188], { turn: [84, 0, 0], sides: 12 });
    for (const [x, y, lean] of [[-0.05, 0.42, 20], [0.05, 0.42, -20], [0, 0.32, 0]] as const) kit.box("plain", mark, [0.014, 0.13, 0.014], [x, height * y, 0.196], { turn: [-3, 0, lean], bevel: 0 });
  });
}

interface Cap { color: string; stem?: string; spots?: string; shape?: "dome" | "flat" | "bell" }
function mushroom(kit: Kit, spot: Spot, size: number, { color, stem = "#efe3cb", spots, shape = "dome" }: Cap, lean = kit.any(-9, 9)) {
  kit.at(spot, [kit.any(-7, 7), kit.any(0, 90), lean], () => {
    const high = { dome: 0.42, flat: 0.22, bell: 0.66 }[shape];
    kit.turned("plain", stem, [[0.17, 0], [0.12, 0.12], [0.095, 0.42], [0.11, 0.62], [0.06, 0.7]], [0, 0, 0], { sides: 10 });
    kit.turned("plain", shade(stem, 0.82), [[0.08, 0.6], [0.4, 0.6], [0.46, 0.63]], [0, 0, 0], { sides: 18 });
    kit.turned("plain", color, [[0.46, 0.62], [0.49, 0.65], [0.44, 0.65 + high * 0.38], [0.3, 0.65 + high * 0.76], [0.13, 0.65 + high * 0.96], [0, 0.65 + high]], [0, 0, 0], { sides: 18 });
    if (!spots) return;
    for (const [count, far, up, wide] of [[1, 0, 0.99, 0.085], [5, 0.24, 0.85, 0.07], [9, 0.41, 0.48, 0.055]] as const) {
      kit.around(count, far, () => kit.ball("plain", spots, [wide, 0.03, wide], [0, 0.65 + high * up, 0], { sides: size > 0.45 ? 8 : 5, turn: [far * 95, 0, 0] }), count * 17);
    }
  }, size);
}

const fungi: Models = {
  mushrooms: (kit) => {
    for (const [index, [x, z, size]] of ([[0, 0, 0.42], [0.2, 0.1, 0.28], [-0.2, 0.08, 0.32], [0.04, 0.24, 0.2], [-0.1, -0.2, 0.26], [0.22, -0.16, 0.18]] as const).entries()) mushroom(kit, [x, 0, z], size, { color: [kit.tint, "#4fa8b8", "#d88a3c"][index % 3] ?? kit.tint, shape: index % 2 ? "bell" : "dome" });
    tuft(kit, [0.1, 0, 0.1], 0.1, 10, 0.2);
  },
  "mushrooms-red": (kit) => {
    for (const [x, z, size] of [[0, -0.04, 0.5], [0.24, 0.13, 0.32], [-0.23, 0.12, 0.36], [0.02, 0.28, 0.2]] as const) mushroom(kit, [x, 0, z], size, { color: kit.tint, spots: "#fdf6e6" });
    tuft(kit, [0, 0, 0.1], 0.12, 14, 0.24);
  },
  "mushroom-giant": (kit) => {
    mushroom(kit, [0, 0, 0], 1.9, { color: kit.tint, spots: "#ecd9b4" }, 2);
    kit.ring("plain", "#e3d3b4", 0.23, 0.035, [0, 0.86, 0], { sides: 18 });
    mushroom(kit, [0.52, 0, 0.42], 0.62, { color: kit.tint, spots: "#ecd9b4" });
    mushroom(kit, [-0.5, 0, 0.5], 0.42, { color: kit.tint });
    // Folds under the cap.
    kit.around(28, 0.5, () => kit.box("plain", "#c9b68f", [0.01, 0.05, 0.62], [0, 1.1, 0], { bevel: 0 }));
    for (const [x, z] of [[0.3, 0.6], [-0.2, 0.4], [-0.6, 0.1]] as const) tuft(kit, [x, 0, z], 0.16, 9, 0.08);
  },
  "mushrooms-glowing": (kit) => {
    const light = mix(kit.tint, "#ffffff", 0.35);
    for (const [x, z, size] of [[0, -0.1, 0.72], [0.28, 0.08, 0.46], [-0.27, 0.06, 0.52], [0.06, 0.27, 0.34], [-0.15, 0.32, 0.24], [0.32, -0.26, 0.28]] as const) {
      const lean = kit.any(-8, 8);
      mushroom(kit, [x, 0, z], size, { color: shade(kit.tint, 0.7), stem: mix(kit.tint, "#ffffff", 0.7), spots: "#dffaff" }, lean);
      kit.at([x, 0, z], [0, 0, lean], () => {
        kit.turned("fire", light, [[0.1, 0.585], [0.42, 0.595], [0.44, 0.61]], [0, 0, 0], { sides: 16, vary: 0 });
        kit.around(8, 0.4, () => kit.ball("fire", light, 0.024, [0, 0.66, 0.07], { sides: 6 }));
      }, size);
    }
    for (let index = 0; index < 12; index++) kit.ball("fire", light, 0.009, [kit.any(-0.4, 0.4), kit.any(0.5, 0.9), kit.any(-0.35, 0.35)], { sides: 5 });
    kit.light([0, 0.62, 0.3]);
  },
  "mushroom-ring": (kit) => {
    kit.ring("leaf", shade(PAINT.grass, 0.8), 1.2, 0.07, [0, -0.045, 0], { sides: 44 });
    kit.around(19, 1.2, (index) => {
      mushroom(kit, [kit.any(-0.05, 0.05), 0, kit.any(-0.06, 0.06)], kit.any(0.2, 0.36), { color: index % 4 ? kit.tint : "#c8443c", spots: index % 4 ? "#ffffff" : "#fdf6e6", shape: index % 3 ? "dome" : "flat" });
      tuft(kit, [0.18, 0, 0], 0.13, 6, 0.07);
    });
    for (let index = 0; index < 14; index++) bloom(kit, [kit.any(-0.75, 0.75), 0.03, kit.any(-0.75, 0.75)], kit.oneOf(FLOWERS), 0.045);
  },
  "mushroom-log": (kit) => {
    kit.at([0, 0.19, 0], [0, -8, 0], () => {
      log(kit, [0, 0, 0], 0.19, 1.66, 0, { sides: 13 });
      for (const [x, y, size] of [[-0.62, 0.02, 0.15], [-0.42, 0.07, 0.19], [-0.24, -0.02, 0.14], [0, 0.06, 0.2], [0.2, -0.01, 0.15], [0.4, 0.07, 0.17], [0.62, 0.0, 0.14]] as const) {
        kit.at([x, y, 0.15], [8, 0, 0], () => {
          kit.ball("plain", kit.tint, [size, size * 0.24, size * 0.78], [0, 0, 0], { sides: 12 });
          kit.ball("plain", "#f2e2c0", [size * 1.05, size * 0.13, size * 0.84], [0, -0.012, 0], { sides: 12 });
        });
      }
      for (const [x, z] of [[-0.3, -0.05], [0.12, 0], [0.5, -0.04]] as const) mushroom(kit, [x, 0.17, z], 0.22, { color: kit.tint });
      for (let index = 0; index < 8; index++) kit.rock("leaf", PAINT.moss, [kit.any(0.14, 0.26), 0.05, 0.18], [kit.any(-0.7, 0.7), 0.15, kit.any(-0.09, 0.02)], { smooth: true, detail: 1 });
    });
    for (const [x, z] of [[-0.6, 0.32], [0.3, 0.34], [0.7, -0.24]] as const) tuft(kit, [x, 0, z], 0.15, 8, 0.07);
  },
  puffballs: (kit) => {
    for (const [x, z, size] of [[0, 0, 0.17], [0.23, 0.09, 0.12], [-0.22, 0.1, 0.13], [0.06, 0.25, 0.09], [-0.12, -0.2, 0.1], [0.2, -0.18, 0.075]] as const) {
      kit.ball("plain", kit.tint, [size, size * 0.92, size], [x, size * 0.85, z], { sides: 14 });
      kit.ball("plain", "#6d5a42", [size * 0.2, size * 0.07, size * 0.2], [x, size * 1.75, z], { sides: 7 });
      over(kit, 14, [x, size * 0.85, z], [size, size * 0.92, size], (spot) => kit.ball("plain", shade(kit.tint, 0.75), size * 0.055, spot, { sides: 4 }));
    }
    tuft(kit, [0, 0, 0.1], 0.1, 12, 0.24);
  },
};

const curb = (kit: Kit, radius: number, height: number, count: number, color: string, thick = 0.13) => {
  const rows = Math.round(height / 0.13);
  for (let row = 0; row < rows; row++) {
    kit.around(count, radius, () => kit.box("stone", color, [((radius + thick / 2) * Math.PI * 2) / count - 0.012, height / rows - 0.008, thick * kit.any(0.94, 1.04)], [0, (row * height) / rows, 0], { vary: 0.15, bevel: 0.018 }), (row % 2) * (180 / count));
  }
};

function wellShaft(kit: Kit, radius: number, height: number) {
  kit.turned("stone", "#3c3a3a", [[radius, height - 0.02], [radius * 0.98, 0.02]], [0, 0, 0], { sides: 20 });
  kit.turned("stone", "#3c3a3a", [[radius * 0.98, 0.02], [radius, height - 0.02]], [0, 0, 0], { sides: 20 });
  kit.rod("water", "#23404a", radius, 0.01, [0, 0.1, 0], { sides: 20 });
}

/** Water that falls in a curve to the front. */
const jet = (kit: Kit, from: Spot, far: number, low: number, thick = 0.018, color = "#bfe4ee") =>
  kit.tube("glass", color, [from, [from[0], from[1] + 0.02, from[2] + far * 0.4], [from[0], (from[1] + low) / 2, from[2] + far * 0.85], [from[0], low, from[2] + far]], [thick, thick * 1.3], { sides: 7, steps: 8 });

function ripples(kit: Kit, [x, y, z]: Spot, radius: number) {
  for (const by of [0.5, 1]) kit.ring("plain", "#d8eef2", radius * by, 0.004, [x, y, z], { sides: 20 });
}

const waters: Models = {
  well: (kit) => {
    curb(kit, 0.36, 0.4, 12, kit.tint);
    kit.around(12, 0.365, () => kit.box("stone", shade(kit.tint, 1.1), [0.205, 0.05, 0.17], [0, 0.4, 0], { vary: 0.08 }));
    wellShaft(kit, 0.3, 0.42);
  },
  "well-roof": (kit) => {
    curb(kit, 0.5, 0.42, 16, kit.tint, 0.15);
    kit.around(16, 0.505, () => kit.box("stone", shade(kit.tint, 1.1), [0.215, 0.055, 0.2], [0, 0.42, 0], { vary: 0.08 }));
    wellShaft(kit, 0.43, 0.44);
    for (const x of [-0.6, 0.6]) kit.box("wood", PAINT.walnut, [0.09, 1.3, 0.09], [x, 0, 0]);
    kit.bar("wood", PAINT.oak, 0.055, 1.14, [0, 0.98, 0], 0);
    kit.tube("metal", PAINT.dark, [[0.64, 0.98, 0], [0.74, 0.98, 0], [0.75, 0.84, 0], [0.86, 0.83, 0]], 0.014, { sides: 6 });
    for (let index = 0; index < 7; index++) kit.at([-0.1 + index * 0.03, 0.98, 0], [0, 0, 90], () => kit.ring("cloth", PAINT.rope, 0.06, 0.014, [0, 0, 0], { sides: 14 }));
    rope(kit, [[0.1, 0.95, 0.05], [0.11, 0.8, 0.05], [0.1, 0.66, 0.05]], 0.012);
    kit.at([0.1, 0.42, 0.05], 20, () => {
      kit.turned("wood", PAINT.pine, [[0.08, 0], [0.11, 0.18], [0.096, 0.18], [0.085, 0.1], [0, 0.1]], [0, 0, 0], { sides: 13 });
      kit.rod("metal", PAINT.dark, 0.104, 0.02, [0, 0.12, 0], { sides: 14, open: true });
      kit.ring("metal", PAINT.dark, 0.105, 0.006, [0, 0.17, 0], { arc: 180, turn: [90, 0, 0], sides: 12 });
    });
    for (const side of [-1, 1]) {
      kit.at([0, 1.56, 0], [side * 38, 0, 0], () => kit.at([0, 0, (side * 0.62) / 2], 0, () => planks(kit, PAINT.oak, [1.56, 0.03, 0.62], [0, -0.03, 0], 5, 0.02)));
      kit.at([side * 0.6, 1.28, 0], 0, () => kit.slab("wood", PAINT.walnut, [[-0.36, -0.02], [0.36, -0.02], [0, 0.26]], 0.05, [0, 0, 0], { turn: [0, 90, 0] }));
    }
    kit.bar("wood", PAINT.walnut, 0.035, 1.6, [0, 1.56, 0]);
  },
  fountain: (kit) => {
    const stone = mix(kit.tint, PAINT.marble, 0.6);
    kit.turned("stone", stone, [[1.42, 0], [1.42, 0.06], [1.32, 0.1], [1.32, 0.3], [1.4, 0.34], [1.4, 0.4], [1.2, 0.4], [1.18, 0.12], [0, 0.12]], [0, 0, 0], { sides: 8, turn: [0, 22.5, 0] });
    kit.rod("water", "#5fa8bd", 1.2, 0.01, [0, 0.29, 0], { sides: 8, turn: [0, 0, 0] });
    kit.turned("stone", stone, [[0.3, 0.1], [0.24, 0.3], [0.13, 0.42], [0.11, 0.66], [0.2, 0.74]], [0, 0, 0], { sides: 16 });
    kit.turned("stone", stone, [[0.12, 0.7], [0.5, 0.76], [0.66, 0.88], [0.64, 0.91], [0.56, 0.86], [0, 0.84]], [0, 0, 0], { sides: 26 });
    kit.rod("water", "#79bccb", 0.59, 0.008, [0, 0.875, 0], { sides: 26 });
    kit.turned("stone", stone, [[0.1, 0.84], [0.07, 0.95], [0.065, 1.12], [0.12, 1.18]], [0, 0, 0], { sides: 14 });
    kit.turned("stone", stone, [[0.08, 1.16], [0.24, 1.2], [0.32, 1.28], [0.3, 1.3], [0.24, 1.26], [0, 1.25]], [0, 0, 0], { sides: 20 });
    kit.rod("water", "#8fcdd8", 0.27, 0.008, [0, 1.268, 0], { sides: 20 });
    kit.ball("stone", stone, 0.07, [0, 1.33, 0]);
    kit.around(8, 0, () => jet(kit, [0, 0.89, 0.62], 0.24, 0.3, 0.022));
    kit.around(6, 0, () => jet(kit, [0, 1.29, 0.29], 0.13, 0.885, 0.015), 20);
    for (let index = 0; index < 5; index++) kit.around(1, 0, () => jet(kit, [0, 1.38, 0], 0.18, 1.28, 0.012), index * 72);
    kit.around(8, 0.88, () => ripples(kit, [0, 0.303, 0], 0.09));
  },
  "fountain-wall": (kit) => {
    const [stone, z] = [mix(kit.tint, PAINT.marble, 0.45), -0.4];
    const arch = Array.from({ length: 13 }, (_, index) => [Math.cos((index * Math.PI) / 12) * 0.36, 0.72 + Math.sin((index * Math.PI) / 12) * 0.36] as const);
    kit.slab("stone", stone, [[0.42, 0], [0.42, 0.72], ...arch.map(([x, y]) => [x * 1.167, 0.72 + (y - 0.72) * 1.167] as const), [-0.42, 0.72], [-0.42, 0]], 0.16, [0, 0, z]);
    kit.slab("stone", shade(stone, 0.8), [[0.32, 0.28], ...arch.map(([x, y]) => [x * 0.89, 0.72 + (y - 0.72) * 0.89] as const), [-0.32, 0.28]], 0.02, [0, 0, z + 0.085], { bevel: 0 });
    // The lion.
    kit.at([0, 0.72, z + 0.11], 0, () => {
      for (let index = 0; index < 15; index++) {
        const angle = (index / 15) * Math.PI * 2;
        kit.ball("stone", shade(stone, 0.9), [0.06, 0.075, 0.04], [Math.sin(angle) * 0.15, Math.cos(angle) * 0.15, 0], { sides: 8, turn: [0, 0, (-angle * 180) / Math.PI] });
      }
      kit.ball("stone", stone, [0.13, 0.13, 0.1], [0, 0, 0.03], { sides: 14 });
      kit.ball("stone", stone, [0.07, 0.05, 0.05], [0, -0.03, 0.12], { sides: 10 });
      kit.box("stone", stone, [0.035, 0.09, 0.05], [0, -0.01, 0.09]);
      for (const x of [-0.055, 0.055]) kit.ball("plain", "#3a342e", 0.013, [x, 0.035, 0.117], { sides: 6 });
      kit.ball("plain", "#2a2522", [0.035, 0.022, 0.02], [0, -0.075, 0.13], { sides: 8 });
    });
    kit.turned("stone", stone, [[0.36, 0], [0.4, 0.06], [0.36, 0.1], [0.42, 0.28], [0.44, 0.33], [0.38, 0.33], [0.34, 0.16], [0, 0.16]], [0, 0, 0.0], { sides: 26 });
    kit.rod("water", "#6fb2c2", 0.375, 0.008, [0, 0.27, 0], { sides: 26 });
    jet(kit, [0, 0.64, z + 0.24], 0.24, 0.28, 0.02);
    ripples(kit, [0, 0.283, 0.08], 0.12);
  },
  pond: (kit) => {
    kit.patch("earth", "#8d7a55", [1.8, 1.66], [0, 0, 0], { thick: 0.012, uneven: 0.12 });
    kit.at([0, 0.008, 0], 0, () => {
      const edge = Array.from({ length: 40 }, (_, index) => {
        const angle = (index / 40) * Math.PI * 2;
        const far = 1 + Math.sin(angle * 2 + 1) * 0.06 + Math.sin(angle * 3) * 0.05;
        return [Math.cos(angle) * 1.62 * far, Math.sin(angle) * 1.46 * far] as const;
      });
      kit.slab("water", mix(kit.tint, "#3f8a8a", 0.55), edge, 0.012, [0, 0.008, 0], { turn: [-90, 0, 0], bevel: 0 });
      kit.slab("water", mix(kit.tint, "#1f4a5a", 0.6), edge.map(([x, z]) => [x * 0.72, z * 0.72] as const), 0.012, [0, 0.0095, 0], { turn: [-90, 0, 0], bevel: 0 });
    });
    for (const [x, z, size] of [[-0.7, 0.4, 0.2], [-0.42, 0.66, 0.15], [-0.86, 0.72, 0.13], [0.74, -0.5, 0.21], [0.42, -0.78, 0.15], [0.3, 0.3, 0.17], [-0.2, -0.6, 0.13]] as const) {
      const cut = kit.any(0, 6.28);
      const pad = Array.from({ length: 17 }, (_, index) => [Math.cos(cut + 0.25 + (index / 16) * 5.8) * size, Math.sin(cut + 0.25 + (index / 16) * 5.8) * size] as const);
      kit.slab("leaf", "#5f9a4c", [[0, 0], ...pad], 0.01, [x, 0.03, z], { turn: [-90, 0, 0], bevel: 0, vary: 0.2 });
      if (size > 0.16) kit.at([x + 0.03, 0.04, z], 0, () => {
        for (const [count, far, lean] of [[8, 0.05, 55], [6, 0.025, 25]] as const) kit.around(count, far, () => kit.ball("plain", "#f3b8cc", [0.02, 0.05, 0.01], [0, 0.03, 0], { sides: 6, turn: [lean, 0, 0] }), count * 9);
        kit.ball("plain", "#f2c23c", 0.018, [0, 0.03, 0], { sides: 6 });
      });
    }
    kit.around(24, 0, () => {
      const far = kit.any(1.58, 1.78);
      const size = kit.any(0.1, 0.26);
      kit.rock("stone", PAINT.stone, [size * 1.2, size * 0.7, size], [0, 0, far * (0.95 + kit.any(-0.03, 0.03))], { vary: 0.16, detail: 1 });
    });
    for (const [x, z] of [[-1.35, -0.85], [-1.15, -1.1], [1.4, 0.75]] as const) for (let index = 0; index < 9; index++) reed(kit, [x + kit.any(-0.16, 0.16), 0, z + kit.any(-0.14, 0.14)], kit.any(0.45, 0.75), index % 2 === 0);
    kit.around(11, 1.66, () => tuft(kit, [0, 0, 0], 0.18, 8, 0.1), 12);
  },
  pool: (kit) => {
    const stone = mix(kit.tint, PAINT.marble, 0.88);
    const side = 2.84;
    for (const [turn, long] of [[0, side], [90, side], [180, side], [270, side]] as const) {
      kit.at([0, 0, 0], turn, () => {
        for (let index = 0; index < 7; index++) kit.box("stone", stone, [(long - 0.32) / 7 - 0.01, 0.14, 0.31], [-long / 2 + 0.16 + ((long - 0.32) / 7) * (index + 0.5), 0, long / 2 - 0.155], { vary: 0.1, bevel: 0.02 });
        kit.box("stone", stone, [0.33, 0.18, 0.33], [long / 2 - 0.165, 0, long / 2 - 0.165], { bevel: 0.02 });
      });
    }
    const inner = side - 0.62;
    kit.box("stone", mix(kit.tint, "#cfe6ea", 0.6), [inner, 0.012, inner], [0, 0, 0], { bevel: 0 });
    // Tiles that are seen through the water, darker where it is deep.
    for (const [by, color] of [[1, "#8fc6d2"], [0.76, "#5fa8bf"], [0.52, "#3f87a8"]] as const) kit.box("water", mix(color, kit.tint, 0.25), [inner * by, 0.01, inner * by], [0, 0.075 + (1 - by) * 0.012, 0], { bevel: 0, vary: 0.02 });
    for (const [z, y] of [[inner / 2 - 0.12, 0.1], [inner / 2 - 0.34, 0.085]] as const) kit.box("stone", shade(stone, 0.92), [0.9, 0.02, 0.2], [0, y - 0.01, z], { bevel: 0.006 });
    ripples(kit, [0.4, 0.096, -0.3], 0.16);
    ripples(kit, [-0.5, 0.096, 0.1], 0.1);
  },
  puddle: (kit) => {
    kit.grounded = false;
    kit.patch("earth", "#5d4a38", [0.44, 0.34], [0, 0, 0], { thick: 0.006, uneven: 0.3 });
    kit.at([0, 0.004, 0], 0, () => {
      kit.patch("water", mix(kit.tint, "#7fa8b0", 0.5), [0.36, 0.26], [0.01, 0, 0], { thick: 0.006, uneven: 0.28 });
      ripples(kit, [0.08, 0.007, 0.03], 0.08);
    });
  },
  trough: (kit) => {
    const [long, deep] = [1.7, 0.56];
    for (const z of [-1, 1]) kit.at([0, 0.08, z * (deep / 2)], [z * 8, 0, 0], () => troughSide(kit, long));
    for (const x of [-1, 1]) {
      kit.box("wood", PAINT.walnut, [0.06, 0.4, deep + 0.04], [x * (long / 2 - 0.05), 0.04, 0]);
      for (const z of [-1, 1]) kit.box("wood", PAINT.walnut, [0.09, 0.5, 0.08], [x * (long / 2 - 0.16), 0, z * (deep / 2 + 0.07)]);
    }
    for (const x of [-0.3, 0.3]) kit.box("metal", PAINT.dark, [0.05, 0.03, deep + 0.12], [x, 0.4, 0], { bevel: 0.004 });
    kit.box("wood", PAINT.oak, [long - 0.1, 0.04, deep - 0.04], [0, 0.06, 0]);
    kit.box("water", PAINT.water, [long - 0.12, 0.01, deep - 0.02], [0, 0.35, 0], { bevel: 0 });
    for (const [x, z] of [[-0.5, 0.36], [0.2, 0.4], [0.62, -0.36]] as const) tuft(kit, [x, 0, z], 0.12, 7, 0.07);
  },
};

function troughSide(kit: Kit, long: number) {
  for (let row = 0; row < 3; row++) kit.box("wood", PAINT.pine, [long, 0.108, 0.045], [0, row * 0.115, 0], { vary: 0.13 });
}

export const NATURE: Models = { ...trees, ...plants, ...rocks, ...fungi, ...waters };
