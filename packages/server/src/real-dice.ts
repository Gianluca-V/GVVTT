import { z } from "zod";
import { TableError } from "./errors";

/** The faces of the dice that somebody threw on their own table, in the order they are asked for. */
export const RealDiceSchema = z
  .array(z.int().min(1).max(1000))
  .max(500)
  .optional()
  .describe(
    "Faces of real dice, instead of those of the table. With too few, the command fails with the " +
      "code `dice` and the message says the sides of all that it needs, such as `20 6 6`",
  );

/** Stands in for the dice of the table while one command runs. */
export class RealDice {
  /** The sides of every die that the roll asked for. */
  private readonly asked: number[] = [];

  constructor(private readonly faces: readonly number[]) {}

  next = (sides: number): number => {
    const face = this.faces[this.asked.length];
    this.asked.push(sides);
    // One in the middle goes on without bringing more dice, so that all are asked for at once.
    if (face === undefined) return Math.ceil(sides / 2);
    if (face > sides) throw new TableError("invalid", `A d${sides} cannot show ${face}`);
    return face;
  };

  get wereUsed(): boolean {
    return this.asked.length > 0;
  }

  /** Before anything is saved: a roll with dice that nobody threw has not happened. */
  check(): void {
    if (this.asked.length > this.faces.length) throw new TableError("dice", this.asked.join(" "));
  }
}
