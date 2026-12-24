import type { DicePart, FlatPart, Source } from "./types";

/** Returns a uniformly distributed integer between 1 and `sides`. */
export type Rng = (sides: number) => number;

export interface DiceTerm {
  kind: "dice";
  sign: 1 | -1;
  count: number;
  sides: number;
  /** Rolls again, once, the dice that show this face or a lower one. */
  reroll?: number;
  /** Each die that shows its highest face brings another one. */
  explodes?: true;
  keep?: { which: "highest" | "lowest"; count: number };
  /** Counts the dice that meet this, instead of adding their faces. */
  success?: { sign: (typeof COMPARISONS)[number]; face: number };
}

export interface FlatTerm {
  kind: "flat";
  sign: 1 | -1;
  value: number;
}

export type Term = DiceTerm | FlatTerm;

export class FormulaError extends Error {
  override name = "FormulaError";

  constructor(readonly formula: string) {
    super(`Invalid dice formula: "${formula}"`);
  }
}

const MAX_DICE = 100;
const MAX_SIDES = 1000;
const MAX_FLAT = 100_000;
/** Dice that others bring, so that a lucky roll ends some day. */
const MAX_BROUGHT = 100;
const COMPARISONS = [">=", "<=", ">", "<", "="] as const;
const TERM = /^(?:(\d*)d(\d+|%)((?:[kd][hl]\d*|r\d+|!|[<>]=?\d+|=\d+)*)|(\d+))$/;
const CHANGE = /([kd])([hl])(\d*)|r(\d+)|(!)|([<>]=?|=)(\d+)/g;

export function parseFormula(formula: string): Term[] {
  const compact = formula.toLowerCase().trim();
  // Whitespace is only legal around operators, so "1d6 1d4" is an error and not "1d61d4".
  if (/[^\s+<>=-]\s+[^\s+<>=-]/.test(compact)) throw new FormulaError(formula);

  const tokens = compact.replace(/\s+/g, "").split(/(?=[+-])/);
  return tokens.map((token) => {
    const sign = token.startsWith("-") ? -1 : 1;
    const match = TERM.exec(token.replace(/^[+-]/, ""));
    if (!match) throw new FormulaError(formula);

    const [, count, sides, changes = "", flat] = match;
    if (flat !== undefined) {
      const value = Number(flat);
      if (value > MAX_FLAT) throw new FormulaError(formula);
      return { kind: "flat", sign, value };
    }

    const term: DiceTerm = {
      kind: "dice",
      sign,
      count: count ? Number(count) : 1,
      sides: sides === "%" ? 100 : Number(sides),
    };
    for (const change of changes.matchAll(CHANGE)) applyChange(term, change, formula);

    const validDice =
      term.count >= 1 && term.count <= MAX_DICE && term.sides >= 1 && term.sides <= MAX_SIDES;
    const validKeep = !term.keep || (term.keep.count >= 1 && term.keep.count <= term.count);
    const isEndless = term.explodes && term.sides === 1;
    if (!validDice || !validKeep || isEndless) throw new FormulaError(formula);
    return term;
  });
}

/** Each change of a term can only come once. */
function applyChange(
  term: DiceTerm,
  [, action, which, dice, reroll, explodes, sign, face]: RegExpMatchArray,
  formula: string,
): void {
  const set = (change: Partial<DiceTerm>) => {
    if (Object.keys(change).some((key) => key in term)) throw new FormulaError(formula);
    Object.assign(term, change);
  };
  if (action) {
    const count = dice ? Number(dice) : 1;
    const highest = (which === "h") === (action === "k");
    set({
      keep: {
        which: highest ? "highest" : "lowest",
        count: action === "k" ? count : term.count - count,
      },
    });
  } else if (reroll) set({ reroll: Number(reroll) });
  else if (explodes) set({ explodes: true });
  else set({ success: { sign: sign as (typeof COMPARISONS)[number], face: Number(face) } });
}

