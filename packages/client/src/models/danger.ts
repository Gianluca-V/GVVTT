import { skull } from "./furniture";
import { painted } from "./floors";
import { FLAMES, type Kit, mix, type Outline, PAINT, shade, type Spot } from "./kit";
import { candle, chain, flagstones, masonry, rope, tuft } from "./parts";

type Models = Record<string, (kit: Kit) => void>;

/**
 * A hole in the floor. The map has no depth there, so it is painted: each step towards the middle
 * is darker, or closer to what fills it.
 */
function hole(kit: Kit, outline: Outline, colors: readonly string[], shrink = 0.13, surface: "earth" | "plain" | "fire" = "earth") {
  for (const [index, color] of colors.entries()) {
    const by = 1 - index * shrink;
    kit.slab(index < 2 ? surface : surface === "fire" ? "fire" : "plain", color, outline.map(([x, y]) => [x * by, y * by] as const), 0.003, [0, 0.004 + index * 0.0022, 0], { turn: [-90, 0, 0], bevel: 0, vary: 0.02 });
  }
}

/** An outline that is not quite a circle. */
function uneven(kit: Kit, radius: readonly [number, number], rough: number, points = 26): Outline {
  const phase = [kit.any(0, 6), kit.any(0, 6), kit.any(0, 6)] as const;
  return Array.from({ length: points }, (_, index) => {
    const angle = (index / points) * Math.PI * 2;
    const far = 1 + (Math.sin(angle * 2 + phase[0]) * 0.5 + Math.sin(angle * 5 + phase[1]) * 0.3 + Math.sin(angle * 9 + phase[2]) * 0.3) * rough;
    return [Math.cos(angle) * radius[0] * far, Math.sin(angle) * radius[1] * far] as const;
  });
}

function rim(kit: Kit, count: number, radius: readonly [number, number], size: number, color: string) {
  for (let index = 0; index < count; index++) {
    const angle = (index / count) * Math.PI * 2 + kit.any(-0.08, 0.08);
    const side = size * kit.any(0.55, 1.25);
    kit.rock("stone", color, [side * 1.2, side * 0.62, side], [Math.cos(angle) * radius[0], -0.01, Math.sin(angle) * radius[1]], { detail: 1, vary: 0.18 });
  }
}

const square = (side: number): Outline => [[-side, -side], [side, -side], [side, side], [-side, side]];
const DEPTHS = ["#6a5442", "#4a3a2f", "#30261f", "#1b1512", "#0c0908"] as const;

/** Stones of the floor that are left around a square pit. */
function pitEdge(kit: Kit, color: string) {
  for (const turn of [0, 90, 180, 270]) {
    kit.at([0, 0, 0], turn, () => {
      for (let index = 0; index < 5; index++) {
        const deep = kit.any(0.12, 0.2);
        kit.box("stone", color, [0.34, 0.04, deep], [-0.74 + index * 0.37, 0, 0.92 - deep / 2], { turn: [0, kit.any(-4, 4), 0], vary: 0.16, bevel: 0.01 });
      }
    });
  }
  for (let index = 0; index < 9; index++) kit.rock("stone", color, [0.09, 0.06, 0.08], [kit.any(-0.85, 0.85), 0.01, (index % 2 ? 1 : -1) * kit.any(0.66, 0.86)], { detail: 0, vary: 0.2 });
}

function spike(kit: Kit, spot: Spot, height: number, radius: number, color: string = PAINT.pine, tip: string = "#e8d0a4") {
  kit.at(spot, [kit.any(-7, 7), 0, kit.any(-7, 7)], () => {
    kit.rod("wood", color, [radius, radius * 0.8], height * 0.6, [0, 0, 0], { sides: 7 });
    kit.rod("wood", tip, [radius * 0.8, 0.002], height * 0.4, [0, height * 0.6, 0], { sides: 7 });
  });
}

