import { type Joint, type Kit, type Marks, mix, PAINT, shade, type Spot } from "../kit";
import { both, claws, coil, eyes, horn, type HornKind, ridge, taper, teeth, type WingKind, wings } from "./body";
import { type Face, headOf, type Person, person } from "./person";

/** Animals without four legs: they fly, they swim, they crawl or they have too many of them. */

export interface Bird {
  color: string;
  second?: string;
  under?: string;
  face?: Face;
  head?: Partial<Person>;
  /** The color of the head, when it is another one. */
  crown?: string;
  marks?: Marks;
  /** From the shoulder to the tip of a wing: none when it runs. */
  span?: number;
  neck?: number;
  legs?: number;
  leg?: string;
  skull?: number;
  tail?: number;
  bill?: string;
  wing?: WingKind;
  talons?: number;
  /** In the air, with its legs back. */
  flies?: boolean;
}

export function bird(kit: Kit, look: Bird): void {
  const {
    color, second = shade(color, 0.6), under = mix(color, "#f3e9d6", 0.5), face = "eagle", crown = color, marks, span = 0.55, neck = 0.1,
    legs = 0.16, leg = "#d2a13c", skull = 1, tail = 0.3, bill, wing = "feather", talons = 0.06, flies = false,
  } = look;
  const y = flies ? 0.4 : legs + 0.1;
  const lean = flies ? 0.03 : 0.1;
  kit.loft("fur", color, [[0, y - lean * 0.6, -0.2, 0.045], [0, y - lean * 0.2, -0.08, 0.098], [0, y + lean * 0.3, 0.06, 0.112], [0, y + lean + neck * 0.4, 0.14, 0.075], [0, y + lean + neck, 0.19, 0.052]], { sides: 13, under, marks });
  // The feathers of the tail open like a fan.
  for (let index = 0; index < 7; index++) {
    const angle = (index - 3) * 9;
    kit.at([0, y - lean * 0.5, -0.19], [0, angle, 0], () =>
      kit.slab("cloth", index % 2 ? second : shade(second, 1.2), [[-0.024, 0], [0.024, 0], [0.034, tail * 0.85], [0, tail], [-0.034, tail * 0.85]], 0.007, [0, 0, 0], { turn: [-96, 0, 0], bevel: 0 }));
  }
  if (span) wings(kit, [0.075, y + lean * 0.5 + 0.045, 0.05], { kind: wing, color, second, span, lift: flies ? 14 : 34, sweep: flies ? 4 : 14 });
  else both((side) => kit.loft("fur", second, [[side * 0.1, y + 0.06, 0.08, 0.05, 0.6], [side * 0.125, y + 0.02, -0.06, 0.058, 0.5], [side * 0.08, y - 0.01, -0.2, 0.02, 0.6]], { sides: 8 }));
  both((side) => {
    const z = flies ? -0.08 : 0.01;
    const foot: Spot = flies ? [side * 0.055, y - 0.19, 0.03] : [side * 0.065, 0.015, 0.045];
    kit.loft("fur", color, [[side * 0.05, y - 0.03, z, 0.05], [side * 0.06, y - 0.1, z + 0.02, 0.028]], { sides: 8 });
    kit.tube("scales", leg, [[side * 0.06, y - 0.09, z + 0.02], [side * 0.065, (y + foot[1]) / 2 - 0.02, z - 0.02], foot], [0.016, 0.013], { sides: 6 });
    kit.at(foot, [flies ? 40 : 0, 0, 0], () => {
      claws(kit, [0, -0.012, 0], talons, shade(leg, 0.75));
      horn(kit, [[0, 0, 0], [0, 0, -talons * 0.6], [0, -0.012, -talons * 0.9]], talons * 0.16, shade(leg, 0.75));
    });
  });
  kit.at([0, y + lean + neck + 0.03, 0.215], [flies ? -4 : 4, 0, 0], () => headOf(kit, { skin: crown, face, ears: "none", eye: face === "eagle" ? "#2a1c0c" : "#1c1512", ...(bill ? { horn: bill } : {}), ...look.head }), skull);
}

