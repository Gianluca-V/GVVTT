import type { ContentPackInput } from "../content";
import rules from "./data/spells.json" with { type: "json" };

type SpellInput = NonNullable<ContentPackInput["spells"]>[number];
type SpellTextKey =
  | "name"
  | "castingTime"
  | "rangeText"
  | "components"
  | "duration"
  | "description";

/** What the SRD says about a spell in one language. */
export type SpellText = Pick<SpellInput, SpellTextKey>;

/** What a spell rolls: the first thing it does; the description tells the rest. */
export const SRD_SPELLS = rules as Omit<SpellInput, SpellTextKey>[];
