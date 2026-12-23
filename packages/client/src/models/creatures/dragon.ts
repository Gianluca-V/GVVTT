import { type Joint, type Kit, mix, PAINT, shade, type Spot } from "../kit";
import { both, claws, eyes, horn, ridge, taper, teeth, wings } from "./body";

/** How the horns and the frill of each kind of dragon grow. */
export type Crest = "swept" | "forward" | "nose" | "frill" | "ram" | "crown" | "whiskers" | "ice" | "sail" | "plate";

export interface Dragon {
  color: string;
  under?: string;
  wing?: string;
  horn?: string;
  crest: Crest;
  /** From 0, just out of its egg, to 3, when it is ancient. */
  age?: 0 | 1 | 2 | 3;
  eye?: string;
  /** Without front legs, such as a wyvern. */
  wyvern?: boolean;
  /** What burns in its throat. */
  breath?: string;
}

export function dragon(kit: Kit, { color, under = mix(color, "#e9d9a8", 0.55), wing = shade(color, 0.8), horn: tusk = PAINT.bone, crest, age = 2, eye = "#ffcf4a", wyvern = false, breath }: Dragon): void {
  const isBaby = age === 0;
  // The young have a big head and short wings; the old, a thick neck and more spikes.
  const skull = [1.65, 1.25, 1.05, 1.1][age] ?? 1;
  const thick = [0.95, 0.95, 1.08, 1.2][age] ?? 1;
  const span = [0.42, 0.62, 0.74, 0.8][age] ?? 0.7;
  const reach = isBaby ? 0.7 : 1;
  const body: Joint[] = [
    [0.02, 0.31, -0.3, 0.075 * thick],
    [0, 0.36, -0.16, 0.12 * thick],
    [0, 0.37, 0.02, 0.135 * thick, 0.96],
    [0, 0.4, 0.17, 0.112 * thick],
  ];
  const top: Spot = [0, 0.42 + 0.36 * reach, 0.32 + 0.1 * reach];
  const neck: Joint[] = [[0, 0.5, 0.28, 0.074 * thick], [0, 0.42 + 0.2 * reach, 0.31, 0.06 * thick], [0, 0.42 + 0.31 * reach, 0.31 + 0.03 * reach, 0.053 * thick], [...top, 0.05 * thick]];
  const tail: Joint[] = [[-0.14, 0.05, 0.08, 0.008], [-0.36, 0.05, -0.02, 0.02], [-0.42, 0.06, -0.24, 0.034], [-0.27, 0.1, -0.42, 0.048], [-0.07, 0.21, -0.42, 0.062 * thick]];
  kit.loft("scales", color, [...tail, ...body, ...neck], { sides: 14, steps: 68, under });
  if (crest === "plate" || age === 3) both((side) => {
    for (let index = 0; index < 5; index++) kit.ball("scales", shade(color, 0.86), [0.02, 0.055, 0.045], [side * 0.125 * thick, 0.43 - index * 0.004, 0.13 - index * 0.075], { sides: 8, turn: [18, 0, side * 24] });
  });

  // Its spine, from the neck to the tail.
  const spine: Spot[] = [];
  const from = [...body.slice(1), ...neck.slice(0, 3)];
  for (const [index, [x, y, z, radius]] of from.entries()) {
    const next = from[index + 1];
    const lean = index > 2 ? 0.75 : 0;
    spine.push([x, y + radius * (1 - lean * 0.45), z - radius * lean]);
    if (next) spine.push([(x + next[0]) / 2, (y + next[1]) / 2 + ((radius + next[3]) / 2) * (1 - lean * 0.4), (z + next[2]) / 2 - ((radius + next[3]) / 2) * lean]);
  }
  const spike = crest === "sail" ? 0.12 : 0.045 + age * 0.014;
  ridge(kit, spine, spike, crest === "sail" || crest === "frill" ? wing : tusk, crest === "sail" ? 1.5 : 0.9);
  ridge(kit, tail.slice(1).map(([x, y, z, radius]) => [x, y + radius * 0.8, z] as const), spike * 0.7, tusk);

  const leg = (spot: Spot, knee: Spot, heel: Spot, foot: Spot, size: number) => {
    kit.loft("scales", color, [[...spot, size * 1.75], [...knee, size * 1.05], [...heel, size * 0.68], [...foot, size * 0.75]], { sides: 9 });
    kit.ball("scales", color, [size * 0.9, size * 0.55, size * 1.15], [foot[0], size * 0.45, foot[2] + size * 0.4], { sides: 8 });
    claws(kit, [foot[0], 0, foot[2] + size * 1.1], size * 1.5, tusk);
  };
  both((side) => {
    leg([side * 0.09, 0.33, -0.17], [side * 0.18, 0.23, -0.06], [side * 0.17, 0.11, -0.2], [side * 0.175, 0.025, -0.13], 0.043 * thick);
    if (!wyvern) leg([side * 0.085, 0.36, 0.17], [side * 0.165, 0.22, 0.13], [side * 0.15, 0.1, 0.21], [side * (side === 1 ? 0.15 : 0.14), 0.025, side === 1 ? 0.27 : 0.21], 0.036 * thick);
  });
  wings(kit, [0.06, 0.48, 0.1], { kind: "bat", color: wing, second: color, span, lift: 44, sweep: 24 });
  kit.at([top[0], top[1] + 0.02, top[2] + 0.02], [14, side(age), 0], () => headOf(kit, { color, under, tusk, crest, age, eye, wing, breath }), skull);
}

