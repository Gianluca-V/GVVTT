/** What a creature perceives besides what its eyes see in the light. In feet. */
export interface Senses {
  darkvision?: number;
  /** Perceives what is around without eyes. */
  blindsight?: number;
  /** Feels whoever touches the same ground, also behind walls. */
  tremorsense?: number;
  /** Sees everything as it is: in magical darkness, and what is invisible. */
  truesight?: number;
  /** Sees creatures that are invisible, and nothing else. */
  seesInvisible?: number;
  /** Its darkvision works in magical darkness. */
  devilsight?: true;
}

/** When a text does not say how far. */
const FAR = 1000;
const NAMES: readonly (readonly [Exclude<keyof Senses, "devilsight">, RegExp])[] = [
  ["darkvision", /visi[oó]n en la oscuridad|darkvision/i],
  ["blindsight", /(?:visi[oó]n|vista) ciega|blindsight/i],
  ["tremorsense", /sent(?:ir|ido de) (?:las )?vibraciones|sentido s[ií]smico|tremorsense/i],
  ["truesight", /(?:visi[oó]n|vista) verdadera|truesight/i],
  ["seesInvisible", /ver (?:lo )?invisib\w*|see(?:s)? invisib\w*/i],
];
const DEVILSIGHT = /no afectada por la oscuridad m[aá]gica|unimpeded by magical darkness/i;

/** The senses that a text tells, such as "visión ciega 30 pies". */
export function sensesIn(text: string): Senses {
  const senses: Senses = {};
  for (const part of text.split(/[,;.]/)) {
    for (const [sense, name] of NAMES) {
      if (!name.test(part)) continue;
      const feet = Number(/\d+/.exec(part)?.[0] ?? FAR);
      senses[sense] = Math.max(senses[sense] ?? 0, feet);
    }
  }
  if (DEVILSIGHT.test(text)) senses.devilsight = true;
  return senses;
}

/** The best of each one. */
export function bestSenses(...all: readonly Senses[]): Senses {
  const best: Senses = {};
  for (const senses of all) {
    for (const [sense] of NAMES) {
      const feet = senses[sense];
      if (feet) best[sense] = Math.max(best[sense] ?? 0, feet);
    }
    if (senses.devilsight) best.devilsight = true;
  }
  return best;
}
