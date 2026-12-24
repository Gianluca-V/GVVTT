import {
  addCoins,
  COINS,
  type Coins,
  coinsOf,
  type Content,
  NO_COINS,
  pay,
  shareCoins,
} from "@gvvtt/rules";
import type { EntityOf } from "./entities";
import { TableError } from "./errors";

type Container = EntityOf<"container">;
type Character = EntityOf<"character">;
/** Both, after something went from one to the other. */
interface Moved {
  container: Container;
  character: Character;
}

/** Shops pay half of what things are worth. */
const RESALE = 0.5;
const copperOf = (gold: number) => Math.round(gold * 100);

const refuse = (message: string) => new TableError("not-enough", message);

/** What somebody has of one thing, or an error that says how many there are. */
function entryIn<Entry extends { id: string; quantity: number }>(
  entries: readonly Entry[],
  entryId: string,
  quantity: number,
): Entry {
  const entry = entries.find(({ id }) => id === entryId);
  if (!entry) throw new TableError("not-found", `There is no item "${entryId}" there`);
  if (entry.quantity < quantity) throw refuse(`There are only ${entry.quantity} there`);
  return entry;
}

const without = <Entry extends { id: string; quantity: number }>(
  entries: readonly Entry[],
  entryId: string,
  quantity: number,
): Entry[] =>
  entries.flatMap((entry) => {
    if (entry.id !== entryId) return [entry];
    return entry.quantity > quantity ? [{ ...entry, quantity: entry.quantity - quantity }] : [];
  });

function freeId(entries: readonly { id: string }[], itemId: string): string {
  const base = itemId.slice(0, 50);
  for (let suffix = 1; ; suffix++) {
    const id = suffix === 1 ? base : `${base}-${suffix}`;
    if (!entries.some((entry) => entry.id === id)) return id;
  }
}

export function priceOf(
  { price, itemId }: Pick<Container["items"][number], "price" | "itemId">,
  content: Content,
): number {
  return price ?? content.items.get(itemId)?.cost ?? 0;
}

/** From a container to a character, who pays for it in a shop. */
export function taken(
  { container, character }: Moved,
  { entryId, quantity }: { entryId: string; quantity: number },
  content: Content,
): Moved {
  const entry = entryIn(container.items, entryId, quantity);
  let { currency } = character;
  let till = container.currency;
  if (container.use === "shop") {
    const price = priceOf(entry, content) * quantity;
    const left = pay(currency, copperOf(price));
    if (!left) throw refuse(`${character.name} does not have ${price} gold`);
    currency = left;
    till = addCoins(till, coinsOf(copperOf(price)));
  }
  const { inventory } = character;
  // Something that somebody uses or has written about stays apart.
  const same = inventory.find(
    ({ itemId, equipped, attuned, notes }) =>
      itemId === entry.itemId && !equipped && !attuned && !notes,
  );
  const added = {
    id: freeId(inventory, entry.itemId),
    itemId: entry.itemId,
    quantity,
    equipped: false,
    attuned: false,
    notes: "",
  };
  return {
    container: { ...container, items: without(container.items, entryId, quantity), currency: till },
    character: {
      ...character,
      currency,
      inventory: same
        ? inventory.map((one) => (one === same ? { ...one, quantity: one.quantity + quantity } : one))
        : [...inventory, added],
    },
  };
}

/** From a character to a container. A shop pays for it. */
export function put(
  { container, character }: Moved,
  { entryId, quantity }: { entryId: string; quantity: number },
  content: Content,
): Moved {
  const { itemId } = entryIn(character.inventory, entryId, quantity);
  const same = container.items.find((one) => one.itemId === itemId);
  const items = same
    ? container.items.map((one) => (one === same ? { ...one, quantity: one.quantity + quantity } : one))
    : [...container.items, { id: freeId(container.items, itemId), itemId, quantity }];
  const paid =
    container.use === "shop"
      ? Math.floor(copperOf(priceOf({ itemId }, content)) * quantity * RESALE)
      : 0;
  return {
    container: { ...container, items },
    character: {
      ...character,
      inventory: without(character.inventory, entryId, quantity),
      currency: paid ? addCoins(character.currency, coinsOf(paid)) : character.currency,
    },
  };
}

/** Coins from a container to a character, or back when they are negative. */
export function withCoins({ container, character }: Moved, change: Partial<Coins>): Moved {
  const given = { ...NO_COINS, ...change };
  const taken = Object.fromEntries(COINS.map((coin) => [coin, -given[coin]])) as Coins;
  const left = addCoins(container.currency, taken);
  const purse = addCoins(character.currency, given);
  if ([...Object.values(left), ...Object.values(purse)].some((count) => count < 0)) {
    throw refuse("There are not that many coins");
  }
  return {
    container: { ...container, currency: left },
    character: { ...character, currency: purse },
  };
}

export function split(
  container: Container,
  characters: readonly Character[],
): { container: Container; characters: Character[] } {
  const { each, left } = shareCoins(container.currency, characters.length);
  return {
    container: { ...container, currency: left },
    characters: characters.map((character) => ({
      ...character,
      currency: addCoins(character.currency, each),
    })),
  };
}
