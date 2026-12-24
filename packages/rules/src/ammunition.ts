import type { InventoryEntry } from "./character";
import type { Item } from "./content";

/** What each weapon of the manual shoots, and how many pieces come together. */
const SHOOTS: Readonly<Record<string, string>> = {
  shortbow: "arrows",
  longbow: "arrows",
  "light-crossbow": "bolts",
  "hand-crossbow": "bolts",
  "heavy-crossbow": "bolts",
  sling: "sling-bullets",
  blowgun: "needles",
  musket: "firearm-bullets",
  pistol: "firearm-bullets",
};
const PACKS: Readonly<Record<string, number>> = {
  arrows: 20,
  bolts: 20,
  "sling-bullets": 20,
  needles: 50,
  "firearm-bullets": 10,
};

const kindOf = ({ id, base }: Pick<Item, "id" | "base">) => base ?? id;
/** How many pieces there are in one of these. */
export const packOf = (item: Pick<Item, "id" | "base">): number => PACKS[kindOf(item)] ?? 1;
export const isAmmunition = (item: Pick<Item, "id" | "base">): boolean => kindOf(item) in PACKS;

/** How many are left to shoot. */
export const piecesOf = (
  { quantity, opened = 0 }: Pick<InventoryEntry, "quantity" | "opened">,
  item: Pick<Item, "id" | "base">,
): number => Math.max(0, quantity * packOf(item) - opened);

/** What a weapon shoots: what is equipped goes first, and then whatever is left. */
export function ammunitionFor(
  weapon: Pick<Item, "id" | "base" | "weapon">,
  inventory: readonly InventoryEntry[],
  items: ReadonlyMap<string, Item>,
): InventoryEntry | undefined {
  if (!weapon.weapon?.properties.includes("ammunition")) return undefined;
  const wanted = SHOOTS[kindOf(weapon)];
  const own = inventory.filter(({ itemId }) => {
    const item = items.get(itemId);
    return item && wanted !== undefined && kindOf(item) === wanted;
  });
  const left = (entry: InventoryEntry) => {
    const item = items.get(entry.itemId);
    return item ? piecesOf(entry, item) : 0;
  };
  return own.find((entry) => entry.equipped && left(entry) > 0) ?? own.find((entry) => left(entry) > 0) ?? own[0];
}

/** One piece less, which can still be gathered from the ground. */
export function shoot(entry: InventoryEntry, item: Pick<Item, "id" | "base">): InventoryEntry {
  return { ...settled(entry, item, (entry.opened ?? 0) + 1), fired: (entry.fired ?? 0) + 1 };
}

/** Half of what was shot, as in the manual. The other half is lost. */
export function gather(entry: InventoryEntry, item: Pick<Item, "id" | "base">): InventoryEntry {
  const { fired = 0, ...rest } = entry;
  return settled(rest, item, (entry.opened ?? 0) - Math.floor(fired / 2));
}

/** Whole packs are counted as such, and only the last one is open. */
function settled(
  { opened: _, ...entry }: InventoryEntry,
  item: Pick<Item, "id" | "base">,
  opened: number,
): InventoryEntry {
  const pack = packOf(item);
  const gone = Math.floor(opened / pack);
  const left = opened - gone * pack;
  return { ...entry, quantity: Math.max(0, entry.quantity - gone), ...(left ? { opened: left } : {}) };
}