/** The same formula, written again from its terms. */
export function formatTerms(terms: readonly Term[]): string {
  return terms
    .map((term, index) => {
      const sign = term.sign < 0 ? "- " : index === 0 ? "" : "+ ";
      return `${sign}${term.kind === "flat" ? term.value : diceText(term)}`;
    })
    .join(" ");
}

export function diceText({ count, sides, reroll, explodes, keep, success }: DiceTerm): string {
  return [
    `${count}d${sides}`,
    reroll === undefined ? "" : `r${reroll}`,
    explodes ? "!" : "",
    keep ? `k${keep.which === "highest" ? "h" : "l"}${keep.count}` : "",
    success ? `${success.sign}${success.face}` : "",
  ].join("");
}

export function isFormula(text: string): boolean {
  try {
    parseFormula(text);
    return true;
  } catch {
    return false;
  }
}

/** A die on the table. Some do not count, such as those that were rolled again. */
export interface RolledDie {
  sides: number;
  face: number;
  counts: boolean;
}

export interface RolledTerm {
  term: Term;
  rolls: number[];
  value: number;
  /** Only when the term does more than adding or keeping its dice. */
  dice?: RolledDie[];
}

export interface FormulaRoll {
  formula: string;
  terms: RolledTerm[];
  total: number;
}

export interface FormulaOptions {
  /** Rolls twice as many dice; flat numbers stay the same. */
  critical?: boolean | undefined;
  /** Counts any lower face as this one. */
  minimumFace?: number | undefined;
}

export function rollFormula(formula: string, rng: Rng, options: FormulaOptions = {}): FormulaRoll {
  const terms = parseFormula(formula).map((term): RolledTerm => {
    if (term.kind === "flat") return { term, rolls: [], value: term.sign * term.value };

    const batches = Array.from({ length: options.critical ? 2 : 1 }, () =>
      throwDice(term, rng, options.minimumFace ?? 1),
    );
    const dice = batches.flatMap((batch) => batch.dice);
    const isPlain = !term.reroll && !term.explodes && !term.success;
    return {
      term,
      rolls: dice.map(({ face }) => face),
      value: term.sign * sumOf(batches.map(({ value }) => value)),
      ...(isPlain ? {} : { dice }),
    };
  });
  return { formula, terms, total: sumOf(terms.map((term) => term.value)) };
}

/** One throw of the dice of a term: rolls again, explodes, keeps and counts, in that order. */
function throwDice(
  { count, sides, reroll = 0, explodes, keep, success }: DiceTerm,
  rng: Rng,
  minimumFace: number,
): { dice: RolledDie[]; value: number } {
  const dice: RolledDie[] = [];
  const roll = () => {
    const die = { sides, face: rng(sides), counts: true };
    dice.push(die);
    if (die.face > reroll) return die.face;
    die.counts = false;
    dice.push({ sides, face: rng(sides), counts: true });
    return dice.at(-1)?.face;
  };
  let left = count;
  let brought = 0;
  while (left > 0) {
    left--;
    if (roll() === sides && explodes && brought < MAX_BROUGHT) {
      brought++;
      left++;
    }
  }
  const worth = (die: RolledDie) => Math.max(die.face, Math.min(minimumFace, sides));
  if (keep) {
    const best = dice
      .filter(({ counts }) => counts)
      .sort((a, b) => (keep.which === "highest" ? b.face - a.face : a.face - b.face));
    for (const die of best.slice(keep.count)) die.counts = false;
  }
  const counted = dice.filter(({ counts }) => counts);
  if (!success) return { dice, value: sumOf(counted.map(worth)) };
  const meets = {
    ">=": (face: number) => face >= success.face,
    "<=": (face: number) => face <= success.face,
    ">": (face: number) => face > success.face,
    "<": (face: number) => face < success.face,
    "=": (face: number) => face === success.face,
  }[success.sign];
  for (const die of counted) die.counts = meets(die.face);
  return { dice, value: counted.filter(({ counts }) => counts).length };
}