const pits: Models = {
  "pit-trap": (kit) => {
    hole(kit, square(0.78), DEPTHS);
    pitEdge(kit, PAINT.stone);
    // The two leaves of the trap, hanging from their hinges.
    for (const side of [-1, 1]) {
      kit.at([side * 0.78, 0.022, 0], [0, 0, side * 5], () => {
        for (let index = 0; index < 5; index++) kit.box("wood", "#6a4a32", [0.24, 0.02, 0.27], [side * -0.12, 0, -0.56 + index * 0.28], { vary: 0.2 });
        for (const z of [-0.4, 0.4]) kit.box("metal", PAINT.dark, [0.28, 0.012, 0.05], [side * -0.1, 0.02, z], { bevel: 0.003 });
      });
    }
  },
  "pit-spikes": (kit) => {
    hole(kit, square(0.78), DEPTHS);
    pitEdge(kit, PAINT.stone);
    for (let row = 0; row < 4; row++) for (let column = 0; column < 4; column++) spike(kit, [-0.45 + column * 0.3 + kit.any(-0.05, 0.05), 0.012, -0.45 + row * 0.3 + kit.any(-0.05, 0.05)], kit.any(0.18, 0.28), 0.036);
    skull(kit, [0.17, 0.02, 0.6], 24, 0.85);
    kit.bar("plain", PAINT.bone, 0.014, 0.26, [-0.2, 0.03, 0.62], 25);
  },
  "pit-covered": (kit) => {
    hole(kit, uneven(kit, [0.8, 0.76], 0.06), DEPTHS);
    for (let index = 0; index < 11; index++) {
      const across = -0.7 + index * 0.14;
      const long = Math.sqrt(Math.max(0.1, 0.86 ** 2 - across ** 2)) * 2;
      kit.bar("wood", kit.oneOf([PAINT.bark, PAINT.oak]), 0.014, long, [0, 0.03, across], kit.any(-6, 6), { sides: 6 });
      kit.bar("wood", kit.oneOf([PAINT.bark, PAINT.gray]), 0.012, long, [across, 0.05, 0], 90 + kit.any(-6, 6), { sides: 6 });
    }
    for (let index = 0; index < 210; index++) {
      const [angle, far] = [index * 2.39996, Math.sqrt((index + 0.5) / 210) * 0.92];
      if (index % 13 === 5) continue;
      kit.slab("leaf", kit.oneOf(["#7f8a3c", "#a8763a", "#8a5a30", "#6f9a45", "#c0943f"]), [[-0.05, 0], [-0.02, 0.055], [0, 0.09], [0.03, 0.05], [0.05, 0], [0, -0.07]], 0.003, [Math.cos(angle) * far, 0.066 + kit.any(0, 0.02), Math.sin(angle) * far], { turn: [-90 + kit.any(-16, 16), 0, kit.any(0, 360)], bevel: 0, vary: 0.25 });
    }
  },
  "pit-water": (kit) => {
    hole(kit, uneven(kit, [0.86, 0.8], 0.07), ["#5d4d3a", "#3d3a32"], 0.08);
    kit.patch("water", painted(kit, "#4f7fc4", mix("#4f7fc4", "#1f3a44", 0.62)), [0.74, 0.69], [0, 0.007, 0], { thick: 0.008, uneven: 0.08 });
    kit.patch("water", "#142830", [0.5, 0.45], [0.02, 0.01, 0], { thick: 0.008, uneven: 0.12 });
    rim(kit, 22, [0.86, 0.8], 0.24, PAINT.stone);
    for (const [x, z] of [[-0.6, 0.62], [0.72, 0.5], [0.5, -0.72]] as const) tuft(kit, [x, 0, z], 0.2, 9, 0.08);
  },
  "pit-lava": (kit) => {
    hole(kit, uneven(kit, [0.86, 0.8], 0.09), ["#3a2320", "#c2320e", "#f0581a", "#ff8a2a", "#ffc04a"], 0.12, "fire");
    // Plates of crust that drift.
    for (let index = 0; index < 17; index++) {
      const [angle, far] = [index * 2.39996, Math.sqrt((index + 0.5) / 17) * 0.7];
      kit.patch("stone", "#3a2c2a", [kit.any(0.06, 0.15), kit.any(0.05, 0.12)], [Math.cos(angle) * far, 0.014, Math.sin(angle) * far * 0.94], { thick: 0.012, uneven: 0.35, sides: 11 });
    }
    for (const [x, z, size] of [[0.1, 0.12, 0.05], [-0.3, -0.16, 0.04], [0.34, -0.25, 0.035]] as const) kit.ball("fire", "#ffd66a", [size, size * 0.6, size], [x, 0.015, z], { sides: 9 });
    rim(kit, 24, [0.9, 0.84], 0.26, "#4a3f3e");
    kit.light([0, 0.4, 0]);
  },
  "pit-acid": (kit) => {
    const acid = "#a6e03a";
    hole(kit, uneven(kit, [0.84, 0.8], 0.08), ["#4a4a34", "#566a2a"], 0.08);
    kit.patch("fire", shade(acid, 0.7), [0.72, 0.68], [0, 0.007, 0], { thick: 0.006, uneven: 0.1 });
    kit.patch("fire", shade(acid, 0.88), [0.54, 0.5], [0, 0.009, 0], { thick: 0.006, uneven: 0.18 });
    kit.patch("fire", acid, [0.3, 0.27], [0.03, 0.011, 0], { thick: 0.006, uneven: 0.25 });
    for (let index = 0; index < 22; index++) {
      const [angle, far, size] = [index * 2.4, Math.sqrt((index + 0.5) / 22) * 0.6, kit.any(0.02, 0.065)] as const;
      kit.ball("glass", "#e4ffa0", size, [Math.cos(angle) * far, 0.02, Math.sin(angle) * far], { sides: 10 });
      kit.ring("plain", "#e4ffa0", size * 1.05, 0.004, [Math.cos(angle) * far, 0.02, Math.sin(angle) * far], { sides: 12 });
    }
    rim(kit, 22, [0.86, 0.82], 0.22, "#7a8060");
    for (const [x, z, turn] of [[0.35, 0.36, 30], [-0.4, 0.2, 100]] as const) kit.bar("plain", PAINT.bone, 0.014, 0.22, [x, 0.025, z], turn);
    kit.light([0, 0.4, 0]);
  },
  chasm: (kit) => {
    const spine = Array.from({ length: 15 }, (_, index) => {
      const part = index / 14;
      return { x: Math.sin(part * 7) * 0.22 + (part - 0.5) * 0.9 + kit.any(-0.07, 0.07), z: -1.84 + part * 3.68, wide: 0.05 + Math.sin(part * Math.PI) ** 0.7 * 0.6 * kit.any(0.8, 1.15) };
    });
    for (const [index, color] of ["#5d4a3b", "#3f3129", "#281f1a", "#14100d", "#050404"].entries()) {
      const by = 1 - index * 0.17;
      const outline = [...spine.map(({ x, z, wide }) => [x + wide * by, -z * (1 - index * 0.015)] as const), ...spine.toReversed().map(({ x, z, wide }) => [x - wide * by, -z * (1 - index * 0.015)] as const)];
      kit.slab(index < 2 ? "earth" : "plain", color, outline, 0.003, [0, 0.004 + index * 0.0024, 0], { turn: [-90, 0, 0], bevel: 0, vary: 0 });
    }
    for (const { x, z, wide } of spine) {
      for (const side of [-1, 1]) {
        const size = kit.any(0.1, 0.32);
        kit.rock("stone", PAINT.stone, [size * 1.2, size * 0.55, size], [x + side * (wide + size * 0.3), -0.01, z + kit.any(-0.1, 0.1)], { detail: 1, vary: 0.18 });
        // Cracks that leave from the edge.
        if (kit.any() > 0.45) kit.tube("plain", "#2a211c", [[x + side * wide, 0.004, z], [x + side * (wide + 0.18), 0.004, z + 0.06], [x + side * (wide + kit.any(0.3, 0.5)), 0.004, z + kit.any(-0.1, 0.2)]], [0.02, 0.003], { sides: 4 });
      }
    }
  },
};