export interface Snake {
  color: string;
  under?: string;
  marks?: Marks;
  thick?: number;
  hood?: boolean;
  wings?: { kind: WingKind; color: string; second?: string; span?: number };
  /** A face of its own on the neck, such as that of a naga. */
  face?: Face;
  head?: Partial<Person>;
  skull?: number;
  rise?: number;
  horns?: HornKind;
  ridge?: string;
}

export function snake(kit: Kit, { color, under = mix(color, "#efe3b8", 0.6), marks, thick = 0.07, hood, wings: pair, face = "snake", head, skull = 1, rise = 0.45, horns: kind, ridge: crest }: Snake): void {
  const ring = coil(1.6, 0.4, 0.2, (part) => thick * (0.45 + 0.55 * Math.min(1, part * 3)) + part ** 3 * thick * 1.1, 18);
  const body: Joint[] = ring.map(([x, y, z], index) => [x, y, z, thick * Math.min(1, 0.12 + (index / ring.length) * 1.9)] as const);
  const [x, y, z] = ring[ring.length - 1] as Spot;
  const neck: Joint[] = [[x * 0.35, y + rise * 0.18, z * 0.2 - 0.04, thick * 1.02], [0, y + rise * 0.58, -0.04, thick * 0.95], [0, y + rise * 0.9, 0.03, thick * 0.82], [0, y + rise, 0.1, thick * 0.72]];
  kit.loft("scales", color, [...body, ...neck], { sides: 11, steps: 74, under, marks });
  const top = y + rise;
  if (hood) kit.loft("scales", color, [[0, top - rise * 0.52, -0.045, thick * 0.6, 1.4], [0, top - rise * 0.24, -0.015, thick * 0.55, 4.2], [0, top - rise * 0.06, 0.035, thick * 0.5, 3.1], [0, top + 0.01, 0.08, thick * 0.5, 1.3]], { sides: 13, under });
  if (pair) wings(kit, [0.03, top - rise * 0.42, -0.06], { span: 0.5, lift: 38, sweep: 14, ...pair });
  if (crest) ridge(kit, neck.map(([, b, c]) => [0, b + thick * 0.3, c - thick * 0.75] as const), thick * 1.2, crest);
  kit.at([0, top + 0.02 * skull, 0.13], [6, 0, 0], () => headOf(kit, { skin: color, hide: "scales", face, eye: "#e0b52e", ears: "none", ...(kind ? { horns: kind } : {}), ...head }), skull);
}

export interface Crawler {
  color: string;
  second?: string;
  marks?: Marks;
  /** Where the legs come from, and how far they go. */
  legs?: number;
  reach?: number;
  thick?: number;
  hairy?: boolean;
  belly?: number;
  eye?: string;
  burning?: boolean;
  /** The body of another being where the head would be. */
  rider?: Person;
  glow?: string;
}