/** A number in a roll total, with the dice that produced it when there were any. */
export interface RollPart extends FlatPart {
  formula?: string;
  rolls?: number[];
  /** Only when some term does more than adding or keeping its dice. */
  dice?: RolledDie[];
}

export function rollDicePart(part: DicePart, rng: Rng, options: FormulaOptions = {}): RollPart {
  const roll = rollFormula(part.formula, rng, options);
  const isPlain = roll.terms.every(({ dice }) => !dice);
  const dice = roll.terms.flatMap((one) => one.dice ?? plainDice(one));
  return {
    source: part.source,
    value: roll.total,
    formula: part.formula,
    rolls: roll.terms.flatMap((term) => term.rolls),
    ...(isPlain ? {} : { dice }),
  };
}

/** The dice of a term that only adds or keeps them, a throw of `count` after another. */
export function plainDice({ term, rolls }: Pick<RolledTerm, "term" | "rolls">): RolledDie[] {
  if (term.kind === "flat") return [];
  const { sides, count, keep } = term;
  return rolls.map((face, index) => {
    if (!keep) return { sides, face, counts: true };
    const start = index - (index % count);
    // How many of its throw count before this one; between two equal faces, the first.
    const before = rolls.slice(start, start + count).filter((other, place) => {
      if (other === face) return start + place < index;
      return keep.which === "highest" ? other > face : other < face;
    });
    return { sides, face, counts: before.length < keep.count };
  });
}

export type D20Mode = "normal" | "advantage" | "disadvantage";

export interface D20Input {
  parts?: FlatPart[];
  dice?: DicePart[];
  advantage?: Source[];
  disadvantage?: Source[];
  rerollOnes?: boolean;
  minimumDie?: number | undefined;
}

export interface D20Roll {
  mode: D20Mode;
  /** Every d20 left on the table, after rerolls. */
  dice: number[];
  /** How many natural 1s were rerolled. */
  rerolled: number;
  /** The face that counts, before any minimum. */
  natural: number;
  parts: RollPart[];
  total: number;
  /** Lower faces counted as this one. */
  minimumDie?: number;
  advantage: Source[];
  disadvantage: Source[];
}

export function rollD20(input: D20Input, rng: Rng): D20Roll {
  const advantage = input.advantage ?? [];
  const disadvantage = input.disadvantage ?? [];
  const mode = d20Mode(advantage, disadvantage);

  let rerolled = 0;
  const dice = Array.from({ length: mode === "normal" ? 1 : 2 }, () => {
    const face = rng(20);
    if (face !== 1 || !input.rerollOnes) return face;
    rerolled++;
    return rng(20);
  });
  const natural = mode === "disadvantage" ? Math.min(...dice) : Math.max(...dice);

  const parts: RollPart[] = [
    ...(input.parts ?? []),
    ...(input.dice ?? []).map((part) => rollDicePart(part, rng)),
  ];
  const { minimumDie } = input;
  const counted = Math.max(natural, minimumDie ?? 1);
  const total = counted + sumOf(parts.map((part) => part.value));
  return {
    ...{ mode, dice, rerolled, natural, parts, total, advantage, disadvantage },
    ...(minimumDie === undefined ? {} : { minimumDie }),
  };
}

/** The same roll with another throw of the die that counted. The new face stays, whatever it is. */
export function rollD20Again(roll: D20Roll, rng: Rng): D20Roll {
  const { mode, natural: old, minimumDie = 1 } = roll;
  const place = roll.dice.indexOf(old);
  const dice = roll.dice.map((face, index) => (index === place ? rng(20) : face));
  const natural = mode === "disadvantage" ? Math.min(...dice) : Math.max(...dice);
  const total = roll.total - Math.max(old, minimumDie) + Math.max(natural, minimumDie);
  return { ...roll, dice, rerolled: roll.rerolled + 1, natural, total };
}

function d20Mode(advantage: Source[], disadvantage: Source[]): D20Mode {
  if (advantage.length > 0 === disadvantage.length > 0) return "normal";
  return advantage.length > 0 ? "advantage" : "disadvantage";
}

export function sumOf(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0);
}
