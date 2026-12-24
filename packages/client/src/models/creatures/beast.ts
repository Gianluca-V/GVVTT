import { type Joint, type Kit, type Marks, mix, PAINT, shade, type Spot } from "../kit";
import type { Surface } from "../surfaces";
import { both, claws, horn, type HornKind, horns, ridge, taper, type WingLook, wings } from "./body";
import { type Face, headOf, type Person, person } from "./person";

export type Tail = "plain" | "bushy" | "tuft" | "horse" | "stub" | "bare" | "thick" | "flat" | "curl" | "club" | "sting";

export interface Beast {
  color: string;
  under?: string;
  marks?: Marks;
  hide?: Surface;
  /** From the shoulders to the hips. */
  long?: number;
  /** From the floor to the back. */
  high?: number;
  girth?: number;
  /** How much bigger the shoulders are than the hips, and how much higher they stand. */
  front?: number;
  slope?: number;
  neck?: readonly [long: number, degrees: number];
  face: Face;
  skull?: number;
  /** Degrees that the head looks down. */
  nod?: number;
  /** What else the head has. */
  head?: Partial<Person>;
  legs?: "paw" | "hoof" | "pad" | "claw" | "flipper";
  leg?: number;
  /** Lizards have their legs out to the sides. */
  sprawl?: boolean;
  tail?: readonly [Tail, long: number, degrees?: number];
  mane?: readonly ["horse" | "lion" | "hackles" | "wool", string];
  horns?: HornKind;
  horn?: string;
  humps?: number;
  ridge?: readonly [size: number, color: string];
  shell?: string;
  saddle?: string;
  armor?: string;
  wings?: Partial<WingLook> & Pick<WingLook, "kind">;
  /** More heads on both sides of the first one. */
  others?: readonly Partial<Person>[];
  /** The upper half of somebody in the place of its neck and its head, such as that of a centaur. */
  rider?: Person;
  /** Pairs of legs. */
  pairs?: number;
  eye?: string;
  burning?: boolean;
  /** Something else, knowing where the head and the back are. */
  more?(kit: Kit, spots: { head: Spot; back: number; long: number; girth: number }): void;
}

