import { FLAMES, type Joint, type Kit, mix, PAINT, shade, type Spot } from "../../kit";
import { shard } from "../../parts";
import { beast } from "../beast";
import { both, claws, coil, eyes, horn, ridge, taper, teeth } from "../body";
import { beetle, bird, centipede, pincers, snake, spider, turtle, wasp } from "../critters";
import { type Dragon, dragon } from "../dragon";
import { cube, eyeball, fireBeing, flyingSword, fungus, maw, mimic, mound, ooze, rockBeing, rug, shrub, tentacle, treant, whirl, worm } from "../odd";
import { headOf, type Person, person } from "../person";
import { cat, EAGLE, horse, OWL, wolf } from "./beasts";
import { LAMIA } from "./people";
import { type Build, fitted, HAIR, quad, SKIN } from "./shapes";

/** What only exists in the stories. */

const DRAGONS: Record<string, Dragon> = {
  black: { color: "#2b2c30", under: "#5a5a4a", wing: "#3d3a46", horn: "#d9ceb0", crest: "forward", breath: "#a8ff3a", eye: "#b8ff4a" },
  blue: { color: "#2f62a8", under: "#c9b88a", wing: "#4a6fae", horn: "#d9ceb0", crest: "nose", breath: "#8fd0ff" },
  green: { color: "#3f7a40", under: "#b5b56a", wing: "#5f8a3f", horn: "#cfc79a", crest: "sail", breath: "#c8f05a" },
  red: { color: "#a82a20", under: "#d99a4a", wing: "#7a1f1c", horn: "#33261f", crest: "swept", breath: "#ff8a2a" },
  white: { color: "#dfe8ec", under: "#b9cfd9", wing: "#b5cfdc", horn: "#8fa8b5", crest: "ice", breath: "#c9f2ff", eye: "#8fe0ff" },
  brass: { color: "#c9963f", under: "#ecd394", wing: "#8fae6a", horn: "#e6d3a0", crest: "plate", breath: "#ffd05a" },
  bronze: { color: "#8a6a35", under: "#c9b070", wing: "#4f8a7a", horn: "#33302a", crest: "ram", breath: "#bfe6ff", eye: "#8fffd0" },
  copper: { color: "#b8683a", under: "#e2b083", wing: "#7a8a5a", horn: "#d9c39a", crest: "crown", breath: "#d6ff4a" },
  gold: { color: "#dba832", under: "#f7e3a0", wing: "#e8c25a", horn: "#f0e2b0", crest: "whiskers", breath: "#ffc83a" },
  silver: { color: "#b9c4cf", under: "#e9eff4", wing: "#93a5b8", horn: "#6a7682", crest: "frill", breath: "#d9f6ff", eye: "#8fd0ff" },
};
const AGES = { wyrmling: 0, young: 1, adult: 2, ancient: 3 } as const;

const dragons: Record<string, Build> = Object.fromEntries(
  Object.entries(DRAGONS).flatMap(([color, look]) =>
    Object.entries(AGES).map(([stage, age]) => [
      stage === "wyrmling" ? `${color}-dragon-wyrmling` : `${stage}-${color}-dragon`,
      fitted((kit) => dragon(kit, { ...look, age }), { wide: 1.06, high: 1.3 }),
    ]),
  ),
);

const hydra: Build = quad({
  color: "#4f7a5a", under: "#c9c98a", hide: "scales", face: "dragon", skull: 0.62, high: 0.4, long: 0.36, girth: 0.15, neck: [0.46, 60], nod: 26, legs: "claw", leg: 0.05, tail: ["thick", 0.5], ridge: [0.07, "#2f4f3a"],
  marks: { kind: "stripes", color: "#2f5240", much: 0.3 }, eye: "#ffd23a", burning: true, others: [{}, {}, {}, {}],
});

const chimera: Build = quad(
  cat("#b5834a", {
    girth: 0.12, front: 1.2, face: "cat", mane: ["lion", "#7a4a26"], tail: ["tuft", 0.42, -6], skull: 0.8, neck: [0.17, 34],
    others: [{ face: "goat", skin: "#d6cdbb", horns: "goat" }, { face: "dragon", skin: "#a82a20", hide: "scales", eye: "#ffcf3a", burning: true }],
    wings: { kind: "bat", color: "#7a1f1c", span: 0.5, lift: 46 },
  }),
);

/** The front of a bird and the back of an animal. */
const gryphon = (back: "lion" | "horse"): Build =>
  fitted((kit) => {
    const isLion = back === "lion";
    beast(kit, {
      ...(isLion ? cat("#c4904f", { tail: ["tuft", 0.42, 6] }) : horse("#a5835f", "#5a4230", {})),
      face: "eagle", skull: 1.05, neck: [isLion ? 0.16 : 0.2, 50], nod: 4, girth: 0.12, legs: isLion ? "claw" : "hoof", leg: 0.034, front: 1.16, mane: ["hackles", isLion ? "#7a5232" : "#5a4230"],
      head: { skin: isLion ? "#efe4cc" : "#e6d6b8" },
      wings: { kind: "feather", color: isLion ? "#8a5f38" : "#a5835f", second: "#4a3020", span: 0.62, lift: 40, sweep: 20 },
    });
  }, { wide: 1.04 });

const owlbear: Build = fitted((kit) => {
  const color = "#6d5238";
  person(kit, { skin: color, hide: "fur", face: "owl", ears: "none", bulk: 1.95, legs: "paws", wear: ["none", color], stance: "arms-out", claws: true, head: 1.5, marks: { kind: "spots", color: "#4a3626", much: 0.3 } });
  for (let index = 0; index < 38; index++) {
    const angle = index * 2.4;
    const y = 0.5 + (index / 38) * 0.32;
    kit.slab("cloth", index % 3 ? "#7d6146" : "#4a3626", [[-0.025, 0], [0.025, 0], [0, -0.1]], 0.006, [Math.sin(angle) * 0.225, y, Math.cos(angle) * 0.17], { turn: [-14, (angle * 180) / Math.PI, 0], bevel: 0 });
  }
});