const traps: Models = {
  "dart-trap": (kit) => {
    const z = -0.42;
    masonry(kit, PAINT.stone, [0.76, 0.76, 0.12], [0, 0, z], { rows: 4, long: 0.26 });
    for (const x of [-0.22, 0, 0.22]) for (const y of [0.3, 0.5]) {
      kit.rod("plain", "#120e0c", 0.034, 0.014, [x, y, z + 0.06], { turn: [90, 0, 0], sides: 12 });
      kit.at([x, y, z + 0.066], [90, 0, 0], () => kit.ring("stone", shade(PAINT.stone, 0.7), 0.038, 0.01, [0, 0, 0], { sides: 12 }));
    }
    const dart = (spot: Spot, turn: Spot) => kit.at(spot, turn, () => {
      kit.bar("wood", PAINT.pine, 0.006, 0.16, [0, 0, 0], 90, { sides: 5 });
      kit.rod("metal", PAINT.steel, [0.012, 0.001], 0.05, [0, 0, 0.08], { turn: [90, 0, 0], sides: 6 });
      for (const lean of [0, 90]) kit.box("plain", "#c8443c", [0.036, 0.003, 0.05], [0, -0.0015, -0.07], { turn: [0, 0, lean], bevel: 0 });
    });
    dart([0.22, 0.5, z + 0.12], [0, 0, 0]);
    for (const [x, deep, turn] of [[-0.1, 0.16, 24], [0.16, 0.3, -36]] as const) dart([x, 0.018, deep], [0, turn, 0]);
  },
  "tile-pressure": (kit) => {
    kit.box("plain", "#15110e", [0.74, 0.008, 0.74], [0, 0, 0], { bevel: 0 });
    for (const turn of [0, 90, 180, 270]) kit.at([0, 0, 0], turn, () => kit.box("stone", PAINT.stone, [0.86, 0.045, 0.085], [0.04, 0, 0.4], { bevel: 0.01, vary: 0.12 }));
    kit.box("stone", shade(PAINT.stone, 0.9), [0.66, 0.018, 0.66], [0, 0.004, 0], { bevel: 0.006 });
    kit.ring("stone", shade(PAINT.stone, 0.55), 0.17, 0.007, [0, 0.022, 0], { sides: 24 });
    for (const turn of [0, 60, 120]) kit.box("stone", shade(PAINT.stone, 0.55), [0.3, 0.004, 0.01], [0, 0.021, 0], { turn: [0, turn, 0], bevel: 0 });
  },
  "spike-trap": (kit) => {
    flagstones(kit, shade(PAINT.stone, 0.92), 0.92, 3, 0.03);
    for (let row = 0; row < 4; row++) for (let column = 0; column < 4; column++) {
      const [x, z] = [-0.33 + column * 0.22, -0.33 + row * 0.22];
      kit.rod("plain", "#120e0c", 0.042, 0.004, [x, 0.029, z], { sides: 12 });
      kit.ring("metal", PAINT.dark, 0.043, 0.008, [x, 0.031, z], { sides: 12 });
      kit.rod("metal", PAINT.steel, [0.026, 0.002], 0.4, [x, 0.02, z], { sides: 7 });
    }
    kit.patch("plain", PAINT.blood, [0.1, 0.07], [0.12, 0.031, 0.23], { thick: 0.002, uneven: 0.45 });
  },
  "bear-trap": (kit) => {
    const iron = "#5f656c";
    kit.ring("metal", iron, 0.23, 0.015, [0, 0.022, 0], { sides: 26 });
    for (const turn of [0, 90]) kit.at([0, 0, 0], turn, () => kit.box("metal", PAINT.dark, [0.5, 0.018, 0.045], [0, 0.004, 0], { bevel: 0.004 }));
    kit.rod("metal", PAINT.iron, 0.075, 0.016, [0, 0.03, 0], { sides: 16 });
    for (const side of [-1, 1]) {
      // Each jaw is half a ring, open to its side.
      kit.at([0, 0.035, 0], [side * -24, 0, 0], () => {
        kit.tube("metal", iron, Array.from({ length: 11 }, (_, index) => [Math.cos((index * Math.PI) / 10) * 0.25, 0, side * Math.sin((index * Math.PI) / 10) * 0.25] as const), 0.016, { sides: 6, steps: 20 });
        for (let index = 1; index < 10; index++) {
          const angle = (index * Math.PI) / 10;
          kit.rod("metal", PAINT.steel, [0.019, 0.001], 0.085, [Math.cos(angle) * 0.25, 0.006, side * Math.sin(angle) * 0.25], { sides: 5 });
        }
      });
    }
    for (const x of [-1, 1]) {
      kit.box("metal", iron, [0.16, 0.012, 0.05], [x * 0.32, 0.02, 0], { turn: [0, 0, x * -10], bevel: 0.004 });
      kit.ball("metal", PAINT.dark, 0.026, [x * 0.25, 0.04, 0], { sides: 8 });
    }
    chain(kit, [0.4, 0.02, 0], [0.42, 0.02, 0.36], 0.042);
    kit.rod("metal", PAINT.dark, [0.014, 0.018], 0.1, [0.42, 0, 0.37], { sides: 7 });
  },
  "blade-trap": (kit) => {
    for (const x of [-0.9, 0.9]) {
      kit.box("wood", PAINT.walnut, [0.1, 1.62, 0.1], [x, 0, 0]);
      kit.box("wood", PAINT.walnut, [0.13, 0.07, 0.62], [x, 0, 0]);
      for (const side of [-1, 1]) kit.at([x, 0.05, side * 0.27], [side * -36, 0, 0], () => kit.box("wood", PAINT.walnut, [0.06, 0.42, 0.06], [0, 0, 0]));
    }
    kit.box("wood", PAINT.walnut, [1.96, 0.11, 0.13], [0, 1.6, 0]);
    kit.box("plain", "#15100d", [0.06, 0.006, 1.7], [0, 0, 0], { bevel: 0 });
    kit.at([0, 1.6, 0], [30, 0, 0], () => {
      kit.rod("metal", PAINT.dark, 0.045, 0.14, [-0.07, 0, 0], { turn: [0, 0, -90], sides: 12 });
      kit.rod("metal", PAINT.iron, 0.02, 0.98, [0, -1.0, 0], { sides: 8 });
      kit.at([0, -1.2, 0], [0, 90, 0], () => {
        const arc = Array.from({ length: 13 }, (_, index) => {
          const angle = Math.PI * (1.08 + (index / 12) * 0.84);
          return [Math.cos(angle) * 0.42, Math.sin(angle) * 0.34 + 0.18] as const;
        });
        kit.slab("metal", PAINT.steel, [...arc, [0.2, 0.17], [0.05, 0.26], [-0.05, 0.26], [-0.2, 0.17]], 0.03, [0, 0, 0], { bevel: 0.012 });
        kit.box("metal", PAINT.dark, [0.13, 0.16, 0.05], [0, 0.14, 0], { bevel: 0.01 });
      });
    });
    kit.patch("plain", PAINT.blood, [0.16, 0.22], [0.1, 0, 0.35], { thick: 0.003, uneven: 0.4 });
  },
  "flame-trap": (kit) => {
    const z = -0.4;
    const stone = PAINT.slate;
    masonry(kit, stone, [0.92, 0.94, 0.14], [0, 0, z - 0.01], { rows: 4, long: 0.32 });
    kit.at([0, 0.5, z + 0.09], 0, () => {
      kit.ball("stone", stone, [0.29, 0.33, 0.12], [0, 0, 0], { sides: 18 });
      for (const x of [-1, 1]) {
        kit.ball("stone", shade(stone, 0.85), [0.1, 0.035, 0.05], [x * 0.115, 0.13, 0.105], { sides: 9, turn: [0, 0, x * 22] });
        kit.ball("plain", "#140f0d", [0.042, 0.026, 0.02], [x * 0.115, 0.075, 0.106], { sides: 9 });
        kit.ball("fire", "#ff7a1e", 0.012, [x * 0.115, 0.075, 0.122], { sides: 6 });
        kit.tube("stone", shade(stone, 0.9), [[x * 0.2, 0.22, 0.02], [x * 0.31, 0.32, 0.04], [x * 0.3, 0.44, 0.08]], [0.05, 0.012], { sides: 8 });
        kit.ball("stone", stone, [0.07, 0.055, 0.05], [x * 0.16, -0.03, 0.09], { sides: 9 });
      }
      kit.ball("stone", shade(stone, 0.9), [0.05, 0.07, 0.06], [0, 0.03, 0.12], { sides: 9 });
      kit.ball("plain", "#0d0908", [0.13, 0.1, 0.05], [0, -0.14, 0.09], { sides: 14 });
      kit.at([0, -0.14, 0.118], [90, 0, 0], () => kit.ring("stone", shade(stone, 0.8), 0.115, 0.022, [0, 0, 0], { sides: 18 }));
      for (const x of [-0.06, -0.02, 0.02, 0.06]) kit.rod("stone", "#b9b2a6", [0.002, 0.016], 0.05, [x, -0.1, 0.13], { sides: 5 });
    });
    kit.patch("plain", "#241c18", [0.24, 0.36], [0, 0, 0.12], { thick: 0.003, uneven: 0.4 });
    kit.patch("plain", "#15100e", [0.14, 0.24], [0, 0.002, 0.06], { thick: 0.003, uneven: 0.45 });
  },
  tripwire: (kit) => {
    for (const x of [-0.88, 0.88]) {
      kit.rod("wood", PAINT.walnut, [0.028, 0.022], 0.26, [x, 0, 0], { sides: 8 });
      kit.ring("cloth", PAINT.rope, 0.028, 0.007, [x, 0.17, 0], { sides: 10 });
    }
    kit.tube("plain", "#e8dfc8", [[-0.88, 0.17, 0], [0, 0.155, 0], [0.88, 0.17, 0]], 0.006, { sides: 5 });
    // A bell on each end, and a weight on a line that goes to the wall.
    for (const x of [-0.7, 0.72]) kit.turned("metal", PAINT.brass, [[0.035, 0], [0.028, 0.03], [0.014, 0.05], [0, 0.055]], [x, 0.108, 0], { sides: 10 });
    rope(kit, [[0.88, 0.17, 0], [0.9, 0.09, -0.4], [0.86, 0.02, -0.86]], 0.007);
    for (const x of [-0.5, 0.1, 0.42]) tuft(kit, [x, 0, kit.any(-0.1, 0.1)], 0.12, 7, 0.08);
  },
  "net-trap": (kit) => {
    const lift = (x: number, z: number) => 0.03 + 0.02 * Math.sin(x * 7 + 1) * Math.cos(z * 6);
    for (let index = 0; index < 9; index++) {
      const at = -0.8 + index * 0.2;
      kit.tube("cloth", PAINT.rope, Array.from({ length: 9 }, (_, step) => [at + Math.sin(step * 1.1) * 0.02, lift(at, -0.8 + step * 0.2), -0.8 + step * 0.2] as const), 0.012, { sides: 5, steps: 16 });
      kit.tube("cloth", PAINT.rope, Array.from({ length: 9 }, (_, step) => [-0.8 + step * 0.2, lift(-0.8 + step * 0.2, at) + 0.008, at + Math.cos(step * 1.1) * 0.02] as const), 0.012, { sides: 5, steps: 16 });
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      rope(kit, [[x * 0.8, 0.04, z * 0.8], [x * 0.88, 0.05, z * 0.88], [x * 0.94, 0.02, z * 0.94]], 0.02);
      kit.rock("stone", PAINT.stone, [0.14, 0.1, 0.13], [x * 0.88, 0, z * 0.88], { detail: 1 });
    }
    for (let index = 0; index < 90; index++) kit.slab("leaf", kit.oneOf(["#7f8a3c", "#a8763a", "#8a5a30", "#6f9a45"]), [[-0.045, 0], [0, 0.08], [0.045, 0], [0, -0.06]], 0.003, [kit.any(-0.86, 0.86), kit.any(0.012, 0.055), kit.any(-0.86, 0.86)], { turn: [-90 + kit.any(-15, 15), 0, kit.any(0, 360)], bevel: 0, vary: 0.25 });
  },
};