/** An animal on four legs, or on more. */
export function beast(kit: Kit, look: Beast): void {
  const {
    color, under = mix(color, "#f1e4cc", 0.4), marks, hide = "fur", long = 0.46, high = 0.42, girth: g = 0.115, front = 1.08,
    slope = 0, neck = [0.16, 38], face, skull = 1, nod = 8, legs = "paw", leg = 0.034, sprawl = false, tail, mane, pairs = 2,
  } = look;
  const coat = { marks, under };
  const y = high - g;
  const shoulder: Spot = [0, y + slope, long / 2];
  const hip: Spot = [0, y, -long / 2];
  kit.loft(hide, color, [
    [0, y - g * 0.05, -long / 2 - g * 0.35, g * 0.72],
    [0, y, -long / 2 + g * 0.3, g * 0.98, 0.95],
    [0, y - g * 0.1 + slope * 0.4, 0, g * 0.98, 0.98],
    [0, y - g * 0.04 + slope * 0.9, long / 2 - g * 0.35, g * front, 0.92],
    [0, y + slope, long / 2 + g * 0.35, g * front * 0.72, 0.9],
  ], { sides: 14, steps: 20, ...coat });

  for (let pair = 0; pair < pairs; pair++) {
    const part = pairs === 1 ? 0 : pair / (pairs - 1);
    const isFront = part > 0.5;
    const z = -long / 2 + part * long + (isFront ? -g * 0.15 : 0);
    both((side) => limb(kit, look, { x: side * g * 0.62, y: y + slope * part, z, g, leg, side, isFront, legs, hide, color, sprawl, phase: ((pair + (side + 1) / 2) % 2) * 2 - 1 }));
  }

  // The neck, the head and what grows on them.
  const [reach, degrees] = neck;
  const angle = (degrees * Math.PI) / 180;
  const size = skull * g * 8.2;
  const heads = look.rider ? [] : [{}, ...(look.others ?? [])];
  const { rider } = look;
  if (rider) kit.at([0, shoulder[1] - g * 0.35 - 0.47 * 0.72, shoulder[2] + g * 0.1], 0, () => person(kit, { legs: "none", tall: 0.72, ...rider }));
  let first: Spot = [0, 0, 0];
  for (const [index, other] of heads.entries()) {
    const way = index === 0 ? 0 : index % 2 ? 1 : -1;
    const spread = Math.ceil(index / 2) * g * (heads.length > 3 ? 1.75 : 1.15) * way;
    const back = Math.ceil(index / 2) * g * 0.5;
    const root: Spot = [spread * 0.45, shoulder[1] + g * 0.1, shoulder[2] - g * 0.05];
    const end: Spot = [spread, root[1] + Math.sin(angle) * reach, root[2] + g * 0.3 + Math.cos(angle) * reach - back];
    const middle: Spot = [(root[0] + end[0]) / 2, (root[1] + end[1]) / 2 - reach * 0.05, (root[2] + end[2]) / 2 + reach * 0.03];
    const tint = other.skin ?? color;
    kit.loft(hide, tint, [[...root, g * (heads.length > 3 ? 0.5 : 0.82) * front], [...middle, Math.max(g * (heads.length > 3 ? 0.36 : 0.5), size * 0.055)], [...end, size * 0.056]], { sides: 11, marks, under: mix(tint, under, 0.6) });
    const spot: Spot = [end[0], end[1] + size * 0.03, end[2] + size * 0.035];
    if (index === 0) first = spot;
    kit.at(spot, [nod, way * 14, 0], () =>
      headOf(kit, { skin: tint, hide, face, eye: look.eye, burning: look.burning, ears: "none", ...(look.horns ? { horns: look.horns } : {}), ...(look.horn ? { horn: look.horn } : {}), ...(marks ? { marks } : {}), ...look.head, ...other } as Person), size);
    if (mane) maneOf(kit, mane, root, middle, end, g, size, long, y + slope);
  }

  if (tail) tailOf(kit, tail, [0, y + g * 0.35, hip[2] - g * 0.8], g, look);
  const back = y + g * 0.95 + slope * 0.5;
  for (let index = 0; index < (look.humps ?? 0); index++) {
    const z = look.humps === 1 ? 0 : (index - 0.5) * long * 0.5;
    kit.ball(hide, shade(color, 0.92), [g * 0.55, g * 0.75, g * 0.72], [0, back + g * 0.02, z], { sides: 12 });
  }
  if (look.ridge) {
    const [high2, tint] = look.ridge;
    ridge(kit, Array.from({ length: 11 }, (_, index) => {
      const part = index / 10;
      return [0, y + g * 0.9 + slope * part - Math.abs(part - 0.5) * g * 0.16, -long / 2 - g * 0.3 + part * (long + g * 0.5)] as const;
    }), high2, tint);
  }
  if (look.shell) shellOf(kit, look.shell, y, g, long);
  if (look.saddle) {
    kit.loft("cloth", look.saddle, [[0, y + g * 0.05, -long * 0.22, g * 1.06, 0.97], [0, y + g * 0.02, long * 0.16, g * 1.1, 0.97]], { sides: 14 });
    kit.loft("plain", PAINT.leather, [[0, back + g * 0.18, -long * 0.17, g * 0.42, 1.2], [0, back + g * 0.06, 0, g * 0.36, 1.4], [0, back + g * 0.18, long * 0.12, g * 0.24, 1.2]], { sides: 9 });
    both((side) => {
      kit.box("plain", PAINT.leather, [0.012, g * 1.1, 0.02], [side * g * 1.12, y - g * 0.85, -long * 0.01]);
      kit.ring("metal", PAINT.iron, g * 0.17, 0.007, [side * g * 1.12, y - g * 0.98, -long * 0.01], { turn: [90, 90, 0], sides: 10 });
    });
  }
  if (look.armor) {
    kit.loft("metal", look.armor, [[0, y + slope, long * 0.2, g * front * 1.1, 0.94], [0, y + slope, long / 2 + g * 0.35, g * front * 0.86, 0.94]], { sides: 13 });
    kit.loft("metal", look.armor, [[0, y, -long / 2 - g * 0.3, g * 0.82], [0, y, -long * 0.25, g * 1.08, 0.96]], { sides: 13 });
    for (const [z, far] of [[long * 0.2, 1.1 * front], [-long * 0.25, 1.09]] as const) kit.ring("metal", PAINT.gold, g * far, g * 0.06, [0, y + (z > 0 ? slope : 0), z], { turn: [90, 0, 0], sides: 18 });
  }
  if (look.wings) wings(kit, [g * 0.45, y + g * 0.7 + slope, long * 0.2], { color: shade(color, 0.85), span: long * 1.05, lift: 32, sweep: 18, ...look.wings });
  look.more?.(kit, { head: first, back, long, girth: g });
}

