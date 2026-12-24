import type {
  Condition,
  Power,
  RolledDamageType,
  Spell,
  Strike,
  Test,
  TokenFact,
} from "@gvvtt/rules";

/** Something that happens on the table and leaves nothing behind. The client decides how it looks. */
export type Happening =
  | {
      kind: "spell";
      /** Only for spells of the manual: the others are shown by their school and damage. */
      spellId?: string;
      school: Spell["school"];
      level: number;
      damage?: RolledDamageType;
      heals?: true;
      /** How many bolts or rays there are. */
      projectiles?: number;
      /** `circle` prepares an attack that comes later; `hit` is only what arrives. */
      moment: "circle" | "full" | "hit";
    }
  | { kind: "strike"; strike: Strike; damage: RolledDamageType[] }
  | { kind: "hit"; damage: RolledDamageType[]; critical?: true }
  | ({ kind: "power" } & Power)
  /** Without an id, one that is not in the manual. */
  | { kind: "feature"; featureId?: string }
  /** Without a test, one that only the GM knows. */
  | { kind: "test"; test?: Test }
  /** Without a condition, a state that is not in the manual. */
  | { kind: "condition"; condition?: Condition | "exhaustion" }
  | { kind: "health"; change: "damage" | "healing" | "temporary" | "fall" };

/** A happening as somebody sees it. */
export interface Cue {
  happening: Happening;
  tokenId: string;
  targetTokenId?: string;
}

/** A happening with what decides who sees it, which never leaves the server. */
export interface StagedCue extends Cue {
  secret?: boolean | undefined;
  /** Who made it happen, if it was a player. */
  playerId?: string | undefined;
  /** Whoever does not see this about the token does not see what happens either. */
  needs?: TokenFact;
}