/** A long bone with its two ends. */
function bone(kit: Kit, spot: Spot, turn: number | Spot, long: number, thick = 0.016, color: string = PAINT.bone) {
  kit.at(spot, turn, () => {
    kit.bar("plain", color, thick, long, [0, 0, 0], 0, { sides: 7 });
    for (const end of [-1, 1]) for (const side of [-1, 1]) kit.ball("plain", color, thick * 1.5, [(end * long) / 2, 0, side * thick], { sides: 7 });
  });
}

/** Ribs on a spine that goes up, to be turned with its frame. */
function ribs(kit: Kit, count: number, wide: number, gap: number, thick: number, color: string = PAINT.bone) {
  kit.rod("plain", color, thick * 1.2, count * gap + 0.05, [0, 0, 0], { sides: 7 });
  for (let index = 0; index < count; index++) {
    const y = 0.03 + index * gap;
    const by = wide * Math.sin(((index + 1.4) / (count + 1.4)) * Math.PI * 0.8);
    for (const side of [-1, 1]) kit.tube("plain", color, [[0, y, 0], [side * by * 0.8, y + 0.01, by * 0.3], [side * by, y - 0.01, by * 0.95], [side * by * 0.25, y - 0.03, by * 1.5]], [thick, thick * 0.7], { sides: 6 });
  }
}

