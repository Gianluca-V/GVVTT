import type { Condition, Power, RolledDamageType, SKILL_ABILITY, Strike, Ability } from "@gvvtt/rules";
import { all, motes, shape, type Tint } from "./brush";
import {
  arcs, beam, blast, blink, burning, circle, cloud, cone, dome, fall, field, flash, ground, type Hue,
  impact, LANDED, mark, missile, pillar, RAINBOW, READY, rise, scatter, strikeDown, summon, symbol,
  volley, wall, waves, wrap,
} from "./moves";
import type { Recipe } from "./spells";
import type { Layer, Sprite } from "./types";

type Parts = readonly (Layer | readonly Layer[])[];
const on = (...parts: Parts): Recipe => all(...parts);
const away = (ahead: number, ...parts: Parts): Recipe => ({ ...all(...parts), ahead });

export const DAMAGE_HUES: Readonly<Record<RolledDamageType, Tint>> = {
  acid: "acid",
  bludgeoning: "dust",
  chosen: "arcane",
  cold: "cold",
  fire: "fire",
  force: "force",
  lightning: "lightning",
  necrotic: "necrotic",
  piercing: "physical",
  poison: "poison",
  psychic: "psychic",
  radiant: "radiant",
  slashing: "physical",
  thunder: "thunder",
};

/** What flies off when each kind of damage arrives. */
const DAMAGE_SPRITES: Readonly<Record<RolledDamageType, Sprite>> = {
  acid: "bubble",
  bludgeoning: "stone",
  chosen: "star",
  cold: "snow",
  fire: "flame",
  force: "spark",
  lightning: "spark",
  necrotic: "skull",
  piercing: "drop",
  poison: "bubble",
  psychic: "star",
  radiant: "star",
  slashing: "drop",
  thunder: "shard",
};
const PHYSICAL: ReadonlySet<RolledDamageType> = new Set(["bludgeoning", "piercing", "slashing"]);

/** Some damage arrives to somebody. */
export function hitOf(types: readonly RolledDamageType[], isCritical = false): Recipe {
  const damage: readonly RolledDamageType[] = types.length ? types : ["bludgeoning"];
  const size = isCritical ? 1.5 : 1;
  return on(
    damage.slice(0, 3).flatMap((type, index) => {
      const start = 0.05 + index * 0.12;
      const hue = DAMAGE_HUES[type];
      return [
        ...impact(hue, start, { size, count: 20 }),
        ...scatter(PHYSICAL.has(type) && type !== "bludgeoning" ? "blood" : hue, DAMAGE_SPRITES[type], "target", { start, count: isCritical ? 26 : 14, size: 0.09 }),
        ...(type === "fire" ? burning("fire", "target", { start, lasts: 0.5 }) : []),
      ];
    }),
    isCritical ? [...waves("blood", 1.8, "target", { start: 0.05, count: 2 }), ...symbol("skull", ["#ffffff", "#ff8a7a", "#8a1018"], "target", { start: 0.1, size: 0.5 })] : [],
  );
}

/** What each blow looks like. Its damage colors it, unless it is only strength and steel. */
export function strikeEffect(strike: Strike, types: readonly RolledDamageType[]): Recipe {
  const special = types.find((type) => !PHYSICAL.has(type));
  const hue: Tint = special ? DAMAGE_HUES[special] : "physical";
  const more = special
    ? scatter(hue, DAMAGE_SPRITES[special], "target", { start: 0.3, count: 16, size: 0.09 })
    : [];
  const melee = (...parts: Parts) => away(1, ...parts, more);
  switch (strike) {
    case "bite":
      return melee(mark("bite", special ? hue : ["#ffffff", "#f0e4d0", "#c02c2c"], 0.05, { size: 0.75 }), scatter("blood", "drop", "target", { start: 0.22, count: 14 }));
    case "claw":
      return melee(mark("claws", special ? hue : ["#ffffff", "#ff8a7a", "#a81820"], 0.05, { size: 0.75 }), scatter("blood", "drop", "target", { start: 0.2, count: 12 }));
    case "slash":
      return melee(mark("slash", hue, 0.05, { size: 0.85 }), scatter(hue, "spark", "target", { start: 0.22, count: 14 }));
    case "thrust":
      return melee(beam(hue, { start: 0.05, lasts: 0.3, width: 0.07 }), impact(hue, 0.15, { size: 0.7, count: 16 }));
    case "blow":
      return melee(impact(special ? hue : "dust", 0.12, { size: 1.1, sprite: "stone", count: 12 }), waves(hue, 1.1, "target", { start: 0.12, count: 2 }));
    case "lash":
      return melee(arcs(special ? hue : ["#ffffff", "#c8a890", "#5a4434"], { start: 0.05, lasts: 0.4, count: 1, stray: 0.5, width: 0.1 }), impact(hue, 0.2, { size: 0.8 }));
    case "touch":
      return melee(symbol("hand", hue, "target", { start: 0.05, lasts: 0.9, size: 0.4 }), wrap(hue, "spark", "target", { start: 0.1, lasts: 0.4 }), impact(hue, 0.35, { size: 0.8 }));
    case "shot":
      return away(6, missile(hue, { start: 0.1, time: 0.32, sprite: "arrow", trail: "soft", size: 0.26, glow: 0.5 }), impact(hue, 0.42, { size: 0.7, count: 14 }), more);
    case "throw":
      return away(4, missile(special ? hue : "earth", { start: 0.1, time: 0.5, arc: 1, sprite: special ? DAMAGE_SPRITES[special] : types[0] === "bludgeoning" ? "stone" : "blade", trail: "smoke", size: 0.28, spin: 14, glow: 0.3 }), impact(hue, 0.6, { size: 0.9, sprite: special ? "spark" : "stone", count: 14 }), more);
    case "ray":
      return away(6, beam(hue, { start: 0.1, lasts: 0.5, width: 0.22 }), impact(hue, 0.2), more);
  }
}