const manticore: Build = quad(
  cat("#a56a3f", { face: "human", head: { skin: "#b5835a", hair: ["wild", "#6b2f1f"], beard: ["long", "#6b2f1f"], hide: "skin", ears: "elf" }, girth: 0.12, front: 1.18, skull: 0.85, neck: [0.14, 36], nod: 2, tail: ["sting", 0.5, 30], mane: ["hackles", "#6b2f1f"], wings: { kind: "bat", color: "#6b2f2a", span: 0.56, lift: 44 }, eye: "#ffd23a",
    more: (kit) => { for (let index = 0; index < 12; index++) kit.rod("plain", "#2b211e", [0.009, 0.001], 0.1, [kit.any(-0.03, 0.03) + 0.02, 0.33 + index * 0.012, -0.62 - index * 0.008], { sides: 4, turn: [kit.any(-60, 60), 0, kit.any(-60, 60)] }); } }),
);

const sphinx = (skin: string, coat: string, wing: string, hat: Person["hat"], look: Partial<Person> = {}): Build =>
  quad({ ...cat(coat), face: "human", head: { skin, hide: "skin", eye: "#fff0a0", burning: true, ...(hat ? { hat } : {}), ...look }, skull: 0.98, neck: [0.16, 60], nod: 0, girth: 0.12, front: 1.14, tail: ["tuft", 0.42, 20], wings: { kind: "feather", color: wing, second: PAINT.gold, span: 0.58, lift: 42 }, more: (kit, { head: [, y, z] }) => kit.ring("metal", PAINT.gold, 0.1, 0.024, [0, y - 0.13, z - 0.05], { turn: [24, 0, 0], sides: 20 }) });

const nightmare: Build = quad(
  horse("#1d1a20", "#ff7a1f", { eye: "#ff5a1f", burning: true, more: (kit, { head: [, y, z], back }) => {
    for (let index = 0; index < 6; index++) kit.flame([0, back - 0.02 + index * 0.05, z - 0.27 + index * 0.034], 0.15);
    for (const [x, at] of [[0.075, -0.24], [-0.075, -0.2], [0.075, 0.2], [-0.075, 0.24]] as const) kit.flame([x, 0, at], 0.12);
    kit.flame([0, y + 0.08, z - 0.04], 0.13);
    kit.flame([0.01, back - 0.16, -0.38], 0.24);
  } }),
);

const hound = (color: string, colors: readonly [string, string, string]): Build =>
  quad(wolf(color, { eye: colors[1], burning: true, girth: 0.11, more: (kit, { head: [, y, z], back }) => { for (let index = 0; index < 4; index++) kit.flame([0, back - 0.02, 0.16 - index * 0.1], 0.1, colors); kit.flame([0, y - 0.05, z + 0.12], 0.08, colors); } }));

const deathDog: Build = quad(wolf("#2f2a2e", { others: [{ eye: "#ff4a3a" }], eye: "#ff4a3a", burning: true, neck: [0.17, 34], skull: 0.92 }));

const centaur: Build = quad(
  horse("#8a5a38", "#3a2820", { rider: { skin: SKIN.tan, hair: ["long", HAIR.black], beard: ["short", HAIR.black], wear: ["leather", "#6b4a33", "#4a3424"], right: "spear", left: "shield", held: "#5f7a42", stance: "ready", bulk: 1.15 } }),
  { high: 1.35 },
);
const lamia: Build = quad({ ...cat("#c9985a"), rider: LAMIA }, { high: 1.3 });

const drider: Build = fitted((kit) => spider(kit, { color: "#33262e", second: "#231a20", reach: 0.46, thick: 0.026, marks: { kind: "patches", color: "#7a2f5a", much: 0.25 }, rider: { legs: "none", skin: "#5a4f6b", hair: ["long", HAIR.white], ears: "elf", eye: "#ff4a6a", burning: true, wear: ["leather", "#3a2f4a", "#8a6a9a"], right: "sword", left: "bow", stance: "ready", tall: 0.95 } }), { high: 1.2 });

const gorgon: Build = quad({
  color: "#5f666d", hide: "metal", face: "bull", horns: "bull", skull: 0.92, high: 0.48, long: 0.42, girth: 0.15, front: 1.18, slope: 0.03, neck: [0.12, 10], legs: "hoof", leg: 0.042, tail: ["tuft", 0.3, -60], eye: "#8fff6a", burning: true,
  more: (kit, { head: [, y, z], long, girth: g }) => {
    for (let index = 0; index < 5; index++) kit.ring("metal", "#474d54", g * (1.02 + (index > 2 ? 0.1 : 0)), 0.014, [0, 0.34 + index * 0.006, -long * 0.45 + index * long * 0.24], { turn: [90, 0, 0], sides: 20 });
    both((side) => { for (let index = 0; index < 4; index++) kit.ball("glass", "#a8e89a", 0.03 + index * 0.011, [side * (0.03 + index * 0.018), y - 0.05 - index * 0.012, z + 0.15 + index * 0.045], { sides: 9 }); });
  },
});

const basilisk: Build = quad({ color: "#5f6b45", under: "#c9bb85", hide: "scales", face: "crocodile", skull: 0.95, high: 0.27, long: 0.48, girth: 0.12, neck: [0.09, 10], legs: "claw", sprawl: true, leg: 0.036, pairs: 4, tail: ["thick", 0.46], ridge: [0.09, "#8a7a45"], eye: "#9bff5a", burning: true, marks: { kind: "stripes", color: "#3d472c", much: 0.3 } });

