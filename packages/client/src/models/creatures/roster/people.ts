import { type Kit, mix, PAINT, shade } from "../../kit";
import { book, sack, shard } from "../../parts";
import { both, horn } from "../body";
import { headOf, type Person, person } from "../person";
import { type Build, HAIR, human, SKIN } from "./shapes";

/** People, and what stands like them: goblins, giants, demons, the dead and the made. */

const giant = (look: Person): Person => ({ bulk: 1.12, head: 0.9, ...look });
const lycanthrope = (look: Person): Person => ({ hide: "fur", legs: "paws", wear: ["none", "#5b4636"], stance: "hunch", claws: true, bulk: 1.3, ears: "none", eye: "#ffce3a", burning: true, head: 1.15, tall: 1.12, ...look });
const devil = (look: Person): Person => ({ skin: SKIN.red, face: "demon", eye: "#ffd84a", burning: true, horns: "devil", horn: "#2b211e", tail: [1, "spike"], claws: true, bulk: 1.1, ...look });
const vampire = (look: Person): Person => ({ skin: SKIN.pale, eye: "#ff3b2e", burning: true, ears: "elf", hair: ["short", HAIR.black], cloak: "#7a1420", ...look });
const goblin = (look: Person): Person => ({ tall: 1, skin: SKIN.green, face: "goblin", ears: "goblin", head: 1.4, bulk: 0.92, stance: "hunch", eye: "#f0c22e", ...look });

const HUMANOIDS: Record<string, Person> = {
  archmage: { skin: SKIN.tan, beard: ["long", HAIR.white], hair: ["long", HAIR.white], hat: ["circlet", PAINT.gold], wear: ["robe", "#3a2f6e", PAINT.gold], cloak: "#25204a", right: "crystal-staff", left: "orb", held: "#8b6bff", stance: "cast" },
  mage: { skin: SKIN.brown, beard: ["goatee", HAIR.black], hat: ["wizard", "#34558f"], wear: ["robe", "#34558f", "#d9c27a"], right: "staff", left: "open-book", held: "#6db8ff" },
  "arcane-scholar": { skin: SKIN.fair, hair: ["bun", HAIR.chestnut], wear: ["robe", "#4c6b62", "#c9a45a"], left: "open-book", right: "wand", held: "#83e0c8", pack: "#6d4a35", more: (kit) => both((side) => book(kit, [side * 0.1, 0.45, 0.13], side * 20, side === 1 ? "#8c3a32" : "#34558f", [0.08, 0.03, 0.11])) },
  assassin: { skin: SKIN.tan, hat: ["hood", "#26242b"], wear: ["leather", "#33313a", "#1d1b22"], cloak: "#1c1a20", right: "dagger", left: "dagger", stance: "ready", eye: "#e8e2d2" },
  spy: { skin: SKIN.fair, hair: ["short", HAIR.brown], hat: ["feather", "#4a4438"], wear: ["coat", "#4a4438", "#8c7a4e"], left: "scroll", right: "dagger", cloak: "#38332a" },
  smuggler: { skin: SKIN.brown, hair: ["ponytail", HAIR.black], beard: ["short", HAIR.black], hat: ["bandana", "#4f7a68"], wear: ["leather", "#c9b48c", "#5a4030"], left: "sack", right: "lantern", cloak: "#3f4a42" },
  bandit: { skin: SKIN.tan, hair: ["short", HAIR.black], hat: ["bandana", "#93342d"], wear: ["leather", "#8a7350", "#5a3b27"], right: "scimitar", left: "dagger", stance: "ready" },
  "bandit-captain": { skin: SKIN.fair, hair: ["long", HAIR.red], beard: ["short", HAIR.red], hat: ["feather", "#6b2430"], wear: ["leather", "#e2d5b8", "#7a2f30"], cloak: "#5e1f2b", right: "scimitar", left: "dagger", stance: "ready", bulk: 1.08 },
  berserker: { skin: SKIN.tan, hair: ["wild", HAIR.blond], beard: ["braided", HAIR.blond], wear: ["bare", "#6b4a33"], cloak: "#7a6550", right: "greataxe", stance: "ready", bulk: 1.25, more: (kit) => { for (let index = 0; index < 9; index++) kit.ball("fur", "#7a6550", 0.05, [Math.sin(index * 0.7) * 0.12, 0.79, Math.cos(index * 0.7) * 0.07 - 0.02], { sides: 7 }); } },
  commoner: { skin: SKIN.fair, hair: ["short", HAIR.brown], wear: ["tunic", "#9a7a4e", "#5e4a38"], right: "pitchfork" },
  cultist: { skin: SKIN.pale, hat: ["hood", "#5c1e28"], wear: ["robe", "#6b2430", "#d1a54a"], right: "dagger", left: "skull", stance: "cast" },
  "cultist-fanatic": { skin: SKIN.pale, eye: "#ff5a3a", burning: true, hat: ["hood", "#201a22"], wear: ["robe", "#2f2633", "#a32a2a"], cloak: "#7a1f24", right: "mace", left: "flame", held: "green", stance: "cast" },
  druid: { skin: SKIN.brown, hair: ["leaves", "#5f8a3c"], beard: ["long", "#8a6a48"], wear: ["robe", "#6b6a3c", "#8f5e33"], cloak: "#4c6334", right: "staff", left: "flowers", horns: "antlers" },
  gladiator: { skin: SKIN.dark, hat: ["plume", PAINT.brass], wear: ["bare", "#8c2f2a"], right: "spear", left: "shield", held: "#8c2f2a", stance: "ready", bulk: 1.22, more: (kit) => { both((side) => kit.ball("metal", PAINT.brass, [0.07, 0.05, 0.07], [side * 0.14, 0.785, 0], { sides: 11 })); kit.box("plain", PAINT.leather, [0.03, 0.4, 0.012], [0, 0.47, 0.123], { turn: [0, 0, 36] }); } },
  guard: { skin: SKIN.fair, hat: ["helmet", PAINT.steel], wear: ["mail", "#a4a9ae", "#3c5f9c"], right: "spear", left: "shield", held: "#3c5f9c" },
  "guard-captain": { skin: SKIN.brown, beard: ["short", HAIR.black], hat: ["plume", PAINT.steel], wear: ["plate", "#b9bfc5", PAINT.gold], cloak: "#2f4f8f", right: "sword", left: "shield", held: "#2f4f8f", stance: "ready" },
  knight: { hat: ["greathelm", PAINT.steel], wear: ["plate", PAINT.steel, PAINT.gold], cloak: "#8f2b2b", right: "greatsword", stance: "ready", bulk: 1.12 },
  noble: { skin: SKIN.fair, hair: ["curls", HAIR.chestnut], beard: ["mustache", HAIR.chestnut], wear: ["coat", "#6a2f6b", PAINT.gold], cloak: "#3c2347", right: "rapier", left: "mug" },
  pirate: { skin: SKIN.tan, hair: ["short", HAIR.black], beard: ["short", HAIR.black], hat: ["bandana", "#a5322c"], wear: ["tunic", "#e2d9c3", "#3b4a63"], right: "scimitar", left: "bottle", stance: "ready" },
  "pirate-captain": { skin: SKIN.tan, hair: ["long", HAIR.black], beard: ["long", HAIR.black], hat: ["tricorn", "#2a2430"], wear: ["coat", "#7c2430", PAINT.gold], right: "scimitar", left: "hook", stance: "ready" },
  priest: { skin: SKIN.brown, hair: ["monk", HAIR.gray], hat: ["mitre", "#efe6d2"], wear: ["robe", "#efe6d2", PAINT.gold], right: "staff", left: "holy", stance: "cast" },
  "priest-acolyte": { skin: SKIN.fair, hair: ["monk", HAIR.brown], wear: ["robe", "#b8a37c", "#7a5a38"], left: "book", held: "#8c3a32", right: "holy", stance: "pray" },
  scout: { skin: SKIN.tan, hat: ["hood", "#4c6334"], wear: ["leather", "#6d7a48", "#5a4030"], cloak: "#4c6334", right: "bow", more: (kit) => quiver(kit) },
  tough: { skin: SKIN.fair, hair: ["bald", HAIR.black], beard: ["short", HAIR.brown], wear: ["leather", "#6d5a48", "#3d2c22"], right: "club", bulk: 1.26, stance: "ready" },
  "tough-boss": { skin: SKIN.brown, hair: ["crest", HAIR.black], beard: ["goatee", HAIR.black], wear: ["coat", "#3a3a44", "#9a3a32"], right: "hammer", left: "coins", bulk: 1.34, tall: 1.1, stance: "ready" },
  "vampire-familiar": { skin: SKIN.pale, hair: ["short", HAIR.black], wear: ["coat", "#2c2730", "#8c1f2a"], right: "dagger", left: "lantern", eye: "#c2302a" },
  "warrior-infantry": { skin: SKIN.tan, hat: ["helmet", PAINT.iron], wear: ["leather", "#8b6a44", "#4f3a2a"], right: "spear", left: "shield", held: "#7a5a34" },
  "warrior-veteran": { skin: SKIN.dark, beard: ["short", HAIR.gray], hair: ["short", HAIR.gray], wear: ["plate", "#8f959b", "#7a3230"], right: "greatsword", stance: "ready", bulk: 1.14, cloak: "#5a3230" },
  "traveling-merchant": { skin: SKIN.brown, beard: ["mustache", HAIR.black], hat: ["turban", "#c98a2e"], wear: ["coat", "#3f7a78", "#e0b552"], right: "cane", left: "coins", pack: "#8a5a38", bulk: 1.12, more: (kit) => { for (const [x, y, tint] of [[-0.1, 0.84, "#a5322c"], [0.02, 0.87, "#3c5f9c"], [0.1, 0.83, "#c9a45a"]] as const) kit.bar("cloth", tint, 0.035, 0.12, [x, y, -0.16], 90, { sides: 9 }); sack(kit, [0.13, 0.55, -0.17], 0.32); } },
  "retired-innkeeper": { skin: SKIN.fair, hair: ["bald", HAIR.gray], beard: ["braided", HAIR.gray], wear: ["apron", "#7a4a34", "#e6dcc4"], right: "mug", left: "tray", bulk: 1.3 },
};

