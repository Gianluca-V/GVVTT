import type { Test } from "@gvvtt/rules";
import type { AttackSpec } from "./commands";
import type { ActorRef, Token } from "./entities";

/**
 * A roll that several creatures owe. It is not saved: it is only worth something while the people
 * at the table wait for it.
 */
export interface RollRequest {
  id: string;
  sceneId: string;
  /** What asks for it, such as the name of a spell. */
  label: string;
  test: Test;
  dc?: number;
  /** Everybody knows the difficulty, and so who succeeds. */
  showsDc?: true;
  onSuccess?: "half" | "none";
  /** What deals the damage. */
  attack?: { actor: ActorRef; attack: AttackSpec };
  /** What the spell leaves on whoever fails. */
  effect?: { actor: ActorRef; spellId: string };
  /** Whoever fails it loses their concentration. */
  concentration?: true;
  /** Who asks. Missing for the GM. */
  playerId?: string;
  entries: { tokenId: string; total?: number; success?: boolean }[];
}

export interface SeenRequest extends Omit<RollRequest, "playerId"> {
  /** This person asked for it, and can finish it. */
  own?: true;
}

/** Only those in sight, and who succeeds only for whoever knows the difficulty. */
export function publicRequest(
  { playerId: by, attack, effect, dc, entries, ...request }: RollRequest,
  playerId: string,
  visible: ReadonlyMap<string, Token>,
): SeenRequest | undefined {
  const own = by === playerId;
  const knows = own || request.showsDc === true;
  const seen = entries.filter(({ tokenId }) => visible.has(tokenId));
  if (seen.length === 0 && !own) return undefined;
  return {
    ...request,
    ...(own ? { own, ...(attack ? { attack } : {}), ...(effect ? { effect } : {}) } : {}),
    ...(knows && dc !== undefined ? { dc } : {}),
    entries: seen.map(({ success, ...entry }) => ({
      ...entry,
      ...(knows && success !== undefined ? { success } : {}),
    })),
  };
}
