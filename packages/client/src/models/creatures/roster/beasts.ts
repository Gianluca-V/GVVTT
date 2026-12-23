import { type Kit, PAINT, shade } from "../../kit";
import { type Beast, beast, strider } from "../beast";
import { both, horn, taper } from "../body";
import { bat, beetle, bird, type Bird, centipede, fish, octopus, pincers, seahorse, snake, spider, swarm, toad, turtle, wasp } from "../critters";
import { type Build, fitted, quad } from "./shapes";

/** Animals, small and giant, of today and of long ago. */

export const wolf = (color: string, look: Partial<Beast> = {}): Beast => ({ color, face: "wolf", skull: 1, high: 0.44, girth: 0.1, neck: [0.13, 34], tail: ["bushy", 0.3, -24], mane: ["hackles", shade(color, 0.7)], eye: "#e2a52e", ...look });
export const cat = (color: string, look: Partial<Beast> = {}): Beast => ({ color, face: "cat", skull: 0.95, high: 0.4, long: 0.48, girth: 0.095, neck: [0.1, 28], tail: ["plain", 0.42, 14], eye: "#e2c12e", ...look });
const bear = (color: string, look: Partial<Beast> = {}): Beast => ({ color, face: "bear", skull: 0.95, high: 0.48, long: 0.4, girth: 0.16, front: 1.06, slope: 0.02, neck: [0.12, 18], leg: 0.05, legs: "claw", tail: ["stub", 0.06], ...look });
export const horse = (color: string, hair: string, look: Partial<Beast> = {}): Beast => ({ color, face: "horse", skull: 1.02, high: 0.56, long: 0.44, girth: 0.115, neck: [0.24, 54], nod: 24, legs: "hoof", leg: 0.032, tail: ["horse", 0.34], mane: ["horse", hair], ...look });
const rodent = (color: string, look: Partial<Beast> = {}): Beast => ({ color, face: "rat", skull: 1.05, high: 0.24, long: 0.3, girth: 0.1, front: 0.86, neck: [0.07, 16], leg: 0.022, tail: ["bare", 0.42, -8], ...look });
const boar = (color: string, look: Partial<Beast> = {}): Beast => ({ color, face: "boar", skull: 0.95, high: 0.42, long: 0.4, girth: 0.14, front: 1.14, slope: 0.03, neck: [0.09, 2], legs: "hoof", leg: 0.032, tail: ["curl", 0.1], mane: ["hackles", shade(color, 0.5)], ...look });
const goat = (color: string, look: Partial<Beast> = {}): Beast => ({ color, face: "goat", skull: 0.95, high: 0.44, long: 0.36, girth: 0.11, neck: [0.15, 48], nod: 16, legs: "hoof", leg: 0.026, tail: ["stub", 0.08], horns: "goat", ...look });
const deer = (color: string, look: Partial<Beast> = {}): Beast => ({ color, under: "#efe2cb", face: "deer", skull: 0.95, high: 0.52, long: 0.38, girth: 0.09, neck: [0.2, 60], nod: 16, legs: "hoof", leg: 0.024, tail: ["stub", 0.07], ...look });
const lizard = (color: string, look: Partial<Beast> = {}): Beast => ({ color, hide: "scales", face: "lizard", skull: 1, high: 0.21, long: 0.4, girth: 0.085, neck: [0.09, 14], legs: "claw", sprawl: true, leg: 0.028, tail: ["thick", 0.5], eye: "#e0a52e", ...look });
const weasel = (color: string, look: Partial<Beast> = {}): Beast => ({ color, under: "#f0e6d2", face: "weasel", skull: 1.15, high: 0.23, long: 0.5, girth: 0.07, neck: [0.14, 48], leg: 0.02, tail: ["bushy", 0.22, 4], ...look });
const hyena = (color: string, look: Partial<Beast> = {}): Beast => wolf(color, { face: "hyena", slope: 0.05, marks: { kind: "spots", color: "#5f4326", much: 0.32, tight: 1.2 }, neck: [0.14, 36], mane: ["hackles", "#5f4326"], tail: ["tuft", 0.22, -30], ...look });
const badger: Beast = { color: "#6d6a66", under: "#33302e", face: "badger", skull: 1.05, high: 0.25, long: 0.36, girth: 0.12, neck: [0.07, 8], legs: "claw", leg: 0.032, tail: ["stub", 0.1] };
const crocodile: Beast = lizard("#5f6b3f", { face: "crocodile", skull: 1.15, girth: 0.1, long: 0.46, ridge: [0.045, "#414a2b"], tail: ["thick", 0.62] });