const behir: Build = fitted((kit) => {
  const color = "#3f62a0";
  const line: Joint[] = [[-0.38, 0.03, 0.26, 0.012], [-0.4, 0.09, -0.1, 0.045], [-0.16, 0.13, -0.32, 0.075], [0.16, 0.14, -0.26, 0.09], [0.26, 0.16, 0, 0.09], [0.1, 0.2, 0.18, 0.09], [-0.02, 0.36, 0.2, 0.08], [0, 0.54, 0.24, 0.066]];
  kit.loft("scales", color, line, { sides: 13, steps: 56, under: "#d6cfa0", marks: { kind: "stripes", color: "#26406e", much: 0.3 } });
  for (let index = 1; index < 6; index++) for (const by of [0, 0.5]) {
    const [a, b] = [line[index] as Joint, line[index + 1] as Joint];
    const [x, y, z] = [a[0] + (b[0] - a[0]) * by, a[1] + (b[1] - a[1]) * by, a[2] + (b[2] - a[2]) * by];
    const across = Math.atan2(b[0] - a[0], b[2] - a[2]);
    both((side) => {
      const [dx, dz] = [Math.cos(across) * side, -Math.sin(across) * side];
      kit.loft("scales", color, [[x + dx * 0.05, y, z + dz * 0.05, 0.032], [x + dx * 0.14, y + 0.02, z + dz * 0.14, 0.022], [x + dx * 0.17, 0.02, z + dz * 0.17, 0.016]], { sides: 7 });
      claws(kit, [x + dx * 0.17, 0, z + dz * 0.17], 0.03);
    });
    ridge(kit, [[x, y + 0.085, z]], 0.08, "#8fb5e0");
  }
  kit.at([0, 0.58, 0.29], [10, 0, 0], () => headOf(kit, { skin: color, hide: "scales", face: "crocodile", eye: "#ffe04a", burning: true, ears: "none", horns: "devil", horn: "#e6dcc0" }), 1.25);
});

const bulette: Build = quad({ color: "#6d7078", under: "#a89a82", hide: "scales", face: "blank", skull: 0.8, high: 0.42, long: 0.4, girth: 0.17, front: 1.08, neck: [0.05, 0], legs: "claw", leg: 0.056, tail: ["stub", 0.12],
  more: (kit, { head: [, y, z], back, long }) => {
    kit.loft("scales", "#5a5d66", [[0, back - 0.05, -long * 0.5, 0.1, 1.5], [0, back - 0.06, 0, 0.15, 1.35], [0, back - 0.08, long * 0.5, 0.14, 1.25], [0, y + 0.03, z + 0.08, 0.1, 1.15], [0, y - 0.04, z + 0.24, 0.03, 1.4]], { sides: 13 });
    kit.slab("scales", "#494c55", [[-0.13, 0], [0.12, 0], [-0.02, 0.2], [-0.13, 0.17]], 0.03, [0, back + 0.05, -0.02], { turn: [0, -90, 0] });
    teeth(kit, [0.07, y - 0.03, z + 0.18], 0.045, 6, 0.14);
    kit.loft("scales", "#7d7468", [[0, y - 0.12, z - 0.04, 0.07, 1.2], [0, y - 0.13, z + 0.14, 0.03, 1.6]], { sides: 10 });
    eyes(kit, [0.095, y + 0.05, z + 0.08], 0.014, "#ffd23a", true);
  } });

const ankheg: Build = fitted((kit) => {
  centipede(kit, "#8a7a4a", "#5f5230", 9, 2.2);
  kit.at([0.09, 0.3, 0.52], [0, 24, 0], () => both((side) => horn(kit, [[side * 0.05, 0, 0], [side * 0.12, -0.01, 0.11], [side * 0.03, -0.03, 0.2]], 0.03, "#3a2f1d")));
}, { high: 0.9 });

const remorhaz: Build = fitted((kit) => {
  worm(kit, "#5f8fb5", { under: "#c9d6dc", hot: "#ff7a2a", legs: 1 });
  kit.at([0, 0.95, 0.27], [8, 0, 0], () => headOf(kit, { skin: "#4f7a9c", face: "ant", eye: "#ff8a2a", ears: "none" }), 1.7);
  both((side) => kit.slab("leaf", "#7fb0d0", [[0, -0.1], [0.14, -0.16], [0.2, 0], [0.14, 0.14], [0, 0.1]].map(([x = 0, y = 0]) => [x * side, y] as const), 0.008, [side * 0.1, 0.94, 0.1], { turn: [0, side * 30, 0], bevel: 0 }));
});

const rustMonster: Build = fitted((kit) => {
  beetle(kit, { color: "#a5623a", second: "#7a452a", feelers: 0.16 });
  kit.loft("scales", "#a5623a", taper([[0, 0.17, -0.27], [0, 0.2, -0.42], [0, 0.28, -0.5]], 0.05, 0.02), { sides: 8 });
  kit.slab("scales", "#7a452a", [[0, -0.05], [0.09, 0], [0, 0.05], [-0.09, 0]], 0.02, [0, 0.3, -0.52], { turn: [40, 0, 0] });
});

const stirge: Build = fitted((kit) => {
  wasp(kit, { color: "#8a4a3a", second: "#5a2f28", glass: "#d6a596", sting: false });
  horn(kit, [[0, 0.3, 0.22], [0, 0.22, 0.36], [0, 0.1, 0.44]], 0.022, "#c9a58a");
}, { over: 0.3 });

const cockatrice: Build = fitted((kit) => {
  bird(kit, { color: "#8a8f5a", second: "#5a5f38", crown: "#b5a55a", face: "raven", bill: "#d9a23a", wing: "bat", span: 0.46, tail: 0.02, skull: 1.05 });
  kit.loft("scales", "#6f7a4a", taper([[0, 0.24, -0.17], [0.04, 0.12, -0.36], [0.2, 0.05, -0.46], [0.34, 0.04, -0.34]], 0.06, 0.008), { sides: 9 });
  for (const [z, high] of [[0.2, 0.05], [0.235, 0.065], [0.265, 0.05]] as const) kit.ball("skin", "#c22f2a", [0.012, high, 0.024], [0, 0.55, z - 0.02], { sides: 8 });
  kit.ball("skin", "#c22f2a", [0.012, 0.04, 0.018], [0, 0.42, 0.28], { sides: 8 });
});

