import type { DicePart, FlatPart, Source } from "./types";

/** Returns a uniformly distributed integer between 1 and `sides`. */
export type Rng = (sides: number) => number;

export interface DiceTerm {
  kind: "dice";
  sign: 1 | -1;
  count: number;
  sides: number;
  keep?: { which: "highest" | "lowest"; count: number };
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
const TERM = /^(?:(\d*)d(\d+)(?:k([hl])(\d+))?|(\d+))$/;

export function parseFormula(formula: string): Term[] {
  const compact = formula.toLowerCase().trim();
  // Whitespace is only legal around operators, so "1d6 1d4" is an error and not "1d61d4".
  if (/[^\s+-]\s+[^\s+-]/.test(compact)) throw new FormulaError(formula);

  const tokens = compact.replace(/\s+/g, "").split(/(?=[+-])/);
  return tokens.map((token) => {
    const sign = token.startsWith("-") ? -1 : 1;
    const match = TERM.exec(token.replace(/^[+-]/, ""));
    if (!match) throw new FormulaError(formula);

    const [, count, sides, which, kept, flat] = match;
    if (flat !== undefined) {
      const value = Number(flat);
      if (value > MAX_FLAT) throw new FormulaError(formula);
      return { kind: "flat", sign, value };
    }

    const term: DiceTerm = {
      kind: "dice",
      sign,
      count: count ? Number(count) : 1,
      sides: Number(sides),
    };
    if (which) term.keep = { which: which === "h" ? "highest" : "lowest", count: Number(kept) };

    const validDice =
      term.count >= 1 && term.count <= MAX_DICE && term.sides >= 1 && term.sides <= MAX_SIDES;
    const validKeep = !term.keep || (term.keep.count >= 1 && term.keep.count <= term.count);
    if (!validDice || !validKeep) throw new FormulaError(formula);
    return term;
  });
}

export function isFormula(text: string): boolean {
  try {
    parseFormula(text);
    return true;
  } catch {
    return false;
  }
}

export interface RolledTerm {
  term: Term;
  rolls: number[];
  value: number;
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

    const batches = options.critical ? 2 : 1;
    const rolls: number[] = [];
    let sum = 0;
    for (let batch = 0; batch < batches; batch++) {
      const faces = Array.from({ length: term.count }, () => rng(term.sides));
      rolls.push(...faces);
      const counted = faces.map((face) =>
        Math.max(face, Math.min(options.minimumFace ?? 1, term.sides)),
      );
      sum += sumOf(keepFaces(counted, term.keep));
    }
    return { term, rolls, value: term.sign * sum };
  });
  return { formula, terms, total: sumOf(terms.map((term) => term.value)) };
}

function keepFaces(faces: number[], keep: DiceTerm["keep"]): number[] {
  if (!keep) return faces;
  const sorted = [...faces].sort((a, b) => (keep.which === "highest" ? b - a : a - b));
  return sorted.slice(0, keep.count);
}

/** A number in a roll total, with the dice that produced it when there were any. */
export interface RollPart extends FlatPart {
  formula?: string;
  rolls?: number[];
}

export function rollDicePart(part: DicePart, rng: Rng, options: FormulaOptions = {}): RollPart {
  const roll = rollFormula(part.formula, rng, options);
  return {
    source: part.source,
    value: roll.total,
    formula: part.formula,
    rolls: roll.terms.flatMap((term) => term.rolls),
  };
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
  const counted = Math.max(natural, input.minimumDie ?? 1);
  const total = counted + sumOf(parts.map((part) => part.value));
  return { mode, dice, rerolled, natural, parts, total, advantage, disadvantage };
}

function d20Mode(advantage: Source[], disadvantage: Source[]): D20Mode {
  if (advantage.length > 0 === disadvantage.length > 0) return "normal";
  return advantage.length > 0 ? "advantage" : "disadvantage";
}

export function sumOf(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0);
}
