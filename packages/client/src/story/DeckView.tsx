import type { EntityOf } from "@gvvtt/server";
import { Pencil, Shuffle } from "lucide-react";
import { t } from "../i18n";
import { listOf, type SeenPlayer } from "../table/model";
import { useRemoval } from "../table/removal";
import { useTable } from "../table/session";
import { assetUrl, Button, IconButton, SelectField } from "../ui/controls";
import { OpenToggle } from "./OpenToggle";

type Deck = EntityOf<"deck">;
type Card = Deck["cards"][number];
/** Players only know how many cards the others have. */
interface PublicDeck {
  id: string;
  name: string;
  open?: boolean;
  left: number;
  hands: Record<string, number>;
  hand: Card[];
  top?: Card;
}
export type SeenDeck = Deck | PublicDeck;

const GM = ":gm";

function seenBy(deck: SeenDeck): PublicDeck {
  if (!("cards" in deck)) return deck;
  const { id, name, open, cards, hands, discard } = deck;
  const cardOf = (cardId: string) => cards.filter((card) => card.id === cardId);
  const gone = new Set([...Object.values(hands).flat(), ...discard]);
  const [top] = discard.slice(-1).flatMap(cardOf);
  return {
    id,
    name,
    ...(open ? { open } : {}),
    left: cards.filter((card) => !gone.has(card.id)).length,
    hands: Object.fromEntries(Object.entries(hands).map(([who, hand]) => [who, hand.length])),
    hand: (hands[GM] ?? []).flatMap(cardOf),
    ...(top ? { top } : {}),
  };
}

export function DeckView({ deck }: { deck: SeenDeck }) {
  const { entries, isGm, run, edit, isWatching } = useTable();
  const { confirm } = useRemoval();
  const { id, name, open, left, hands, hand, top } = seenBy(deck);
  const players = listOf<SeenPlayer>(entries, "player");
  const self = isGm ? GM : players.find((player) => player.self)?.id;
  const others = Object.entries(hands).flatMap(([who, count]) => {
    if (who === self) return [];
    const holder = who === GM ? "GM" : (players.find((player) => player.id === who)?.name ?? t.chat.gone);
    return [`${holder}: ${count}`];
  });
  const draw = (to?: string) => run({ type: "deck.draw", deckId: id, ...(to ? { to } : {}) });
  const play = (cardId: string, quiet?: true) =>
    run({ type: "deck.play", deckId: id, cardId, ...(quiet ? { quiet } : {}) });
  return (
    <article className="deck">
      <div className="section-head">
        <h3>{name}</h3>
        {isGm ? (
          <>
            <OpenToggle kind="deck" id={id} name={name} open={open} />
            <IconButton
              label={`${t.story.shuffle}: ${name}`}
              onClick={async () => {
                // Everybody would lose the cards of their hand.
                const isFull = Object.keys(hands).length === 0;
                if (isFull || (await confirm(t.story.hands, t.story.shuffleHint))) {
                  await run({ type: "deck.shuffle", deckId: id });
                }
              }}
            >
              <Shuffle aria-hidden />
            </IconButton>
            <IconButton label={`${t.edit}: ${name}`} onClick={() => edit({ kind: "deck", id })}>
              <Pencil aria-hidden />
            </IconButton>
          </>
        ) : null}
      </div>
      <p className="facts">
        {[t.story.cardsLeft(left), ...others, top && t.story.onTop(top.name)].filter(Boolean).join(" · ")}
      </p>
      {isWatching ? null : (
        <div className="button-row">
          <Button disabled={left === 0 || !(open || isGm)} onClick={() => draw()}>
            {t.story.draw}
          </Button>
          {isGm && players.length ? (
            <SelectField
              label={t.story.dealTo}
              value={undefined}
              empty="…"
              choices={players.map((player) => [player.id, player.name] as const)}
              onChange={(to) => to && draw(to)}
            />
          ) : null}
        </div>
      )}
      {hand.length ? (
        <ul className="hand" aria-label={t.story.yourHand}>
          {hand.map((card) => (
            <li key={card.id}>
              {card.image ? <img src={assetUrl(card.image)} alt="" /> : null}
              <strong>{card.name}</strong>
              {card.text ? <p>{card.text}</p> : null}
              {isWatching ? null : (
                <div className="button-row">
                  <Button onClick={() => play(card.id)}>{t.story.play}</Button>
                  <Button kind="quiet" onClick={() => play(card.id, true)}>
                    {t.story.discard}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}