const tarrasque: Build = fitted((kit) => {
  const color = "#7a5a3a";
  kit.loft("scales", color, [[0.12, 0.04, -0.78, 0.015], [0.06, 0.1, -0.52, 0.07], [0, 0.3, -0.26, 0.15], [0, 0.42, -0.04, 0.2], [0, 0.56, 0.12, 0.19], [0, 0.7, 0.24, 0.13]], { sides: 16, steps: 36, under: "#cbb07a" });
  kit.loft("scales", "#5a4630", [[0, 0.42, -0.34, 0.1, 1.2], [0, 0.56, -0.14, 0.2, 1.15], [0, 0.72, 0.04, 0.17, 1.15]], { sides: 14 });
  for (let row = 0; row < 5; row++) for (const aside of [-0.85, -0.28, 0.28, 0.85]) kit.rod("plain", PAINT.bone, [0.035, 0.002], 0.15, [Math.sin(aside) * 0.21, 0.5 + row * 0.085 + Math.cos(aside) * 0.09, -0.33 + row * 0.085], { turn: [-38, 0, -aside * 48], sides: 6 });
  both((side) => {
    kit.loft("scales", color, [[side * 0.15, 0.36, -0.06, 0.13], [side * 0.22, 0.2, 0.03, 0.09], [side * 0.22, 0.05, 0, 0.08]], { sides: 11 });
    claws(kit, [side * 0.22, 0, 0.05], 0.12);
    kit.loft("scales", color, [[side * 0.17, 0.62, 0.14, 0.085], [side * 0.29, 0.48, 0.2, 0.062], [side * 0.27, 0.38, 0.34, 0.055]], { sides: 10 });
    claws(kit, [side * 0.27, 0.3, 0.36], 0.12);
  });
  kit.at([0, 0.82, 0.32], [6, 0, 0], () => headOf(kit, { skin: color, hide: "scales", face: "crocodile", eye: "#ff7a2a", burning: true, ears: "none", horns: "bull" }), 2);
}, { high: 1.35 });

const roc: Build = fitted((kit) => bird(kit, { ...EAGLE, color: "#7a4a2e", second: "#3f2619", crown: "#c98f4a", span: 0.72, talons: 0.09, flies: true }), { over: 0.3, wide: 1.06 });

const axeBeak: Build = fitted((kit) => bird(kit, { color: "#8a5f4a", second: "#4a3228", crown: "#c9a58a", face: "beak", bill: "#d9b05a", span: 0, neck: 0.3, legs: 0.34, tail: 0.2, skull: 1.15, talons: 0.08 }), { high: 1.15 });

const kraken: Build = fitted((kit) => {
  const color = "#5a3f6b";
  kit.loft("skin", color, [[0, 0.12, 0.05, 0.16, 1.1], [0, 0.34, 0.03, 0.17, 1.1], [0, 0.66, -0.05, 0.2], [0, 1, -0.16, 0.05, 1.6]], { sides: 17, steps: 26, marks: { kind: "spots", color: "#8a6a9a", much: 0.28, tight: 0.7 }, under: "#c9a5b8" });
  both((side) => { kit.slab("skin", shade(color, 0.85), [[0, 0], [0.2, 0.12], [0.16, 0.3], [0, 0.26]].map(([x = 0, y = 0]) => [x * side, y] as const), 0.03, [side * 0.09, 0.7, -0.09], { turn: [-14, 0, 0] }); eyeball(kit, [side * 0.15, 0.36, 0.14], 0.045, "#ffb52e", [0, side * 36, 0]); });
  maw(kit, [0, 0.19, 0.21], [14, 0, 0], 0.07, "#8a5a7a", 9);
  for (let index = 0; index < 10; index++) tentacle(kit, [0, 0.13, 0.03], (index / 10) * Math.PI * 2 + 0.3, index % 5 === 0 ? 0.62 : 0.52, 0.06, color, { lift: index % 2 ? 0.34 : 0.06, curl: index % 2 ? 1 : -1 });
});

const phaseSpider: Build = fitted((kit) => { spider(kit, { color: "#5a6fb5", second: "#3f4f8a", marks: { kind: "patches", color: "#b5d0ff", much: 0.3 }, eye: "#e8fbff", burning: true }); for (let index = 0; index < 3; index++) kit.ring("glass", "#a8c9ff", 0.3 + index * 0.07, 0.008, [0, 0.1 + index * 0.13, 0], { turn: [index * 9 - 9, 0, index * 12 - 12], sides: 32 }); }, { high: 0.9 });

// From beyond.
const aboleth: Build = fitted((kit) => {
  const color = "#4f7a72";
  kit.loft("skin", color, [[0.3, 0.12, -0.5, 0.014, 2], [0.18, 0.13, -0.3, 0.06], [0, 0.17, -0.05, 0.13], [0, 0.2, 0.18, 0.15, 1.15], [0, 0.18, 0.36, 0.09, 1.4]], { sides: 16, steps: 30, under: "#c98f9a", marks: { kind: "spots", color: "#33564f", much: 0.3 } });
  for (const [index, y] of [0.28, 0.325, 0.355].entries()) eyeball(kit, [0, y, 0.33 - index * 0.055], 0.028, "#c22f38", [-24 - index * 16, 0, 0]);
  both((side) => { for (const [z, angle] of [[0.18, 0.7], [0.02, 2]] as const) tentacle(kit, [side * 0.12, 0.17, z], side * angle, 0.46, 0.048, color, { lift: 0.2, curl: side }); });
  kit.loft("plain", "#5b2331", [[0, 0.12, 0.34, 0.05, 1.6], [0, 0.13, 0.43, 0.03, 1.7]], { sides: 10 });
  ridge(kit, [[0, 0.32, 0.12], [0, 0.31, 0.04], [0, 0.28, -0.05], [0, 0.24, -0.14]], 0.09, "#33564f", 1.4);
});

const chuul: Build = fitted((kit) => { pincers(kit, { color: "#7a6a5a", second: "#5a4c42", claw: 1.7, legs: 4 }); kit.loft("scales", "#7a6a5a", taper([[0, 0.15, -0.08], [0, 0.17, -0.28], [0, 0.08, -0.42]], 0.12, 0.05, 1.1), { sides: 11 }); for (let index = 0; index < 6; index++) kit.loft("skin", "#a5586a", taper([[(index - 2.5) * 0.026, 0.13, 0.15], [(index - 2.5) * 0.035, 0.07, 0.24], [(index - 2.5) * 0.04, 0.02, 0.22 + (index % 2) * 0.05]], 0.015, 0.004), { sides: 6 }); });

