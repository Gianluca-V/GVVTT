import { FormulaError, RuleError } from "@gvvtt/rules";
import { z } from "zod";

export type TableErrorCode =
  | "already-exists"
  /** A wall is in the way. */
  | "blocked"
  /** Something that a token takes along has nowhere to go. */
  | "carried"
  | "conflict"
  /** Somebody rolls with real dice, and the table does not know all their faces yet. */
  | "dice"
  /** Nobody is close enough to touch it. */
  | "far"
  | "forbidden"
  | "invalid"
  | "locked"
  /** The character has no heroic inspiration to spend. */
  | "no-inspiration"
  /** The weapon has nothing left to shoot. */
  | "no-ammunition"
  | "no-spell-slots"
  /** A creature already used that today. */
  | "no-uses"
  | "not-found"
  /** There is less of something than what somebody asks for, such as coins or cards. */
  | "not-enough"
  | "nothing-to-undo"
  /** The GM stopped the game for a moment. */
  | "paused"
  | "rule";

/** A request the table rejects. `code` is stable; `message` helps developers and AI agents. */
export class TableError extends Error {
  override name = "TableError";

  constructor(
    readonly code: TableErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export function invalid(error: z.ZodError): TableError {
  return new TableError("invalid", z.prettifyError(error));
}

/** Turns errors from validation and rules into table errors; anything else is a bug. */
export function toTableError(error: unknown): unknown {
  if (error instanceof z.ZodError) return invalid(error);
  if (error instanceof RuleError) return new TableError("rule", error.message);
  if (error instanceof FormulaError) return new TableError("invalid", error.message);
  return error;
}
