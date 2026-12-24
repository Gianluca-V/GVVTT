import type { NpcAction } from "./creature";
import type { DamageType } from "./types";

/** How an attack looks, whoever makes it. */
export const STRIKES = [
  "bite", "claw", "slash", "thrust", "blow", "lash", "touch", "shot", "throw", "ray",
] as const;
export type Strike = (typeof STRIKES)[number];

/** Where a power goes. */
export const REACHES = ["cone", "line", "burst", "single", "self"] as const;
export type Reach = (typeof REACHES)[number];

/** What a power looks like, besides the types of damage. */
export const THEMES = [
  "fear", "charm", "sleep", "stone", "slow", "stun", "weaken", "teleport", "vanish", "heal",
  "summon", "ward", "roar", "web", "swarm", "dark", "shift", "sand", "rush", "push", "rage",
  "grab", "curse", "blind", "magic", "mind", "wind", "water", "plant", "leap", "banish",
] as const;
export type Theme = (typeof THEMES)[number];

export interface Power {
  reach: Reach;
  theme: Theme | DamageType;
}

type Told = Pick<NpcAction, "name" | "description"> & Partial<Pick<NpcAction, "attack" | "save">>;

/** Without accents, so that a creature written in a hurry is understood too. */
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

const NAMED_STRIKES: readonly (readonly [RegExp, Strike])[] = [
  [/mord|colmill|pico\b|picos\b|picotazo|fauces|devor|probosc|bite/, "bite"],
  [/garra|zarpa|desgarr|aranazo|pinza|tenaza|claw/, "claw"],
  [/tentacul|latig|cola\b|coletazo|zarcillo|voluta|cadena|pseudopod|barba|pelo|brazo|raiz/, "lash"],
  [/espada|hacha|\bhoja|cimitarra|guja|\bhoz\b|cuchill|sable/, "slash"],
  [/\blanza\b|daga|estoque|\bpica\b|aguijon|cuerno|cornada|jabalina|arpon|horca/, "thrust"],
  [/maza|martillo|garrote|punet|\bpuno|golpe|casco|baston|embest|aplastar/, "blow"],
  [/toque|consumir|ahogar|adherirse|baba|quemadura|canalizar|touch/, "touch"],
  [/rayo|descarga|llama|estallido|ray\b|bolt/, "ray"],
];
const THROWN = /\blanza\b|piedra|roca|pedrusco|jabalina|arroj|lanzar|lanzamiento|nube|lluvia/;

export function strikeOf({
  name,
  delivery,
  thrown = false,
  damage,
}: {
  name: string;
  delivery: "melee" | "ranged";
  thrown?: boolean;
  damage: readonly string[];
}): Strike {
  const text = plain(name);
  const named = NAMED_STRIKES.find(([pattern]) => pattern.test(text))?.[1];
  const [first] = damage;
  if (delivery === "ranged") {
    if (thrown || THROWN.test(text)) return "throw";
    if (named === "ray") return "ray";
    return ["piercing", "slashing", "bludgeoning", undefined].includes(first) ? "shot" : "ray";
  }
  if (named) return named === "ray" ? "touch" : named;
  if (first === "slashing") return "slash";
  if (first === "piercing") return "thrust";
  return first === "bludgeoning" || first === undefined ? "blow" : "touch";
}