const cloaker: Build = fitted((kit) => {
  const color = "#3d3a4a";
  kit.drape("cloth", color, Array.from({ length: 12 }, (_, row) => Array.from({ length: 21 }, (_, at) => { const [part, x] = [row / 11, at / 10 - 1]; const wide = Math.sin(Math.min(1, part * 1.25 + 0.18) * Math.PI * 0.62); return [x * 0.5 * wide, 0.55 + Math.abs(x) ** 1.6 * 0.24 * wide - part * 0.12 + Math.sin(part * 5 + Math.abs(x) * 3) * 0.02, 0.32 - part * 0.6 - Math.abs(x) * 0.1] as const; })));
  kit.loft("skin", mix(color, "#b5a59a", 0.4), [[0, 0.52, 0.26, 0.05, 1.8], [0, 0.55, 0.05, 0.08, 1.5], [0, 0.48, -0.25, 0.03]], { sides: 13 });
  eyes(kit, [0.05, 0.575, 0.27], 0.017, "#ff4a3a", true);
  kit.ball("plain", "#3a1218", [0.07, 0.026, 0.02], [0, 0.515, 0.315], { sides: 11 });
  teeth(kit, [0.055, 0.535, 0.325], 0.032, 5, 0.01);
  kit.loft("skin", color, taper([[0, 0.48, -0.24], [0.08, 0.36, -0.44], [0.02, 0.22, -0.6], [0.12, 0.14, -0.7]], 0.032, 0.006), { sides: 7 });
}, { over: 0.2 });

const darkmantle: Build = fitted((kit) => { kit.turned("skin", "#4a4038", [[0, 0.72], [0.09, 0.68], [0.2, 0.52], [0.3, 0.32], [0.33, 0.2], [0.29, 0.22], [0.1, 0.4], [0, 0.42]], [0, 0, 0], { sides: 26 }); for (let index = 0; index < 8; index++) { const angle = (index / 8) * Math.PI * 2; kit.loft("skin", "#5a4c42", taper([[Math.sin(angle) * 0.29, 0.22, Math.cos(angle) * 0.29], [Math.sin(angle) * 0.34, 0.1, Math.cos(angle) * 0.34], [Math.sin(angle + 0.3) * 0.28, 0, Math.cos(angle + 0.3) * 0.28]], 0.035, 0.006), { sides: 7 }); } eyes(kit, [0.07, 0.5, 0.2], 0.02, "#ffb52e", true); }, { over: 0.25, high: 0.85 });

const mouther: Build = fitted((kit) => {
  const color = "#b5847a";
  ooze(kit, color, { high: 0.42, surface: "skin", deep: "#8a5a55" });
  for (let index = 0; index < 13; index++) {
    const angle = index * 2.4;
    const [far, y] = [0.33 - index * 0.016, 0.08 + index * 0.028];
    const [x, z] = [Math.sin(angle) * far, Math.cos(angle) * far];
    const turn: Spot = [-index * 5, (angle * 180) / Math.PI, 0];
    if (index % 2) eyeball(kit, [x, y + 0.05, z], kit.any(0.03, 0.05), kit.oneOf(["#4a7ab5", "#6f9a45", "#a5622e"]), turn);
    else maw(kit, [x, y + 0.04, z], turn, kit.any(0.04, 0.062), "#c9706a", 8);
  }
}, { high: 0.8 });

const grick: Build = fitted((kit) => {
  const color = "#6a6f66";
  const line = coil(1.2, 0.36, 0.16, (part) => 0.07 + part ** 3 * 0.12, 14);
  kit.loft("scales", color, [...line.map(([x, y, z], index) => [x, y, z, 0.03 + (index / line.length) * 0.055] as Joint), [0, 0.4, -0.02, 0.09], [0, 0.62, 0.05, 0.085], [0, 0.7, 0.16, 0.08]], { sides: 12, steps: 60, under: "#b5a992", marks: { kind: "stripes", color: "#474b45", much: 0.3 } });
  for (const [x, y] of [[0.07, 0.05], [-0.07, 0.05], [0.07, -0.06], [-0.07, -0.06]] as const) kit.loft("skin", "#a58a7a", taper([[x * 0.6, 0.7 + y * 0.6, 0.2], [x * 2, 0.7 + y * 2.2, 0.3], [x * 2.7, 0.7 + y * 1.4, 0.42], [x * 2.2, 0.7 + y * 0.5, 0.48]], 0.034, 0.006), { sides: 7 });
  horn(kit, [[0, 0.73, 0.2], [0, 0.735, 0.28], [0, 0.69, 0.33]], 0.035, "#3a332b");
  horn(kit, [[0, 0.67, 0.2], [0, 0.65, 0.26], [0, 0.665, 0.3]], 0.026, "#3a332b");
  eyes(kit, [0.06, 0.75, 0.2], 0.012, "#ffd23a", true);
}, { high: 1 });

const otyugh: Build = fitted((kit) => {
  const color = "#7a6a45";
  kit.rock("skin", color, [0.62, 0.52, 0.6], [0, 0.1, 0], { smooth: true, detail: 3, rough: 0.25 });
  for (const angle of [0.9, -0.9, Math.PI]) { const [sin, cos] = [Math.sin(angle), Math.cos(angle)]; kit.loft("skin", color, [[sin * 0.18, 0.24, cos * 0.18, 0.11], [sin * 0.27, 0.1, cos * 0.27, 0.085], [sin * 0.28, 0.03, cos * 0.28, 0.095]], { sides: 10 }); claws(kit, [sin * 0.28, 0, cos * 0.28 + 0.07], 0.05); }
  maw(kit, [0, 0.32, 0.27], [-8, 0, 0], 0.15, "#8a4a42", 12);
  both((side) => { tentacle(kit, [side * 0.24, 0.42, 0.02], side * 1, 0.42, 0.045, color, { lift: 0.42, curl: side }); kit.slab("skin", "#a5784a", [[-0.03, 0], [0.03, 0], [0.055, 0.1], [0, 0.18], [-0.055, 0.1]], 0.02, [side * 0.47, 0.42, 0.2], { turn: [20, 0, side * -20] }); });
  kit.loft("skin", color, taper([[0, 0.55, 0.02], [0.02, 0.76, 0.04], [0, 0.86, 0.14]], 0.045, 0.036), { sides: 8 });
  for (const [x, y] of [[0, 0.9], [0.05, 0.83], [-0.05, 0.83]] as const) eyeball(kit, [x, y, 0.17], 0.028, "#c9a52e");
}, { high: 1 });