function limb(kit: Kit, look: Beast, { x, y, z, g, leg, side, isFront, legs, hide, color, sprawl, phase }: { x: number; y: number; z: number; g: number; leg: number; side: 1 | -1; isFront: boolean; legs: NonNullable<Beast["legs"]>; hide: Surface; color: string; sprawl: boolean; phase: number }) {
  const { marks } = look;
  const tint = shade(color, 0.93);
  if (legs === "flipper") {
    const long = isFront ? 3.1 : 1.9;
    kit.loft(hide, tint, [[x, y, z, g * 0.3], [x + side * g * long * 0.55, y - g * 0.75, z - g * 0.35, g * 0.16, 2.4], [x + side * g * long, y - g * 0.85, z - g * 1.5, g * 0.05, 2]], { sides: 9 });
    return;
  }
  if (sprawl) {
    const out = x + side * (g * 0.85 + y * 0.35);
    const foot: Spot = [out + side * 0.015, 0.02, z + phase * 0.03 + (isFront ? 0.045 : -0.005)];
    kit.loft(hide, tint, [[x, y, z, leg * 1.45], [out, y * 0.95, z + (isFront ? -0.02 : 0.03), leg * 1.05], [...foot, leg * 0.75]], { sides: 8, marks });
    claws(kit, [foot[0], 0, foot[2] + 0.005], leg * 1.7);
    return;
  }
  const step = phase * y * 0.09;
  const thigh = isFront ? 1.65 : 2.2;
  const wide = x * 1.02;
  const foot: Spot = [wide, 0.02, z + step];
  // The knee of the front goes forwards, and the heel of the back goes backwards.
  const joints: Joint[] = isFront
    ? [[x, y + g * 0.05, z, leg * thigh], [wide, y * 0.56, z + step * 0.4 + 0.004, leg * 1.12], [wide, y * 0.24, z + step - leg * 0.25, leg * 0.8], [...foot, leg * 0.78]]
    : [[x, y + g * 0.05, z + leg * 0.3, leg * thigh], [wide, y * 0.62, z + leg * 0.8, leg * 1.35], [wide, y * 0.36, z + step - leg * 1.05, leg * 0.84], [wide, y * 0.13, z + step - leg * 0.35, leg * 0.72], [...foot, leg * 0.78]];
  kit.loft(hide, tint, joints, { sides: 9, marks });
  if (legs === "hoof") {
    kit.rod("plain", "#332a25", [leg * 1.15, leg * 0.82], leg * 1.3, [foot[0], 0, foot[2] + leg * 0.15], { sides: 9 });
    return;
  }
  if (legs === "pad") {
    kit.rod(hide, tint, [leg * 1.12, leg * 0.98], leg * 1.1, [foot[0], 0, foot[2]], { sides: 11 });
    for (const aside of [-0.6, 0, 0.6]) kit.ball("plain", PAINT.bone, leg * 0.26, [foot[0] + aside * leg, leg * 0.22, foot[2] + leg * 0.92], { sides: 6 });
    return;
  }
  kit.ball(hide, tint, [leg * 1.12, leg * 0.72, leg * 1.5], [foot[0], leg * 0.62, foot[2] + leg * 0.55], { sides: 9 });
  claws(kit, [foot[0], 0, foot[2] + leg * 1.4], leg * (legs === "claw" ? 1.5 : 0.75), legs === "claw" ? PAINT.bone : "#3a322c");
}