const side = (age: number) => (age % 2 ? 12 : -12);

function headOf(kit: Kit, { color, under, tusk, crest, age, eye, wing, breath }: { color: string; under: string; tusk: string; crest: Crest; age: number; eye: string; wing: string; breath: string | undefined }) {
  kit.loft("scales", color, [[0, 0, -0.06, 0.05], [0, 0.014, 0, 0.062, 1.12], [0, 0.012, 0.08, 0.043, 1.2], [0, 0.004, 0.16, 0.034, 1.25], [0, 0.002, 0.2, 0.024, 1.3]], { sides: 11, steps: 18, under: mix(color, under, 0.4) });
  kit.at([0, -0.03, 0], [16, 0, 0], () => {
    kit.loft("scales", mix(color, under, 0.35), [[0, 0, -0.03, 0.036, 1.2], [0, -0.012, 0.07, 0.025, 1.6], [0, -0.008, 0.165, 0.016, 1.7]], { sides: 9 });
    teeth(kit, [0.036, 0.002, 0.16], 0.024, 5, 0.12, true);
    kit.ball("plain", breath ?? "#8c2f2c", [0.02, 0.008, 0.075], [0, 0.012, 0.07], { sides: 8 });
  });
  if (breath) kit.ball("fire", breath, [0.024, 0.014, 0.03], [0, -0.028, 0.05], { sides: 8 });
  teeth(kit, [0.041, -0.018, 0.19], 0.026, 6, 0.13);
  eyes(kit, [0.054, 0.034, 0.05], 0.012, eye, true);
  both((way) => {
    kit.box("scales", shade(color, 0.8), [0.024, 0.014, 0.06], [way * 0.046, 0.052, 0.044], { turn: [10, way * 12, way * -12], bevel: 0.004 });
    kit.ball("plain", "#1c1310", [0.008, 0.007, 0.01], [way * 0.018, 0.024, 0.208], { sides: 6 });
    // Its beard and its cheeks have spikes.
    for (let index = 0; index < 2 + age; index++) horn(kit, [[way * 0.052, -0.012 - index * 0.007, 0.005 - index * 0.013], [way * (0.078 + index * 0.004), -0.02 - index * 0.008, -0.045 - index * 0.02]], 0.011, tusk);
  });
  const long = 0.65 + age * 0.16;
  const pair = (points: readonly Spot[], size: number) => both((way) => horn(kit, points.map(([x, y, z]) => [x * way, y, z] as const), size, tusk));
  switch (crest) {
    case "swept":
      pair([[0.032, 0.05, -0.02], [0.05, 0.09 * long + 0.03, -0.1 * long], [0.055, 0.1 * long + 0.03, -0.22 * long]], 0.02);
      return pair([[0.048, 0.03, -0.035], [0.075, 0.045, -0.1 * long], [0.085, 0.03, -0.16 * long]], 0.013);
    case "forward":
      pair([[0.035, 0.05, -0.03], [0.09, 0.1 * long, -0.08], [0.105, 0.14 * long, 0.02], [0.08, 0.13 * long, 0.12 * long]], 0.021);
      return;
    case "nose":
      horn(kit, [[0, 0.03, 0.18], [0, 0.1 * long, 0.2], [0, 0.17 * long, 0.18]], 0.022, tusk);
      return both((way) => kit.slab("leaf", wing, [[0, -0.05], [0.1, -0.06], [0.13, 0], [0.1, 0.07], [0, 0.05]].map(([x = 0, y = 0]) => [x * way, y] as const), 0.006, [way * 0.05, 0.01, -0.03], { turn: [0, way * 38, 0], bevel: 0 }));
    case "frill":
    case "sail": {
      both((way) => kit.slab("leaf", wing, [[0, -0.05], [0.09, -0.075], [0.15, -0.01], [0.13, 0.075], [0, 0.055]].map(([x = 0, y = 0]) => [x * way, y] as const), 0.006, [way * 0.046, 0.01, -0.035], { turn: [0, way * 34, 0], bevel: 0 }));
      kit.slab("leaf", wing, [[-0.12, 0], [0.05, 0], [0.03, 0.06], [-0.05, 0.12], [-0.13, 0.08]], 0.006, [0, 0.05, -0.01], { turn: [0, -90, 0], bevel: 0 });
      return pair([[0.03, 0.05, -0.04], [0.045, 0.08, -0.12 * long], [0.04, 0.06, -0.2 * long]], 0.013);
    }
    case "ram":
      return pair([[0.04, 0.045, -0.02], [0.09, 0.08, -0.08], [0.115, 0.02, -0.12], [0.11, -0.05, -0.05], [0.12, -0.03, 0.03]], 0.024);
    case "crown":
      for (const [x, up, back] of [[0.02, 0.17, -0.05], [0.045, 0.13, -0.09], [0.06, 0.07, -0.12]] as const) pair([[x, 0.045, -0.03], [x * 1.4, 0.045 + up * long * 0.7, -0.03 + back * long], [x * 1.5, 0.045 + up * long, -0.03 + back * long * 1.8]], 0.014);
      return;
    case "whiskers":
      pair([[0.035, 0.05, -0.03], [0.055, 0.1, -0.1 * long], [0.05, 0.14, -0.2 * long]], 0.017);
      return both((way) => {
        for (const [x, down, z] of [[0.045, -0.13, 0.17], [0.03, -0.16, 0.12], [0.055, -0.09, 0.06]] as const) kit.loft("skin", tusk, taper([[way * x, -0.01, z], [way * (x + 0.045), down * 0.5, z + 0.03], [way * (x + 0.04), down, z - 0.01]], 0.008, 0.002), { sides: 5 });
      });
    case "ice":
      kit.slab("plain", tusk, [[-0.14, 0], [0.06, 0], [-0.02, 0.1], [-0.12, 0.12]], 0.012, [0, 0.045, -0.02], { turn: [0, -90, 0] });
      return pair([[0.04, 0.03, -0.04], [0.06, 0.03, -0.11], [0.06, 0.01, -0.17 * long]], 0.014);
    case "plate":
      kit.ball("scales", shade(color, 1.15), [0.07, 0.022, 0.09], [0, 0.07, -0.05], { sides: 11, turn: [22, 0, 0] });
      both((way) => kit.ball("scales", shade(color, 1.1), [0.02, 0.045, 0.055], [way * 0.075, 0.02, -0.045], { sides: 9, turn: [0, way * 24, 0] }));
      return pair([[0.045, 0.06, -0.08], [0.065, 0.09, -0.15 * long], [0.06, 0.09, -0.21 * long]], 0.013);
  }
}