/** From the most particular to the most general: the first one that fits is the one. */
const NAMED_THEMES: readonly (readonly [RegExp, Power["theme"]])[] = [
  [/teletransp|paso brumoso|paso arboreo|eterea?o?\b|salto etereo|merodeo arcano|teleport/, "teleport"],
  [/invisib|desvanec|esconderse|camufl|vuelo encubierto/, "vanish"],
  [/desterrar|poseer/, "banish"],
  [/petrific/, "stone"],
  [/ralentiz|peso de los anos/, "slow"],
  [/somnifer|dormir|pesadilla/, "sleep"],
  [/repulsor/, "push"],
  [/paraliza|aturdidor|sacudida/, "stun"],
  [/debilitador|penalizador/, "weaken"],
  [/aterrador|horripil|inquietant|espantos|asustar|terror|siniestr|gemido|mirar con furia/, "fear"],
  [/cegador/, "blind"],
  [/hechiz|cautiv|encant|tentador|garbo|\brisa/, "charm"],
  [/telarana/, "web"],
  [/insect|enjambre|langost|esporas/, "swarm"],
  [/rugido|bramido|chill|grito|cacofonia|estallido sonico|trueno/, "roar"],
  [/oscur|tinta|sombra/, "dark"],
  [/arena/, "sand"],
  [/auxilio|curar|cura\b|bendicion|sanar|regenera/, "heal"],
  [/magia protectora|parada|escudo|proteccion|desviar|redirigir/, "ward"],
  [/cambio de forma|dividirse|apariencia|forma\b/, "shift"],
  [/crear espectro|animar|invoc|fantasmas|arma espiritual|convocar/, "summon"],
  [/rabia|furia|arranque/, "rage"],
  [/constrenir|agarre|atraer|cuerda|cadena|engullir|absorber|tentacul/, "grab"],
  [/memori|recuerdo|mente|mental|pensamiento|psiquic|vision del corazon/, "mind"],
  [/torbellino|vendaval|vortice|viento/, "wind"],
  [/anegar|acuatica|burbuj|\bola\b/, "water"],
  [/arbol|raices|enredad/, "plant"],
  [/salto|abalanz|caida en picado|vuelo/, "leap"],
  [/carga|arroll|embest|huida|prisa|arremetida|persecucion|merodear|agil|accion astuta|pisote/, "rush"],
  [/maldic|corrupt|necrotic|vida|toxic/, "curse"],
  [/gelid|helad|hielo|congelar|escarcha/, "cold"],
  [/fuego|ardient|llama|vapor/, "fire"],
  [/tormenta|relampago/, "lightning"],
  [/veneno|venenos|fetid|hedor/, "poison"],
  [/\bluz|ilumina|sagrad|radiant|divin|celestial/, "radiant"],
  [/coletazo|latigazo|estremecedor/, "bludgeoning"],
  [/conjuro|magia|arcan|rayos/, "magic"],
];

/** What its text says when its name says nothing. */
const TOLD_THEMES: typeof NAMED_THEMES = [
  [/teletransporta/, "teleport"],
  [/invisible/, "vanish"],
  [/recupera[^.]{0,40}puntos de golpe/, "heal"],
  [/petrificado/, "stone"],
  [/asustado/, "fear"],
  [/hechizado/, "charm"],
  [/inconsciente/, "sleep"],
  [/paralizado|aturdido|incapacitado/, "stun"],
  [/cegado/, "blind"],
  [/apresado|agarrado/, "grab"],
  [/empujado/, "push"],
];

export function powerOf({ name, description, save }: Told): Power {
  // "(recarga 5–6)" is not part of what it is.
  const [title, text] = [plain(name).replace(/\(.*/, ""), plain(description)];
  const find = (themes: typeof NAMED_THEMES, where: string) =>
    themes.find(([pattern]) => pattern.test(where))?.[1];
  const damage = save?.damage[0]?.type;
  // A breath of fire is fire before anything else, and so is whatever burns, freezes or poisons.
  const isEnergy = damage && !["bludgeoning", "piercing", "slashing", "psychic"].includes(damage);
  const theme =
    (isEnergy ? damage : undefined) ??
    find(NAMED_THEMES, title) ??
    damage ??
    find(TOLD_THEMES, text) ??
    "magic";
  return { theme, reach: reachOf(text, save !== undefined) };
}

function reachOf(text: string, hasSave: boolean): Reach {
  if (/\bcono\b/.test(text)) return "cone";
  if (/\blinea de \d+ pies/.test(text)) return "line";
  if (/esfera|emanacion|cilindro|cubo de|todas las criaturas/.test(text)) return "burst";
  return hasSave || /objetivo|una criatura que/.test(text) ? "single" : "self";
}