const quiver = (kit: Kit) => {
  kit.at([-0.07, 0.6, -0.13], [0, 0, -22], () => {
    kit.rod("plain", PAINT.leather, 0.035, 0.26, [0, 0, 0], { sides: 9 });
    for (let index = 0; index < 5; index++) kit.rod("cloth", index % 2 ? PAINT.linen : PAINT.red, 0.011, 0.08, [(index - 2) * 0.012, 0.26, (index % 2) * 0.02 - 0.01], { sides: 4 });
  });
};

const FEY: Record<string, Person> = {
  "goblin-minion": goblin({ wear: ["rags", "#7d6242"], right: "dagger", tall: 0.95 }),
  "goblin-warrior": goblin({ wear: ["leather", "#8a6a42", "#5a3f2a"], right: "scimitar", left: "shield", held: "#7a5a34" }),
  "goblin-boss": goblin({ wear: ["mail", "#92948f", "#8c2f2a"], hat: ["crown", PAINT.brass], right: "scimitar", left: "banner", held: "#8c2f2a", bulk: 1.12, tall: 1.06 }),
  "hobgoblin-warrior": { skin: "#b5683c", face: "orc", ears: "goblin", hair: ["ponytail", HAIR.black], hat: ["helmet", "#6c7075"], wear: ["mail", "#7c8186", "#7a2a26"], right: "sword", left: "tower-shield", held: "#7a2a26", stance: "ready", bulk: 1.1 },
  "hobgoblin-captain": { skin: "#b5683c", face: "orc", ears: "goblin", hair: ["crest", HAIR.red], wear: ["plate", "#6c7075", PAINT.gold], cloak: "#7a1f24", right: "greatsword", stance: "ready", bulk: 1.18 },
  "bugbear-warrior": { skin: "#8d5f36", hide: "fur", face: "bear", hat: ["horned", "#5f6368"], ears: "none", wear: ["leather", "#6d5a40", "#4a3626"], right: "flail", left: "shield", held: "#5a3f2a", bulk: 1.42, stance: "hunch", tall: 1.14, claws: true },
  "bugbear-stalker": { skin: "#6f4a2e", hide: "fur", face: "bear", ears: "none", wear: ["leather", "#3f3d38", "#2c2a26"], cloak: "#34332d", right: "axe", left: "axe", bulk: 1.4, stance: "hunch", tall: 1.14, claws: true, eye: "#ffb52e", burning: true },
  dryad: { skin: "#b58a5a", hide: "wood", hair: ["leaves", "#6fa048"], ears: "elf", eye: "#7ff06a", burning: true, wear: ["dress", "#5c8a40", "#c98fb0"], left: "flowers", stance: "cast", bulk: 0.9 },
  "green-hag": { skin: "#6f9150", face: "goblin", ears: "goblin", hair: ["wild", "#4f5a34"], wear: ["rags", "#5a4a38", "#3f4a2c"], right: "staff", left: "skull", stance: "hunch", claws: true, eye: "#ffd23a", burning: true },
  "sea-hag": { skin: "#6f9a92", face: "goblin", ears: "elf", hair: ["wild", "#3f6a58"], hide: "scales", wear: ["rags", "#3a4f52", "#5f7a5a"], left: "net", right: "bell", stance: "hunch", claws: true, eye: "#e8ffd0", burning: true },
  "mist-weaver": { skin: "#c6d2da", hide: "cloth", hair: ["long", "#e8eef2"], eye: "#bfe9ff", burning: true, ears: "elf", wear: ["gown", "#9fb2c0", "#dfe9ef"], stance: "arms-out", legs: "ghost", tall: 1.2, bulk: 0.82, float: 0.06, more: (kit) => both((side) => { for (let index = 0; index < 4; index++) kit.tube("cloth", "#e3edf2", [[side * 0.35, 0.74 - index * 0.012, 0.07 + index * 0.012], [side * (0.3 - index * 0.05), 0.5 - index * 0.05, 0.22], [side * (0.12 - index * 0.04), 0.3 - index * 0.07, 0.2]], [0.005, 0.002], { sides: 4 }); }) },
  satyr: { skin: SKIN.tan, hide: "skin", legs: "hooves", hair: ["curls", HAIR.brown], beard: ["goatee", HAIR.brown], ears: "elf", horns: "goat", wear: ["bare", "#6b8a44"], left: "flute", right: "bottle", tail: [0.4, "tuft"], more: (kit) => kit.loft("fur", "#6b4a30", [[0, 0.41, 0, 0.09, 1.25], [0, 0.5, 0, 0.088, 1.25]], { sides: 11 }) },
  sprite: { tall: 0.9, skin: "#cfe3a6", ears: "elf", hair: ["wild", "#d98a3a"], wear: ["dress", "#7fae4a", "#4f7a34"], wings: { kind: "fairy", color: "#c9f2ff", span: 0.42, lift: 40 }, right: "rapier", float: 0.28, head: 1.35, bulk: 0.85, stance: "ready" },
};

