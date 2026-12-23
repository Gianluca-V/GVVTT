import type { Rng } from "@gvvtt/rules";
import type { EntityOf } from "./entities";
import { TableError } from "./errors";

type Deck = EntityOf<"deck">;

/** What is left to draw, from the top. */
export function pileOf({ cards, pile, hands, discard }: Deck): string[] {
  const exists = new Set(cards.map(({ id }) => id));
  const gone = new Set([...Object.values(hands).flat(), ...discard]);
  const known = (pile ?? cards.map(({ id }) => id)).filter((id) => exists.has(id) && !gone.has(id));
  // Cards that somebody added later go under the others.
  const later = pile ? cards.filter(({ id }) => !pile.includes(id) && !gone.has(id)) : [];
  return [...known, ...later.map(({ id }) => id)];
}

/** Everything back in the deck, in an order that nobody knows. */
export function shuffled(deck: Deck, rng: Rng): Deck {
  const left = deck.cards.map(({ id }) => id);
  const pile: string[] = [];
  while (left.length) pile.push(...left.splice(rng(left.length) - 1, 1));
  return { ...deck, pile, hands: {}, discard: [] };
}

export function drawn(before: Deck, holder: string, count: number, rng: Rng): Deck {
  // Whoever wrote the cards knows their order, so the first time they are shuffled.
  const deck = before.pile ? before : shuffled(before, rng);
  const pile = pileOf(deck);
  if (pile.length < count) {
    throw new TableError("not-enough", `The deck has only ${pile.length} cards left`);
  }
  const hand = [...(deck.hands[holder] ?? []), ...pile.slice(0, count)];
  return { ...deck, pile: pile.slice(count), hands: { ...deck.hands, [holder]: hand } };
}

/** From the hand of somebody to the top of the discarded ones. */
export function discarded(deck: Deck, holder: string, cardId: string): Deck {
  const hand = deck.hands[holder] ?? [];
  if (!hand.includes(cardId)) {
    throw new TableError("not-found", `There is no card "${cardId}" in that hand`);
  }
  const left = hand.filter((id) => id !== cardId);
  const { [holder]: _, ...others } = deck.hands;
  return {
    ...deck,
    hands: left.length ? { ...others, [holder]: left } : others,
    discard: [...deck.discard, cardId],
  };
}

/** What a player sees: how many cards everybody has, and which are their own. */
export function publicDeck(deck: Deck, playerId: string): object | undefined {
  const own = deck.hands[playerId] ?? [];
  if (!deck.open && own.length === 0) return undefined;
  const cardOf = (cardId: string) => deck.cards.filter(({ id }) => id === cardId);
  const [top] = deck.discard.slice(-1).flatMap(cardOf);
  return {
    id: deck.id,
    name: deck.name,
    ...(deck.open ? { open: true } : {}),
    left: pileOf(deck).length,
    hands: Object.fromEntries(Object.entries(deck.hands).map(([who, hand]) => [who, hand.length])),
    hand: own.flatMap(cardOf),
    ...(top ? { top } : {}),
  };
}
