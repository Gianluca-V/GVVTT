export type RuleErrorCode =
  | "action-not-found"
  | "action-is-not-an-attack"
  | "cannot-cast-spells"
  | "slot-too-low"
  | "spell-not-known"
  | "weapon-not-equipped";

/** A request that the rules cannot resolve. The UI translates `code`. */
export class RuleError extends Error {
  override name = "RuleError";

  constructor(
    readonly code: RuleErrorCode,
    readonly subject: string,
  ) {
    super(`${code}: ${subject}`);
  }
}