function tailOf(kit: Kit, [kind, reach, degrees = 0]: NonNullable<Beast["tail"]>, [x, y, z]: Spot, g: number, look: Beast) {
  const { color, hide = "fur", marks, under } = look;
  const angle = (degrees * Math.PI) / 180;
  const [back, up] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
  const line: Spot[] = [[x, y - g * 0.1, z + g * 0.5], [x + reach * 0.05, y + up * 0.35, z - back * 0.35], [x + reach * 0.11, y + up * 0.72 - Math.abs(back) * 0.05, z - back * 0.7], [x + reach * 0.05, Math.max(0.02, y + up), z - back]];
  const end = line[3] as Spot;
  const coat = { marks, ...(under ? { under } : {}) };
  switch (kind) {
    case "plain":
      return kit.loft(hide, color, taper(line, g * 0.27, g * 0.12), { sides: 8, marks });
    case "bare":
      return kit.loft("skin", "#c98f88", taper(line, g * 0.17, g * 0.03), { sides: 7 });
    case "bushy":
      return kit.loft(hide, color, taper(line, g * 0.22, g * 0.09, 2.5), { sides: 10, under: mix(color, "#efe4d0", 0.35), marks });
    case "tuft":
      kit.loft(hide, color, taper(line, g * 0.17, g * 0.08), { sides: 7, marks });
      return kit.ball("fur", shade(look.mane?.[1] ?? color, 0.55), [g * 0.2, g * 0.34, g * 0.2], end, { sides: 9 });
    case "horse": {
      const hair = look.mane?.[1] ?? shade(color, 0.4);
      return kit.loft("fur", hair, taper([[x, y, z + g * 0.5], [x, y + g * 0.15, z - reach * 0.25], [x + 0.01, y - reach * 0.45, z - reach * 0.42], [x, Math.max(0.03, y - reach), z - reach * 0.32]], g * 0.17, g * 0.08, 2.3), { sides: 9 });
    }
    case "stub":
      return kit.loft(hide, color, taper([[x, y, z + g * 0.5], [x, y + g * 0.15, z - reach]], g * 0.24, g * 0.1), { sides: 8, under: "#efe6d6" });
    case "curl":
      return kit.tube("skin", color, [[x, y - g * 0.2, z + g * 0.3], [x + g * 0.2, y, z - g * 0.05], [x, y + g * 0.2, z - g * 0.05], [x - g * 0.1, y, z - g * 0.2]], [g * 0.08, g * 0.04], { sides: 6 });
    default: {
      const low: Spot[] = [[x, y - g * 0.35, z + g * 0.8], [x + reach * 0.03, y * 0.75 + up * 0.35, z - back * 0.33], [x + reach * 0.14, y * 0.42 + up * 0.7, z - back * 0.68], [x + reach * 0.02, Math.max(g * 0.12, y * 0.25 + up), z - back]];
      kit.loft(hide, color, taper(low, g * 0.78, kind === "flat" ? g * 0.24 : g * 0.09), { sides: 11, steps: 18, ...coat });
      const tip = low[3] as Spot;
      if (kind === "club") kit.ball(hide, shade(color, 0.75), [g * 0.55, g * 0.36, g * 0.5], tip, { sides: 9 });
      if (kind === "sting") horn(kit, [tip, [tip[0], tip[1] + g * 0.4, tip[2] - g * 0.1], [tip[0], tip[1] + g * 0.75, tip[2] + g * 0.5]], g * 0.16, "#2b2320");
    }
  }
}

function maneOf(kit: Kit, [kind, color]: NonNullable<Beast["mane"]>, root: Spot, middle: Spot, end: Spot, g: number, size: number, long: number, y: number) {
  if (kind === "lion") {
    const at = (z: number, up: number, far: number) => {
      for (let index = 0; index < 15; index++) {
        const angle = (index / 15) * Math.PI * 2;
        kit.ball("fur", index % 2 ? color : shade(color, 0.82), [size * 0.036, size * 0.036, size * 0.05], [end[0] + Math.sin(angle) * far, end[1] + up + Math.cos(angle) * far, z], { sides: 7 });
      }
    };
    at(end[2] + size * 0.005, size * 0.025, size * 0.078);
    at(end[2] - size * 0.045, size * 0.015, size * 0.092);
    kit.loft("fur", color, [[...root, g * 0.98], [middle[0], middle[1] - g * 0.1, middle[2], size * 0.105], [end[0], end[1], end[2] - size * 0.02, size * 0.095]], { sides: 13 });
    return;
  }
  if (kind === "wool") {
    for (let index = 0; index < 46; index++) {
      const [part, turn] = [kit.any(), kit.any(-1.9, 1.9)];
      kit.ball("fur", color, g * kit.any(0.2, 0.32), [Math.sin(turn) * g * 0.95, y + Math.cos(turn) * g * 0.95, -long / 2 - g * 0.2 + part * (long + g * 0.5)], { sides: 6 });
    }
    return;
  }
  const spine: Spot[] = [[0, y + g * 0.9, root[2] - g * 1.2], [root[0], root[1] + g * 0.75, root[2] - g * 0.2], [middle[0], middle[1] + size * 0.075, middle[2] - size * 0.03], [end[0], end[1] + size * 0.1, end[2]]];
  if (kind === "hackles") {
    for (let index = 0; index < 13; index++) {
      const part = (index / 12) * 3;
      const [from, to] = [spine[Math.min(2, Math.floor(part))] as Spot, spine[Math.min(3, Math.floor(part) + 1)] as Spot];
      const by = part - Math.min(2, Math.floor(part));
      kit.rod("fur", color, [g * 0.14, 0.001], g * kit.any(0.42, 0.7), [from[0] + (to[0] - from[0]) * by, from[1] + (to[1] - from[1]) * by - g * 0.12, from[2] + (to[2] - from[2]) * by], { sides: 5, turn: [-42, 0, kit.any(-14, 14)] });
    }
    return;
  }
  kit.loft("fur", color, spine.map(([a, b, c], index) => [a + g * 0.1, b - g * 0.16, c - g * 0.05, g * (index === 0 ? 0.08 : 0.3), 0.55] as const), { sides: 8 });
  kit.loft("fur", color, spine.slice(1).map(([a, b, c], index) => [a + g * (0.36 - index * 0.06), b - g * 0.55, c - g * 0.1, g * 0.24, 0.45] as const), { sides: 8 });
  kit.ball("fur", color, [size * 0.022, size * 0.02, size * 0.05], [end[0], end[1] + size * 0.105, end[2] + size * 0.06], { sides: 7, turn: [28, 0, 0] });
}