const GIANTS: Record<string, Person> = {
  "cloud-giant": giant({ skin: "#a9c4dc", hair: ["long", HAIR.white], beard: ["long", HAIR.white], hat: ["circlet", PAINT.gold], wear: ["robe", "#e6e9ee", "#7fa3cf"], cloak: "#9dbbe0", right: "mace", stance: "ready", eye: "#e8f6ff", burning: true }),
  "fire-giant": giant({ skin: "#4a3632", hair: ["fire", "#ff7a1f"], beard: ["fire", "#ff7a1f"], wear: ["plate", "#3b3c40", "#c9581f"], right: "greatsword", stance: "ready", bulk: 1.3, eye: "#ffb02e", burning: true }),
  "frost-giant": giant({ skin: "#8fb6cf", hair: ["braids", "#dfeaf0"], beard: ["braided", "#dfeaf0"], hat: ["horned", "#8c969e"], wear: ["fur", "#8c7a66", "#5f6f7a"], cloak: "#c9d6dc", right: "greataxe", stance: "ready", bulk: 1.28 }),
  "hill-giant": giant({ skin: "#c79a6a", hair: ["wild", HAIR.brown], beard: ["short", HAIR.brown], wear: ["rags", "#7a6244", "#5e4a34"], right: "club", left: "rock", stance: "hunch", bulk: 1.55, head: 0.86 }),
  "stone-giant": giant({ skin: "#8f8c86", hide: "stone", wear: ["bare", "#6d6456"], left: "rock", right: "club", stance: "ready", bulk: 1.16, eye: "#22201e", tall: 1.14 }),
  "storm-giant": giant({ skin: "#8f7fb5", hair: ["long", "#5a4a8c"], beard: ["long", "#5a4a8c"], hat: ["crown", PAINT.silver], wear: ["plate", "#6f86a8", PAINT.gold], cloak: "#38407a", right: "greatsword", left: "lightning", stance: "cast", eye: "#dff1ff", burning: true }),
  ogre: giant({ skin: "#b0956a", face: "orc", hair: ["bald", HAIR.black], wear: ["fur", "#6f5a44", "#4f3d2d"], right: "club", stance: "hunch", bulk: 1.55, ears: "goblin", head: 0.9 }),
  troll: { skin: "#6f8a5c", face: "goblin", ears: "goblin", hair: ["wild", "#3f4a34"], wear: ["bare", "#5e4a34"], stance: "hunch", claws: true, legs: "paws", bulk: 1.15, tall: 1.18, eye: "#ffd23a", burning: true, marks: { kind: "patches", color: "#4f6a48", tight: 1.4, much: 0.35 } },
};