export function spider(kit: Kit, { color, second = shade(color, 0.6), marks, legs = 4, reach = 0.4, thick = 0.02, hairy = false, belly = 1, eye = "#120d0b", burning = false, rider, glow }: Crawler): void {
  const surface = hairy ? "fur" : "scales";
  const y = 0.17;
  kit.loft(surface, color, [[0, y + 0.05, -0.08, 0.055], [0, y + 0.09, -0.2, 0.14 * belly, 1.08], [0, y + 0.05, -0.36, 0.05]], { sides: 14, marks });
  kit.loft(surface, second, [[0, y + 0.02, -0.08, 0.055, 1.1], [0, y + 0.02, 0.04, 0.085, 1.15], [0, y, 0.13, 0.055, 1.2]], { sides: 12 });
  for (let pair = 0; pair < legs; pair++) {
    const angle = ((pair / (legs - 1)) * 118 + 32) * (Math.PI / 180);
    both((side) => {
      const [out, ahead] = [Math.sin(angle) * side, Math.cos(angle)];
      const lift = pair === 0 || pair === legs - 1 ? 1 : 0.86;
      const from: Spot = [out * 0.06, y + 0.02, 0.03 + ahead * 0.07];
      kit.tube(surface, second, [from, [out * reach * 0.42, y + 0.19 * lift, 0.02 + ahead * reach * 0.45], [out * reach * 0.62, y + 0.17 * lift, 0.02 + ahead * reach * 0.66], [out * reach * 0.88, y * 0.45, 0.02 + ahead * reach * 0.95], [out * reach, 0.008, 0.02 + ahead * reach * 1.1]], [thick, thick * 0.35], { sides: 7, steps: 14, marks });
    });
  }
  if (rider) return kit.at([0, y - 0.28, 0.06], 0, () => person(kit, rider), 0.92);
  both((side) => {
    kit.loft(surface, second, [[side * 0.028, y - 0.01, 0.15, 0.028], [side * 0.032, y - 0.05, 0.19, 0.024]], { sides: 8 });
    horn(kit, [[side * 0.032, y - 0.05, 0.195], [side * 0.03, y - 0.09, 0.21], [side * 0.012, y - 0.13, 0.195]], 0.014, "#2a1d18");
    kit.tube(surface, second, [[side * 0.05, y, 0.14], [side * 0.075, y + 0.02, 0.21], [side * 0.06, y - 0.06, 0.25]], [thick * 0.75, thick * 0.4], { sides: 6 });
  });
  for (const [x, up, z, size] of [[0.02, 0.05, 0.165, 0.016], [0.045, 0.055, 0.15, 0.012], [0.018, 0.078, 0.145, 0.01], [0.04, 0.08, 0.125, 0.009]] as const) eyes(kit, [x, y + up - 0.005, z], size, eye, burning);
  if (glow) kit.ball("fire", glow, [0.05, 0.05, 0.06], [0, y + 0.13, -0.31], { sides: 9 });
}

export interface Shelled {
  color: string;
  second?: string;
  /** The tail of a scorpion. */
  sting?: boolean;
  claw?: number;
  legs?: number;
  long?: number;
}

/** Crabs and scorpions. */
export function pincers(kit: Kit, { color, second = shade(color, 0.72), sting = false, claw = 1, legs = 4, long = 1 }: Shelled): void {
  const y = 0.12;
  if (sting) {
    kit.loft("scales", color, [[0, y, 0.2, 0.055, 1.4], [0, y + 0.02, 0.05, 0.085, 1.5], [0, y, -0.12, 0.05, 1.4]], { sides: 12 });
    for (let index = 0; index < 5; index++) kit.ring("scales", second, 0.088 - Math.abs(index - 2) * 0.012, 0.012, [0, y + 0.01, 0.13 - index * 0.06], { turn: [90, 0, 0], sides: 14 });
    const line: Spot[] = [[0, y, -0.12], [0, y + 0.02, -0.24], [0, y + 0.14, -0.33], [0, y + 0.29, -0.31], [0, y + 0.37, -0.2], [0, y + 0.36, -0.1]];
    for (const [index, [a, b, c]] of line.entries()) if (index) kit.ball("scales", index % 2 ? second : color, [0.047 - index * 0.003, 0.047 - index * 0.003, 0.05], [a, b, c], { sides: 9 });
    kit.loft("scales", color, taper(line, 0.04, 0.026), { sides: 8 });
    horn(kit, [[0, y + 0.36, -0.09], [0, y + 0.35, -0.02], [0, y + 0.27, 0.01]], 0.026, "#1f1613");
    eyes(kit, [0.02, y + 0.055, 0.22], 0.01);
  } else {
    kit.ball("scales", color, [0.21, 0.09, 0.16], [0, y + 0.03, 0], { sides: 16, under: mix(color, "#f0e2c0", 0.7) });
    for (let index = 0; index < 9; index++) kit.rod("scales", second, [0.014, 0.003], 0.025, [(index - 4) * 0.045, y + 0.05 + 0.05 * Math.cos((index - 4) * 0.35), 0.11 - Math.abs(index - 4) * 0.012], { turn: [60, 0, 0], sides: 5 });
    both((side) => {
      kit.tube("scales", second, [[side * 0.05, y + 0.06, 0.13], [side * 0.055, y + 0.14, 0.16]], [0.009, 0.008], { sides: 5 });
      kit.ball("plain", "#15100d", 0.016, [side * 0.055, y + 0.15, 0.162], { sides: 7 });
    });
  }
  for (let pair = 0; pair < legs; pair++) {
    const z = sting ? 0.11 - pair * 0.065 : 0.06 - pair * 0.06;
    both((side) => {
      const base = sting ? 0.08 : 0.17;
      const far = (sting ? 0.27 : 0.4) * long;
      kit.tube("scales", second, [[side * base, y, z], [side * (base + far) * 0.62, y + 0.11, z * 1.7 - 0.015], [side * far, y * 0.55, z * 2.3 - 0.03], [side * far * 1.06, 0.008, z * 2.6 - 0.035]], [0.022, 0.007], { sides: 6 });
    });
  }
  both((side) => {
    const [x, z] = sting ? [0.19, 0.4] : [0.27, 0.26];
    kit.tube("scales", color, [[side * (sting ? 0.06 : 0.16), y + 0.01, sting ? 0.18 : 0.09], [side * (x + 0.06), y + 0.05, z * 0.62], [side * x, y + 0.04, z]], [0.03, 0.028], { sides: 8 });
    const size = claw * (side === 1 ? 1.1 : 0.95);
    kit.at([side * x, y + 0.04, z], [0, side * -14, 0], () => {
      kit.ball("scales", color, [0.055, 0.042, 0.075], [0, 0, 0.03], { sides: 11 });
      for (const way of [1, -1]) kit.loft("scales", way === side ? color : second, taper([[way * 0.03, 0, 0.07], [way * 0.06, 0.004, 0.13], [way * 0.012, 0, 0.2]], 0.027, 0.005), { sides: 7 });
    }, size);
  });
}