const flier = (look: Bird, over = 0.32): Build => fitted((kit) => bird(kit, { flies: true, span: 0.6, ...look }), { over, wide: 1.02 });
const walker = (look: Bird): Build => fitted((kit) => bird(kit, look), { high: 1.15 });
export const EAGLE: Bird = { color: "#5f4027", second: "#33231a", crown: "#efe6d2", face: "eagle", tail: 0.28 };
export const OWL: Bird = { color: "#9a7348", second: "#5f452d", under: "#e9d6b2", face: "owl", neck: 0.05, skull: 1.35, tail: 0.2, marks: { kind: "spots", color: "#5f452d", much: 0.3 } };
const HAWK: Bird = { color: "#8a5a38", second: "#4a3020", under: "#ead7b5", face: "eagle", skull: 0.95 };
const RAVEN: Bird = { color: "#23222a", second: "#17161c", under: "#2c2b34", face: "raven", leg: "#33302e" };
const VULTURE: Bird = { color: "#4a3b30", second: "#2b221c", crown: "#c98d7a", face: "vulture", neck: 0.13, head: { hide: "skin" } };

const shark = (look: Parameters<typeof fish>[1], over = 0.22): Build => fitted((kit) => fish(kit, look), { over });
const SERPENT_MARKS = { kind: "patches", color: "#4a3826", tight: 2.6, much: 0.42 } as const;

const ape = (color: string, big = 1): Build =>
  fitted((kit) => {
    beast(kit, {
      color, face: "ape", skull: 0.92 * big, high: 0.46, long: 0.26, girth: 0.15, front: 1.2, slope: 0.16, neck: [0.1, 34], nod: 0, legs: "pad", leg: 0.052,
      more: (_, { back }) => kit.ball("fur", shade(color, 1.5), [0.13, 0.05, 0.12], [0, back - 0.05, -0.1], { sides: 12, turn: [-26, 0, 0] }),
    });
  });

const elephant = (color: string, hide: "skin" | "fur", look: Partial<Beast> = {}): Build =>
  quad({ color, under: shade(color, 0.85), hide, face: "elephant", skull: 1.1, high: 0.62, long: 0.38, girth: 0.21, front: 1.02, neck: [0.1, 22], nod: 4, legs: "pad", leg: 0.066, tail: ["tuft", 0.26, -70], ...look });

const plesiosaur: Build = fitted((kit) => {
  const color = "#4f7a7a";
  beast(kit, { color, under: "#d6dcc0", hide: "skin", face: "crocodile", skull: 0.75, high: 0.3, long: 0.3, girth: 0.13, neck: [0.5, 52], nod: 30, legs: "flipper", tail: ["thick", 0.3], marks: { kind: "patches", color: "#33595c", much: 0.35 } });
});

const pteranodon: Build = fitted((kit) => {
  const color = "#8a6a52";
  bird(kit, { color, second: "#6b4a3a", under: "#dcc6a2", face: "raven", wing: "bat", span: 0.68, flies: true, skull: 1.25, tail: 0.1, bill: "#d2a05a", leg: "#8a6a52" });
  kit.at([0, 0.62, 0.17], [-32, 0, 0], () => horn(kit, [[0, 0, 0], [0, 0.03, -0.12], [0, 0.03, -0.27]], 0.032, "#b5502e"));
}, { over: 0.34, wide: 1.02 });