const THEMES: Readonly<Record<Power["theme"], { hue: Hue; sprite: Sprite; sign?: Sprite }>> = {
  acid: { hue: "acid", sprite: "bubble" },
  bludgeoning: { hue: "dust", sprite: "stone" },
  cold: { hue: "cold", sprite: "snow" },
  fire: { hue: "fire", sprite: "flame" },
  force: { hue: "force", sprite: "spark" },
  lightning: { hue: "lightning", sprite: "spark" },
  necrotic: { hue: "necrotic", sprite: "skull" },
  piercing: { hue: "physical", sprite: "shard" },
  poison: { hue: "poison", sprite: "bubble" },
  psychic: { hue: "psychic", sprite: "star" },
  radiant: { hue: "radiant", sprite: "star" },
  slashing: { hue: "physical", sprite: "blade" },
  thunder: { hue: "thunder", sprite: "shard" },
  banish: { hue: "violet", sprite: "rune", sign: "lock" },
  blind: { hue: "shadow", sprite: "smoke", sign: "eye" },
  charm: { hue: "charm", sprite: "heart", sign: "heart" },
  curse: { hue: "necrotic", sprite: "rune", sign: "skull" },
  dark: { hue: "shadow", sprite: "smoke" },
  fear: { hue: ["#e0b0ff", "#5a1c7a", "#12041c"], sprite: "skull", sign: "skull" },
  grab: { hue: "earth", sprite: "stone", sign: "hand" },
  heal: { hue: "heal", sprite: "cross", sign: "heart" },
  leap: { hue: "wind", sprite: "up" },
  magic: { hue: "arcane", sprite: "rune" },
  mind: { hue: "mind", sprite: "eye", sign: "eye" },
  plant: { hue: "nature", sprite: "leaf" },
  push: { hue: "wind", sprite: "soft", sign: "arrow" },
  rage: { hue: "blood", sprite: "flame", sign: "alert" },
  roar: { hue: "thunder", sprite: "soft", sign: "alert" },
  rush: { hue: "dust", sprite: "smoke" },
  sand: { hue: ["#f0d3a0", "#c89a62", "#8a6238"], sprite: "dot" },
  shift: { hue: "nature", sprite: "smoke", sign: "mask" },
  sleep: { hue: "dream", sprite: "sleep", sign: "sleep" },
  slow: { hue: "dream", sprite: "down", sign: "down" },
  stone: { hue: "earth", sprite: "stone", sign: "lock" },
  stun: { hue: "gold", sprite: "star", sign: "star" },
  summon: { hue: "arcane", sprite: "rune" },
  swarm: { hue: ["#4a3a20", "#1c1408"], sprite: "dot" },
  teleport: { hue: "violet", sprite: "spark" },
  vanish: { hue: "steam", sprite: "smoke" },
  ward: { hue: "ward", sprite: "shield", sign: "shield" },
  water: { hue: "water", sprite: "drop" },
  weaken: { hue: "shadow", sprite: "down", sign: "down" },
  web: { hue: ["#ffffff", "#dfe4e8", "#aab0b8"], sprite: "soft" },
  wind: { hue: "wind", sprite: "soft" },
};

/** Sprites that cover what is behind instead of shining. */
const isMatter = (sprite: Sprite) => ["smoke", "stone", "dot", "leaf"].includes(sprite);

/** What a creature does, as big as it is. */
export function powerEffect({ reach, theme }: Power): Recipe {
  const { hue, sprite, sign } = THEMES[theme];
  const glow = isMatter(sprite) ? 0.1 : 0.7;
  const signed = (start: number) => (sign ? symbol(sign, hue, "target", { start, size: 0.44 }) : []);
  switch (theme) {
    case "teleport":
      return on(blink(hue, "self", 0.15), blink(hue, "target", 0.7));
    case "vanish":
      return on(cloud(hue, 1, { on: "self", glow: 0.3 }), shape("dome", hue, [0.7, 0.05], { start: READY, lasts: 1.2, fade: [0.1, 0.3] }));
    case "summon":
      return away(2, summon(hue, sprite, 1.2));
    case "heal":
      return on(pillar(hue), rise(hue, "cross"), signed(READY));
    case "ward":
      return on(dome(hue, 0.75, "self", { fixed: false }), symbol("shield", hue, "self"));
    case "shift":
      return on(wrap(hue, "smoke", "self", { glow: 0.3, size: 0.28, count: 40 }), flash("fey", 1.2, 1, "self"), symbol("mask", hue, "self"));
    case "rage":
      return on(burning(hue, "self", { width: 0.45, height: 1.3 }), waves(hue, 2), symbol("alert", hue, "self"));
    case "rush":
    case "leap":
      return on(scatter("dust", "smoke", "self", { glow: 0, size: 0.18, count: 34 }), waves("wind", 1.6, "self", { count: 2 }), beam("wind", { width: 0.05, lasts: 0.4 }), impact("dust", LANDED - 0.2, { sprite: "stone", count: 10 }));
    case "roar":
      if (reach !== "cone") return on(waves(hue, 5, "self", { count: 5, every: 0.12, width: 0.3 }), flash(hue, 1.4, READY, "self"), symbol("alert", hue, "self"));
      break;
    case "web":
      return away(4, volley(hue, "soft", 24, { size: 0.05, stretch: 0.1 }), ground("web", hue, 2, { start: LANDED - 0.2, glow: 0.25 }));
    case "dark":
      if (reach !== "cone") return on(cloud(["#1c1430", "#0a0612", "#000000"], 3, { on: "self", alpha: 0.9, glow: 0 }), ground("shade", ["#1c0c2c", "#000000"], 3, { on: "self", glow: 0 }));
      break;
  }
  switch (reach) {
    case "cone":
      return away(3, cone(hue, 6, { sprite: "smoke", glow: glow / 2, count: 90, size: 0.34, alpha: 0.4 }), cone(hue, 6, { sprite, glow, count: isMatter(sprite) ? 170 : sprite === "flame" ? 240 : 130, size: isMatter(sprite) ? 0.14 : 0.2 }), cone(hue, 6, { sprite: "spark", count: 50 }), sign ? signed(0.9) : []);
    case "line":
      return away(6, theme === "lightning" ? arcs(hue, { count: 5, lasts: 0.8, width: 0.24 }) : cone(hue, 8, { sprite, glow, wide: 0.14, count: 190, size: 0.08, lasts: 0.9 }), beam(hue, { width: 0.26, lasts: 0.7 }), impact(hue, READY + 0.25, { size: 1.2 }));
    case "burst":
      return away(0, waves(hue, 4, "target", { count: 2 }), blast(hue, 3.4, { start: READY, sprite, count: 130, glow }), signed(0.7));
    case "single":
      return away(3, beam(hue, { width: 0.09, lasts: 0.5 }), wrap(hue, sprite, "target", { glow, count: 18, size: 0.12 }), impact(hue, READY + 0.3), signed(READY + 0.3));
    case "self":
      return on(circle(hue, { start: 0.1, radius: 0.9 }), rise(hue, sprite, "self", { glow, size: 0.11 }), sign ? symbol(sign, hue, "self", { size: 0.44 }) : waves(hue, 1.6));
  }
}