const FIENDS: Record<string, Person> = {
  balor: devil({ skin: "#7a231b", bulk: 1.45, horns: "demon", wings: { kind: "bat", color: "#4a1712", span: 0.55, lift: 46, sweep: 34 }, legs: "hooves", wear: ["none", "#3a1714"], right: "greatsword", left: "whip", held: "fire", stance: "ready", more: (kit) => { kit.flame([0, 0.86, -0.06], 0.2); kit.flame([0.13, 0.78, -0.04], 0.13); kit.flame([-0.13, 0.78, -0.04], 0.13); } }),
  "barbed-devil": devil({ skin: "#8c4a34", wear: ["none", "#5a2a20"], stance: "ready", more: (kit) => { for (let index = 0; index < 46; index++) { const angle = index * 2.4; const y = 0.36 + (index / 46) * 0.44; kit.rod("plain", "#2b211e", [0.012, 0.001], 0.075, [Math.sin(angle) * 0.095, y, Math.cos(angle) * 0.075], { sides: 4, turn: [Math.cos(angle) * 70, 0, -Math.sin(angle) * 70] }); } } }),
  "bearded-devil": devil({ skin: "#5f7a4a", wear: ["bare", "#4a2f28"], right: "halberd", stance: "ready", more: (kit) => { for (let index = 0; index < 9; index++) kit.tube("skin", "#8c3a32", [[(index - 4) * 0.011, 0.845, 0.09], [(index - 4) * 0.018, 0.78, 0.13], [(index - 4) * 0.02 + 0.008, 0.71 + Math.abs(index - 4) * 0.01, 0.115]], [0.011, 0.003], { sides: 5 }); } }),
  "bone-devil": { skin: "#cbbf9e", hide: "plain", face: "skull", eye: "#ff8a2e", burning: true, horns: "devil", wear: ["none", "#cbbf9e"], bulk: 0.72, tall: 1.2, claws: true, tail: [1.2, "sting"], wings: { kind: "insect", color: "#cfc3a0", span: 0.5, lift: 38 }, stance: "hunch" },
  "chain-devil": { skin: "#9a8f8a", face: "blank", eye: "#ff4a2e", burning: true, ears: "none", wear: ["wraps", "#4a3d3a"], right: "chain", left: "chain", stance: "arms-out", more: (kit) => { for (const [y, turn] of [[0.66, 24], [0.6, -22], [0.74, -8]] as const) kit.ring("metal", PAINT.dark, 0.115, 0.013, [0, y, 0], { turn: [0, 0, turn], sides: 18 }); } },
  "horned-devil": devil({ skin: "#9c2c22", horns: "bull", wings: { kind: "bat", color: "#5a1814", span: 0.55, lift: 42, sweep: 30 }, wear: ["bare", "#2f2320"], right: "trident", bulk: 1.3, legs: "hooves", stance: "ready" }),
  "ice-devil": { skin: "#a8cbd8", hide: "scales", face: "ant", eye: "#e8fbff", burning: true, ears: "none", wear: ["none", "#8fb2c2"], right: "spear", claws: true, tail: [1.2, "spike"], bulk: 1.05, tall: 1.14, stance: "ready", more: (kit) => { for (const [x, z, turn] of [[0.08, -0.08, -24], [-0.08, -0.08, 24], [0, -0.1, 0]] as const) shard(kit, "#d6f2fb", 0.022, 0.16, [x, 0.74, z], [-28, 0, turn]); } },
  imp: devil({ tall: 0.9, head: 1.45, wear: ["none", "#5a1f1a"], wings: { kind: "bat", color: "#6b211b", span: 0.42, lift: 40 }, tail: [1.3, "sting"], float: 0.2, bulk: 0.8, stance: "hunch" }),
  quasit: { tall: 0.85, head: 1.5, skin: "#6a7a3f", face: "demon", eye: "#ffd23a", burning: true, horns: "devil", claws: true, tail: [1.2, "spike"], wear: ["none", "#4d5a2f"], legs: "bird", bulk: 0.85, stance: "hunch" },
  incubus: { skin: "#d98f7a", hair: ["short", HAIR.black], ears: "elf", horns: "demon", horn: "#2b211e", wings: { kind: "bat", color: "#6b2430", span: 0.52, lift: 40, sweep: 30 }, wear: ["leather", "#3a2430", "#1f1820"], tail: [1.1, "spike"], stance: "easy", eye: "#ff6a4a", burning: true },
  succubus: { skin: "#e0a08c", hair: ["long", "#5a1a22"], ears: "elf", horns: "ram", horn: "#2b211e", wings: { kind: "bat", color: "#5a1f38", span: 0.52, lift: 40, sweep: 30 }, wear: ["gown", "#6b1a30", "#1f1820"], tail: [1.1, "spike"], stance: "arms-out", eye: "#ff6a4a", burning: true, bulk: 0.9 },
  erinyes: { skin: "#d9a07c", hair: ["long", HAIR.black], hat: ["circlet", PAINT.gold], wings: { kind: "feather", color: "#3f2b2b", second: "#8c2f2a", span: 0.52, lift: 40, sweep: 30 }, wear: ["plate", "#8c3a30", PAINT.gold], right: "sword", left: "bow", stance: "ready", eye: "#ff8a3a", burning: true },
  "pit-fiend": devil({ skin: "#a02a1e", bulk: 1.55, horns: "bull", hide: "scales", wings: { kind: "bat", color: "#5a1712", span: 0.56, lift: 46, sweep: 34 }, wear: ["bare", "#2a1f1c"], right: "mace", left: "flame", stance: "ready", more: (kit) => both((side) => horn(kit, [[side * 0.13, 0.79, 0], [side * 0.22, 0.86, -0.02], [side * 0.25, 0.95, 0]], 0.026, "#2b211e")) }),
  glabrezu: { skin: "#8c3f3a", hide: "scales", face: "wolf", horns: "goat", ears: "none", eye: "#ffb52e", burning: true, bulk: 1.5, wear: ["none", "#5a2a28"], legs: "paws", stance: "ready", arms: 1, more: (kit) => both((side) => { kit.loft("scales", "#7a332f", [[side * 0.16, 0.77, 0, 0.055], [side * 0.36, 0.82, 0.06, 0.045], [side * 0.36, 0.72, 0.2, 0.045]], { sides: 9 }); for (const way of [1, -1]) kit.loft("scales", "#a35048", [[side * 0.36, 0.72, 0.2, 0.04], [side * (0.36 + way * 0.07), 0.71, 0.29, 0.034], [side * (0.36 + way * 0.015), 0.7, 0.39, 0.006]], { sides: 8 }); }) },
  "gnoll-warrior": { skin: "#b08a55", hide: "fur", face: "hyena", ears: "none", marks: { kind: "spots", color: "#5f4326", much: 0.32 }, wear: ["leather", "#6d5138", "#4a3626"], right: "spear", left: "shield", held: "#5a3f2a", stance: "hunch", legs: "paws", tail: [0.5, "tuft"], eye: "#e8b52e", claws: true },
  hezrou: { skin: "#6b7f45", face: "toad", ears: "none", bulk: 1.7, wear: ["none", "#4d5a34"], claws: true, stance: "hunch", marks: { kind: "spots", color: "#46552d", much: 0.35 }, head: 1.25, more: (kit) => { for (let index = 0; index < 7; index++) kit.rod("plain", PAINT.bone, [0.022, 0.001], 0.09, [0, 0.82 - index * 0.055, -0.1 - Math.sin(index * 0.5) * 0.05], { sides: 5, turn: [-60, 0, 0] }); } },
  dretch: { tall: 0.92, skin: "#9a8a6a", face: "orc", ears: "goblin", bulk: 1.65, wear: ["none", "#7a6c50"], stance: "hunch", claws: true, head: 1.2, eye: "#d6e04a", burning: true },
  lemure: { skin: "#b88a7a", face: "blank", eye: "#2a1512", ears: "none", legs: "ghost", wear: ["none", "#a5786a"], bulk: 1.45, stance: "hunch", tall: 1, more: (kit) => { kit.rock("skin", "#b08070", [0.6, 0.26, 0.56], [0, 0, 0], { smooth: true, detail: 3, rough: 0.35 }); for (let index = 0; index < 8; index++) kit.ball("skin", "#c99a8a", kit.any(0.03, 0.06), [Math.sin(index * 2.4) * 0.13, 0.3 + index * 0.05, Math.cos(index * 2.4) * 0.1], { sides: 8 }); kit.ball("plain", "#3d1a18", [0.035, 0.05, 0.02], [0, 0.82, 0.15], { sides: 9 }); } },
  marilith: { skin: "#c98a6a", hair: ["long", "#7a1f1c"], hat: ["circlet", PAINT.gold], legs: "snake", arms: 3, right: "sword", left: "scimitar", wear: ["plate", "#a5742f", "#7a1f1c"], stance: "arms-out", eye: "#ffcf3a", burning: true, marks: { kind: "stripes", color: "#7a2f28", much: 0.35 } },
  nalfeshnee: { skin: "#a57a5a", hide: "fur", face: "boar", ears: "none", bulk: 1.85, wear: ["none", "#7a5a42"], wings: { kind: "feather", color: "#5a4638", second: "#33281f", span: 0.36, lift: 48 }, legs: "hooves", claws: true, stance: "ready", eye: "#ff7a2e", burning: true, head: 1.2 },
  "night-hag": { skin: "#6f6a8c", face: "goblin", ears: "goblin", hair: ["wild", "#2a2430"], horns: "demon", wear: ["rags", "#3a3044", "#241d2c"], left: "doll", right: "orb", held: "#b06aff", stance: "hunch", claws: true, eye: "#ff4a3a", burning: true },
  oni: giant({ skin: "#4f7a9c", face: "orc", hair: ["ponytail", HAIR.black], horns: "demon", wear: ["robe", "#8c2f38", "#e0b552"], right: "halberd", claws: true, bulk: 1.35, stance: "ready", eye: "#ffe04a", burning: true }),
  rakshasa: { skin: "#d98a3a", hide: "fur", face: "cat", ears: "none", marks: { kind: "stripes", color: "#33211a", much: 0.34 }, wear: ["robe", "#8c1f3a", PAINT.gold], hat: ["circlet", PAINT.gold], right: "orb", held: "#ff9a3a", left: "cane", stance: "cast", claws: true, tail: [1.1], eye: "#b8ff4a", burning: true },
  "sahuagin-warrior": { skin: "#4f8a80", hide: "scales", face: "fish", ears: "none", wear: ["bare", "#8a6a3a"], right: "trident", left: "net", claws: true, tail: [0.8, "fin"], stance: "hunch", eye: "#1a1412", marks: { kind: "stripes", color: "#2f5a58", much: 0.3 } },
  vrock: { skin: "#8a7f70", hide: "fur", face: "vulture", ears: "none", legs: "bird", wings: { kind: "feather", color: "#6d6254", second: "#3a332b", span: 0.52, lift: 44, sweep: 30 }, wear: ["none", "#6d6254"], claws: true, stance: "hunch", bulk: 1.15, eye: "#ff5a2e", burning: true, head: 1.2 },
  lamia: { legs: "none", skin: SKIN.tan, hair: ["long", HAIR.black], hat: ["circlet", PAINT.gold], wear: ["bare", "#8c2f3a"], right: "dagger", left: "orb", held: "#ffb0d0", stance: "cast" },
  "forge-queen": giant({ skin: "#8c3a28", hair: ["long", "#2a1a18"], hat: ["crown", "#ff7a2a"], wear: ["apron", "#3a2f2e", "#7a4a2e"], right: "hammer", left: "flame", cloak: "#2a1c1a", bulk: 1.35, eye: "#ffb02e", burning: true, stance: "cast", horns: "devil", more: (kit) => { kit.around(8, 0.082, () => kit.rod("fire", "#ff8a2a", [0.012, 0.002], 0.05, [0, 1.005, 0.03], { sides: 5 })); } }),
};