const triceratops: Build = quad({
  color: "#8a7a4f", under: "#d9c99a", hide: "scales", face: "blank", skull: 0.9, high: 0.42, long: 0.4, girth: 0.165, neck: [0.1, 4], nod: 6, legs: "pad", leg: 0.052, tail: ["thick", 0.34],
  marks: { kind: "stripes", color: "#5f5434", much: 0.3, tight: 0.6 },
  more: (kit, { head: [x, y, z] }) => {
    kit.at([x, y, z], [8, 0, 0], () => {
      kit.loft("scales", "#94845a", [[0, 0, -0.04, 0.1, 1.05], [0, -0.03, 0.12, 0.07], [0, -0.07, 0.23, 0.034, 0.8]], { sides: 11 });
      kit.slab("scales", "#a5784a", Array.from({ length: 13 }, (_, index) => { const angle = ((index / 12) * 220 - 110) * (Math.PI / 180); return [Math.sin(angle) * 0.23, Math.cos(angle) * 0.23] as const; }), 0.03, [0, 0.07, -0.07], { turn: [-34, 0, 0] });
      for (let index = 0; index < 11; index++) { const angle = ((index / 10) * 200 - 100) * (Math.PI / 180); kit.rod("plain", PAINT.bone, [0.02, 0.002], 0.05, [Math.sin(angle) * 0.225, 0.07 + Math.cos(angle) * 0.19, -0.07 - Math.cos(angle) * 0.13], { sides: 5, turn: [0, 0, (-angle * 180) / Math.PI] }); }
      both((side) => {
        horn(kit, [[side * 0.06, 0.06, 0.04], [side * 0.085, 0.13, 0.16], [side * 0.075, 0.16, 0.31]], 0.03);
        kit.ball("plain", "#1c1512", 0.014, [side * 0.09, 0.03, 0.06], { sides: 7 });
      });
      horn(kit, [[0, 0, 0.17], [0, 0.06, 0.2], [0, 0.1, 0.2]], 0.026);
      horn(kit, [[0, -0.05, 0.22], [0, -0.07, 0.27], [0, -0.12, 0.27]], 0.03, "#4b4238");
    });
  },
});