export function centipede(kit: Kit, color: string, second = shade(color, 0.6), count = 15, big = 1): void {
  const line = Array.from({ length: count }, (_, index) => {
    const part = index / (count - 1);
    return [Math.sin(part * 7.4) * 0.17, 0.07 + (part > 0.8 ? (part - 0.8) * 1.1 * big : 0), -0.42 + part * 0.84] as const;
  });
  for (const [index, [x, y, z]] of line.entries()) {
    const next = line[Math.min(count - 1, index + 1)] as Spot;
    const before = line[Math.max(0, index - 1)] as Spot;
    const turn = (Math.atan2(next[0] - before[0], next[2] - before[2]) * 180) / Math.PI;
    kit.at([x, y, z], [0, turn, 0], () => {
      const size = 0.055 * (0.75 + 0.35 * Math.sin((index / count) * Math.PI));
      kit.ball("scales", index % 2 ? color : shade(color, 0.85), [size * 1.35, size * 0.8, 0.045], [0, 0, 0], { sides: 11 });
      both((side) => kit.tube("scales", second, [[side * size, 0, 0], [side * (size + 0.07), 0.03, 0.01], [side * (size + 0.12), 0.008 - y, -0.015]], [0.011, 0.003], { sides: 5 }));
    });
  }
  const [x, y, z] = line[count - 1] as Spot;
  kit.at([x, y + 0.01, z + 0.05], [8, 20, 0], () => headOf(kit, { skin: second, face: "ant", eye: "#e2b13a" }), 0.85);
  both((side) => kit.tube("scales", second, [[side * 0.02 + (line[0]?.[0] ?? 0), 0.07, -0.43], [side * 0.08, 0.1, -0.5]], [0.01, 0.002], { sides: 5 }));
}