const roper: Build = fitted((kit) => {
  const color = "#7d766a";
  kit.turned("stone", color, [[0.3, 0], [0.27, 0.12], [0.22, 0.4], [0.17, 0.72], [0.08, 0.98], [0, 1.08]], [0, 0, 0], { sides: 15 });
  for (let index = 0; index < 9; index++) kit.rock("stone", shade(color, 0.9), [0.2, 0.16, 0.2], [Math.sin(index * 0.7) * 0.25, 0, Math.cos(index * 0.7) * 0.25]);
  eyeball(kit, [0, 0.66, 0.17], 0.055, "#e0a52e", [-8, 0, 0]);
  maw(kit, [0, 0.38, 0.22], [-8, 0, 0], 0.1, "#6a5248", 11);
  for (let index = 0; index < 6; index++) tentacle(kit, [Math.sin(index + 0.6) * 0.1, 0.55, Math.cos(index + 0.6) * 0.1], index * 1.05 + 0.6, 0.5, 0.032, "#9a8f7d", { lift: index % 2 ? 0.45 : 0.18, curl: index % 2 ? 1 : -1 });
});

const nameDevourer: Build = fitted((kit) => {
  const color = "#33303f";
  person(kit, { skin: color, hide: "cloth", face: "blank", ears: "none", bulk: 1.3, arms: 3, legs: "ghost", wear: ["robe", "#3f3a52", "#c9b88a"], cloak: "#26222f", stance: "arms-out", claws: true, head: 1.5, horns: "crown", horn: "#d9ceb0" });
  kit.at([0, 0.92, 0.135], [-4, 0, 0], () => { kit.slab("cloth", PAINT.paper, [[-0.095, -0.12], [0.095, -0.12], [0.1, 0.12], [-0.09, 0.13]], 0.008, [0, 0, 0], { bevel: 0, vary: 0.02 }); });
  for (let index = 0; index < 26; index++) { const angle = index * 2.4; const far = kit.any(0.26, 0.46); kit.slab("cloth", index % 3 ? PAINT.paper : "#d6c496", [[-0.03, -0.04], [0.03, -0.04], [0.03, 0.04], [-0.03, 0.04]], 0.003, [Math.sin(angle) * far, 0.08 + index * 0.038, Math.cos(angle) * far], { turn: [kit.any(-60, 60), kit.any(0, 180), kit.any(-50, 50)], bevel: 0 }); }
  for (let index = 0; index < 8; index++) tentacle(kit, [0, 0.22, 0], index * 0.785 + 0.2, 0.46, 0.055, "#26222f", { lift: 0.05, curl: index % 2 ? 1 : -1, under: "#8a7a9a" });
}, { high: 1.3 });

const xorn: Build = fitted((kit) => {
  const color = "#8f7a58";
  kit.turned("stone", color, [[0.12, 0.1], [0.27, 0.2], [0.3, 0.42], [0.24, 0.66], [0.13, 0.76], [0, 0.74]], [0, 0, 0], { sides: 16 });
  maw(kit, [0, 0.76, 0], [-90, 0, 0], 0.12, "#6d5a3e", 12);
  for (const [index, angle] of [0, 2.094, 4.189].entries()) {
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    kit.loft("stone", shade(color, 0.92), [[sin * 0.16, 0.2, cos * 0.16, 0.1], [sin * 0.26, 0.05, cos * 0.26, 0.09]], { sides: 9 });
    claws(kit, [sin * 0.28, 0, cos * 0.28 + 0.05], 0.06, "#4a3f30");
    eyeball(kit, [sin * 0.275, 0.52, cos * 0.275], 0.045, "#d6922e", [0, (angle * 180) / Math.PI, 0]);
    const out = angle + 1.047;
    kit.loft("stone", color, [[Math.sin(out) * 0.24, 0.58, Math.cos(out) * 0.24, 0.07], [Math.sin(out) * 0.43, 0.6, Math.cos(out) * 0.43, 0.05], [Math.sin(out) * 0.46, 0.4 + index * 0.04, Math.cos(out) * 0.46, 0.05]], { sides: 9 });
    kit.at([Math.sin(out) * 0.46, 0.32 + index * 0.04, Math.cos(out) * 0.46], [0, (out * 180) / Math.PI, 0], () => claws(kit, [0, 0, 0], 0.08, "#4a3f30"));
  }
}, { high: 0.95 });

const wisps: Build = fitted((kit) => { kit.ball("fire", "#dff6ff", 0.09, [0, 0.5, 0], { sides: 14 }); kit.ball("glass", "#8fd6ff", 0.17, [0, 0.5, 0], { sides: 18 }); for (let index = 0; index < 5; index++) { const angle = index * 1.257; kit.loft("fire", index % 2 ? "#8fd6ff" : "#bfeaff", taper([[Math.sin(angle) * 0.07, 0.48, Math.cos(angle) * 0.07], [Math.sin(angle + 0.5) * 0.17, 0.33, Math.cos(angle + 0.5) * 0.17], [Math.sin(angle + 1.1) * 0.09, 0.16, Math.cos(angle + 1.1) * 0.09]], 0.032, 0.003), { sides: 7 }); } kit.light([0, 0.5, 0]); }, { wide: 0.5, high: 0.7, over: 0.3 });

const ember: Build = fitted((kit) => { kit.rock("stone", "#3a211b", [0.3, 0.27, 0.3], [0, 0.2, 0]); kit.ball("fire", "#ff7a1f", 0.135, [0, 0.35, 0.012], { sides: 9 }); kit.flame([0, 0.37, 0], 0.36); eyes(kit, [0.05, 0.37, 0.125], 0.022, "#3a120a"); for (let index = 0; index < 7; index++) kit.ball("fire", "#ffb02e", kit.any(0.01, 0.022), [Math.sin(index * 2.4) * 0.24, 0.15 + index * 0.09, Math.cos(index * 2.4) * 0.24], { sides: 6 }); }, { wide: 0.7, high: 0.8, over: 0.25 });

