import { type Kit, PAINT } from "../../kit";
import { book, gem, rope, sack, shard } from "../../parts";
import { both, eyes } from "../body";
import type { Person } from "../person";
import { type Build, HAIR, human, SKIN } from "./shapes";

/** The people of a town, a court or a tavern, ready to stand on the map. */

const child = (look: Person): Person => ({ tall: 0.98, head: 1.42, bulk: 0.86, ...look });
const dwarf = (look: Person): Person => ({ tall: 0.88, bulk: 1.42, head: 1.28, ...look });
const small = (look: Person): Person => ({ tall: 1, head: 1.38, bulk: 0.98, ...look });

const quiver = (kit: Kit) =>
  kit.at([-0.07, 0.58, -0.14], [0, 0, -22], () => {
    kit.rod("plain", PAINT.leather, 0.035, 0.26, [0, 0, 0], { sides: 9 });
    for (let index = 0; index < 5; index++) kit.rod("cloth", index % 2 ? PAINT.linen : PAINT.red, 0.011, 0.08, [(index - 2) * 0.012, 0.26, (index % 2) * 0.02 - 0.01], { sides: 4 });
  });
/** Two round glasses on a nose. */
const glasses = (kit: Kit) => {
  both((side) => kit.ring("metal", PAINT.gold, 0.019, 0.0035, [side * 0.029, 0.92, 0.093], { turn: [90, 0, 0], sides: 14 }));
  kit.box("metal", PAINT.gold, [0.022, 0.004, 0.004], [0, 0.92, 0.095], { bevel: 0 });
};
const shoulders = (color: string) => (kit: Kit) => both((side) => kit.ball("metal", color, [0.072, 0.05, 0.07], [side * 0.135, 0.79, 0], { sides: 12 }));
const necklace = (color: string) => (kit: Kit) => {
  kit.ring("metal", PAINT.gold, 0.075, 0.006, [0, 0.79, 0.022], { turn: [18, 0, 0], sides: 18 });
  gem(kit, [0, 0.735, 0.105], color, 0.018);
};