export function wasp(kit: Kit, { color = "#e3a92a", second = "#2a1f18", glass = "#e9f2f2", sting = true }: { color?: string; second?: string; glass?: string; sting?: boolean } = {}): void {
  kit.ball("fur", second, [0.075, 0.075, 0.09], [0, 0.32, 0.05], { sides: 12 });
  for (let index = 0; index < 6; index++) {
    const part = index / 5;
    const size = 0.035 + Math.sin(part * 2.7 + 0.3) * 0.055;
    kit.ball("scales", index % 2 ? second : color, [size, size, 0.05], [0, 0.31 - part * part * 0.13, -0.08 - part * 0.24], { sides: 12 });
  }
  if (sting) horn(kit, [[0, 0.18, -0.34], [0, 0.13, -0.38], [0, 0.07, -0.37]], 0.016, "#1a1310");
  wings(kit, [0.03, 0.385, 0.04], { kind: "insect", color: glass, span: 0.42, lift: 24, sweep: 14 });
  for (let pair = 0; pair < 3; pair++) both((side) => kit.tube("scales", second, [[side * 0.05, 0.28, 0.1 - pair * 0.05], [side * 0.15, 0.25, 0.12 - pair * 0.08], [side * 0.15, 0.12, 0.1 - pair * 0.1], [side * 0.18, 0.05, 0.08 - pair * 0.11]], [0.012, 0.004], { sides: 5 }));
  kit.at([0, 0.32, 0.16], [12, 0, 0], () => headOf(kit, { skin: color, face: "ant", eye: "#15100d" }), 0.85);
}

export function beetle(kit: Kit, { color, second = shade(color, 0.55), glow, horn: tusk, feelers = 0 }: { color: string; second?: string; glow?: string; horn?: boolean; feelers?: number }): void {
  const y = 0.15;
  kit.ball("scales", second, [0.17, 0.08, 0.26], [0, y, -0.03], { sides: 14 });
  both((side) => kit.ball("scales", color, [0.115, 0.115, 0.24], [side * 0.07, y + 0.035, -0.06], { sides: 14 }));
  kit.ball("scales", color, [0.14, 0.09, 0.09], [0, y + 0.02, 0.18], { sides: 13 });
  for (let pair = 0; pair < 3; pair++) both((side) => kit.tube("scales", second, [[side * 0.12, y - 0.02, 0.14 - pair * 0.15], [side * 0.28, y + 0.06, 0.19 - pair * 0.18], [side * 0.34, 0.008, 0.21 - pair * 0.22]], [0.022, 0.007], { sides: 6 }));
  kit.at([0, y + 0.01, 0.29], [10, 0, 0], () => headOf(kit, { skin: second, face: "ant", eye: "#0f0b09" }), 1);
  if (tusk) horn(kit, [[0, y + 0.06, 0.3], [0, y + 0.16, 0.41], [0, y + 0.3, 0.4]], 0.03, second);
  if (feelers) both((side) => kit.tube("fur", color, [[side * 0.03, y + 0.06, 0.32], [side * 0.12, y + 0.24, 0.42], [side * 0.2, y + 0.14, 0.4 + feelers]], [0.018, 0.008], { sides: 6 }));
  if (glow) {
    both((side) => kit.ball("fire", glow, 0.035, [side * 0.07, y + 0.07, 0.25], { sides: 9 }));
    kit.ball("fire", glow, [0.05, 0.03, 0.05], [0, y - 0.01, -0.29], { sides: 9 });
    kit.light([0, y + 0.1, 0.25]);
  }
}

export interface Fish {
  color: string;
  under?: string;
  marks?: Marks;
  shape?: "shark" | "whale" | "piranha";
  back?: string;
  patch?: string;
}

