import type { InventoryEntry } from "./character";
import type { Charges, Item } from "./content";
import { type Rng, rollFormula } from "./dice";

/** The charges of an item, from its own field or from what the manual says about it. */
export function chargesOf({ charges, description, kind }: Pick<Item, "charges" | "description" | "kind">): Charges | undefined {
  if (charges || kind === "treasure") return charges;
  // "Esta varita tiene 7 cargas", but not one of the many figurines, which only "Tiene 24 cargas".
  const max = /\b(?:tienen?|comienza con|has|have|de sus) (\d+) (?:cargas|charges)\b/.exec(description)?.[1];
  if (max === undefined) return undefined;
  const found = /\brecuperan? (?:(\d+d\d+(?: ?[+-] ?\d+)?|\d+)|todas las) cargas? empleadas? cada día/.exec(description);
  if (!found) return { max: Number(max), at: "never" };
  const [, regains] = found;
  return { max: Number(max), at: "dawn", ...(regains ? { regains: regains.replace(/ ?([+-]) ?/, " $1 ") } : {}) };
}

export const chargesLeft = ({ chargesSpent = 0 }: Pick<InventoryEntry, "chargesSpent">, { max }: Charges): number =>
  Math.max(0, max - chargesSpent);

/** The same entry after it recovers what its dice say, or everything without them. */
export function charged(entry: InventoryEntry, { regains }: Charges, rng: Rng): InventoryEntry {
  const { chargesSpent = 0, ...rest } = entry;
  const left = regains === undefined ? 0 : Math.max(0, chargesSpent - Math.max(0, rollFormula(regains, rng).total));
  return left > 0 ? { ...rest, chargesSpent: left } : rest;
}
