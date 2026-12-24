import { COINS, type Coin, type Character } from "@gvvtt/rules";
import type { EntityOf } from "@gvvtt/server";
import { Hand, Pencil } from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import { useTable } from "../table/session";
import { Button, IconButton, NumberField, SelectField } from "../ui/controls";
import { ItemName } from "../ui/ItemName";
import { OpenToggle } from "./OpenToggle";
import { useParty } from "./party";

export type SeenContainer = Omit<EntityOf<"container">, "notes"> & { notes?: string | undefined };

export const coinsText = (coins: Readonly<Record<Coin, number>>): string =>
  [...COINS]
    .reverse()
    .filter((coin) => coins[coin])
    .map((coin) => `${coins[coin]} ${t.sheet.currency[coin]}`)
    .join(" · ");

/** What is inside of a chest, a shop or the bag of the group, and how to take it. */
export function ContainerView({ container }: { container: SeenContainer }) {
  const { content, entries, isGm, controls, run, edit, inspect, isWatching } = useTable();
  const { id, name, use, open, items, currency, description, notes } = container;
  const party = useParty();
  const own = party.filter((member) => controls({ kind: "character", id: member.id }));
  const [chosen, setChosen] = useState<string>();
  const characterId = own.find((member) => member.id === chosen)?.id ?? own[0]?.id;
  const character = entries.get(`character:${characterId}`) as Character | undefined;
  const isShop = use === "shop";
  const coins = coinsText(currency);
  const canUse = character && !isWatching;
  const take = (entryId: string, quantity: number) =>
    characterId &&
    run({ type: "container.take", containerId: id, entryId, characterId, quantity });

  return (
    <div className="note">
      {description ? <p className="prose">{description}</p> : null}
      {isGm && notes ? (
        <aside className="secret">
          <p className="prose">{notes}</p>
        </aside>
      ) : null}
      {own.length > 1 ? (
        <SelectField
          label={isShop ? t.story.buyer : t.story.taker}
          value={characterId}
          choices={own.map((member) => [member.id, member.name] as const)}
          onChange={setChosen}
          required
        />
      ) : null}
      {isShop && character ? (
        <p className="facts">{t.story.purse(character.name, coinsText(character.currency) || "0")}</p>
      ) : null}
      {items.length ? (
        <ul className="rows">
          {items.map(({ id: entryId, itemId, quantity, price }) => {
            const item = content.items.get(itemId);
            const label = item?.name ?? itemId;
            return (
              <li key={entryId}>
                <button
                  type="button"
                  className="row-name"
                  onClick={() => item && inspect({ kind: "item", id: itemId })}
                >
                  {quantity > 1 ? `${quantity} × ` : ""}
                  {item ? <ItemName item={item} /> : label}
                  {isShop ? <small>{t.story.gold(price ?? item?.cost ?? 0)}</small> : null}
                </button>
                {canUse ? (
                  <>
                    <Button aria-label={`${isShop ? t.story.buy : t.story.take}: ${label}`} onClick={() => take(entryId, 1)}>
                      {isShop ? t.story.buy : t.story.take}
                    </Button>
                    {quantity > 1 && !isShop ? (
                      <IconButton label={t.story.takeAll(label)} onClick={() => take(entryId, quantity)}>
                        <Hand aria-hidden />
                      </IconButton>
                    ) : null}
                  </>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="empty">{t.story.emptyInside}</p>
      )}
      {coins && (isGm || !isShop) ? <p className="facts">{t.story.coins(coins)}</p> : null}
      {canUse ? (
        <>
          {isShop ? null : <CoinForm containerId={id} characterId={character.id} />}
          <PutForm container={container} character={character} />
        </>
      ) : null}
      {isGm ? (
        <div className="button-row">
          <OpenToggle kind="container" id={id} name={name} open={open} />
          {coins && party.length && !isShop ? (
            <Button
              onClick={() =>
                run({
                  type: "container.split",
                  containerId: id,
                  characterIds: party.map((member) => member.id),
                })
              }
            >
              {t.story.split(party.length)}
            </Button>
          ) : null}
          <IconButton label={`${t.edit}: ${name}`} onClick={() => edit({ kind: "container", id })}>
            <Pencil aria-hidden />
          </IconButton>
        </div>
      ) : null}
    </div>
  );
}

function CoinForm({ containerId, characterId }: { containerId: string; characterId: string }) {
  const { run } = useTable();
  const [amount, setAmount] = useState<number>();
  const [coin, setCoin] = useState<Coin>("gp");
  const move = async (sign: 1 | -1) => {
    if (!amount) return;
    const currency = { [coin]: sign * amount };
    const result = await run({ type: "container.coins", containerId, characterId, currency });
    if (result) setAmount(undefined);
  };
  return (
    <div className="row-fields coin-form">
      <NumberField label={t.story.coinsLabel} value={amount} min={1} max={1_000_000} onChange={setAmount} />
      <SelectField
        label={t.story.coinKind}
        value={coin}
        choices={[...COINS].reverse().map((one) => [one, t.sheet.currency[one]] as const)}
        onChange={(next) => next && setCoin(next)}
        required
      />
      <Button disabled={!amount} onClick={() => move(1)}>
        {t.story.take}
      </Button>
      <Button disabled={!amount} onClick={() => move(-1)}>
        {t.story.put}
      </Button>
    </div>
  );
}

function PutForm({ container, character }: { container: SeenContainer; character: Character }) {
  const { content, run } = useTable();
  const [entryId, setEntryId] = useState<string>();
  const [quantity, setQuantity] = useState<number | undefined>(1);
  if (!character.inventory.length) return null;
  const isShop = container.use === "shop";
  const entry = character.inventory.find(({ id }) => id === entryId);
  return (
    <div className="row-fields coin-form">
      <SelectField
        label={isShop ? t.story.sellWhat : t.story.putWhat}
        value={entry?.id}
        empty="…"
        choices={character.inventory.map(
          ({ id, itemId, quantity: count }) =>
            [id, `${count > 1 ? `${count} × ` : ""}${content.items.get(itemId)?.name ?? itemId}`] as const,
        )}
        onChange={(next) => {
          setEntryId(next);
          setQuantity(1);
        }}
        {...(isShop ? { hint: t.story.sellHint } : {})}
      />
      {entry && entry.quantity > 1 ? (
        <NumberField
          label={t.sheet.quantity}
          value={quantity}
          min={1}
          max={entry.quantity}
          onChange={setQuantity}
        />
      ) : null}
      <Button
        disabled={!entry || !quantity}
        onClick={async () => {
          if (!entry || !quantity) return;
          await run({
            type: "container.put",
            containerId: container.id,
            characterId: character.id,
            entryId: entry.id,
            quantity,
          });
        }}
      >
        {isShop ? t.story.sell : t.story.put}
      </Button>
    </div>
  );
}