const remains: Models = {
  bones: (kit) => {
    kit.patch("earth", "#6d5a48", [0.4, 0.34], [0, 0, 0], { thick: 0.004, uneven: 0.25 });
    skull(kit, [-0.16, 0, 0.1], 28, 1.15);
    for (const [x, z, turn, long] of [[0.12, 0.16, 20, 0.34], [0.05, -0.12, -38, 0.36], [0.26, -0.04, 74, 0.28], [-0.24, -0.14, 12, 0.24], [-0.02, 0.3, -8, 0.22], [0.3, 0.26, -52, 0.18]] as const) bone(kit, [x, 0.022, z], turn, long);
    kit.at([0.12, 0.03, -0.24], [90, 40, 0], () => ribs(kit, 4, 0.1, 0.055, 0.009));
    for (let index = 0; index < 8; index++) kit.ball("plain", PAINT.bone, kit.any(0.012, 0.02), [kit.any(-0.36, 0.36), 0.01, kit.any(-0.34, 0.34)], { sides: 5 });
  },
  skeleton: (kit) => {
    const color = PAINT.bone;
    kit.at([0, 0, -0.26], 0, () => {
      kit.ball("plain", color, [0.1, 0.05, 0.065], [0, 0.06, 0], { sides: 10 });
      kit.at([0, 0.09, -0.03], [-12, 0, 4], () => {
        ribs(kit, 6, 0.135, 0.058, 0.0105);
        skull(kit, [0.02, 0.36, 0.03], 16, 1.1);
        for (const side of [-1, 1]) kit.bar("plain", color, 0.012, 0.13, [side * 0.07, 0.36, 0], 0, { sides: 6 });
      });
      // Arms that fell to the sides, one still on a sword.
      for (const [side, hand] of [[-1, 0.18], [1, 0.3]] as const) {
        kit.tube("plain", color, [[side * 0.14, 0.44, -0.1], [side * 0.22, 0.26, -0.04]], 0.014, { sides: 6 });
        kit.tube("plain", color, [[side * 0.22, 0.26, -0.04], [side * 0.26, 0.05, hand - 0.04]], 0.012, { sides: 6 });
        for (let index = 0; index < 4; index++) kit.bar("plain", color, 0.006, 0.07, [side * 0.26 + (index - 1.5) * 0.015, 0.022, hand + 0.01], 90 + (index - 1.5) * 10, { sides: 5 });
      }
      kit.tube("plain", color, [[-0.07, 0.07, 0.03], [-0.13, 0.26, 0.24], [-0.14, 0.03, 0.42]], 0.016, { sides: 6, steps: 8 });
      kit.tube("plain", color, [[0.07, 0.06, 0.03], [0.12, 0.04, 0.3], [0.17, 0.025, 0.58]], 0.016, { sides: 6 });
      for (const [x, z] of [[-0.15, 0.46], [0.18, 0.62]] as const) kit.box("plain", color, [0.05, 0.03, 0.11], [x, 0.005, z], { bevel: 0.012 });
    });
    kit.sheet("cloth", "#6a4a3e", [0.3, 0.26], (x, z) => 0.1 + Math.cos(x * 9) * 0.03 - Math.abs(z) * 0.1, [0.01, 0, -0.16], { pieces: [10, 8] });
    kit.at([0.34, 0.02, 0.14], [90, 0, 8], () => {
      kit.rod("plain", PAINT.leather, 0.013, 0.1, [0, 0, 0], { sides: 7 });
      kit.box("metal", "#8a7a5a", [0.14, 0.022, 0.024], [0, 0.1, 0]);
      kit.slab("metal", "#8f8578", [[-0.02, 0], [-0.018, 0.24], [0.006, 0.3], [0.02, 0.22], [0.022, 0]], 0.012, [0, 0.12, 0], { bevel: 0.004 });
    });
  },
  skull: (kit) => skull(kit, [0, 0, 0], 16, 1.7),
  "skull-pile": (kit) => {
    for (const [ring, count, y] of [[0.3, 11, 0], [0.19, 7, 0.125], [0.09, 4, 0.25], [0, 1, 0.37]] as const) kit.around(count, ring, () => skull(kit, [0, y, 0], kit.any(-9, 9), 1.12), y * 200);
    kit.rod("plain", shade(PAINT.bone, 0.45), [0.26, 0.1], 0.3, [0, 0, 0], { sides: 14 });
    candle(kit, [0.02, 0.56, -0.01], 0.07, { lit: false });
  },
  ribcage: (kit) => {
    const color = PAINT.bone;
    kit.patch("earth", "#7a6852", [1.25, 1.2], [0, 0, 0], { thick: 0.004, uneven: 0.14 });
    for (let index = 0; index < 11; index++) {
      const z = -1.1 + index * 0.2;
      kit.ball("plain", color, [0.085, 0.07, 0.085], [Math.sin(index * 0.6) * 0.03, 0.055, z], { sides: 9 });
      kit.rod("plain", color, [0.03, 0.008], 0.13, [Math.sin(index * 0.6) * 0.03, 0.09, z], { sides: 6 });
    }
    for (let index = 0; index < 7; index++) {
      const z = -0.86 + index * 0.24;
      const by = [0.72, 0.9, 1, 1.02, 0.98, 0.86, 0.68][index] ?? 1;
      for (const side of [-1, 1]) {
        const broken = index === 4 && side === 1;
        const points: Spot[] = [[side * 0.05, 0.05, z], [side * 0.55 * by, 0.14, z + 0.03], [side * 0.84 * by, 0.62 * by, z + 0.06], ...(broken ? [] : [[side * 0.62 * by, 1.16 * by, z + 0.04] as Spot, [side * 0.2 * by, 1.36 * by, z + 0.02] as Spot])];
        kit.tube("plain", color, points, [0.065, broken ? 0.045 : 0.016], { sides: 8, steps: 18 });
      }
    }
    bone(kit, [0.66, 0.05, 0.98], 28, 0.7, 0.045);
    for (const [x, z] of [[-0.9, 0.8], [0.95, -0.9], [-1.0, -0.6]] as const) tuft(kit, [x, 0, z], 0.2, 11, 0.12, "#9a9a55");
  },
  "body-covered": (kit) => {
    kit.patch("plain", PAINT.blood, [0.34, 0.24], [0.2, 0, 0.24], { thick: 0.003, uneven: 0.3 });
    // From the head at the back to the feet at the front.
    const height = (x: number, z: number) => {
      const bump = (cx: number, cz: number, rx: number, rz: number, high: number) => high * Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);
      return 0.012 + Math.max(bump(0, -0.62, 0.13, 0.14, 0.2), bump(0, -0.26, 0.27, 0.34, 0.2), bump(-0.1, 0.36, 0.11, 0.5, 0.13), bump(0.1, 0.36, 0.11, 0.5, 0.13), bump(-0.1, 0.78, 0.07, 0.07, 0.21), bump(0.1, 0.78, 0.07, 0.07, 0.21));
    };
    kit.sheet("cloth", kit.tint, [0.86, 1.82], (x, z) => height(x, z) + Math.sin(x * 22 + z * 7) * 0.007, [0, 0, 0], { pieces: [28, 46] });
    kit.patch("plain", PAINT.blood, [0.1, 0.12], [0.06, 0.205, -0.24], { thick: 0.004, uneven: 0.35 });
    // The hand.
    kit.tube("plain", "#c99a78", [[0.36, 0.03, -0.06], [0.48, 0.03, 0], [0.57, 0.025, 0.05]], [0.036, 0.028], { sides: 8 });
    kit.box("plain", "#c99a78", [0.08, 0.03, 0.075], [0.61, 0.008, 0.07], { turn: [0, -28, 0], bevel: 0.012 });
    for (let index = 0; index < 4; index++) kit.bar("plain", "#c99a78", 0.0095, 0.075, [0.672 - index * 0.012, 0.016, 0.075 + index * 0.021], 28 + index * 5, { sides: 6 });
  },
  blood: (kit) => {
    kit.grounded = false;
    const blood = "#7f1512";
    kit.patch("water", blood, [0.26, 0.2], [-0.03, 0.001, 0], { thick: 0.005, uneven: 0.45 });
    kit.patch("water", shade(blood, 1.25), [0.13, 0.09], [-0.06, 0.004, 0.02], { thick: 0.004, uneven: 0.4 });
    for (let index = 0; index < 19; index++) {
      const [angle, far] = [kit.any(-0.9, 0.9) + (index % 4 === 0 ? Math.PI : 0), kit.any(0.26, 0.46)];
      const size = kit.any(0.01, 0.045);
      kit.patch("water", blood, [size * 1.5, size], [Math.cos(angle) * far, 0.001, Math.sin(angle) * far * 0.8], { thick: 0.004, uneven: 0.25, sides: 10 });
    }
  },
  web: (kit) => {
    const silk = "#eceae2";
    const spokes = 12;
    const at = (index: number, part: number): Spot => {
      const angle = (index / spokes) * Math.PI * 2;
      const far = 0.95 * part * (index % 3 === 0 ? 1 : 0.88);
      return [Math.cos(angle) * far, 0.02 + 0.1 * part * part, Math.sin(angle) * far];
    };
    for (let index = 0; index < spokes; index++) kit.tube("plain", silk, [at(index, 0), at(index, 0.5), at(index, 1)], [0.012, 0.007], { sides: 5, steps: 6 });
    for (let turn = 1; turn <= 7; turn++) {
      const part = turn / 7.6;
      for (let index = 0; index < spokes; index++) {
        const [from, to] = [at(index, part), at(index + 1, part)];
        kit.tube("plain", silk, [from, [((from[0] + to[0]) / 2) * 0.92, from[1] - 0.006, ((from[2] + to[2]) / 2) * 0.92], to], 0.0065, { sides: 4, steps: 4 });
      }
    }
    // Something that stayed in it.
    kit.at([0.3, 0.06, 0.22], [90, 34, 0], () => kit.ball("cloth", "#dedbd0", [0.075, 0.17, 0.07], [0, 0, 0], { sides: 10 }));
    for (const y of [-0.08, 0, 0.08]) kit.at([0.3, 0.06, 0.22], [90, 34, 0], () => kit.ring("plain", silk, 0.07, 0.006, [0, y, 0], { sides: 12 }));
  },
  cocoon: (kit) => {
    const silk = "#e6e2d4";
    kit.patch("plain", "#dedacb", [0.86, 0.72], [0, 0, 0], { thick: 0.006, uneven: 0.3 });
    const wrapped = (spot: Spot, turn: Spot, size: number) => kit.at(spot, turn, () => {
      kit.turned("cloth", silk, [[0, 0], [0.12, 0.06], [0.2, 0.26], [0.225, 0.5], [0.17, 0.76], [0.12, 0.86], [0.135, 0.98], [0.08, 1.08], [0, 1.1]], [0, 0, 0], { sides: 16 });
      for (let index = 0; index < 13; index++) {
        const y = 0.1 + index * 0.075;
        const by = y < 0.5 ? 0.13 + 0.1 * Math.sin((y / 0.5) * 1.57) : 0.23 - (y - 0.5) * 0.19;
        kit.ring("plain", "#f6f3ea", by, 0.008, [0, y, 0], { turn: [kit.any(-16, 16), 0, kit.any(-16, 16)], sides: 16 });
      }
    }, size);
    wrapped([-0.32, 0, -0.1], [-4, 0, 5], 1.05);
    wrapped([0.32, 0.15, -0.2], [90, 24, 0], 0.95);
    wrapped([0.1, 0, 0.5], [6, 0, -7], 0.62);
    for (const [from, to] of [[[-0.32, 1.1, -0.1], [-0.9, 0, -0.7]], [[-0.32, 1.05, -0.1], [-0.9, 0, 0.5]], [[-0.32, 1.1, -0.1], [0.5, 0, -0.85]], [[0.1, 0.62, 0.5], [0.8, 0, 0.8]], [[0.1, 0.62, 0.5], [-0.5, 0, 0.88]]] as const) kit.tube("plain", silk, [from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - 0.08, (from[2] + to[2]) / 2], to], 0.008, { sides: 4 });
  },
  eggs: (kit) => {
    const shell = mix(kit.tint, "#e0d8b0", 0.45);
    kit.rock("earth", "#5a4a3a", [0.88, 0.12, 0.84], [0, -0.02, 0], { smooth: true });
    for (const [x, z, size, lean] of [[0, -0.06, 0.2, 4], [0.24, 0.06, 0.16, -14], [-0.23, 0.05, 0.17, 12], [0.06, 0.26, 0.15, -5], [-0.14, -0.28, 0.14, 8], [0.22, -0.25, 0.13, -10]] as const) {
      kit.at([x, 0.02, z], [kit.any(-8, 8), 0, lean], () => {
        kit.turned("plain", shell, [[0, 0], [0.55, 0.1], [0.82, 0.5], [0.84, 0.95], [0.62, 1.55], [0.3, 1.88], [0, 1.95]].map(([far, up]) => [(far ?? 0) * size, (up ?? 0) * size] as const), [0, 0, 0], { sides: 14 });
        for (let index = 0; index < 9; index++) {
          const up = kit.any(0.35, 1.5);
          kit.at([0, 0, 0], kit.any(0, 360), () => kit.ball("plain", shade(kit.tint, 0.55), [size * 0.13, size * 0.15, size * 0.05], [0, up * size, size * (up < 0.95 ? 0.81 : 0.84 - (up - 0.95) * 0.36)], { sides: 7 }));
        }
      });
    }
    for (let index = 0; index < 9; index++) kit.tube("plain", "#7a6a4a", [[kit.any(-0.4, 0.4), 0.05, kit.any(-0.38, 0.38)], [kit.any(-0.3, 0.3), 0.08, kit.any(-0.3, 0.3)], [kit.any(-0.42, 0.42), 0.02, kit.any(-0.4, 0.4)]], [0.018, 0.006], { sides: 5 });
  },
};