export function fish(kit: Kit, { color, under = "#e8ecec", marks, shape = "shark", patch }: Fish): void {
  const y = 0.26;
  const fin = shade(color, 0.82);
  const fat = shape === "whale" ? 1.3 : shape === "piranha" ? 1.55 : 1;
  const wide = shape === "piranha" ? 0.55 : 1;
  kit.loft(shape === "piranha" ? "scales" : "skin", color, [[0, y, -0.4, 0.022, wide], [0, y, -0.22, 0.062 * fat, wide], [0, y, 0.02, 0.108 * fat, wide], [0, y + 0.004, 0.24, 0.092 * fat, wide], [0, y + 0.012, 0.4, shape === "shark" ? 0.036 : 0.06, wide]], { sides: 16, steps: 24, under, marks });
  const flat = (outline: readonly (readonly [number, number])[], spot: Spot, turn: Spot) => kit.slab("skin", fin, outline, 0.014, spot, { turn, bevel: 0.004 });
  flat([[-0.09, 0], [0.07, 0], [-0.05, 0.16], [-0.11, 0.17]], [0, y + 0.08 * fat, 0.03], [0, -90, 0]);
  if (shape === "whale") both((side) => flat([[0, 0], [0.06, 0.05], [0.18, -0.06], [0.05, -0.05]].map(([a = 0, b = 0]) => [a * side, b] as const), [0, y, -0.38], [-90, 0, 0]));
  else flat([[0.04, 0], [-0.13, 0.19], [-0.17, 0.18], [-0.07, 0], [-0.13, -0.12], [-0.1, -0.13]], [0, y, -0.39], [0, -90, 0]);
  both((side) => {
    flat([[0, 0.05], [0.24, -0.08], [0.22, -0.12], [0, -0.05]].map(([a = 0, b = 0]) => [a * side, b] as const), [side * 0.07 * fat * wide, y - 0.04, 0.15], [-78, 0, side * -18]);
    kit.ball("plain", shape === "piranha" ? "#d6402e" : "#0f0c0b", shape === "piranha" ? 0.026 : 0.012, [side * 0.062 * fat * wide * 1.05, y + 0.035, 0.32], { sides: 7 });
    if (patch) kit.ball("skin", patch, [0.014, 0.026, 0.05], [side * 0.098, y + 0.062, 0.27], { sides: 9, turn: [12, side * 14, 0] });
    if (shape === "shark") for (const back of [0, 1, 2, 3]) kit.box("plain", shade(color, 0.5), [0.004, 0.05, 0.006], [side * 0.098, y - 0.025, 0.2 - back * 0.022], { turn: [16, 0, 0], bevel: 0 });
  });
  kit.loft("plain", "#5b2320", [[0, y - 0.045 * fat, 0.27, 0.03, 1.6 * wide], [0, y - 0.02, 0.4, 0.02, 1.5 * wide]], { sides: 9 });
  teeth(kit, [0.036 * wide * fat, y - 0.02 * fat, 0.4], shape === "piranha" ? 0.034 : 0.02, 6, 0.1);
  teeth(kit, [0.034 * wide * fat, y - 0.055 * fat, 0.39], shape === "piranha" ? 0.034 : 0.018, 6, 0.1, true);
}

export function octopus(kit: Kit, { color, spots = shade(color, 1.35), arms = 8, eye = "#e8c85a", burning = false, high = 1 }: { color: string; spots?: string; arms?: number; eye?: string; burning?: boolean; high?: number }): void {
  kit.loft("skin", color, [[0, 0.1, 0.03, 0.1, 1.15], [0, 0.2, 0.02, 0.11, 1.1], [0, 0.33 * high, -0.05, 0.15, 1], [0, 0.44 * high, -0.12, 0.09]], { sides: 15, marks: { kind: "spots", color: spots, tight: 0.8, much: 0.3 } });
  both((side) => {
    kit.ball("skin", shade(color, 1.1), [0.036, 0.034, 0.034], [side * 0.075, 0.2, 0.105], { sides: 9 });
    kit.ball(burning ? "fire" : "plain", eye, 0.024, [side * 0.08, 0.205, 0.123], { sides: 9 });
    kit.box("plain", "#15100d", [0.028, 0.008, 0.006], [side * 0.083, 0.201, 0.146], { bevel: 0 });
  });
  for (let index = 0; index < arms; index++) {
    const angle = ((index + 0.5) / arms) * Math.PI * 2;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const curl = index % 2 ? 1 : -1;
    const at = (far: number, aside: number, up: number): Spot => [sin * far + cos * aside * curl, up, cos * far - sin * aside * curl];
    const up = index % 3 === 0 ? 0.16 : 0.03;
    kit.loft("skin", color, taper([at(0.05, 0, 0.11), at(0.17, 0.02, 0.08), at(0.3, 0.09, 0.035), at(0.42, 0.04, up * 0.6 + 0.01), at(0.44, -0.07, up)], 0.052, 0.009), { sides: 8, steps: 18, under: mix(color, "#f1d9cf", 0.7) });
  }
}