/** What comes over somebody and stays on them. */
export const CONDITIONS: Readonly<Record<Condition | "exhaustion", Recipe>> = {
  blinded: on(cloud("shadow", 0.6, { glow: 0, alpha: 0.8 }), symbol("eye", "shadow")),
  burning: on(burning("fire", "target", { start: 0.05, lasts: 1.5, width: 0.4, count: 50 }), scatter("fire", "spark", "target", { start: 0.1 })),
  charmed: on(wrap("charm", "heart", "target", { count: 9, size: 0.11 }), rise("charm", "heart"), symbol("heart", "charm")),
  deafened: on(waves("thunder", 1.2, "target"), scatter("thunder", "note", "target", { count: 8, size: 0.11 }), symbol("note", "smoke")),
  exhaustion: on(fall("smoke", "down", "target", { glow: 0.3, count: 9, size: 0.12 }), rise("smoke", "smoke", "target", { glow: 0, size: 0.14 }), symbol("sleep", "smoke")),
  frightened: on(wrap(["#e0b0ff", "#5a1c7a", "#12041c"], "smoke", "target", { glow: 0.1, size: 0.2 }), waves("shadow", 1.1, "target"), symbol("alert", "psychic")),
  grappled: on(wrap("earth", "hand", "target", { count: 6, size: 0.15 }), symbol("hand", "earth", "target", { size: 0.42 })),
  incapacitated: on(wrap("gold", "spark", "target"), fall("smoke", "down", "target", { count: 7, glow: 0.4, size: 0.11 }), symbol("lock", "smoke")),
  invisible: on(cloud("steam", 0.7, { glow: 0.4 }), shape("dome", "illusion", [0.65, 0.04], { on: "target", start: READY, lasts: 1.2, fade: [0.1, 0.3] })),
  paralyzed: on(arcs("gold", { lasts: 0.8 }), pillar("gold", "target", { height: 1.1 }), wrap("gold", "lock", "target", { count: 5, size: 0.13 }), symbol("lock", "gold")),
  petrified: on(wrap("earth", "stone", "target", { count: 36, glow: 0, size: 0.1 }), ground("cracks", "earth", 0.9, { glow: 0 }), scatter("dust", "smoke", "target", { start: 0.9, glow: 0, size: 0.18 }), symbol("stone", "earth")),
  poisoned: on(rise("poison", "bubble", "target", { count: 20 }), cloud("poison", 0.6, { glow: 0.2 }), symbol("skull", "poison")),
  prone: on(impact("dust", 0.1, { sprite: "stone", count: 10 }), scatter("dust", "smoke", "target", { start: 0.1, glow: 0, size: 0.2 }), symbol("down", "dust", "target", { start: 0.1 })),
  restrained: on(ground("web", "physical", 0.9, { glow: 0.4 }), wrap("physical", "lock", "target", { count: 7, size: 0.12 }), symbol("lock", "physical")),
  stunned: on(wrap("gold", "star", "target", { count: 10, size: 0.13, lasts: 1.3 }), impact("gold", 0.1, { size: 0.9 }), symbol("star", "gold")),
  unconscious: on(rise("dream", "sleep", "target", { count: 6, size: 0.14, lasts: 1.4 }), cloud("dream", 0.7, { glow: 0.3, alpha: 0.35 }), symbol("sleep", "dream", "target", { size: 0.44 })),
};
/** A state that is not in the manual. */
export const OTHER_STATE: Recipe = on(wrap("violet", "rune", "target", { count: 9, size: 0.11 }), waves("violet", 1, "target", { count: 2 }), symbol("alert", "violet"));

export const HEALTH: Readonly<Record<"damage" | "healing" | "temporary" | "fall", Recipe>> = {
  damage: on(flash("blood", 0.7, 0.05), scatter("blood", "drop", "target", { start: 0.05, count: 18 }), shape("ring", "blood", [0.3, 0.7], { on: "target", start: 0.05, lasts: 0.45, width: 0.3 })),
  healing: on(rise("heal", "cross", "target", { start: 0.05 }), motes("heal", 16, { on: "target", start: 0.05, lasts: 0.8, life: [0.6, 1.1] }), shape("light", "heal", [0.7, 0.8], { on: "target", start: 0.05, lasts: 1.2 })),
  temporary: on(dome("ward", 0.62, "target", { start: 0.05, lasts: 1.2, fixed: false }), rise("ward", "shield", "target", { start: 0.1, count: 7, size: 0.11 })),
  fall: on(ground("water", "blood", 0.9, { start: 0.1, glow: 0 }), scatter("blood", "drop", "target", { start: 0.05, count: 34 }), scatter("dust", "smoke", "target", { start: 0.1, glow: 0, size: 0.2 }), symbol("skull", ["#ffffff", "#d8c8c0", "#5a1c1c"], "target", { start: 0.2, size: 0.5, lasts: 1.8 })),
};

type Skill = keyof typeof SKILL_ABILITY;
const ABILITY_LOOKS: Readonly<Record<Ability, readonly [Hue, Sprite]>> = {
  str: ["fire", "up"],
  dex: ["wind", "feather"],
  con: ["earth", "heart"],
  int: ["arcane", "book"],
  wis: ["nature", "eye"],
  cha: ["gold", "star"],
};

/** A test is a small thing that happens often: one sign and a breath of its color. */
const sign = (sprite: Sprite, hue: Hue, more: Parts = []) =>
  on(symbol(sprite, hue, "self", { start: 0.05, size: 0.3, lasts: 1.3 }), rise(hue, "spark", "self", { start: 0.05, count: 10, lasts: 0.4 }), more.flat());

export const ABILITY_TESTS = Object.fromEntries(
  Object.entries(ABILITY_LOOKS).map(([ability, [hue, sprite]]) => [ability, sign(sprite, hue)]),
) as Readonly<Record<Ability, Recipe>>;
export const SAVES = Object.fromEntries(
  Object.entries(ABILITY_LOOKS).map(([ability, [hue, sprite]]) => [
    ability,
    on(dome(hue, 0.65, "self", { start: 0.05, lasts: 1, fixed: false }), symbol("shield", hue, "self", { start: 0.05, lasts: 1.2, size: 0.32 }), rise(hue, sprite, "self", { start: 0.1, count: 6, size: 0.09 })),
  ]),
) as Readonly<Record<Ability, Recipe>>;