const bones = (look: Person): Person => ({ skin: SKIN.bone, hide: "plain", face: "skull", eye: "#7fd0ff", burning: true, ears: "none", bulk: 0.66, head: 1.05, ...look });
const ribs = (kit: Kit, color: string = SKIN.bone) => {
  for (const [index, y] of [0.585, 0.62, 0.655, 0.69, 0.725].entries()) kit.ring("plain", color, 0.092 - Math.abs(index - 3) * 0.006, 0.0095, [0, y, 0.008], { turn: [-14, 0, 0], sides: 18 });
  for (let index = 0; index < 8; index++) kit.ball("plain", color, [0.02, 0.014, 0.018], [0, 0.48 + index * 0.038, -0.06], { sides: 6 });
  kit.box("plain", color, [0.02, 0.13, 0.014], [0, 0.6, 0.098]);
};

const DEAD: Record<string, Person> = {
  skeleton: bones({ wear: ["rags", "#6d6250"], right: "sword", left: "shield", held: "#6b4a2e", stance: "ready", more: ribs }),
  "minotaur-skeleton": bones({ horns: "bull", wear: ["bare", "#5a4a38"], right: "greataxe", stance: "ready", tall: 1.12, legs: "hooves", bulk: 0.95, head: 1.3, more: (kit) => { ribs(kit); kit.loft("plain", SKIN.bone, [[0, 0.86, 0.06, 0.055], [0, 0.83, 0.17, 0.036, 1.3]], { sides: 9 }); } }),
  lich: bones({ eye: "#8bff6a", hat: ["crown", PAINT.gold], wear: ["robe", "#3a2a4a", "#a5843a"], cloak: "#1f1a2a", right: "crystal-staff", left: "flame", held: "#8bff6a", stance: "cast", bulk: 0.9 }),
  ghast: { skin: "#8a8f78", face: "orc", ears: "goblin", wear: ["rags", "#5a4f40"], claws: true, stance: "hunch", eye: "#ff4a2e", burning: true, bulk: 1.12, hair: ["wild", "#5a5648"] },
  ghoul: { skin: "#a5a890", face: "orc", ears: "elf", wear: ["rags", "#6d5f4c"], claws: true, stance: "hunch", eye: "#ffd23a", burning: true, bulk: 0.88 },
  ghost: { skin: "#bfe0ea", hide: "glass", face: "human", hair: ["long", "#dff2f7"], legs: "ghost", wear: ["dress", "#a9d2e0", "#d6eef5"], stance: "arms-out", eye: "#ffffff", burning: true, float: 0.12, ears: "none" },
  specter: { skin: "#9fb4c9", face: "skull", eye: "#d6f0ff", burning: true, legs: "ghost", hat: ["hood", "#7f94ab"], wear: ["robe", "#7f94ab", "#5f7288"], stance: "arms-out", claws: true, float: 0.14, ears: "none", bulk: 0.85 },
  shadow: { skin: "#1d1b26", hide: "cloth", face: "blank", eye: "#c9d6ff", burning: true, legs: "ghost", wear: ["none", "#1d1b26"], claws: true, stance: "hunch", float: 0.04, ears: "none", bulk: 0.85 },
  wraith: { skin: "#15131a", face: "blank", eye: "#ff4a3a", burning: true, legs: "ghost", hat: ["hood", "#211d29"], wear: ["robe", "#262130", "#15121b"], cloak: "#15121b", right: "scythe", claws: true, float: 0.12, ears: "none", stance: "ready", tall: 1.14 },
  mummy: { skin: "#cbb88c", hide: "cloth", face: "blank", eye: "#ff9a2e", burning: true, ears: "none", wear: ["wraps", "#d6c69c"], stance: "ready", more: (kit) => { for (const [y, turn] of [[0.86, 14], [0.89, -12], [0.93, 8], [0.96, -10]] as const) kit.ring("cloth", "#d6c69c", 0.075, 0.013, [0, y, 0.012], { turn: [0, 0, turn], sides: 16 }); } },
  "mummy-lord": { skin: "#cbb88c", hide: "cloth", face: "skull", eye: "#8bff9a", burning: true, ears: "none", wear: ["wraps", "#d6c69c"], hat: ["nemes", "#2f5f8c"], cloak: "#8c6a2a", right: "staff", left: "flame", held: "green", stance: "cast", more: (kit) => { kit.ring("metal", PAINT.gold, 0.12, 0.03, [0, 0.785, 0.02], { sides: 20 }); for (let index = 0; index < 7; index++) kit.ball("plain", index % 2 ? "#2f7fa8" : "#b5322c", 0.013, [Math.sin((index - 3) * 0.4) * 0.12, 0.79, Math.cos((index - 3) * 0.4) * 0.12 + 0.04], { sides: 6 }); } },
  "ogre-zombie": giant({ skin: "#8f9a72", face: "orc", ears: "goblin", hair: ["bald", HAIR.black], wear: ["rags", "#5f5240"], right: "club", stance: "hunch", bulk: 1.55, eye: "#e8efc0", marks: { kind: "patches", color: "#6b4a42", much: 0.22 } }),
  vampire: vampire({ wear: ["coat", "#2a2028", "#8c1f2a"], stance: "cast", left: "flame", held: "violet", tall: 1.1, claws: true }),
  "vampire-spawn": vampire({ hair: ["wild", HAIR.black], wear: ["tunic", "#5a4a48", "#33282c"], claws: true, stance: "hunch", cloak: "#3a2a30" }),
  wight: { skin: "#8b98a0", face: "skull", eye: "#6fe0ff", burning: true, hair: ["long", "#c9d0d2"], ears: "none", wear: ["plate", "#5f666c", "#3a4248"], right: "sword", left: "bow", stance: "ready", cloak: "#2c343a" },
  zombie: { skin: "#93a07a", face: "human", hair: ["wild", "#4a4238"], wear: ["rags", "#6a6a58", "#4a4a40"], stance: "ready", eye: "#e8efc0", burning: true, marks: { kind: "patches", color: "#7a4a42", much: 0.2 } },
  "nameless-knight": { skin: "#0f0d12", face: "blank", ears: "none", hat: ["greathelm", "#5a5f66"], wear: ["plate", "#5a5f66", "#3a3d42"], cloak: "#3a2f33", right: "greatsword", left: "tower-shield", held: "#6d6a66", stance: "ready", bulk: 1.14, more: (kit) => kit.box("fire", "#bfe0ff", [0.08, 0.007, 0.01], [0, 0.922, 0.092], { bevel: 0, vary: 0 }) },
};

