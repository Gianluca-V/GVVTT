import { parseFormula, plainDice, type RolledDie, type RollPart } from "@gvvtt/rules";
import type { SeenRoll } from "../table/model";

/** A die to throw on the screen. */
export interface Die {
  sides: number;
  /** What it rolled. Missing when it is not public. */
  face?: number;
  /** What its top face reads, which is not always the number: a "70" of a hundred. */
  label?: string;
  /** Rolled, but it does not count, such as the lower one of an advantage. */
  dropped: boolean;
  /** The colors that whoever rolled chose for their dice. */
  look?: { body: string; ink: string };
}

/** More than these would only hide the table. */
export const MOST_DICE = 30;
const SHAPES = [4, 6, 8, 10, 12, 20] as const;
export type Shape = (typeof SHAPES)[number];

/** The solid that stands for a die: the smallest where all its numbers fit. */
export const shapeOf = (sides: number): Shape => SHAPES.find((faces) => faces >= sides) ?? 20;

/** The dice of a roll, with the faces that the server rolled. */
export function diceOf(roll: SeenRoll): Die[] {
  const { result, blind, dice: look } = roll;
  const dice = result ? everyDie(result).slice(0, MOST_DICE) : blind ? [] : [{ sides: 20, dropped: false }];
  return look ? dice.map((die) => ({ ...die, look })) : dice;
}

function everyDie(result: NonNullable<SeenRoll["result"]>): Die[] {
  switch (result.kind) {
    case "test":
      return d20Dice(result.d20);
    case "attack":
      return d20Dice(result.attack.d20);
    case "damage":
      return result.damage.components.flatMap(({ parts }) => parts.flatMap(partDice));
    case "healing":
      return result.healing.parts.flatMap(partDice);
    case "formula":
    case "table":
      return result.roll.terms.flatMap((term) => (term.dice ?? plainDice(term)).flatMap(thrown));
  }
}

function d20Dice({ dice, natural, parts }: { dice: number[]; natural: number; parts: RollPart[] }) {
  const counted = dice.indexOf(natural);
  return [
    ...dice.flatMap((face, index) => dieOf(20, face, index !== counted)),
    ...parts.flatMap(partDice),
  ];
}

function partDice({ formula, rolls, dice }: RollPart): Die[] {
  if (dice) return dice.flatMap(thrown);
  if (!formula || !rolls?.length) return [];
  const terms = parseFormula(formula).flatMap((term) => (term.kind === "dice" ? [term] : []));
  // A critical hit rolls every term twice, one time after the other.
  const times = rolls.length / terms.reduce((sum, { count }) => sum + count, 0);
  let at = 0;
  return terms.flatMap((term) => {
    const own = rolls.slice(at, at + term.count * times);
    at += term.count * times;
    return plainDice({ term, rolls: own }).flatMap(thrown);
  });
}

const thrown = ({ sides, face, counts }: RolledDie): Die[] => dieOf(sides, face, !counts);

function dieOf(sides: number, face: number, dropped = false): Die[] {
  if (sides !== 100) return [{ sides, face, label: String(face), dropped }];
  // Two dice of ten: "00" and "0" are a hundred.
  const [tens, ones] = [Math.floor((face % 100) / 10), face % 10];
  return [
    { sides: 10, face: tens || 10, label: `${tens}0`, dropped },
    { sides: 10, face: ones || 10, label: String(ones), dropped },
  ];
}

/** What each face of the solid reads, and which one ends on top. */
export function facesFor(die: Die, faces: number): { labels: string[]; top: number } {
  const { sides, face, label } = die;
  if (face === undefined) return { labels: Array<string>(faces).fill(""), top: 0 };
  const top = (face - 1) % faces;
  const isTens = sides === 10 && label?.length === 2 && Number(label) === (face % 10) * 10;
  const labels = Array.from({ length: faces }, (_, index) => {
    if (index === top) return label ?? String(face);
    const number = (index % sides) + 1;
    return isTens ? `${number % 10}0` : String(number);
  });
  return { labels, top };
}