const ashWolf: Build = quad(wolf("#77726f", { under: "#a5a09a", eye: "#ff8a3a", burning: true, more: (kit, { long }) => { for (let index = 0; index < 26; index++) kit.rock("stone", index % 4 ? "#8f8a86" : "#4a4644", [0.035, 0.03, 0.035], [kit.any(-0.17, 0.17), kit.any(0.1, 0.55), -long * 0.4 - index * 0.012], { detail: 0 }); } }));

const coins: Build = fitted((kit) => {
  for (let index = 0; index < 210; index++) {
    const [angle, part] = [index * 2.4, Math.sqrt((index + 0.5) / 210)];
    const wave = 0.3 * Math.exp(-((part - 0.1) ** 2) * 6) + 0.1;
    kit.rod("metal", index % 5 ? PAINT.gold : PAINT.silver, 0.034, 0.009, [Math.sin(angle) * part * 0.44, kit.any(0, wave), Math.cos(angle) * part * 0.44], { turn: [kit.any(-60, 60), 0, kit.any(-60, 60)], sides: 11 });
  }
  for (let index = 0; index < 90; index++) { const part = index / 89; const angle = part * 11; kit.rod("metal", PAINT.gold, 0.032, 0.009, [Math.sin(angle) * (0.05 + (1 - part) * 0.13), 0.22 + part * 0.62, Math.cos(angle) * (0.05 + (1 - part) * 0.13) + part * part * 0.16], { turn: [kit.any(-80, 80), 0, kit.any(-80, 80)], sides: 11 }); }
  eyes(kit, [0.04, 0.8, 0.25], 0.024, "#ff4a3a", true);
}, { high: 0.95 });

const purpleWorm: Build = fitted((kit) => { worm(kit, "#6b3f7a", { under: "#c99ab0" }); maw(kit, [0, 0.93, 0.33], [0, 0, 0], 0.125, "#8a5a9a", 14); });

const trollLimb: Build = fitted((kit) => { kit.loft("skin", "#6f8a5c", [[0.04, 0.09, -0.4, 0.09], [0, 0.14, -0.12, 0.075], [0, 0.11, 0.1, 0.06]], { sides: 11, marks: { kind: "patches", color: "#4f6a48" } }); kit.ball("plain", "#7a2420", [0.088, 0.085, 0.02], [0.04, 0.09, -0.48], { sides: 11 }); kit.ball("plain", PAINT.bone, 0.03, [0.04, 0.09, -0.5], { sides: 7 }); for (let index = 0; index < 4; index++) { const x = (index - 1.5) * 0.06; kit.loft("skin", "#6f8a5c", [[x * 0.7, 0.12, 0.12, 0.032], [x * 1.3, 0.2, 0.26, 0.026], [x * 1.7, 0.05, 0.37, 0.018]], { sides: 7 }); horn(kit, [[x * 1.7, 0.05, 0.37], [x * 1.8, 0.03, 0.43], [x * 1.8, 0, 0.45]], 0.018, "#33291f"); } }, { high: 0.6 });

const dragonTurtle: Build = fitted((kit) => turtle(kit, { color: "#4f7a6a", shell: "#4a5a3f", spikes: true, skull: 1.5 }));
const wyvern: Build = fitted((kit) => { dragon(kit, { color: "#6b5a4a", under: "#c4ad88", wing: "#8a5a45", horn: "#33291f", crest: "swept", age: 1, wyvern: true }); horn(kit, [[-0.14, 0.05, 0.08], [-0.1, 0.13, 0.13], [-0.09, 0.12, 0.21]], 0.026, "#231a16"); }, { wide: 1.04 });
const pseudodragon: Build = fitted((kit) => dragon(kit, { color: "#b5503a", under: "#e8b58a", crest: "crown", age: 0 }), { wide: 1 });

const waterBeing: Build = fitted((kit) => { whirl(kit, "water", "#4f9ab8", "#bfe6f2", { eye: "#ffffff" }); for (let index = 0; index < 10; index++) kit.ball("water", "#bfe6f2", kit.any(0.015, 0.035), [Math.sin(index * 2.4) * 0.38, 0.1 + index * 0.09, Math.cos(index * 2.4) * 0.34], { sides: 7 }); });
const airBeing: Build = fitted((kit) => whirl(kit, "glass", "#dbe8ee", "#f4fafc", { eye: "#8fd6ff", wide: 0.36 }));

const naga = (color: string, marks: string, look: Partial<Person>, extra: object = {}): Build => fitted((kit) => snake(kit, { color, marks: { kind: "stripes", color: marks, much: 0.32, tight: 0.7 }, thick: 0.085, rise: 0.66, hood: true, face: "human", skull: 1.35, head: { hide: "skin", burning: true, ...look }, ...extra }));

const pegasus: Build = quad(horse("#f2efe8", "#ffffff", { under: "#d9d5cc", wings: { kind: "feather", color: "#ffffff", second: "#d6dbe6", span: 0.62, lift: 42, sweep: 20 } }), { wide: 1.04 });
const unicorn: Build = quad(horse("#f4f0ea", "#e6d6f0", { under: "#dcd3dc", horns: "unicorn", eye: "#4a6ab5", head: { beard: ["goatee", "#e6d6f0"] } }));
const warhorseBones: Build = quad(horse("#e0d3b2", "#3a332b", { hide: "plain", girth: 0.085, leg: 0.021, eye: "#7fd0ff", burning: true, armor: "#5a5248", more: (kit, { long }) => { for (let index = 0; index < 7; index++) kit.ring("plain", "#e6dabd", 0.115, 0.01, [0, 0.45, -long * 0.36 + index * long * 0.12], { turn: [80, 0, 0], sides: 18 }); } }));