const angel = (look: Person): Person => ({ hair: ["long", "#f0dfa0"], hat: ["circlet", PAINT.gold], eye: "#fff3b0", burning: true, wings: { kind: "feather", color: "#f4efe2", second: "#d9c79a", span: 0.54, lift: 42, sweep: 30 }, stance: "ready", float: 0.08, more: halo, ...look });
const halo = (kit: Kit) => {
  kit.ring("fire", "#ffe89a", 0.095, 0.009, [0, 1.09, 0], { sides: 24 });
  kit.light([0, 1.1, 0]);
};

const OTHERS: Record<string, Person> = {
  deva: angel({ skin: "#c9d6dc", wear: ["robe", "#e9e2cc", PAINT.gold], right: "mace" }),
  planetar: angel({ skin: "#8fc2a2", hair: ["bald", HAIR.white], wear: ["plate", "#d9c27a", "#f4efe2"], right: "greatsword", bulk: 1.2 }),
  solar: angel({ skin: "#d6a552", hair: ["curls", "#fff2c0"], wear: ["plate", PAINT.gold, "#fff6df"], cloak: "#f7efd8", right: "greatsword", left: "bow", bulk: 1.25 }),
  // The made.
  "animated-armor": { skin: "#0f0d12", face: "blank", ears: "none", hat: ["plume", PAINT.steel], wear: ["plate", PAINT.steel, PAINT.brass], right: "sword", stance: "ready", eye: "#7cc4ff", burning: true, bulk: 1.08 },
  "clay-golem": giant({ skin: "#b5754c", hide: "skin", face: "blank", eye: "#ffe08a", burning: true, ears: "none", wear: ["none", "#a5683f"], bulk: 1.65, stance: "ready", more: (kit) => { for (const [x, y] of [[0, 0.72], [0.05, 0.66], [-0.05, 0.66], [0, 0.6]] as const) kit.ring("fire", "#ffcf6a", 0.022, 0.005, [x, y, 0.158], { turn: [84, 0, 0], sides: 10 }); } }),
  "flesh-golem": giant({ skin: "#93a583", face: "orc", ears: "round", hair: ["short", HAIR.black], wear: ["rags", "#4a4238"], bulk: 1.5, stance: "ready", marks: { kind: "patches", color: "#b58a78", much: 0.38 }, more: (kit) => { both((side) => kit.rod("metal", PAINT.iron, 0.012, 0.04, [side * 0.075, 0.85, 0.01], { turn: [0, 0, -side * 90], sides: 7 })); for (const [x, y, turn] of [[0.04, 0.72, 30], [-0.06, 0.64, -40]] as const) for (let index = 0; index < 5; index++) kit.box("plain", "#2a1f1c", [0.024, 0.004, 0.008], [x + index * 0.012, y + index * 0.012 * Math.tan((turn * Math.PI) / 180), 0.143], { bevel: 0, turn: [0, 0, turn + 90] }); } }),
  "iron-golem": giant({ skin: "#7a7f86", hide: "metal", face: "blank", hat: ["greathelm", "#6c7178"], ears: "none", wear: ["plate", "#7a7f86", "#b5732e"], right: "greatsword", bulk: 1.6, stance: "ready", more: (kit) => { kit.ball("fire", "#ff8a2a", [0.035, 0.05, 0.02], [0, 0.69, 0.185], { sides: 9 }); kit.box("fire", "#ff8a2a", [0.1, 0.012, 0.01], [0, 0.915, 0.094], { bevel: 0 }); } }),
  "shield-guardian": giant({ skin: "#8a6a4a", hide: "wood", face: "blank", hat: ["helmet", PAINT.brass], eye: "#6fd0ff", burning: true, ears: "none", wear: ["plate", "#a58a5a", "#5f666c"], left: "tower-shield", held: "#4a6a8c", right: "mace", bulk: 1.55, stance: "ready", more: (kit) => { kit.ball("fire", "#6fd0ff", 0.03, [0, 0.69, 0.178], { sides: 10 }); kit.ring("metal", PAINT.gold, 0.042, 0.01, [0, 0.69, 0.175], { turn: [90, 0, 0], sides: 14 }); } }),
  "stone-golem": giant({ skin: "#9a958b", hide: "stone", face: "stone", eye: "#8fd6ff", burning: true, ears: "none", wear: ["none", "#8b867c"], bulk: 1.7, stance: "ready", hat: ["headband", "#6f6a61"], more: (kit) => { for (const [y, turn] of [[0.5, 0], [0.66, 0]] as const) kit.ring("stone", "#77726a", 0.158, 0.02, [0, y, 0], { turn: [0, 0, turn], sides: 16 }); } }),
  homunculus: { tall: 0.85, skin: "#b58a6a", face: "goblin", ears: "goblin", head: 1.6, bulk: 0.75, wear: ["none", "#a57a5a"], wings: { kind: "bat", color: "#8c5a48", span: 0.44, lift: 36 }, claws: true, stance: "hunch", tail: [0.8], eye: "#ffe04a", burning: true, float: 0.12 },
  // Elementals with somebody inside.
  "azer-sentinel": { skin: "#b5632e", hide: "metal", hair: ["fire", "#ff8a2a"], beard: ["fire", "#ff8a2a"], wear: ["mail", "#a5742f", "#5a2f1f"], right: "hammer", left: "shield", held: "#7a3a1f", bulk: 1.35, tall: 0.95, head: 1.15, stance: "ready", eye: "#ffe08a", burning: true },
  djinni: giant({ skin: "#6fa0c9", hair: ["ponytail", HAIR.black], beard: ["goatee", HAIR.black], ears: "elf", legs: "ghost", wear: ["bare", "#d9a83a"], right: "scimitar", stance: "crossed", bulk: 1.25, float: 0.06, eye: "#ffffff", burning: true, more: (kit) => both((side) => kit.ring("metal", PAINT.gold, 0.045, 0.011, [side * 0.185, 0.64, 0.045], { turn: [30, 0, side * 40], sides: 14 })) }),
  efreeti: giant({ skin: "#b5381f", face: "demon", hair: ["ponytail", HAIR.black], horns: "demon", ears: "elf", legs: "ghost", wear: ["bare", "#f0a02e"], right: "scimitar", left: "flame", stance: "cast", bulk: 1.3, float: 0.05, eye: "#ffe04a", burning: true, more: (kit) => { kit.flame([0, 0.02, 0], 0.24); kit.flame([0.09, 0.12, 0.02], 0.15); kit.flame([-0.09, 0.12, -0.02], 0.15); } }),
  gargoyle: { skin: "#84817a", hide: "stone", face: "demon", ears: "elf", horns: "demon", horn: "#6a675f", wings: { kind: "bat", color: "#74716a", span: 0.52, lift: 42, sweep: 30 }, wear: ["none", "#84817a"], claws: true, tail: [1, "spike"], stance: "hunch", eye: "#ff7a2e", burning: true, bulk: 1.15 },
  "dust-mephit": mephit("#b5a27a", "#d6c69c"),
  "ice-mephit": mephit("#a8d6e8", "#e3f6fb", { more: (kit) => { for (const x of [-0.08, 0, 0.08]) shard(kit, "#e3f6fb", 0.018, 0.13, [x, 0.78, -0.06], [-26, 0, -x * 260]); } }),
  "magma-mephit": mephit("#4a2f2a", "#ff7a2a", { more: (kit) => { for (const [x, y, turn] of [[0.03, 0.66, 30], [-0.04, 0.6, -24], [0.02, 0.54, 70]] as const) kit.box("fire", "#ff8a2a", [0.012, 0.1, 0.014], [x, y, 0.086], { turn: [0, 0, turn], bevel: 0 }); kit.flame([0, 0.97, 0], 0.13); } }),
  "steam-mephit": mephit("#c9d6da", "#eef5f6", { more: (kit) => { for (let index = 0; index < 7; index++) kit.ball("glass", "#eef5f6", kit.any(0.04, 0.07), [Math.sin(index * 2.4) * 0.16, 0.95 + index * 0.035, Math.cos(index * 2.4) * 0.12], { sides: 9 }); } }),
  magmin: { tall: 0.9, skin: "#4a2a22", hide: "stone", face: "flame", ears: "none", head: 1.3, wear: ["none", "#4a2a22"], stance: "arms-out", bulk: 1.2, more: (kit) => { for (const [x, y, turn] of [[0.04, 0.7, 34], [-0.05, 0.62, -28], [0.02, 0.53, 64], [0.06, 0.58, 10]] as const) kit.box("fire", "#ff8a2a", [0.016, 0.12, 0.016], [x, y, 0.108], { turn: [0, 0, turn], bevel: 0 }); both((side) => kit.flame([side * 0.35, 0.75, 0.06], 0.13)); } },
  "merfolk-skirmisher": { skin: "#c9a07c", hair: ["long", "#2f7f78"], legs: "fish", wear: ["bare", "#3f8f8a"], right: "trident", left: "shield", held: "#d9c79a", stance: "ready", ears: "elf" },
  salamander: { skin: "#b5381f", hide: "scales", face: "dragon", ears: "none", legs: "snake", wear: ["none", "#8c2a18"], right: "trident", bulk: 1.15, stance: "ready", eye: "#ffe04a", burning: true, more: (kit) => { for (let index = 0; index < 5; index++) kit.flame([0, 0.5 + index * 0.075, -0.09], 0.1); } },
  "invisible-stalker": { skin: "#d6e8f0", hide: "glass", face: "blank", eye: "#ffffff", burning: true, ears: "none", legs: "ghost", wear: ["none", "#c9e0ea"], stance: "arms-out", claws: true, float: 0.08, bulk: 1.2, more: (kit) => { for (let index = 0; index < 3; index++) kit.ring("glass", "#eaf6fb", 0.2 + index * 0.07, 0.009, [0, 0.3 + index * 0.2, 0], { turn: [12 - index * 10, 0, 14 * (index - 1)], sides: 30 }); } },
  // Monsters.
  doppelganger: { skin: "#b9b6b0", face: "blank", eye: "#f2f0e0", burning: true, ears: "none", wear: ["none", "#a8a59f"], stance: "ready", bulk: 0.86, claws: true, tall: 1.1, more: (kit) => { kit.ball("skin", "#d9a47c", [0.056, 0.07, 0.016], [0.15, 0.64, 0.22], { sides: 11 }); } },
  ettercap: { skin: "#8a7a9a", hide: "fur", face: "ant", ears: "none", wear: ["none", "#6d5f7d"], claws: true, stance: "hunch", bulk: 1.12, eye: "#ffb02e", legs: "paws", more: (kit) => { for (let index = 0; index < 4; index++) kit.tube("cloth", "#f0ede6", [[0.22, 0.42, 0.18], [0.26 + index * 0.03, 0.22, 0.24], [0.2 + index * 0.06, 0.01, 0.3]], 0.004, { sides: 4 }); } },
  harpy: { skin: "#c99a7a", hair: ["wild", "#6d4a3a"], legs: "bird", wings: { kind: "feather", color: "#8a6a4a", second: "#4a3626", span: 0.54, lift: 40, sweep: 24 }, wear: ["fur", "#8a6a4a", "#5a4230"], claws: true, right: "club", eye: "#ffd23a", stance: "hunch" },
  medusa: { skin: "#8fae7a", hair: ["snakes", "#5f8a4a"], wear: ["gown", "#3f5a6b", PAINT.gold], right: "bow", eye: "#ffe04a", burning: true, ears: "elf", more: (kit) => quiver(kit) },
  merrow: giant({ skin: "#5f8a7a", hide: "scales", face: "fish", hair: ["wild", "#2f4a42"], ears: "none", legs: "fish", wear: ["none", "#4a7568"], right: "spear", claws: true, bulk: 1.35, stance: "ready", eye: "#1a1412" }),
  "minotaur-of-baphomet": giant({ skin: "#6d4630", hide: "fur", face: "bull", ears: "none", horns: "bull", legs: "hooves", wear: ["bare", "#7a2a26"], right: "greataxe", bulk: 1.5, stance: "ready", tail: [1, "tuft"], eye: "#ff5a2e", burning: true, head: 1.05 }),
  werebear: lycanthrope({ skin: "#6b4a30", face: "bear", bulk: 1.6, right: "axe" }),
  wereboar: lycanthrope({ skin: "#7a5f48", face: "boar", bulk: 1.5, right: "hammer", legs: "hooves" }),
  wererat: lycanthrope({ skin: "#8a7a68", face: "rat", bulk: 0.95, tall: 1, right: "rapier", tail: [1.2], wear: ["leather", "#5a5248", "#3d342c"] }),
  weretiger: lycanthrope({ skin: "#d98a3a", face: "cat", marks: { kind: "stripes", color: "#33211a", much: 0.34 }, right: "scimitar", tail: [1.1] }),
  werewolf: lycanthrope({ skin: "#6a625a", face: "wolf", tail: [0.7, "tuft"] }),
  grimlock: { skin: "#a8a89c", face: "blank", ears: "goblin", hair: ["wild", "#3a342e"], wear: ["rags", "#5f5244"], right: "club", stance: "hunch", bulk: 1.12 },
  "kobold-warrior": { tall: 0.95, skin: "#b0552f", hide: "scales", face: "dragon", ears: "none", head: 1.3, wear: ["leather", "#7d6242", "#4f3a28"], right: "dagger", left: "shield", held: "#7a5a34", tail: [0.8], claws: true, stance: "hunch", bulk: 0.9 },
  "half-dragon": { skin: "#a5322a", hide: "scales", face: "dragon", ears: "none", wear: ["plate", "#6c7178", PAINT.gold], right: "greatsword", tail: [1.1, "spike"], wings: { kind: "bat", color: "#7a241e", span: 0.5, lift: 42, sweep: 30 }, claws: true, stance: "ready", bulk: 1.2, eye: "#ffcf3a", burning: true, head: 1.15 },
};