export const SKILLS: Readonly<Record<Skill, Recipe>> = {
  acrobatics: sign("feather", "wind", [wrap("wind", "soft", "self", { start: 0.05, count: 30, size: 0.04 })]),
  "animal-handling": sign("leaf", "nature", [rise("charm", "heart", "self", { start: 0.1, count: 5 })]),
  arcana: sign("rune", "arcane", [circle("arcane", { start: 0.05, radius: 0.7 })]),
  athletics: sign("up", "fire", [waves("dust", 1, "self", { start: 0.05, count: 2 })]),
  deception: sign("mask", "violet", [wrap("shadow", "smoke", "self", { start: 0.05, count: 14, glow: 0.1, size: 0.14 })]),
  history: sign("book", "earth", [rise("gold", "rune", "self", { start: 0.1, count: 7 })]),
  insight: sign("eye", "mind", [waves("mind", 1.4, "self", { start: 0.05, count: 2 })]),
  intimidation: sign("skull", "blood", [burning("blood", "self", { start: 0.05, lasts: 0.7, width: 0.4 })]),
  investigation: sign("question", "gold", [scatter("gold", "spark", "self", { start: 0.1, count: 14 })]),
  medicine: sign("cross", "heal", [rise("heal", "heart", "self", { start: 0.1, count: 5 })]),
  nature: sign("leaf", "green", [ground("growth", "nature", 0.8, { on: "self", start: 0.05, lasts: 1.3, glow: 0.2 })]),
  perception: sign("eye", "gold", [waves("gold", 3, "self", { start: 0.05 })]),
  performance: sign("note", "charm", [scatter("gold", "note", "self", { start: 0.1, count: 9, size: 0.1 })]),
  persuasion: sign("heart", "gold", [waves("charm", 1.2, "self", { start: 0.05, count: 2 })]),
  religion: sign("wings", "radiant", [pillar("radiant", "self", { start: 0.05, lasts: 1, height: 1.2 })]),
  "sleight-of-hand": sign("hand", "steam", [scatter("gold", "circle", "self", { start: 0.2, count: 8, size: 0.06 })]),
  stealth: on(cloud("shadow", 0.8, { on: "self", start: 0.05, lasts: 0.8, glow: 0, alpha: 0.7 }), symbol("mask", "shadow", "self", { start: 0.2, size: 0.3 })),
  survival: sign("arrow", "nature", [scatter("nature", "leaf", "self", { start: 0.1, count: 9 })]),
};

export const INITIATIVE: Recipe = on(waves("gold", 1.3, "self", { start: 0.05, count: 2 }), scatter("gold", "spark", "self", { start: 0.05 }), symbol("alert", "gold", "self", { start: 0.05, size: 0.4 }));
export const DEATH_SAVE: Recipe = on(cloud("shadow", 0.9, { on: "self", start: 0.05, glow: 0 }), symbol("skull", "dream", "self", { start: 0.05, size: 0.36, lasts: 1 }), rise("heal", "heart", "self", { start: 0.6, count: 6 }));
/** When it is not known what for. */
export const SOME_TEST: Recipe = sign("question", "steam");