export function toad(kit: Kit, { color, under = mix(color, "#efe6bd", 0.7), marks = { kind: "spots", color: shade(color, 0.6), tight: 1.1, much: 0.32 }, warts = 0 }: { color: string; under?: string; marks?: Marks; warts?: number }): void {
  kit.loft("skin", color, [[0, 0.1, -0.22, 0.05], [0, 0.17, -0.12, 0.13, 1.2], [0, 0.21, 0.05, 0.14, 1.3], [0, 0.2, 0.19, 0.075, 1.6]], { sides: 15, under, marks });
  both((side) => {
    kit.ball("skin", color, [0.05, 0.05, 0.05], [side * 0.115, 0.33, 0.11], { sides: 10 });
    kit.ball("plain", "#e6b93a", 0.036, [side * 0.128, 0.335, 0.124], { sides: 9 });
    kit.box("plain", "#15100d", [0.032, 0.01, 0.01], [side * 0.14, 0.332, 0.153], { bevel: 0, turn: [0, side * 24, 0] });
    kit.loft("skin", color, [[side * 0.13, 0.13, -0.13, 0.065], [side * 0.27, 0.14, 0.03, 0.05], [side * 0.22, 0.05, -0.16, 0.034], [side * 0.27, 0.02, 0.02, 0.028, 1.6]], { sides: 9, marks });
    kit.loft("skin", color, [[side * 0.13, 0.15, 0.12, 0.045], [side * 0.2, 0.09, 0.15, 0.032], [side * 0.17, 0.02, 0.23, 0.027, 1.5]], { sides: 8, marks });
    for (const [x, z] of [[0.27, 0.05], [0.17, 0.25]] as const) for (const toe of [-0.035, 0, 0.035]) kit.ball("skin", shade(color, 1.1), [0.011, 0.008, 0.034], [side * x + toe, 0.01, z + 0.03 - Math.abs(toe) * 0.3], { sides: 6 });
  });
  kit.tube("plain", shade(color, 0.45), [[-0.15, 0.2, 0.12], [-0.08, 0.185, 0.25], [0.08, 0.185, 0.25], [0.15, 0.2, 0.12]], 0.006, { sides: 4 });
  for (let index = 0; index < warts; index++) kit.ball("skin", shade(color, 1.25), kit.any(0.012, 0.022), [kit.any(-0.12, 0.12), 0.31 + kit.any(-0.02, 0.02), kit.any(-0.14, 0.08)], { sides: 6 });
}

export function turtle(kit: Kit, { color, shell, spikes = false, skull = 1.1 }: { color: string; shell: string; spikes?: boolean; skull?: number }): void {
  kit.ball("scales", shell, [0.29, 0.17, 0.34], [0, 0.17, 0], { sides: 20, under: mix(shell, "#e7dba8", 0.75) });
  kit.ring("scales", shade(shell, 0.75), 0.275, 0.03, [0, 0.15, 0], { sides: 26 });
  for (let row = 0; row < 5; row++) for (const aside of [-0.62, 0, 0.62]) {
    const along = (row / 4 - 0.5) * 1.75;
    const [x, y, z] = [Math.sin(aside) * Math.cos(along) * 0.27, 0.165 + Math.cos(aside) * Math.cos(along) * 0.155, Math.sin(along) * 0.33];
    if (spikes) kit.rod("plain", shade(shell, 1.35), [0.05, 0.004], 0.13, [x, y, z], { sides: 6, turn: [along * 30, 0, -aside * 55] });
    else kit.ball("scales", shade(shell, 1.2), [0.065, 0.022, 0.06], [x, y + 0.004, z], { sides: 6, turn: [along * 45, 0, -aside * 50] });
  }
  for (const [z, long] of [[0.2, 0.34], [-0.22, 0.19]] as const) both((side) => kit.loft("scales", color, [[side * 0.18, 0.1, z, 0.05], [side * (0.2 + long * 0.5), 0.09, z + 0.05, 0.036, 2.1], [side * (0.2 + long), 0.04, z - 0.1, 0.014, 2.4]], { sides: 10, marks: { kind: "spots", color: shade(color, 0.6), tight: 1.4 } }));
  kit.loft("scales", color, [[0, 0.14, 0.28, 0.06], [0, 0.19, 0.42, 0.05]], { sides: 10 });
  kit.at([0, 0.215, 0.47], [6, 0, 0], () => headOf(kit, { skin: color, hide: "scales", face: spikes ? "dragon" : "lizard", eye: "#d9a62c", ears: "none" }), skull);
  kit.loft("scales", color, taper([[0, 0.12, -0.28], [0.02, 0.07, -0.4], [0, 0.03, -0.5]], 0.045, 0.008), { sides: 8 });
}