type Stroke = readonly [x1: number, y1: number, x2: number, y2: number];
/** Letters of a language that nobody speaks, inside a square of side 1. */
const GLYPHS: readonly (readonly Stroke[])[] = [
  [[0, -0.5, 0, 0.5], [0, 0.5, 0.3, 0.2], [0, 0.1, 0.3, -0.2]],
  [[-0.25, -0.5, -0.25, 0.5], [0.25, -0.5, 0.25, 0.5], [-0.25, 0.2, 0.25, -0.2]],
  [[0, -0.5, 0, 0.5], [-0.3, 0.2, 0, 0.5], [0.3, 0.2, 0, 0.5]],
  [[-0.25, -0.5, 0.25, 0.5], [0.25, -0.5, -0.25, 0.5]],
  [[-0.2, -0.5, -0.2, 0.5], [-0.2, 0.5, 0.25, 0.2], [0.25, 0.2, -0.2, 0], [-0.2, 0, 0.3, -0.5]],
  [[0.25, 0.5, -0.25, 0], [-0.25, 0, 0.25, -0.5]],
  [[0, 0.5, 0.28, 0], [0.28, 0, 0, -0.5], [0, -0.5, -0.28, 0], [-0.28, 0, 0, 0.5]],
  [[-0.28, -0.5, -0.28, 0.5], [-0.28, 0.5, 0.28, 0.1], [0.28, 0.1, 0.28, -0.5]],
  [[0, -0.5, 0, 0.5], [-0.28, -0.15, 0.28, 0.15]],
];