/** Every feature and feat of the manual that is activated: see `isPassive` for the rest. */
export const FEATURES: Readonly<Record<string, Recipe>> = {
  // ---- Barbarian.
  rage: on(burning("blood", "self", { start: 0.1, width: 0.5, height: 1.6, lasts: 1.5, count: 60 }), waves("blood", 2.6, "self", { start: 0.1 }), ground("cracks", "fire", 1.2, { on: "self", start: 0.1 }), symbol("alert", "blood", "self", { size: 0.5 })),
  "danger-sense": on(waves("gold", 2.4, "self"), symbol("alert", "gold", "self"), scatter("gold", "spark", "self")),
  "reckless-attack": on(burning("blood", "self", { width: 0.4 }), mark("slash", "blood", 0.3, { on: "self", size: 1 }), symbol("blade", "blood", "self")),
  "instinctive-pounce": on(scatter("dust", "smoke", "self", { glow: 0, size: 0.2 }), waves("blood", 1.6, "self", { count: 2 }), symbol("up", "blood", "self")),
  "brutal-strike": away(1, mark("slash", "blood", 0.1, { size: 1 }), impact("blood", 0.25, { size: 1.5 }), ground("cracks", "dust", 1.4, { start: 0.25 })),
  "relentless-rage": on(burning("blood", "self", { width: 0.5, height: 1.8 }), symbol("heart", "blood", "self", { size: 0.5 }), waves("fire", 1.6)),
  "persistent-rage": on(burning("blood", "self", { width: 0.5, lasts: 1.6 }), rise("blood", "up", "self")),
  frenzy: away(1, mark("claws", "blood", 0.1, { size: 0.9 }), mark("slash", "blood", 0.3, { size: 0.9 }), scatter("blood", "drop", "target", { start: 0.3 })),
  "mindless-rage": on(burning("blood", "self", { width: 0.4 }), dome("blood", 0.7, "self", { fixed: false }), symbol("shield", "blood", "self")),
  retaliation: away(1, waves("blood", 1, "self", { count: 1 }), mark("slash", "blood", 0.25, { size: 0.9 }), impact("blood", 0.4)),
  "intimidating-presence": on(waves("blood", 6, "self", { count: 4 }), cloud("shadow", 1.4, { on: "self", glow: 0 }), symbol("skull", "blood", "self", { size: 0.56 })),
  // ---- Bard.
  "bardic-inspiration": away(2, volley("gold", "note", 12, { arc: 0.4 }), rise("gold", "note", "target", { start: LANDED }), symbol("star", "gold", "target", { start: LANDED })),
  countercharm: on(waves("charm", 6, "self"), scatter("gold", "note", "self", { size: 0.12 }), symbol("shield", "charm", "self")),
  "words-of-creation": on(circle("gold", { start: READY, radius: 1.2, points: 8 }), RAINBOW.flatMap((hue) => rise(hue, "note", "self", { count: 5 })), symbol("star", "gold", "self", { size: 0.5 })),
  "cutting-words": away(4, volley("psychic", "note", 9), mark("slash", "psychic", LANDED, { size: 0.7 }), symbol("mask", "psychic", "target", { start: LANDED })),
  "peerless-skill": on(rise("gold", "star", "self"), symbol("up", "gold", "self", { size: 0.46 }), waves("gold", 1.2)),
  // ---- Cleric.
  "cleric-channel-divinity": on(strikeDown("radiant"), waves("radiant", 5, "self"), symbol("cross", "radiant", "self", { size: 0.5 })),
  "sear-undead": away(3, strikeDown("radiant"), burning("radiant", "target"), scatter("necrotic", "skull", "target", { count: 7, size: 0.12 })),
  "divine-intervention": on(strikeDown("radiant", READY, { radius: 0.9, height: 6 }), fall("radiant", "feather", "self"), symbol("wings", "radiant", "self", { size: 0.7 })),
  "greater-divine-intervention": on(strikeDown("gold", READY, { radius: 1.4, height: 7 }), waves("gold", 5, "self"), fall("radiant", "feather", "self", { count: 30 }), symbol("star", "gold", "self", { size: 0.8 })),
  "preserve-life": on(waves("heal", 6, "self"), pillar("heal"), rise("heal", "cross"), symbol("heart", "heal")),
  "blessed-healer": on(rise("heal", "heart", "self"), pillar("radiant", "self", { height: 1.2 })),
  // ---- Druid.
  "wild-shape": on(wrap("nature", "leaf", "self", { count: 34 }), wrap("nature", "smoke", "self", { glow: 0.3, size: 0.3, count: 40 }), flash("nature", 1.4, 1, "self"), mark("claws", "nature", 1.05, { on: "self", size: 0.9 })),
  "wild-companion": away(2, summon("nature", "feather"), symbol("leaf", "nature", "target", { start: 1 })),
  "wild-resurgence": on(ground("growth", "nature", 1.2, { on: "self" }), wrap("nature", "spark", "self"), symbol("leaf", "gold", "self")),
  "lands-aid": away(4, ground("growth", ["#5f8a3a", "#ff9ac4", "#ffffff"], 2), field("heal", "petal", 1.8), field("nature", "shard", 1.8, { count: 26 })),
  "natural-recovery": on(ground("growth", "nature", 1, { on: "self" }), rise("arcane", "rune", "self"), symbol("leaf", "arcane", "self")),
  "natures-ward": on(dome("nature", 0.75, "self", { fixed: false }), wrap("nature", "leaf", "self"), symbol("shield", "nature", "self")),
  "natures-sanctuary": away(3, ground("growth", "nature", 3), dome("nature", 3, "target"), field("nature", "leaf", 2.6)),
  // ---- Fighter.
  "second-wind": on(wrap("wind", "soft", "self", { count: 40, size: 0.05 }), pillar("heal", "self", { height: 1.4 }), symbol("heart", "heal", "self")),
  "action-surge": on(waves("gold", 1.8, "self", { every: 0.12 }), rise("gold", "up", "self", { size: 0.13 }), flash("gold", 1.2, READY, "self"), symbol("blade", "gold", "self", { size: 0.5 })),
  "tactical-mind": on(waves("mind", 1.4), symbol("star", "mind", "self"), rise("mind", "arrow", "self", { count: 6 })),
  "tactical-shift": on(scatter("dust", "smoke", "self", { glow: 0, size: 0.16 }), symbol("arrow", "wind", "self")),
  indomitable: on(dome("gold", 0.8, "self", { fixed: false }), symbol("shield", "gold", "self", { size: 0.52 }), waves("gold", 1.4)),
  "heroic-warrior": on(pillar("gold", "self"), rise("gold", "star", "self"), symbol("star", "gold", "self")),
  survivor: on(rise("blood", "heart", "self"), pillar("heal", "self", { height: 1.2 }), symbol("heart", "blood", "self")),
  // ---- Monk.
  "uncanny-metabolism": on(wrap("wind", "spark", "self"), pillar("heal", "self", { height: 1.2 }), symbol("drop", "heal", "self")),
  "deflect-attacks": on(dome("wind", 0.65, "self", { start: 0.05, lasts: 0.9, fixed: false }), wrap("wind", "arrow", "self", { start: 0.05, count: 6, size: 0.13 }), symbol("hand", "wind", "self", { start: 0.1 })),
  "deflect-energy": on(dome("lightning", 0.65, "self", { start: 0.05, lasts: 0.9, fixed: false }), RAINBOW.flatMap((hue) => scatter(hue, "spark", "self", { count: 8 })), symbol("hand", "lightning", "self", { start: 0.1 })),
  "slow-fall": on(rise("wind", "feather", "self", { size: 0.12 }), waves("wind", 1.2, "self", { count: 2 })),
  "stunning-strike": away(1, impact("gold", 0.15, { size: 1.2, sprite: "star" }), waves("gold", 1.4, "target", { start: 0.15 }), wrap("gold", "star", "target", { start: 0.4, count: 10, size: 0.12 })),
  "monk-evasion": on(wrap("wind", "soft", "self", { count: 40, size: 0.04 }), scatter("wind", "feather", "self", { count: 8, size: 0.1 })),
  "self-restoration": on(pillar("water", "self", { height: 1.2 }), wrap("water", "petal", "self"), symbol("cross", "water", "self")),
  "superior-defense": on(dome("gold", 0.8, "self", { fixed: false, facets: 8 }), wrap("gold", "rune", "self"), symbol("shield", "gold", "self", { size: 0.5 })),
  "open-hand-technique": away(1, symbol("hand", "wind", "target", { start: 0.05, size: 0.56 }), impact("wind", 0.25, { size: 1.4 }), waves("wind", 2, "target", { start: 0.25 })),
  "wholeness-of-body": on(pillar("heal", "self"), wrap("heal", "petal", "self"), symbol("heart", "heal", "self")),
  "fleet-step": on(beam("wind", { width: 0.06, lasts: 0.5 }), scatter("dust", "smoke", "self", { glow: 0, size: 0.14 }), symbol("wings", "wind", "self")),
  "quivering-palm": away(1, symbol("hand", "necrotic", "target", { start: 0.05, size: 0.6 }), waves("necrotic", 1.6, "target", { start: 0.3, count: 5, every: 0.14 }), impact("necrotic", 1, { size: 1.5 })),
  // ---- Paladin.
  "lay-on-hands": on(symbol("hand", "gold", "target", { size: 0.5 }), pillar("radiant"), rise("heal", "heart")),
  "paladins-smite": away(1, strikeDown("radiant", 0.1), mark("slash", "radiant", 0.15, { size: 0.95 }), scatter("gold", "star", "target", { start: 0.3 })),
  "paladin-channel-divinity": on(pillar("gold", "self", { height: 2.6 }), waves("gold", 3), symbol("star", "gold", "self", { size: 0.5 })),
  "faithful-steed": away(2, summon("radiant", "feather", 1.2), symbol("wings", "radiant", "target", { start: 1 })),
  "aura-of-protection": on(dome("radiant", 2, "self", { facets: 6 }), waves("radiant", 2), symbol("shield", "radiant", "self", { size: 0.48 })),
  "aura-of-courage": on(dome("gold", 2, "self", { facets: 0 }), waves("gold", 2), symbol("heart", "gold", "self", { size: 0.48 })),
  "abjure-foes": on(waves("radiant", 6, "self", { count: 4 }), flash("radiant", 1.6, READY, "self"), symbol("skull", "radiant", "target", { start: 0.7 })),
  "restoring-touch": on(symbol("hand", "heal", "target", { size: 0.46 }), scatter("shadow", "skull", "target", { count: 6, size: 0.11 }), pillar("heal")),
  "sacred-weapon": on(symbol("blade", "radiant", "self", { size: 0.62 }), pillar("radiant", "self", { height: 1.4 }), shape("light", "radiant", [0.6, 3], { start: READY, lasts: 1.6, fixed: true })),
  "aura-of-devotion": on(dome("charm", 2, "self", { facets: 0 }), field("radiant", "feather", 1.8, { on: "self" }), symbol("heart", "radiant", "self")),
  "smite-of-protection": on(dome("radiant", 1, "self", { fixed: false, facets: 7 }), symbol("shield", "gold", "self"), scatter("radiant", "spark", "self")),
  "holy-nimbus": on(ground("light", "gold", 5, { on: "self" }), pillar("radiant", "self", { height: 3.4, radius: 0.6 }), field("gold", "star", 3, { on: "self" }), symbol("wings", "gold", "self", { size: 0.7 })),
  // ---- Ranger.
  tireless: on(pillar("nature", "self", { height: 1.2 }), rise("nature", "leaf", "self"), symbol("heart", "nature", "self")),
  "natures-veil": on(wrap("nature", "leaf", "self", { count: 40 }), shape("dome", "nature", [0.7, 0.05], { start: READY + 0.3, lasts: 1, fade: [0.1, 0.3] })),
  "feral-senses": on(waves("nature", 5), symbol("eye", "nature", "self", { size: 0.46 })),
  "hunters-prey": away(3, ground("ring", "blood", 0.9), wrap("nature", "arrow", "target", { count: 6, size: 0.13 }), symbol("eye", "blood")),
  "superior-hunters-prey": away(3, volley("blood", "arrow", 5, { size: 0.14 }), ground("ring", "blood", 2, { start: LANDED }), symbol("skull", "blood", "target", { start: LANDED })),
  "superior-hunters-defense": on(dome("nature", 0.75, "self", { start: 0.05, fixed: false }), symbol("shield", "nature", "self")),
  // ---- Rogue.
  "sneak-attack": away(1, cloud("shadow", 0.7, { start: 0.02, lasts: 0.5, glow: 0 }), mark("slash", ["#ffffff", "#c89aff", "#4a1c7a"], 0.2, { size: 0.95 }), symbol("blade", "blood", "target", { start: 0.25, size: 0.46 }), scatter("blood", "drop", "target", { start: 0.3, count: 24 })),
  "cunning-action": on(scatter("shadow", "smoke", "self", { glow: 0, size: 0.18 }), beam("shadow", { width: 0.06, lasts: 0.4 }), symbol("wings", "shadow", "self")),
  "steady-aim": on(waves("gold", 0.9, "self", { count: 2 }), beam("blood", { width: 0.02, lasts: 1.1 }), symbol("eye", "gold", "self")),
  "cunning-strike": away(1, mark("slash", "poison", 0.1, { size: 0.8 }), scatter("poison", "bubble", "target", { start: 0.2 }), symbol("mask", "shadow")),
  "improved-cunning-strike": away(1, mark("slash", "poison", 0.1, { size: 0.9 }), mark("slash", "violet", 0.28, { size: 0.9 }), symbol("mask", "shadow")),
  "devious-strikes": away(1, mark("slash", "shadow", 0.1, { size: 0.9 }), wrap("dream", "star", "target", { count: 9 }), symbol("eye", "shadow")),
  "uncanny-dodge": on(shape("column", "shadow", [0.35, 0.5], { start: 0.05, lasts: 0.8, height: 1.2 }), scatter("shadow", "smoke", "self", { start: 0.05, glow: 0.1, size: 0.16 }), symbol("feather", "wind", "self", { start: 0.1 })),
  "rogue-evasion": on(wrap("shadow", "smoke", "self", { glow: 0.1, size: 0.16 }), scatter("wind", "feather", "self", { count: 9, size: 0.1 })),
  "stroke-of-luck": on(rise("gold", "star", "self", { count: 26 }), fall("gold", "circle", "self", { size: 0.06 }), symbol("star", "gold", "self", { size: 0.56 })),
  "fast-hands": on(wrap("gold", "hand", "self", { count: 6, size: 0.14 }), symbol("key", "gold", "self")),
  "supreme-sneak": on(cloud("shadow", 1.2, { on: "self", glow: 0 }), symbol("mask", "shadow", "self", { size: 0.44 })),
  "thiefs-reflexes": on(waves("wind", 1.6, "self", { every: 0.1 }), wrap("wind", "soft", "self", { count: 40, size: 0.04 }), symbol("alert", "wind", "self")),
  // ---- Sorcerer.
  "innate-sorcery": on(pillar("violet", "self", { height: 2 }), wrap("violet", "spark", "self", { count: 50 }), RAINBOW.flatMap((hue) => scatter(hue, "star", "self", { count: 6 })), symbol("eye", "violet", "self", { size: 0.46 })),
  "font-of-magic": on(circle("violet", { start: READY, radius: 0.8 }), rise("arcane", "drop", "self"), wrap("violet", "spark", "self")),
  "sorcery-incarnate": on(pillar("violet", "self", { height: 2.6 }), waves("violet", 2.4), wrap("arcane", "rune", "self"), symbol("star", "violet", "self", { size: 0.5 })),
  "dragon-wings": on(symbol("wings", "fire", "self", { size: 0.95, lasts: 1.9 }), scatter("gold", "scale", "self", { size: 0.12 }), waves("wind", 1.8)),
  "dragon-companion": away(4, summon("fire", "scale", 1.8), symbol("wings", "fire", "target", { start: 1, size: 0.7 })),
  "careful-spell": on(circle("ward", { start: 0.1 }), symbol("shield", "arcane", "self")),
  "distant-spell": on(circle("arcane", { start: 0.1 }), waves("arcane", 3), symbol("arrow", "arcane", "self")),
  "empowered-spell": on(circle("fire", { start: 0.1 }), burning("violet", "self"), symbol("up", "fire", "self")),
  "extended-spell": on(circle("gold", { start: 0.1, lasts: 1.8 }), waves("gold", 1.2, "self", { every: 0.4 }), symbol("circle", "gold", "self")),
  "heightened-spell": on(circle("psychic", { start: 0.1 }), pillar("psychic", "self"), symbol("up", "psychic", "self")),
  "quickened-spell": on(circle("lightning", { start: 0.1, lasts: 0.8 }), wrap("lightning", "spark", "self", { count: 50 }), symbol("alert", "lightning", "self")),
  "seeking-spell": on(circle("green", { start: 0.1 }), wrap("green", "arrow", "self", { count: 6, size: 0.13 }), symbol("eye", "green", "self")),
  "subtle-spell": on(cloud("dream", 0.7, { on: "self", glow: 0.2 }), symbol("lock", "dream", "self")),
  "transmuted-spell": on(circle("arcane", { start: 0.1 }), RAINBOW.flatMap((hue) => wrap(hue, "drop", "self", { count: 7 })), symbol("drop", "violet", "self")),
  "twinned-spell": on(circle("arcane", { start: 0.1 }), circle("violet", { start: 0.4, radius: 1.2 }), symbol("star", "arcane", "self")),
  // ---- Warlock.
  "magical-cunning": on(circle("violet", { start: READY, points: 5 }), rise("violet", "rune", "self"), symbol("eye", "violet", "self")),
  "contact-patron": on(ground("whirl", "violet", 1.4, { on: "self" }), pillar("shadow", "self", { height: 2.6 }), symbol("eye", "violet", "self", { size: 0.62 })),
  "mystic-arcanum": on(circle("violet", { start: READY, radius: 1.4, points: 7 }), wrap("violet", "book", "self", { count: 5, size: 0.14 }), symbol("star", "violet", "self", { size: 0.5 })),
  "dark-ones-blessing": on(wrap("fire", "skull", "self", { count: 7, size: 0.11 }), burning("necrotic", "self"), symbol("heart", "fire", "self")),
  "dark-ones-own-luck": on(rise("fire", "star", "self"), symbol("skull", "fire", "self"), waves("fire", 1.2)),
  "fiendish-resilience": on(dome("fire", 0.75, "self", { fixed: false }), wrap("fire", "scale", "self"), symbol("shield", "fire", "self")),
  "hurl-through-hell": away(3, ground("lava", "fire", 1.4), ground("whirl", "fire", 1.4, { start: 0.5 }), burning("fire", "target", { width: 0.5, height: 2.2, count: 80 }), symbol("skull", "fire", "target", { start: 0.7, size: 0.62 })),
  "armor-of-shadows": on(dome("shadow", 0.7, "self", { fixed: false }), wrap("shadow", "smoke", "self", { glow: 0.1, size: 0.18 }), symbol("shield", "violet", "self")),
  "ascendant-step": on(rise("violet", "up", "self"), waves("violet", 1, "self", { every: 0.3 })),
  "devils-sight": on(symbol("eye", "fire", "self", { size: 0.54 }), cloud("shadow", 0.9, { on: "self", glow: 0 })),
  "eldritch-smite": away(1, strikeDown("violet", 0.1), impact("violet", 0.2, { size: 1.5 }), waves("violet", 1.8, "target", { start: 0.2 })),
  "fiendish-vigor": on(wrap("necrotic", "heart", "self", { count: 8 }), pillar("violet", "self", { height: 1.2 })),
  "gaze-of-two-minds": away(2, beam("violet", { width: 0.04, lasts: 1.3 }), symbol("eye", "violet", "self"), symbol("eye", "violet")),
  "gift-of-the-protectors": on(wrap("violet", "book", "self", { count: 5, size: 0.14 }), symbol("heart", "violet", "self")),
  "investment-of-the-chain-master": away(2, summon("violet", "feather"), beam("violet", { width: 0.05, lasts: 1.2 })),
  lifedrinker: away(1, wrap("blood", "drop"), impact("necrotic", 0.2), rise("blood", "heart", "self", { start: 0.7 })),
  "mask-of-many-faces": on(wrap("illusion", "mask", "self", { count: 8, size: 0.14 }), flash("illusion", 1, 1, "self")),
  "master-of-myriad-forms": on(wrap("violet", "smoke", "self", { glow: 0.4, size: 0.26 }), wrap("violet", "scale", "self"), symbol("mask", "violet", "self")),
  "misty-visions": away(3, cloud("illusion", 1.6, { glow: 0.5 }), field("illusion", "star", 1.4)),
  "one-with-shadows": on(cloud("shadow", 1.1, { on: "self", glow: 0 }), shape("dome", "shadow", [0.8, 0.05], { start: READY, lasts: 1.3, glow: 0.1 })),
  "otherworldly-leap": on(rise("violet", "up", "self"), scatter("violet", "smoke", "self", { glow: 0.3, size: 0.16 }), symbol("wings", "violet", "self")),
  "pact-of-the-blade": on(wrap("violet", "spark", "self"), symbol("blade", "violet", "self", { size: 0.62 }), flash("violet", 1, 0.7, "self")),
  "pact-of-the-chain": away(2, summon("violet", "eye"), symbol("wings", "violet", "target", { start: 1 })),
  "pact-of-the-tome": on(wrap("violet", "rune", "self", { count: 16, size: 0.1 }), symbol("book", "violet", "self", { size: 0.56 })),
  "repelling-blast": away(4, beam("violet", { width: 0.2, lasts: 0.4 }), waves("violet", 2.4, "target"), scatter("violet", "arrow", "target", { count: 8, size: 0.13 })),
  "visions-of-distant-realms": on(waves("violet", 3), symbol("eye", "arcane", "self", { size: 0.54 }), field("violet", "star", 1.4, { on: "self" })),
  "whispers-of-the-grave": on(rise(["#f0fffb", "#8ff0dc"], "smoke", "self", { glow: 0.6, size: 0.16 }), symbol("skull", ["#f0fffb", "#8ff0dc"], "self")),
  "witch-sight": on(symbol("eye", "fey", "self", { size: 0.52 }), waves("fey", 3)),
  // ---- Wizard.
  "arcane-recovery": on(circle("arcane", { start: READY }), wrap("arcane", "spark", "self", { count: 50 }), symbol("book", "arcane", "self")),
  "memorize-spell": on(wrap("arcane", "rune", "self", { count: 18, size: 0.1 }), symbol("book", "gold", "self")),
  "sculpt-spells": on(dome("arcane", 0.8, "target", { fixed: false, facets: 0 }), wrap("fire", "flame"), symbol("shield", "fire")),
  overchannel: on(burning("arcane", "self", { width: 0.5, height: 1.6 }), circle("fire", { start: 0.1, radius: 1.2, points: 7 }), waves("arcane", 2.4), symbol("up", "fire", "self", { size: 0.5 })),
  // ---- Species.
  "breath-weapon": away(2, cone("gold", 3, { count: 150, size: 0.13 }), cone("radiant", 3, { sprite: "spark", count: 50 })),
  "draconic-flight": on(symbol("wings", "gold", "self", { size: 0.85 }), waves("wind", 1.6), scatter("gold", "scale", "self")),
  stonecunning: on(ground("cracks", "gold", 3, { on: "self" }), waves("earth", 3), symbol("stone", "gold", "self")),
  "fey-ancestry": on(field("fey", "star", 0.9, { on: "self" }), symbol("shield", "fey", "self")),
  trance: on(cloud("dream", 0.8, { on: "self", glow: 0.4 }), rise("dream", "star", "self"), symbol("eye", "dream", "self")),
  "large-form": on(waves("earth", 2.4, "self", { count: 4 }), pillar("earth", "self", { height: 2.6, radius: 0.8 }), rise("gold", "up", "self", { size: 0.14 })),
  "giant-ancestry": on(ground("cracks", "cold", 1.6, { on: "self" }), pillar("cold", "self", { height: 2.4 }), scatter("earth", "stone", "self", { glow: 0 }), symbol("up", "cold", "self", { size: 0.5 })),
  "naturally-stealthy": on(cloud("shadow", 0.8, { on: "self", glow: 0 }), symbol("mask", "nature", "self")),
  resourceful: on(rise("gold", "star", "self"), symbol("star", "gold", "self")),
  "relentless-endurance": on(pillar("blood", "self"), symbol("heart", "blood", "self", { size: 0.5 }), waves("blood", 1.4)),
  "adrenaline-rush": on(scatter("dust", "smoke", "self", { glow: 0, size: 0.18 }), burning("blood", "self"), symbol("up", "blood", "self")),
  "otherworldly-presence": on(burning("violet", "self", { width: 0.4 }), waves("fire", 1.8), symbol("skull", "violet", "self")),
  // ---- Feats.
  alert: on(waves("gold", 2, "self", { every: 0.12 }), symbol("alert", "gold", "self", { size: 0.46 })),
  "savage-attacker": away(1, mark("claws", "blood", 0.1, { size: 0.9 }), impact("blood", 0.25, { size: 1.2 })),
  grappler: away(1, wrap("earth", "hand", "target", { count: 7, size: 0.15 }), symbol("lock", "earth")),
  "boon-of-combat-prowess": on(pillar("gold", "self"), symbol("blade", "gold", "self", { size: 0.6 })),
  "boon-of-irresistible-offense": away(1, mark("slash", "gold", 0.1, { size: 1.1 }), impact("gold", 0.25, { size: 1.5 })),
  "boon-of-fate": on(wrap("fey", "star", "target", { count: 20 }), ground("rune", "gold", 1, { detail: 8 }), symbol("star", "fey")),
  "boon-of-the-night-spirit": on(cloud("shadow", 1.3, { on: "self", glow: 0 }), field("dream", "star", 1.1, { on: "self" }), symbol("eye", "dream", "self")),
  "boon-of-spell-recall": on(circle("arcane", { start: READY }), rise("arcane", "rune", "self"), symbol("book", "arcane", "self", { size: 0.48 })),
  "boon-of-dimensional-travel": on(blink("violet", "self", 0.15), blink("violet", "target", 0.7)),
};
/** A feature that is not in the manual. */
export const OTHER_FEATURE: Recipe = on(circle("gold", { start: 0.1 }), rise("gold", "spark", "self"), wrap("gold", "star", "self", { count: 10 }), symbol("star", "gold", "self"));

