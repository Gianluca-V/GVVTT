import {
  type Character,
  type CharacterSheet,
  chargesOf,
  type InventoryEntry,
  isAmmunition,
  piecesOf,
} from "@gvvtt/rules";
import { BowArrow, Trash2 } from "lucide-react";
import { useRef } from "react";
import { t } from "../i18n";
import { byName } from "../table/model";
import { useRemoval } from "../table/removal";
import { useTable } from "../table/session";
import { Adder, Button, CheckField, IconButton } from "../ui/controls";
import { newId } from "../ui/ids";
import { ItemName } from "../ui/ItemName";
import { Section, Tally, useActorPatch } from "./parts";

const COINS = ["pp", "gp", "ep", "sp", "cp"] as const;

export function Inventory({
  character,
  sheet,
}: {
  character: Character;
  sheet: CharacterSheet;
}) {
  const { content, inspect, run } = useTable();
  const { confirm } = useRemoval();
  const patch = useActorPatch({ kind: "character", id: character.id });
  const { inventory, currency } = character;
  const change = (id: string, next: Partial<InventoryEntry>) =>
    patch({
      inventory: inventory.map((entry) => (entry.id === id ? { ...entry, ...next } : entry)),
    });
  // By then somebody else may have given something, so it looks at what there is now.
  const latest = useRef(inventory);
  latest.current = inventory;
  const remove = (id: string) =>
    patch({ inventory: latest.current.filter((entry) => entry.id !== id) });
  const lying = inventory.reduce((sum, { fired = 0 }) => sum + Math.floor(fired / 2), 0);
  const items = [...content.items.values()].sort(byName);

  return (
    <Section
      title={t.sheet.inventory}
      extra={t.sheet.weight(Math.round(sheet.carriedWeight), sheet.carryingCapacity)}
    >
      {inventory.length ? (
        <ul className="inventory">
          {inventory.map((entry) => {
            const { id, itemId, quantity, equipped, attuned } = entry;
            const item = content.items.get(itemId);
            const charges = item && chargesOf(item);
            const name = item?.name ?? itemId;
            return (
              <li key={id}>
                <NumberCell
                  label={`${t.sheet.quantity}: ${name}`}
                  value={quantity}
                  onSave={(next) => change(id, { quantity: next })}
                />
                {item ? (
                  <button
                    type="button"
                    className="inventory-name inventory-open"
                    onClick={() => inspect({ kind: "item", id: itemId })}
                  >
                    <ItemName item={item} />
                  </button>
                ) : (
                  <span className="inventory-name">{name}</span>
                )}
                <IconButton
                  label={`${t.remove} ${name}`}
                  onClick={async () => {
                    if (await confirm(name)) remove(id);
                  }}
                >
                  <Trash2 aria-hidden />
                </IconButton>
                {item && isAmmunition(item) ? (
                  <small className="inventory-note">{t.ammunition.pieces(piecesOf(entry, item))}</small>
                ) : null}
                {charges ? (
                  <div className="inventory-charges">
                    <Tally
                      label={t.item.chargesSpent}
                      max={charges.max}
                      used={Math.min(charges.max, entry.chargesSpent ?? 0)}
                      onChange={(chargesSpent) => change(id, { chargesSpent })}
                    />
                  </div>
                ) : null}
                {item?.weapon || item?.armor || item?.effects.length || item?.attunement || item?.light ? (
                  <div className="check-row">
                    <CheckField
                      label={t.sheet.equipped}
                      checked={equipped}
                      onChange={(on) => change(id, { equipped: on })}
                    />
                    {item.attunement ? (
                      <CheckField
                        label={t.sheet.attuned}
                        checked={attuned}
                        onChange={(on) => change(id, { attuned: on })}
                      />
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="empty">{t.sheet.inventoryEmpty}</p>
      )}
      {lying > 0 ? (
        <Button onClick={() => run({ type: "ammunition.recover", characterId: character.id })}>
          <BowArrow aria-hidden />
          {t.ammunition.gather(lying)}
        </Button>
      ) : null}
      {sheet.attunedItems ? <p className="facts">{t.sheet.attunement(sheet.attunedItems)}</p> : null}
      <Adder
        label={t.sheet.addItem}
        choices={items.map(({ id, name }) => [id, name] as const)}
        onAdd={(itemId) =>
          patch({ inventory: [...inventory, { id: newId(itemId), itemId, quantity: 1 }] })
        }
      />
      <div className="coins">
        {COINS.map((coin) => (
          <label key={coin}>
            {t.sheet.currency[coin]}
            <NumberCell
              label={t.sheet.currency[coin]}
              value={currency[coin]}
              onSave={(next) => patch({ currency: { ...currency, [coin]: next } })}
            />
          </label>
        ))}
      </div>
    </Section>
  );
}

/** Saves when leaving the cell, so that each digit is not a separate change in the history. */
export function NumberCell({
  label,
  value,
  onSave,
}: {
  label: string;
  value: number;
  onSave(value: number): void;
}) {
  return (
    <input
      key={value}
      className="cell"
      type="number"
      min={0}
      aria-label={label}
      defaultValue={value}
      onBlur={({ target }) => {
        const next = Math.trunc(target.valueAsNumber);
        if (Number.isNaN(next) || next < 0) target.value = String(value);
        else if (next !== value) onSave(next);
      }}
      onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
    />
  );
}