/** One of those letters, lying on the floor. */
export function glyph(kit: Kit, spot: Spot, turn: number | Spot, size: number, color: string, kind: number, wide = 0.1, thick = 0.004) {
  kit.at(spot, turn, () => {
    for (const [x1, y1, x2, y2] of GLYPHS[Math.abs(kind) % GLYPHS.length] ?? []) {
      const [dx, dy] = [x2 - x1, y2 - y1];
      kit.box("fire", color, [Math.hypot(dx, dy) * size + wide * size * 0.8, thick, wide * size], [((x1 + x2) / 2) * size, 0, (-(y1 + y2) / 2) * size], { turn: [0, (Math.atan2(dy, dx) * 180) / Math.PI, 0], bevel: 0, vary: 0 });
    }
  });
}

const flatRing = (kit: Kit, color: string, radius: number, wide: number, y = 0.002) =>
  kit.ring("fire", color, radius, wide, [0, y, 0], { sides: 64, vary: 0 });

/** Straight lines between points of a circle, `step` points apart. */
function star(kit: Kit, color: string, radius: number, points: number, step: number, wide: number) {
  const at = (index: number): Spot => [Math.sin((index * Math.PI * 2) / points) * radius, 0.004, -Math.cos((index * Math.PI * 2) / points) * radius];
  for (let index = 0; index < points; index++) kit.tube("fire", color, [at(index), at(index + step)], wide, { sides: 4, steps: 1, vary: 0 });
}

function rune(kit: Kit, kind: number, color: string) {
  kit.grounded = false;
  const light = mix(color, "#ffffff", 0.3);
  kit.rod("stone", "#5a5660", 0.43, 0.012, [0, 0, 0], { sides: 9 });
  kit.at([0, 0.012, 0], 0, () => {
    flatRing(kit, color, 0.38, 0.009);
    flatRing(kit, color, 0.29, 0.005);
    glyph(kit, [0, 0.002, 0], 0, 0.4, light, kind, 0.12);
    kit.around(8, 0.335, (index) => glyph(kit, [0, 0.001, 0], 180, 0.06, color, index + kind, 0.18));
  });
}