function mephit(color: string, second: string, look: Partial<Person> = {}): Person {
  return { tall: 0.88, head: 1.4, skin: color, hide: "scales", face: "demon", ears: "goblin", horns: "devil", horn: second, wings: { kind: "bat", color: mix(color, second, 0.5), second: shade(color, 0.8), span: 0.44, lift: 38 }, wear: ["none", color], claws: true, tail: [0.8, "spike"], float: 0.2, bulk: 0.85, stance: "hunch", eye: second, burning: true, ...look };
}

/** Two heads that never agree. */
const ettin: Build = (kit) => {
  const skin = "#a5866a";
  person(kit, giant({ skin, face: "blank", wear: ["fur", "#6d5a48", "#4a3a2c"], right: "axe", left: "mace", bulk: 1.7, stance: "ready", head: 0.02, ears: "none" }));
  for (const [x, turn, hair] of [[-0.13, -16, HAIR.black], [0.13, 16, HAIR.red]] as const) {
    kit.loft("skin", skin, [[x * 0.5, 0.84, 0, 0.06], [x, 0.95, 0.01, 0.045]], { sides: 9 });
    kit.at([x, 1.02, 0.03], [0, turn, 0], () => headOf(kit, { skin, face: "orc", hair: ["wild", hair], beard: ["short", hair], ears: "goblin" }), 0.98);
  }
  kit.fit(1, 1.3, 0, 1);
};

export const PEOPLE: Record<string, Build> = {
  ...Object.fromEntries(Object.entries({ ...HUMANOIDS, ...FEY, ...GIANTS, ...FIENDS, ...DEAD, ...OTHERS }).filter(([id]) => id !== "lamia").map(([id, look]) => [id, human(look)])),
  ettin,
};
export const LAMIA = FIENDS.lamia as Person;