export function bat(kit: Kit, { color, skin = shade(color, 0.75), span = 0.6 }: { color: string; skin?: string; span?: number }): void {
  kit.loft("fur", color, [[0, 0.24, -0.09, 0.03], [0, 0.29, -0.01, 0.068], [0, 0.35, 0.05, 0.06]], { sides: 11, under: mix(color, "#cbb39a", 0.5) });
  wings(kit, [0.04, 0.34, 0.03], { kind: "bat", color: skin, span, lift: 16, sweep: 2 });
  kit.at([0, 0.4, 0.09], 0, () => {
    kit.ball("fur", color, [0.052, 0.05, 0.05], [0, 0, 0], { sides: 11 });
    kit.ball("skin", mix(color, "#d59a92", 0.5), [0.024, 0.02, 0.022], [0, -0.014, 0.046], { sides: 8 });
    eyes(kit, [0.024, 0.012, 0.042], 0.0085);
    both((side) => kit.slab("skin", mix(color, "#d59a92", 0.35), [[-0.028, 0], [0.028, 0], [0.018, 0.06], [0, 0.09], [-0.02, 0.055]], 0.008, [side * 0.034, 0.03, -0.005], { turn: [-8, side * 20, side * -18], bevel: 0 }));
    teeth(kit, [0.012, -0.03, 0.055], 0.016, 1, 0);
  }, span > 0.5 ? 1 : 1.25);
  both((side) => claws(kit, [side * 0.026, 0.2, -0.08], 0.032, PAINT.bone, 2));
}

export function seahorse(kit: Kit, { color, fin = shade(color, 1.35) }: { color: string; fin?: string }): void {
  const line: Joint[] = [[0, 0.07, 0.1, 0.014], [0, 0.035, 0.03, 0.022], [0, 0.09, -0.06, 0.034], [0, 0.24, -0.06, 0.055], [0, 0.42, 0.01, 0.094], [0, 0.58, 0.0, 0.075], [0, 0.71, 0.03, 0.05]];
  kit.loft("scales", color, line, { sides: 12, steps: 34, under: mix(color, "#f3e6b8", 0.6) });
  for (let index = 0; index < 11; index++) kit.ring("scales", shade(color, 0.8), 0.045 + Math.sin((index / 10) * 2.6) * 0.05, 0.007, [0, 0.16 + index * 0.044, -0.055 + Math.sin(index * 0.35) * 0.055], { sides: 14 });
  kit.at([0, 0.76, 0.07], [10, 0, 0], () => headOf(kit, { skin: color, hide: "scales", face: "horse", ears: "none", eye: "#1c1512" }), 1.05);
  kit.slab("leaf", fin, [[-0.05, -0.12], [0.02, -0.12], [0.13, -0.04], [0.14, 0.06], [0.02, 0.12]], 0.007, [0, 0.42, -0.07], { turn: [0, 90, 0], bevel: 0 });
  ridge(kit, [[0, 0.86, 0.04], [0, 0.85, 0], [0, 0.8, -0.03], [0, 0.72, -0.04]], 0.07, fin);
}

/** Many small ones that move like a single creature. */
export function swarm(kit: Kit, count: number, size: number, build: (index: number) => void, { flies = false, wide = 0.42 } = {}): void {
  kit.detail = count > 11 ? 0.42 : 0.5;
  for (let index = 0; index < count; index++) {
    const angle = index * 2.39996;
    const far = Math.sqrt((index + 0.5) / count) * wide;
    const up = flies ? 0.15 + ((index * 7) % count) * (0.75 / count) : 0;
    kit.at([Math.sin(angle) * far, up, Math.cos(angle) * far], [0, kit.any(-50, 50), 0], () => build(index), size * kit.any(0.85, 1.15));
  }
  kit.detail = 1;
}