/** The colors of the circle of each school. */
export const SCHOOL_HUES: Readonly<Record<string, Tint>> = {
  abjuration: "ward",
  conjuration: "gold",
  divination: "mind",
  enchantment: "charm",
  evocation: "fire",
  illusion: "illusion",
  necromancy: "necrotic",
  transmutation: "nature",
};

/** What a spell of the table looks like, by what is known about it. */
export function otherSpell(school: string, level: number, damage: RolledDamageType | undefined, heals: boolean): Recipe {
  const hue = damage ? DAMAGE_HUES[damage] : (SCHOOL_HUES[school] ?? "arcane");
  const size = 1 + level * 0.08;
  if (heals) return on(pillar("heal", "target", { height: 1.4 * size }), rise("heal", "cross"), symbol("heart", "heal"));
  if (damage) {
    const sprite = DAMAGE_SPRITES[damage];
    const landing = level >= 3 ? blast(hue, Math.min(4, 1 + level * 0.5), { sprite, count: 110 }) : impact(hue, LANDED, { sprite, size });
    return away(4, missile(hue, { size: 0.16 * size }), landing);
  }
  switch (school) {
    case "abjuration":
      return on(dome(hue, 0.7 * size, "target", { fixed: false }), symbol("shield", hue));
    case "conjuration":
      return away(2, summon("arcane", "rune", size));
    case "divination":
      return on(waves(hue, 2 + level * 0.4), symbol("eye", hue, "self"));
    case "enchantment":
      return away(3, volley(hue, "heart", 7), wrap(hue, "rune"), symbol("mask", hue));
    case "illusion":
      return away(3, wrap(hue, "smoke", "target", { glow: 0.5, size: 0.2 }), scatter(hue, "star"));
    case "necromancy":
      return away(3, wrap(hue, "skull", "target", { count: 9, size: 0.11 }), impact(hue, READY + 0.4));
    case "transmutation":
      return on(wrap(hue, "spark", "target", { count: 40 }), flash(hue, 1, 1), symbol("star", hue));
    default:
      return away(3, wall(hue, 2), scatter(hue, "star"));
  }
}