export const BEASTS: Record<string, Build> = {
  // Of long ago.
  allosaurus: fitted((kit) => strider(kit, { color: "#8a6a3a", marks: { kind: "stripes", color: "#4a3a24", much: 0.35, tight: 0.7 }, arms: 1.4, skull: 1.35 })),
  "tyrannosaurus-rex": fitted((kit) => strider(kit, { color: "#6b5a3a", marks: { kind: "patches", color: "#453a26", much: 0.4 }, arms: 0.8, skull: 1.75 })),
  ankylosaurus: quad({ color: "#7d7350", under: "#cdbf90", hide: "scales", face: "lizard", skull: 0.95, high: 0.33, long: 0.42, girth: 0.15, neck: [0.1, 0], legs: "pad", leg: 0.045, tail: ["club", 0.46], shell: "#6b5f42" }),
  archelon: fitted((kit) => turtle(kit, { color: "#5f7a68", shell: "#5b4a34" })),
  plesiosaurus: plesiosaur,
  pteranodon,
  triceratops,
  mammoth: elephant("#6b452c", "fur", { mane: ["hackles", "#4a2e1e"], humps: 1, more: (kit, { long, girth: g }) => { for (let index = 0; index < 34; index++) both((side) => kit.rod("fur", index % 2 ? "#5f3c26" : "#7a5034", [0.028, 0.002], kit.any(0.12, 0.2), [side * g * kit.any(0.82, 0.98), kit.any(0.32, 0.46), kit.any(-0.55, 0.5) * long], { turn: [180, 0, 0], sides: 5 })); } }),
  "saber-toothed-tiger": quad(cat("#c08a4a", { under: "#efe0c2", girth: 0.115, marks: { kind: "stripes", color: "#7d5430", much: 0.25 }, tail: ["stub", 0.12], front: 1.18, more: (kit, { head: [, y, z] }) => both((side) => horn(kit, [[side * 0.026, y - 0.04, z + 0.075], [side * 0.028, y - 0.1, z + 0.085], [side * 0.026, y - 0.155, z + 0.07]], 0.013)) })),
  // On the ground.
  ape: ape("#4a3a30"),
  baboon: quad({ color: "#9a8a66", face: "ape", skull: 1.05, high: 0.4, long: 0.28, girth: 0.1, slope: 0.05, neck: [0.09, 34], leg: 0.028, tail: ["tuft", 0.34, 30], mane: ["hackles", "#7a6c4e"] }),
  "giant-ape": ape("#33302f", 0.92),
  badger: quad(badger),
  "giant-badger": quad({ ...badger, girth: 0.135, mane: ["hackles", "#2c2a28"] }),
  "black-bear": quad(bear("#2f2a28", { under: "#4a3f38" })),
  "brown-bear": quad(bear("#6d4729", { slope: 0.04 })),
  "polar-bear": quad(bear("#ece6d6", { under: "#d6cdb8", neck: [0.17, 22], skull: 0.85 })),
  boar: quad(boar("#6d5340")),
  "giant-boar": quad(boar("#4f3d31", { girth: 0.16, humps: 0, mane: ["hackles", "#2a201a"], front: 1.24 })),
  camel: quad({ color: "#c79c66", face: "camel", skull: 0.9, high: 0.58, long: 0.4, girth: 0.12, neck: [0.28, 58], nod: 4, legs: "pad", leg: 0.028, tail: ["tuft", 0.2, -64], humps: 2 }),
  cat: quad(cat("#d9954a", { under: "#f3e4cc", skull: 1.3, marks: { kind: "stripes", color: "#a5602a", much: 0.32, tight: 1.2 }, tail: ["plain", 0.44, 62], girth: 0.09, high: 0.34, long: 0.34 })),
  lion: quad(cat("#cf9d58", { under: "#ead0a2", mane: ["lion", "#8a5326"], girth: 0.11, tail: ["tuft", 0.42, -8], front: 1.12 })),
  panther: quad(cat("#25232b", { under: "#33303a", eye: "#a8e84a" })),
  tiger: quad(cat("#e08a35", { under: "#f6ead6", girth: 0.11, marks: { kind: "stripes", color: "#2b1c16", much: 0.34 }, front: 1.12 })),
  deer: quad(deer("#a5713f", { horns: "antlers", marks: { kind: "spots", color: "#e6cfa6", much: 0.14, tight: 1.6 } })),
  elk: quad(deer("#8a5f3a", { horns: "stag", girth: 0.115, mane: ["hackles", "#4f3522"], high: 0.56 })),
  goat: quad(goat("#e4dccb", { under: "#cfc4ae", head: { beard: ["goatee", "#cfc4ae"] } })),
  "giant-goat": quad(goat("#8f8272", { horns: "ram", girth: 0.13, mane: ["wool", "#b5a892"] })),
  elephant: elephant("#8f8c8a", "skin"),
  hippopotamus: quad({ color: "#7d6d72", under: "#c49a92", hide: "skin", face: "hippo", skull: 1.02, high: 0.4, long: 0.42, girth: 0.18, neck: [0.09, 2], legs: "pad", leg: 0.05, tail: ["stub", 0.09] }),
  rhinoceros: quad({ color: "#8c8880", under: "#a8a298", hide: "skin", face: "rhino", skull: 0.86, high: 0.46, long: 0.44, girth: 0.165, slope: 0.03, neck: [0.11, 2], nod: 14, legs: "pad", leg: 0.052, tail: ["tuft", 0.16, -72] }),
  "draft-horse": quad(horse("#7a4a2e", "#efe4d0", { girth: 0.135, leg: 0.042, more: (kit) => { for (const z of [-0.24, 0.2]) both((side) => kit.ball("fur", "#efe4d0", [0.052, 0.045, 0.052], [side * 0.084, 0.06, z], { sides: 8 })); } })),
  "riding-horse": quad(horse("#a5683a", "#3a2820", { saddle: "#7a2f35" })),
  warhorse: quad(horse("#4a4442", "#1f1b1c", { girth: 0.13, leg: 0.037, saddle: "#2f4f8f", armor: "#b5bbc2", head: { hat: ["circlet", PAINT.steel] } })),
  pony: quad(horse("#c9a57c", "#f0e4cc", { high: 0.46, neck: [0.17, 50], girth: 0.125, long: 0.38, marks: { kind: "patches", color: "#f3ead8", much: 0.35 }, saddle: "#4f6b45" })),
  mule: quad(horse("#6d5d52", "#33292a", { neck: [0.2, 46], head: { ears: "none" }, more: (kit, { back, girth: g }) => { both((side) => { kit.ball("cloth", "#b5935c", [0.07, 0.1, 0.12], [side * g * 1.35, back - 0.08, -0.03], { sides: 10 }); }); kit.bar("cloth", "#7a3f38", 0.05, 0.26, [0, back + 0.05, -0.04], 0, { sides: 10 }); } })),
  "dire-wolf": quad(wolf("#4a4648", { girth: 0.12, front: 1.2, skull: 0.98 })),
  wolf: quad(wolf("#8a857c", { under: "#e0d8c8" })),
  jackal: quad(wolf("#c79a5c", { girth: 0.08, skull: 1.05, neck: [0.14, 44], mane: ["hackles", "#5f4a32"] })),
  mastiff: quad(wolf("#b5894f", { face: "hyena", under: "#e6cfa2", girth: 0.115, skull: 1, tail: ["plain", 0.24, 40], neck: [0.13, 44], more: (kit, { head: [, y, z] }) => kit.ring("plain", "#7a2f2a", 0.085, 0.014, [0, y - 0.085, z - 0.06], { turn: [38, 0, 0], sides: 16 }) })),
  hyena: quad(hyena("#b5925c")),
  "giant-hyena": quad(hyena("#8f7850", { girth: 0.12, front: 1.25 })),
  lizard: quad(lizard("#6f9a4a", { marks: { kind: "stripes", color: "#47682f", much: 0.3 } })),
  "giant-lizard": quad(lizard("#8a7a45", { ridge: [0.06, "#5a4f2c"], girth: 0.1, marks: { kind: "patches", color: "#5f5430", much: 0.35 } })),
  crocodile: quad(crocodile),
  "giant-crocodile": quad({ ...crocodile, color: "#49543a", girth: 0.115, ridge: [0.07, "#2f3726"] }),
  rat: quad(rodent("#7a6a5c")),
  "giant-rat": quad(rodent("#5a4d44", { mane: ["hackles", "#3a302a"], eye: "#ff5a3a", burning: true })),
  weasel: quad(weasel("#a5683a")),
  "giant-weasel": quad(weasel("#7a4a30", { girth: 0.08 })),
  frog: fitted((kit) => toad(kit, { color: "#6fa045" })),
  "giant-frog": fitted((kit) => toad(kit, { color: "#4f8a5a", marks: { kind: "stripes", color: "#2f5a3a", much: 0.32 } })),
  "giant-toad": fitted((kit) => toad(kit, { color: "#8a7345", warts: 26 })),
  // In the air.
  bat: fitted((kit) => bat(kit, { color: "#5a4438" }), { over: 0.4 }),
  "giant-bat": fitted((kit) => bat(kit, { color: "#3f3230", span: 0.7 }), { over: 0.3, wide: 1.02 }),
  "blood-hawk": flier({ ...HAWK, color: "#9c2f26", second: "#5a1a18", under: "#e0a088", crown: "#7a1f1c" }),
  eagle: flier(EAGLE),
  hawk: flier(HAWK),
  owl: walker({ ...OWL, span: 0, legs: 0.08 }),
  raven: walker({ ...RAVEN, span: 0, legs: 0.13 }),
  vulture: walker({ ...VULTURE, span: 0.5, legs: 0.14 }),
  "giant-vulture": walker({ ...VULTURE, color: "#33291f", second: "#1c1612", span: 0.6, skull: 1.1 }),
  // With more legs than they should.
  crab: fitted((kit) => pincers(kit, { color: "#c9552e" })),
  "giant-crab": fitted((kit) => pincers(kit, { color: "#a53a2e", claw: 1.35 })),
  scorpion: fitted((kit) => pincers(kit, { color: "#a57a3a", sting: true })),
  "giant-scorpion": fitted((kit) => pincers(kit, { color: "#3f3430", second: "#26201d", sting: true, claw: 1.25 })),
  spider: fitted((kit) => spider(kit, { color: "#3a2f2b", marks: { kind: "spots", color: "#8a6a4a", much: 0.2 } }), { high: 0.8 }),
  "giant-spider": fitted((kit) => spider(kit, { color: "#33292c", second: "#231c1f", hairy: true, marks: { kind: "patches", color: "#a5322c", much: 0.22, tight: 1.6 }, eye: "#ff4a3a", burning: true }), { high: 0.9 }),
  "giant-wolf-spider": fitted((kit) => spider(kit, { color: "#7a6248", second: "#5a4634", hairy: true, belly: 0.82, thick: 0.026, marks: { kind: "stripes", color: "#3f3024", much: 0.32 } }), { high: 0.8 }),
  "giant-centipede": fitted((kit) => centipede(kit, "#a5522e", "#d99a3a")),
  "giant-fire-beetle": fitted((kit) => beetle(kit, { color: "#5a2a22", second: "#33201c", glow: "#ff8a2a" })),
  "giant-wasp": fitted((kit) => wasp(kit), { over: 0.22 }),
  // In the water.
  octopus: fitted((kit) => octopus(kit, { color: "#b5563f" })),
  "giant-octopus": fitted((kit) => octopus(kit, { color: "#8a3f5a" })),
  piranha: shark({ color: "#5f7a86", under: "#d9634a", shape: "piranha", marks: { kind: "spots", color: "#3a525e", much: 0.25 } }),
  "reef-shark": shark({ color: "#8a9aa0" }),
  "hunter-shark": shark({ color: "#5f7480" }),
  "giant-shark": shark({ color: "#4a5560", marks: { kind: "stripes", color: "#333d47", much: 0.25, tight: 0.5 } }),
  "killer-whale": shark({ color: "#1f2126", under: "#f0f0ea", shape: "whale", patch: "#f0f0ea" }),
  seahorse: fitted((kit) => seahorse(kit, { color: "#e0a03a" }), { over: 0.12, high: 1 }),
  "giant-seahorse": fitted((kit) => seahorse(kit, { color: "#4f9a9a", fin: "#c9e6b0" }), { over: 0.06, high: 1.2 }),
  // Without any leg.
  "constrictor-snake": fitted((kit) => snake(kit, { color: "#a5874f", marks: SERPENT_MARKS, thick: 0.075 }), { high: 0.9 }),
  "giant-constrictor-snake": fitted((kit) => snake(kit, { color: "#6f7a42", marks: { ...SERPENT_MARKS, color: "#38421f" }, thick: 0.095, rise: 0.55, skull: 1.35 })),
  "venomous-snake": fitted((kit) => snake(kit, { color: "#7a9a3f", marks: { ...SERPENT_MARKS, color: "#4a6424" }, thick: 0.05, rise: 0.36, skull: 0.85 }), { high: 0.8 }),
  "giant-venomous-snake": fitted((kit) => snake(kit, { color: "#5a4a3a", hood: true, thick: 0.065, rise: 0.55, marks: { kind: "stripes", color: "#e0b52e", much: 0.2, tight: 0.8 }, skull: 1.1 })),
};