export const MONSTERS: Record<string, Build> = {
  ...dragons,
  "dragon-turtle": dragonTurtle, wyvern, pseudodragon,
  aboleth, chuul, cloaker, darkmantle, "gibbering-mouther": mouther, grick, otyugh, roper, "name-devourer": nameDevourer,
  "air-elemental": airBeing,
  "water-elemental": waterBeing,
  "fire-elemental": fitted((kit) => fireBeing(kit)),
  "earth-elemental": fitted((kit) => rockBeing(kit, "#8a6f4f", { eye: "#ffd35a" })),
  "obsidian-guardian": fitted((kit) => rockBeing(kit, "#25222c", { surface: "metal", crack: "#ff4a1f", eye: "#ff5a2a" })),
  xorn,
  "wandering-ember": ember,
  "animated-flying-sword": fitted(flyingSword, { over: 0.25, high: 1.05, wide: 0.8 }),
  "animated-rug-of-smothering": fitted(rug, { high: 0.9 }),
  gorgon, ankheg, "axe-beak": axeBeak, basilisk, behir, bulette, chimera, cockatrice, "death-dog": deathDog, drider,
  "flying-snake": fitted((kit) => snake(kit, { color: "#4f9a6a", marks: { kind: "stripes", color: "#e0c23a", much: 0.28 }, thick: 0.045, rise: 0.4, skull: 0.85, wings: { kind: "feather", color: "#6fb58a", second: "#e0c23a", span: 0.5 } }), { over: 0.25, high: 0.9 }),
  griffon: gryphon("lion"), hippogriff: gryphon("horse"), hydra, kraken, manticore, mimic: fitted(mimic, { high: 1 }), owlbear, "phase-spider": phaseSpider,
  "purple-worm": purpleWorm, remorhaz, roc, "rust-monster": rustMonster, stirge, tarrasque,
  "winter-wolf": quad(wolf("#e6eef2", { under: "#c9dbe6", eye: "#6fd0ff", burning: true, girth: 0.115, front: 1.16, more: (kit, { back }) => { for (let index = 0; index < 5; index++) shard(kit, "#c9f0ff", 0.014, 0.1, [kit.any(-0.04, 0.04), back - 0.02, 0.18 - index * 0.08], [-34, 0, kit.any(-20, 20)]); } })),
  "ash-wolf": ashWolf,
  "awakened-shrub": fitted(shrub, { high: 0.95 }),
  "awakened-tree": fitted((kit) => treant(kit, { leaf: "#7ba04a", burning: false, eye: "#2a1a10" }), { high: 1.4 }),
  treant: fitted((kit) => treant(kit, { bark: "#5f4530" }), { high: 1.4 }),
  "root-colossus": fitted((kit) => treant(kit, { bark: "#4a3a2c", bare: true, hill: true, eye: "#8fff8a" }), { high: 1.4 }),
  "shambling-mound": fitted(mound),
  "shrieker-fungus": fitted((kit) => fungus(kit, "#a5627a", { mouth: true }), { high: 1 }),
  "violet-fungus": fitted((kit) => fungus(kit, "#7a4fa0", { arms: 4, spots: "#e6d6f5" }), { high: 1 }),
  "hell-hound": hound("#3a201c", FLAMES.fire),
  nightmare, lamia,
  "spirit-naga": naga("#3a3545", "#7a2f5a", { skin: "#9a8aa8", hair: ["long", "#1f1a24"], eye: "#ff4a6a", ears: "elf" }),
  "guardian-naga": naga("#4a8a5a", "#e0c23a", { skin: "#c9a56a", hat: ["nemes", "#3f7a8c"], eye: "#fff0a0" }),
  "black-pudding": fitted((kit) => ooze(kit, "#25222b", { deep: "#17151b", high: 0.36, surface: "skin" }), { high: 0.7 }),
  "gelatinous-cube": fitted(cube, { high: 1 }),
  "gray-ooze": fitted((kit) => ooze(kit, "#8f9298", { deep: "#6a6d73", high: 0.24, surface: "skin" }), { high: 0.6 }),
  "ochre-jelly": fitted((kit) => ooze(kit, "#d9a02e", { deep: "#a56f1c", high: 0.34 }), { high: 0.7 }),
  "blink-dog": quad(wolf("#c9944f", { under: "#f0dcb5", eye: "#8fd6ff", burning: true, more: (kit) => { for (let index = 0; index < 3; index++) kit.ring("glass", "#a8d6ff", 0.24 + index * 0.05, 0.009, [0, 0.12 + index * 0.16, 0], { turn: [0, 0, index * 14 - 14], sides: 30 }); } })),
  "centaur-trooper": centaur,
  worg: quad(wolf("#33302c", { face: "wolf", girth: 0.125, front: 1.24, skull: 1.08, eye: "#ff5a2a", burning: true })),
  "troll-limb": trollLimb,
  couatl: fitted((kit) => snake(kit, { color: "#2f8f8a", under: "#f0d68a", marks: { kind: "stripes", color: "#e0632e", much: 0.3, tight: 0.7 }, thick: 0.065, rise: 0.55, skull: 1.1, ridge: "#e0632e", wings: { kind: "feather", color: "#3fb09a", second: "#e0a03a", span: 0.62 } }), { over: 0.12, wide: 1.04 }),
  "giant-eagle": fitted((kit) => bird(kit, { ...EAGLE, color: "#8a5f35", second: "#5a3a22", span: 0.62, legs: 0.16 }), { wide: 1.04 }),
  "giant-owl": fitted((kit) => bird(kit, { ...OWL, color: "#c9b894", second: "#8a7452", span: 0.6 }), { wide: 1.04 }),
  "giant-elk": quad({ color: "#a58a62", under: "#f0e6d0", face: "deer", skull: 0.92, high: 0.56, long: 0.4, girth: 0.12, neck: [0.2, 60], nod: 14, legs: "hoof", leg: 0.028, tail: ["stub", 0.07], horns: "stag", horn: "#f0dfa0", mane: ["hackles", "#efe2c2"], eye: "#fff0a0", burning: true }),
  pegasus, unicorn,
  "sphinx-of-lore": sphinx("#c9945f", "#c9a05a", "#e6d6ac", ["nemes", "#2f5f8c"]),
  "sphinx-of-valor": sphinx("#a56a45", "#d6b06a", "#f0e2b8", ["crown", PAINT.gold], { beard: ["braided", "#4a2f22"], hair: ["long", "#4a2f22"] }),
  "sphinx-of-wonder": quad(cat("#d9b57a", { skull: 1.35, girth: 0.09, high: 0.34, long: 0.32, eye: "#8fd6ff", burning: true, tail: ["tuft", 0.36, 40], wings: { kind: "feather", color: "#8fb5d9", second: "#f0e2b8", span: 0.42, lift: 44 } })),
  "warhorse-skeleton": warhorseBones,
  "will-o-wisp": wisps,
  "coin-swarm": coins,
};