const PEOPLE: Record<string, Person> = {
  farmer: { skin: SKIN.tan, hair: ["short", HAIR.chestnut], beard: ["short", HAIR.chestnut], hat: ["straw", PAINT.straw], wear: ["tunic", "#8c9a5a", "#6b5138"], right: "pitchfork" },
  "farmer-woman": { skin: SKIN.fair, hair: ["braids", HAIR.blond], hat: ["bandana", "#c9d2dc"], wear: ["dress", "#7a94b5", "#e6dcc4"], left: "basket" },
  elder: { skin: SKIN.pale, hair: ["monk", HAIR.white], beard: ["long", HAIR.white], wear: ["robe", "#8a7a66", "#5f5244"], right: "cane", stance: "hunch" },
  "elder-woman": { skin: SKIN.brown, hair: ["bun", HAIR.gray], wear: ["dress", "#5f4a5f", "#a58ab0"], cloak: "#8a6f8a", right: "cane", stance: "hunch" },
  boy: child({ skin: SKIN.brown, hair: ["curls", HAIR.black], wear: ["tunic", "#c98a3a", "#5a4632"], right: "wand", held: "#c98a3a" }),
  girl: child({ skin: SKIN.fair, hair: ["braids", HAIR.red], wear: ["dress", "#b5563f", "#efe0c0"], left: "doll", held: "#6f94c9" }),
  innkeeper: { skin: SKIN.fair, hair: ["bald", HAIR.brown], beard: ["mustache", HAIR.brown], wear: ["apron", "#a5564a", "#efe6d2"], right: "mug", left: "mug", bulk: 1.36 },
  barmaid: { skin: SKIN.tan, hair: ["bun", HAIR.brown], wear: ["dress", "#5f7a4a", "#efe6d2"], left: "tray", stance: "easy" },
  shepherd: { skin: SKIN.brown, hair: ["long", HAIR.black], hat: ["hood", "#b5a98f"], wear: ["dress", "#9a8a6a", "#6b5a44"], cloak: "#b5a98f", right: "staff" },
  washerwoman: { skin: SKIN.dark, hair: ["bun", HAIR.black], hat: ["bandana", "#e6dcc4"], wear: ["dress", "#7f9fb5", "#efe6d2"], left: "basket", bulk: 1.18 },
  beggar: { skin: SKIN.tan, hair: ["wild", HAIR.gray], beard: ["long", HAIR.gray], wear: ["rags", "#7a6d58", "#5a5042"], left: "mug", stance: "hunch", bulk: 0.86 },
  drunk: { skin: "#dc9a80", hair: ["short", HAIR.brown], beard: ["short", HAIR.brown], wear: ["tunic", "#a58a5a", "#4f5a6b"], right: "bottle", left: "mug", bulk: 1.3, stance: "arms-out" },
  widow: { skin: SKIN.pale, hat: ["hood", "#26232a"], wear: ["dress", "#2c2930", "#4a4552"], left: "lantern", cloak: "#26232a" },
  mayor: { skin: SKIN.fair, hair: ["curls", HAIR.gray], beard: ["mustache", HAIR.gray], hat: ["beret", "#6b2430"], wear: ["coat", "#6b2430", PAINT.gold], left: "scroll", right: "cane", bulk: 1.36, more: necklace("#c22f38") },

  blacksmith: { skin: SKIN.dark, hair: ["ponytail", HAIR.black], wear: ["apron", "#5a4638", "#6b4a33"], right: "smith-hammer", bulk: 1.28, stance: "ready" },
  baker: { skin: SKIN.fair, hat: ["chef", "#f4eee0"], beard: ["mustache", HAIR.black], wear: ["apron", "#e6dcc8", "#f4eee0"], left: "bread", right: "bread", bulk: 1.34 },
  cook: { skin: SKIN.brown, hair: ["bun", HAIR.black], hat: ["cap", "#f4eee0"], wear: ["apron", "#a5563f", "#f4eee0"], right: "ladle", bulk: 1.2 },
  carpenter: { skin: SKIN.tan, hair: ["short", HAIR.blond], beard: ["short", HAIR.blond], wear: ["apron", "#7a8c9a", "#a5784a"], right: "smith-hammer", more: (kit) => kit.at([-0.2, 0.56, 0], [0, 0, 82], () => { kit.box("wood", PAINT.pine, [0.06, 0.6, 0.03], [0, -0.3, 0.06]); kit.box("wood", PAINT.oak, [0.06, 0.54, 0.03], [0.05, -0.27, 0.04]); }) },
  lumberjack: { skin: SKIN.fair, hair: ["short", HAIR.red], beard: ["long", HAIR.red], hat: ["cap", "#5a4632"], wear: ["tunic", "#a5322c", "#3f3a36"], right: "greataxe", stance: "ready", bulk: 1.3 },
  miner: { skin: SKIN.brown, hair: ["ponytail", HAIR.brown], hat: ["helmet", "#a5843f"], wear: ["leather", "#8a8274", "#5a4632"], right: "pickaxe", left: "lantern", pack: "#6b5138" },
  fisher: { skin: SKIN.tan, beard: ["short", HAIR.gray], hat: ["straw", "#cbb27a"], wear: ["tunic", "#5f8294", "#4f5a5f"], right: "fish-rod", left: "basket" },
  hunter: { skin: SKIN.fair, hair: ["long", HAIR.brown], beard: ["short", HAIR.brown], wear: ["fur", "#7a6244", "#4f4030"], cloak: "#5f5a3a", right: "bow", more: quiver },
  sailor: { skin: SKIN.dark, hair: ["curls", HAIR.black], hat: ["bandana", "#2f5f8c"], wear: ["tunic", "#efe9da", "#2f4a6b"], left: "bottle", right: "hook", more: (kit) => { for (const y of [0.57, 0.62, 0.67, 0.72]) kit.ring("cloth", "#2f5f8c", 0.108, 0.008, [0, y, 0], { sides: 18 }); } },
  merchant: { skin: SKIN.brown, beard: ["goatee", HAIR.black], hat: ["turban", "#7a3f8c"], wear: ["coat", "#c98f3a", "#7a3f8c"], left: "coins", right: "scroll", bulk: 1.28, more: necklace("#3bb06a") },
  jeweler: { skin: SKIN.dark, hair: ["bun", HAIR.gray], wear: ["coat", "#3f6b6b", PAINT.gold], left: "orb", held: "#ff7ab0", right: "ladle", more: glasses },
  tailor: { skin: SKIN.pale, hair: ["curls", HAIR.blond], beard: ["goatee", HAIR.blond], wear: ["coat", "#8a4f7a", "#e6c46a"], left: "scroll", more: (kit) => { kit.tube("cloth", "#efe08a", [[-0.08, 0.6, 0.1], [-0.07, 0.8, 0.03], [0, 0.82, -0.07], [0.07, 0.8, 0.03], [0.08, 0.52, 0.12]], 0.009, { steps: 16 }); for (const [x, tint] of [[-0.15, "#5f8ac9"], [-0.19, "#c9563f"]] as const) kit.bar("cloth", tint, 0.035, 0.3, [x, 0.52, 0.06], 20, { sides: 9 }); } },
  apothecary: { skin: SKIN.fair, hair: ["long", HAIR.black], wear: ["robe", "#6b8a5a", "#e6dcc4"], right: "bottle", left: "bottle", pack: "#7a5a3a", more: glasses },
  gravedigger: { skin: SKIN.pale, hair: ["short", HAIR.gray], hat: ["straw", "#3a3632"], wear: ["coat", "#4a4640", "#2f2c28"], left: "lantern", stance: "hunch", more: (kit) => kit.at([0.2, 0, 0.17], [4, 0, 0], () => { kit.rod("wood", PAINT.oak, 0.013, 0.8, [0, 0.16, 0], { sides: 7 }); kit.slab("metal", PAINT.iron, [[-0.06, 0.2], [0.06, 0.2], [0.055, 0.05], [0, 0], [-0.055, 0.05]], 0.014, [0, 0, 0]); }) },
  porter: { skin: SKIN.brown, hair: ["short", HAIR.black], wear: ["leather", "#a58f6a", "#5f4a36"], bulk: 1.32, stance: "hunch", more: (kit) => { sack(kit, [0, 0.62, -0.18], 0.75); kit.box("wood", PAINT.pine, [0.3, 0.2, 0.18], [0, 0.42, -0.2]); rope(kit, [[-0.1, 0.44, 0.1], [-0.12, 0.82, 0], [-0.1, 0.62, -0.28]], 0.011); rope(kit, [[0.1, 0.44, 0.1], [0.12, 0.82, 0], [0.1, 0.62, -0.28]], 0.011); } },
  minstrel: { skin: SKIN.tan, hair: ["long", HAIR.chestnut], hat: ["feather", "#3f7a4a"], wear: ["leather", "#d9a83a", "#3f7a4a"], cloak: "#8c2f3a", left: "lute", stance: "pray" },

  king: { skin: SKIN.fair, hair: ["long", HAIR.gray], beard: ["long", HAIR.gray], hat: ["crown", PAINT.gold], wear: ["robe", "#8c1f2a", PAINT.gold], cloak: "#6b1722", right: "staff", left: "orb", held: "#ffcf5a", bulk: 1.18, more: ermine },
  queen: { skin: SKIN.brown, hair: ["bun", HAIR.black], hat: ["crown", PAINT.gold], wear: ["gown", "#3f3a8c", PAINT.gold], cloak: "#2a2766", left: "fan", held: "#e6c46a", more: ermine },
  prince: { skin: SKIN.fair, hair: ["curls", HAIR.blond], hat: ["circlet", PAINT.gold], wear: ["coat", "#4f7fc4", PAINT.gold], cloak: "#2f5fa0", right: "rapier" },
  princess: { skin: SKIN.dark, hair: ["long", HAIR.black], hat: ["circlet", PAINT.gold], wear: ["gown", "#d98fb0", "#f4e6c8"], left: "flowers", more: necklace("#58b8e8") },
  lord: { skin: SKIN.tan, hair: ["short", HAIR.black], beard: ["goatee", HAIR.black], wear: ["coat", "#2f4a3f", PAINT.gold], cloak: "#1f332c", right: "cane", more: necklace("#c22f38") },
  lady: { skin: SKIN.pale, hair: ["bun", HAIR.red], wear: ["gown", "#3f7a6b", "#e6d6a2"], left: "fan", held: "#e6d6a2", more: necklace("#3bb06a") },
  chancellor: { skin: SKIN.brown, hair: ["bald", HAIR.black], beard: ["goatee", HAIR.gray], wear: ["robe", "#26232c", "#8c1f2a"], left: "scroll", right: "book", held: "#8c1f2a", more: necklace("#ffcf5a") },
  judge: { skin: SKIN.dark, hair: ["curls", HAIR.white], wear: ["robe", "#2a2630", "#efe9da"], right: "smith-hammer", left: "book", held: "#6b2430" },
  herald: { skin: SKIN.fair, hair: ["short", HAIR.blond], hat: ["beret", "#c22f38"], wear: ["mail", "#c9c2b2", "#c22f38"], left: "banner", held: "#c22f38", right: "scroll" },
  jester: { skin: SKIN.fair, wear: ["leather", "#c22f38", "#3f7a4a"], stance: "arms-out", left: "bell", right: "doll", held: "#e0b52e", more: (kit) => { kit.ball("cloth", "#c22f38", [0.085, 0.07, 0.088], [0, 0.945, 0], { sides: 13 }); for (const [side, tint] of [[1, "#c22f38"], [-1, "#3f7a4a"]] as const) { kit.loft("cloth", tint, [[side * 0.03, 0.98, 0, 0.05], [side * 0.12, 1.06, 0.01, 0.036], [side * 0.19, 1, 0.03, 0.012]], { sides: 9 }); kit.ball("metal", PAINT.gold, 0.02, [side * 0.2, 0.985, 0.035], { sides: 8 }); } } },
  butler: { skin: SKIN.pale, hair: ["short", HAIR.gray], wear: ["coat", "#25232a", "#efe9da"], left: "tray" },
  "town-guard": { skin: SKIN.tan, hat: ["helmet", PAINT.iron], beard: ["mustache", HAIR.brown], wear: ["mail", "#9aa0a5", "#4c7d4f"], right: "halberd", left: "lantern" },
  "gate-guard": { skin: SKIN.dark, hat: ["coif", "#8b9097"], wear: ["mail", "#8b9097", "#a5562e"], right: "spear", left: "tower-shield", held: "#a5562e" },
  "royal-guard": { hat: ["greathelm", PAINT.silver], wear: ["plate", PAINT.silver, PAINT.gold], cloak: "#7650a8", right: "halberd", left: "tower-shield", held: "#7650a8" },
  captain: { skin: SKIN.brown, hair: ["ponytail", HAIR.black], wear: ["plate", "#a5abb2", "#b53a32"], cloak: "#b53a32", right: "sword", left: "shield", held: "#b53a32", stance: "ready" },
  executioner: { skin: SKIN.fair, hat: ["hood", "#25232a"], wear: ["bare", "#2f2c30"], right: "greataxe", bulk: 1.45, stance: "ready", eye: "#f0ead8" },

  "temple-priest": { skin: SKIN.dark, hair: ["bald", HAIR.gray], beard: ["short", HAIR.white], wear: ["robe", "#f0e8d4", "#c98f2e"], right: "holy", left: "book", held: "#c98f2e", stance: "cast" },
  priestess: { skin: SKIN.brown, hair: ["long", HAIR.black], hat: ["circlet", PAINT.gold], wear: ["gown", "#e6eef2", "#7fb0d9"], left: "lantern", cloak: "#b5d0e6" },
  monk: { skin: SKIN.fair, hair: ["monk", HAIR.brown], wear: ["robe", "#7a5a3f", "#d9c79a"], stance: "pray", bulk: 1.24 },
  nun: { skin: SKIN.tan, hat: ["hood", "#33303a"], wear: ["robe", "#33303a", "#f0ead8"], left: "bottle", right: "holy", more: (kit) => kit.ring("cloth", "#f4efe2", 0.073, 0.014, [0, 0.912, 0.045], { turn: [82, 0, 0], sides: 18 }) },
  pilgrim: { skin: SKIN.dark, hat: ["straw", "#b59a66"], hair: ["braids", HAIR.black], wear: ["robe", "#a5885f", "#6b5138"], cloak: "#6f6248", right: "staff", pack: "#8a6a45" },
  oracle: { skin: SKIN.pale, hair: ["long", HAIR.white], eye: "#e8f6ff", burning: true, wear: ["gown", "#5f7fae", "#e6eef6"], hat: ["headband", "#e6eef6"], left: "orb", right: "orb", held: "#9fd6ff", stance: "arms-out" },
  wizard: { skin: SKIN.fair, hair: ["long", HAIR.white], beard: ["long", HAIR.white], hat: ["wizard", "#6d6a72"], wear: ["robe", "#7f7c84", "#4a4750"], cloak: "#5f5c64", right: "crystal-staff", held: "#fff0b0" },
  witch: { skin: SKIN.tan, hair: ["wild", HAIR.gray], hat: ["wizard", "#2f2a33"], wear: ["dress", "#4a3a55", "#7f9a4e"], right: "broom", left: "bottle" },
  apprentice: child({ tall: 0.98, head: 1.2, skin: SKIN.brown, hair: ["short", HAIR.black], hat: ["wizard", "#4f7a8c"], wear: ["robe", "#4f7a8c", "#d9b85a"], left: "open-book", right: "wand", held: "#8fffb0" }),
  scribe: { skin: SKIN.pale, hair: ["monk", HAIR.black], wear: ["robe", "#5f5a7a", "#c9b88a"], left: "scroll", right: "wand", held: "#f0ead8", more: glasses },
  scholar: { skin: SKIN.dark, hair: ["bun", HAIR.gray], wear: ["coat", "#8c6a3a", "#e6d6b0"], left: "open-book", held: "#5f3a2a", pack: "#6b4a33", more: glasses },
  alchemist: { skin: SKIN.fair, hair: ["wild", HAIR.blond], wear: ["apron", "#4f6b7a", "#8a6a48"], left: "orb", right: "bottle", held: "#8fff5a", more: (kit) => { kit.ring("plain", "#4a3424", 0.08, 0.012, [0, 0.955, 0.004], { sides: 18 }); both((side) => { kit.ring("metal", PAINT.brass, 0.024, 0.008, [side * 0.03, 0.965, 0.08], { turn: [80, 0, 0], sides: 12 }); kit.ball("glass", "#a8e8d0", [0.02, 0.02, 0.008], [side * 0.03, 0.965, 0.084], { sides: 9 }); }); } },
  hermit: { skin: SKIN.tan, hair: ["wild", HAIR.gray], beard: ["long", HAIR.gray], wear: ["fur", "#8a7a5f", "#5f5240"], right: "staff", stance: "hunch", bulk: 0.9, more: (kit) => kit.ball("fur", "#7a5a3a", [0.03, 0.024, 0.034], [0.12, 0.845, 0], { sides: 8 }) },
  necromancer: { skin: SKIN.pale, hat: ["hood", "#1f1d25"], wear: ["robe", "#2a2733", "#4a8c5a"], cloak: "#1a1820", right: "crystal-staff", left: "skull", held: "#6fff8a", eye: "#6fff8a", burning: true },

  "human-fighter": { skin: SKIN.fair, hair: ["ponytail", HAIR.chestnut], wear: ["plate", "#b5bbc2", "#8c3a32"], cloak: "#8c3a32", right: "sword", left: "shield", held: "#8c3a32", stance: "ready" },
  "elf-archer": { skin: SKIN.fair, ears: "elf", hair: ["long", HAIR.blond], hat: ["circlet", PAINT.silver], wear: ["leather", "#6b8a52", "#4a3a2a"], cloak: "#4a6b3f", right: "bow", bulk: 0.9, tall: 1.08, more: quiver },
  "dwarf-warrior": dwarf({ skin: SKIN.tan, beard: ["braided", HAIR.red], hair: ["long", HAIR.red], hat: ["horned", "#a5abb2"], wear: ["mail", "#8b9097", "#7a3a26"], right: "axe", left: "shield", held: "#7a3a26", stance: "ready" }),
  "dwarf-cleric": dwarf({ skin: SKIN.brown, hair: ["braids", HAIR.blond], wear: ["plate", "#c9ccd0", PAINT.gold], right: "hammer", left: "holy", cloak: "#e6d6a2", stance: "ready", bulk: 1.34 }),
  "halfling-rogue": small({ skin: SKIN.tan, hair: ["curls", HAIR.brown], hat: ["hood", "#4a4552"], wear: ["leather", "#5f5a4a", "#33302c"], cloak: "#4a4552", right: "dagger", left: "coins", stance: "ready" }),
  "gnome-tinker": small({ skin: SKIN.fair, hair: ["wild", HAIR.white], beard: ["mustache", HAIR.white], ears: "elf", wear: ["apron", "#4f7a9a", "#8a6a48"], right: "smith-hammer", left: "orb", held: "#ffcf5a", pack: "#8a6a3a", more: (kit) => { glasses(kit); kit.tube("metal", PAINT.brass, [[0.05, 0.78, -0.17], [0.06, 0.92, -0.17], [0.09, 0.95, -0.16]], 0.013); kit.ring("metal", PAINT.brass, 0.05, 0.012, [0, 0.62, -0.215], { turn: [90, 0, 0], sides: 12 }); } }),
  "orc-barbarian": { skin: SKIN.orc, face: "orc", ears: "elf", hair: ["crest", HAIR.black], wear: ["bare", "#6b4a33"], right: "greataxe", bulk: 1.45, tall: 1.12, stance: "ready", more: (kit) => { shoulders("#5f6368")(kit); kit.box("plain", PAINT.leather, [0.03, 0.4, 0.012], [0, 0.47, 0.142], { turn: [0, 0, -36] }); } },
  "tiefling-warlock": { skin: "#a5506a", face: "human", ears: "elf", hair: ["long", "#2a1f33"], horns: "ram", horn: "#33262e", tail: [1, "spike"], eye: "#ffcf3a", burning: true, wear: ["coat", "#33263f", "#c22f5a"], left: "flame", right: "book", held: "violet", stance: "cast" },
  "dragonborn-paladin": { skin: "#c9963f", hide: "scales", face: "dragon", ears: "none", wear: ["plate", "#d6dbe0", PAINT.gold], cloak: "#2f5f9a", right: "hammer", left: "tower-shield", held: "#2f5f9a", stance: "ready", bulk: 1.28, tall: 1.12, head: 1.12 },
  "half-elf-bard": { skin: SKIN.tan, ears: "elf", hair: ["long", HAIR.black], hat: ["feather", "#7650a8"], wear: ["coat", "#7650a8", "#e6c46a"], left: "lute", stance: "pray", cloak: "#4a3478" },
  "human-wizard": { skin: SKIN.dark, hair: ["curls", HAIR.black], hat: ["wizard", "#8c2f4a"], wear: ["robe", "#8c2f4a", PAINT.gold], left: "open-book", right: "staff", held: "#5f3a2a" },
  "wood-ranger": { skin: SKIN.brown, hair: ["braids", HAIR.brown], hat: ["hood", "#5f6b3a"], wear: ["leather", "#7a6b4a", "#4a3f2c"], cloak: "#5f6b3a", right: "sword", left: "bow", stance: "ready", more: quiver },
  "wandering-monk": { skin: SKIN.fair, hair: ["bald", HAIR.black], wear: ["tunic", "#d9822e", "#8c3a26"], stance: "ready", bulk: 1, more: (kit) => { for (let index = 0; index < 12; index++) { const angle = (index / 12) * Math.PI * 2; kit.ball("wood", PAINT.walnut, 0.017, [Math.sin(angle) * 0.1, 0.755 - Math.cos(angle) * 0.045, 0.06 + Math.cos(angle) * 0.05], { sides: 7 }); } } },
  sorcerer: { skin: SKIN.fair, hair: ["wild", "#d9582e"], eye: "#ffb02e", burning: true, wear: ["coat", "#a5322c", "#ffb02e"], left: "flame", right: "flame", stance: "cast" },
  "circle-druid": { skin: SKIN.tan, hair: ["leaves", "#7a9a45"], horns: "antlers", wear: ["robe", "#7a6b48", "#5f8a45"], cloak: "#5f7a3f", right: "staff", more: (kit) => { kit.ball("fur", "#5f8ac9", [0.024, 0.024, 0.034], [-0.13, 0.84, 0.01], { sides: 8 }); kit.ball("fur", "#5f8ac9", 0.017, [-0.13, 0.866, 0.03], { sides: 7 }); } },
  swashbuckler: { skin: SKIN.brown, hair: ["long", HAIR.black], beard: ["goatee", HAIR.black], hat: ["feather", "#2f3a5a"], wear: ["leather", "#f0ead8", "#2f3a5a"], cloak: "#8c1f2a", right: "rapier", left: "dagger", stance: "ready" },

  thief: { skin: SKIN.tan, hair: ["short", HAIR.black], hat: ["bandana", "#3f3a44"], wear: ["leather", "#4f4a52", "#2c2a30"], left: "coins", right: "dagger", stance: "hunch" },
  cutthroat: { skin: SKIN.fair, hair: ["bald", HAIR.black], beard: ["short", HAIR.black], wear: ["leather", "#7a5a48", "#3a2f2a"], right: "club", left: "chain", bulk: 1.4, stance: "ready" },
  highwayman: { skin: SKIN.tan, hair: ["ponytail", HAIR.brown], hat: ["tricorn", "#2f2c2a"], wear: ["coat", "#4a3a2f", "#a5843f"], cloak: "#2a2725", right: "crossbow", left: "lantern", more: (kit) => kit.box("cloth", "#a5322c", [0.11, 0.045, 0.02], [0, 0.852, 0.085], { bevel: 0.008 }) },
  "bandit-archer": { skin: SKIN.brown, hair: ["wild", HAIR.brown], hat: ["bandana", "#5f7a3a"], wear: ["leather", "#8a7a52", "#4f3f2a"], right: "bow", stance: "ready", more: quiver },
  "bandit-chief": { skin: SKIN.fair, hair: ["wild", HAIR.black], beard: ["long", HAIR.black], hat: ["horned", "#6c7075"], wear: ["mail", "#7f8489", "#6b2430"], cloak: "#6b5138", right: "axe", left: "sack", bulk: 1.36, stance: "ready" },
  fence: { skin: SKIN.pale, hair: ["monk", HAIR.black], wear: ["coat", "#5a4a3a", "#8a7a4a"], left: "coins", right: "lantern", stance: "hunch", more: glasses },
  gambler: { skin: SKIN.dark, hair: ["short", HAIR.black], beard: ["goatee", HAIR.black], hat: ["feather", "#1f1d22"], wear: ["coat", "#8c1f2a", "#1f1d22"], left: "fan", held: "#f4efe2", right: "coins" },
  "hooded-stranger": { skin: "#2a2422", face: "blank", ears: "none", hat: ["hood", "#4a4438"], wear: ["robe", "#4a4438", "#2f2b24"], cloak: "#3a352b", right: "staff", eye: "#ffe9a8" },
  "hired-killer": { skin: SKIN.fair, hat: ["hood", "#6b1a24"], wear: ["leather", "#2f2a30", "#1f1c22"], cloak: "#6b1a24", right: "dagger", left: "dagger", stance: "ready", bulk: 0.9, more: (kit) => kit.box("cloth", "#1f1c22", [0.11, 0.05, 0.02], [0, 0.85, 0.085], { bevel: 0.008 }) },
  "bounty-hunter": { skin: SKIN.brown, beard: ["short", HAIR.black], hat: ["straw", "#4a3a2c"], wear: ["coat", "#6b5a44", "#3a2f26"], right: "crossbow", left: "scroll", bulk: 1.14 },
  buccaneer: { skin: SKIN.tan, hair: ["long", HAIR.red], beard: ["short", HAIR.red], hat: ["bandana", "#2f4a6b"], wear: ["tunic", "#d9ceb5", "#6b2f2a"], right: "scimitar", left: "bottle", stance: "ready", more: (kit) => { kit.ball("plain", "#1a1715", [0.017, 0.017, 0.01], [0.029, 0.92, 0.09], { sides: 9 }); kit.ring("plain", "#1a1715", 0.082, 0.0045, [0, 0.93, 0.006], { turn: [4, 0, 14], sides: 18 }); } },
  "sea-captain": { skin: SKIN.brown, hair: ["curls", HAIR.black], hat: ["tricorn", "#7c2430"], wear: ["coat", "#26304a", PAINT.gold], right: "scimitar", left: "hook", stance: "ready", more: necklace("#58b8e8") },
  "robed-cultist": { skin: SKIN.pale, hat: ["hood", "#3a2a4a"], wear: ["robe", "#4a3560", "#c9a53a"], right: "dagger", left: "flame", held: "violet", stance: "cast", more: (kit) => { kit.ring("metal", PAINT.gold, 0.035, 0.006, [0, 0.67, 0.125], { turn: [84, 0, 0], sides: 16 }); eyes(kit, [0.006, 0.67, 0.125], 0.009, "#c22f38"); } },
  prisoner: { skin: SKIN.fair, hair: ["wild", HAIR.brown], wear: ["rags", "#a59a85", "#7a705e"], stance: "pray", more: (kit) => { both((side) => { kit.ring("metal", PAINT.dark, 0.036, 0.009, [side * 0.05, 0.665, 0.135], { turn: [40, 0, side * 40], sides: 12 }); kit.ring("metal", PAINT.dark, 0.05, 0.01, [side * 0.075, 0.1, 0], { sides: 14 }); }); kit.tube("metal", PAINT.dark, [[0.075, 0.09, 0.05], [0.14, 0.02, 0.12], [0.22, 0.03, 0.13]], 0.009); kit.ball("metal", PAINT.dark, 0.07, [0.26, 0.07, 0.13], { sides: 12 }); } },
};

/** White fur over the shoulders. */
function ermine(kit: Kit): void {
  for (let index = 0; index < 13; index++) {
    const angle = ((index / 12 - 0.5) * 300 * Math.PI) / 180;
    kit.ball("fur", index % 3 ? "#f4efe2" : "#e0d6c0", 0.04, [-Math.sin(angle) * 0.135, 0.79, -Math.cos(angle) * 0.085], { sides: 7 });
  }
  shard(kit, "#ffcf5a", 0.012, 0.03, [0, 0.77, 0.1], [180, 0, 0]);
}

/** By the id of the prop that places each of them. */
export const NPC_MODELS: Readonly<Record<string, Build>> = Object.fromEntries(
  Object.entries(PEOPLE).map(([id, look]) => [`npc-${id}`, human(look)]),
);