const RAT = rodent("#6a5a4e");
/** The swarms: many small ones. */
export const SWARMS: Record<string, Build> = {
  "swarm-of-bats": fitted((kit) => swarm(kit, 11, 0.42, () => bat(kit, { color: "#4a3a33" }), { flies: true }), { over: 0.2 }),
  "swarm-of-rats": fitted((kit) => swarm(kit, 13, 0.36, (index) => beast(kit, { ...RAT, color: index % 3 ? "#6a5a4e" : "#8a7a6a" })), { high: 0.6 }),
  "swarm-of-ravens": fitted((kit) => swarm(kit, 10, 0.38, () => bird(kit, { ...RAVEN, flies: true, span: 0.55 }), { flies: true }), { over: 0.2 }),
  "swarm-of-piranhas": fitted((kit) => swarm(kit, 12, 0.36, () => fish(kit, { color: "#5f7a86", under: "#d9634a", shape: "piranha" }), { flies: true, wide: 0.4 }), { over: 0.08, high: 1 }),
  "swarm-of-venomous-snakes": fitted((kit) => swarm(kit, 9, 0.44, (index) => snake(kit, { color: ["#7a9a3f", "#a5874f", "#5a6b3a"][index % 3] as string, marks: { ...SERPENT_MARKS, color: "#4a5a24" }, thick: 0.055, rise: 0.3 })), { high: 0.7 }),
  "swarm-of-insects": fitted((kit) => swarm(kit, 26, 0.17, (index) => (index % 2 ? wasp(kit, { color: "#c9962e" }) : beetle(kit, { color: index % 4 ? "#4a3f2a" : "#3f5a3a" })), { flies: true, wide: 0.44 }), { high: 1 }),
  "swarm-of-crawling-claws": fitted((kit) => swarm(kit, 11, 0.42, (index) => hand(kit, index % 3 ? "#a3ab8c" : "#c9b89a")), { high: 0.6 }),
};