function shellOf(kit: Kit, color: string, y: number, g: number, long: number) {
  kit.loft("scales", color, [[0, y + g * 0.2, -long / 2 - g * 0.3, g * 0.6, 1.35], [0, y + g * 0.32, -long * 0.2, g * 1.15, 1.3], [0, y + g * 0.32, long * 0.2, g * 1.15, 1.3], [0, y + g * 0.2, long / 2 + g * 0.15, g * 0.6, 1.4]], { sides: 16, under: mix(color, "#e4d6a6", 0.6) });
  for (let row = 0; row < 5; row++) {
    for (const aside of [-0.95, -0.36, 0.36, 0.95]) {
      const z = (row / 4 - 0.5) * long * 1.05;
      const up = Math.cos(aside) * g * 1.12;
      kit.rod("plain", mix(color, PAINT.bone, 0.45), [g * 0.19, 0.002], g * 0.34, [Math.sin(aside) * g * 1.45, y + g * 0.3 + up, z], { sides: 6, turn: [0, 0, -aside * 50] });
    }
  }
  both((side) => {
    for (let index = 0; index < 5; index++) kit.rod("plain", PAINT.bone, [g * 0.15, 0.002], g * 0.5, [side * g * 1.42, y + g * 0.15, (index / 4 - 0.5) * long], { sides: 6, turn: [0, 0, side * -95] });
  });
}

/** A lizard as big as a house that runs on two legs. */
export function strider(kit: Kit, { color, marks, face = "crocodile", skull = 1.5, under = mix(color, "#efe2b6", 0.55), arms = 1 }: { color: string; marks?: Marks; face?: Face; skull?: number; under?: string; arms?: number }): void {
  const coat = { marks, under };
  kit.loft("scales", color, [[0, 0.33, -0.75, 0.012], [0.05, 0.37, -0.5, 0.045], [0, 0.42, -0.24, 0.1], [0, 0.43, 0, 0.135], [0, 0.47, 0.17, 0.115], [0, 0.6, 0.27, 0.085], [0, 0.68, 0.33, 0.08]], { sides: 14, steps: 34, ...coat });
  both((side) => {
    kit.loft("scales", color, [[side * 0.1, 0.42, -0.03, 0.095], [side * 0.13, 0.25, 0.05, 0.062], [side * 0.13, 0.11, -0.055, 0.034], [side * 0.13, 0.03, 0.01, 0.036]], { sides: 9, marks });
    claws(kit, [side * 0.13, 0, 0.02], 0.085);
    kit.loft("scales", color, [[side * 0.09, 0.47, 0.18, 0.03 * arms], [side * 0.11, 0.4, 0.22, 0.021 * arms], [side * 0.1, 0.38, 0.27, 0.014 * arms]], { sides: 7 });
    claws(kit, [side * 0.1, 0.35, 0.27], 0.035 * arms, PAINT.bone, 2);
  });
  ridge(kit, Array.from({ length: 12 }, (_, index) => [0, 0.55 - Math.abs(index - 7) * 0.012, -0.32 + index * 0.045] as const), 0.045, shade(color, 0.6));
  kit.at([0, 0.7, 0.36], [6, 0, 0], () => headOf(kit, { skin: color, hide: "scales", face, eye: "#d9a62c", ears: "none" }), skull);
}