const runes: Models = {
  rune: (kit) => rune(kit, 4, kit.tint),
  "rune-fire": (kit) => {
    rune(kit, 2, kit.tint);
    kit.at([0, 0.02, 0], 0, () => kit.around(5, 0.38, () => kit.slab("fire", FLAMES.fire[1], [[-0.035, 0], [-0.045, 0.05], [0, 0.13], [0.045, 0.05], [0.035, 0]], 0.003, [0, 0, 0], { turn: [90, 0, 180], bevel: 0, vary: 0 })));
    for (let index = 0; index < 7; index++) kit.ball("fire", FLAMES.fire[1], 0.008, [kit.any(-0.25, 0.25), kit.any(0.05, 0.22), kit.any(-0.25, 0.25)], { sides: 5 });
  },
  "rune-ice": (kit) => {
    kit.grounded = false;
    const light = mix(kit.tint, "#ffffff", 0.45);
    kit.patch("plain", "#e4f3f9", [0.45, 0.44], [0, 0, 0], { thick: 0.005, uneven: 0.16 });
    flatRing(kit, kit.tint, 0.38, 0.008, 0.006);
    // A crystal of snow.
    kit.at([0, 0.007, 0], 0, () => kit.around(6, 0, () => {
      kit.box("fire", light, [0.022, 0.004, 0.36], [0, 0, 0.18], { bevel: 0, vary: 0 });
      for (const [far, long] of [[0.13, 0.09], [0.21, 0.11], [0.29, 0.07]] as const) for (const side of [-1, 1]) kit.box("fire", light, [0.016, 0.004, long], [side * long * 0.35, 0, far + long * 0.35], { turn: [0, side * 45, 0], bevel: 0, vary: 0 });
    }));
    kit.rod("fire", light, 0.045, 0.006, [0, 0.007, 0], { sides: 6, vary: 0 });
    kit.around(7, 0.4, () => kit.rock("glass", light, [0.07, 0.11, 0.06], [0, 0, 0], { detail: 0 }), 18);
  },
  "rune-circle": (kit) => {
    kit.grounded = false;
    const [color, light] = [kit.tint, mix(kit.tint, "#ffffff", 0.35)];
    for (const [radius, wide] of [[1.4, 0.014], [1.18, 0.01], [1.12, 0.006], [0.78, 0.012], [0.4, 0.012], [0.35, 0.006]] as const) flatRing(kit, color, radius, wide);
    kit.around(26, 1.29, (index) => glyph(kit, [0, 0.002, 0], 180, 0.13, light, index * 5 + 2, 0.15));
    kit.around(14, 0.95, (index) => glyph(kit, [0, 0.002, 0], 180, 0.17, light, index * 7 + 1, 0.13));
    star(kit, color, 0.78, 6, 2, 0.01);
    kit.around(6, 0.78, () => {
      kit.rod("fire", color, 0.09, 0.005, [0, 0, 0], { sides: 18, vary: 0 });
      kit.rod("plain", "#2a2436", 0.075, 0.007, [0, 0, 0], { sides: 18 });
      kit.rod("fire", light, 0.03, 0.009, [0, 0, 0], { sides: 12, vary: 0 });
    }, 180);
    glyph(kit, [0, 0.003, 0], 0, 0.44, light, 6, 0.09);
    kit.light([0, 0.35, 0]);
  },
  "rune-pentacle": (kit) => {
    kit.grounded = false;
    const blood = shade(kit.tint, 0.85);
    for (const [radius, wide] of [[1.22, 0.022], [1.06, 0.012]] as const) kit.ring("plain", blood, radius, wide, [0, 0, 0], { sides: 56 });
    const at = (index: number): Spot => [Math.sin((index * Math.PI * 2) / 5) * 1.06, 0.002, -Math.cos((index * Math.PI * 2) / 5) * 1.06];
    for (let index = 0; index < 5; index++) kit.tube("plain", blood, [at(index), at(index + 2)], 0.02, { sides: 4, steps: 1 });
    kit.around(15, 1.14, (index) => kit.at([0, 0, 0], 0, () => kit.box("plain", blood, [index % 2 ? 0.02 : 0.09, 0.005, index % 2 ? 0.1 : 0.02], [0, 0, 0], { bevel: 0, turn: [0, index * 25, 0] })));
    kit.around(5, 1.06, () => {
      kit.patch("plain", "#2c2228", [0.12, 0.11], [0, 0, 0], { thick: 0.01, uneven: 0.25 });
      candle(kit, [0, 0.008, 0], 0.17, { color: "#3a2c34", radius: 0.045 });
    }, 180);
    skull(kit, [0, 0.004, 0], 0, 1.5);
    for (let index = 0; index < 11; index++) kit.patch("plain", blood, [kit.any(0.015, 0.05), kit.any(0.012, 0.035)], [kit.any(-1.2, 1.2), 0, kit.any(-1.2, 1.2)], { thick: 0.003, sides: 9 });
    kit.light([0, 0.45, 0]);
  },
  "rune-teleport": (kit) => {
    kit.grounded = false;
    const [color, light] = [kit.tint, mix(kit.tint, "#ffffff", 0.4)];
    kit.rod("stone", "#4a5560", 0.94, 0.02, [0, 0, 0], { sides: 40 });
    kit.at([0, 0.02, 0], 0, () => {
      for (const [radius, wide] of [[0.9, 0.012], [0.68, 0.008], [0.42, 0.01]] as const) flatRing(kit, color, radius, wide);
      kit.around(16, 0.79, (index) => glyph(kit, [0, 0.002, 0], 180, 0.13, light, index * 4 + 3, 0.15));
      star(kit, color, 0.68, 8, 3, 0.007);
      // A spiral to the middle.
      for (let arm = 0; arm < 3; arm++) kit.tube("fire", light, Array.from({ length: 12 }, (_, index) => {
        const angle = (arm * Math.PI * 2) / 3 + index * 0.32;
        const far = 0.4 * (1 - index / 12);
        return [Math.cos(angle) * far, 0.004, Math.sin(angle) * far] as const;
      }), [0.016, 0.003], { sides: 4, steps: 22, vary: 0 });
      kit.around(4, 0.9, () => {
        kit.rod("stone", "#6a7580", [0.055, 0.04], 0.1, [0, 0, 0], { sides: 6 });
        kit.rod("fire", light, [0.034, 0.002], 0.1, [0, 0.1, 0], { sides: 6, vary: 0 });
      }, 45);
    });
    kit.light([0, 0.4, 0]);
  },
  "rune-stone": (kit) => {
    const color = PAINT.slate;
    kit.rock("stone", color, [0.66, 0.92, 0.46], [0, -0.03, 0], { rough: 0.12, detail: 3 });
    const light = mix(kit.tint, "#ffffff", 0.35);
    // The face of the stone is flat, for the writing.
    const face = [[-0.2, 0], [0.2, 0], [0.23, 0.34], [0.14, 0.56], [-0.13, 0.58], [-0.24, 0.32]] as const;
    kit.slab("stone", shade(color, 0.72), face, 0.06, [0, 0.14, 0.215], { turn: [-7, 0, 0], bevel: 0.012 });
    kit.at([0, 0.14, 0.25], [83, 0, 0], () => {
      for (const [index, [x, up, size]] of ([[0, -0.4, 0.19], [-0.11, -0.2, 0.12], [0.11, -0.2, 0.12], [-0.11, -0.08, 0.09], [0.01, -0.08, 0.09], [0.12, -0.08, 0.09]] as const).entries()) glyph(kit, [x, 0, up], 0, size, light, index * 4 + 4, 0.13, 0.008);
    });
    for (const [x, z] of [[-0.32, 0.2], [0.33, 0.16], [0.06, 0.34]] as const) tuft(kit, [x, 0, z], 0.16, 9, 0.07);
    kit.light([0, 0.5, 0.5]);
  },
};

export const DANGER: Models = { ...pits, ...traps, ...remains, ...runes };