/** A hand that walks on its fingers. */
export function hand(kit: Kit, skin: string): void {
  kit.loft("skin", skin, [[0, 0.17, -0.34, 0.075], [0, 0.18, -0.16, 0.085, 1.25], [0, 0.2, 0.06, 0.082, 1.8]], { sides: 12 });
  kit.ball("plain", "#7a2420", [0.076, 0.07, 0.02], [0, 0.17, -0.4], { sides: 11 });
  kit.ball("plain", PAINT.bone, 0.028, [0, 0.17, -0.42], { sides: 7 });
  for (let index = 0; index < 4; index++) {
    const x = (index - 1.5) * 0.085;
    const far = 0.34 - Math.abs(index - 1.4) * 0.03;
    kit.loft("skin", skin, [[x, 0.2, 0.1, 0.042], [x * 1.3, 0.27, far * 0.72, 0.036], [x * 1.45, 0.14, far, 0.031], [x * 1.5, 0.02, far + 0.02, 0.025]], { sides: 8 });
    kit.ball("plain", "#4a3f33", [0.018, 0.026, 0.012], [x * 1.5, 0.03, far + 0.045], { sides: 6 });
  }
  kit.loft("skin", skin, taper([[0.13, 0.17, -0.1], [0.26, 0.15, 0], [0.28, 0.03, 0.12]], 0.045, 0.026), { sides: 8 });
}
