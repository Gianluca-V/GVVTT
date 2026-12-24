import {
  COINS,
  encounterDifficulty,
  isFormula,
  type Npc,
  parseFormula,
  xpForChallenge,
} from "@gvvtt/rules";
import type { EntityOf } from "@gvvtt/server";
import { Plus, Trash2 } from "lucide-react";
import { type ChangeEvent, useId, useState } from "react";
import { type EditorProps, EntityForm } from "../editors/EntityForm";
import { t } from "../i18n";
import { titleOf } from "../sound/files";
import { byName, listOf } from "../table/model";
import { useTable } from "../table/session";
import {
  Adder,
  AreaField,
  Button,
  CheckField,
  choicesOf,
  IconButton,
  NumberField,
  SelectField,
  TextField,
} from "../ui/controls";
import { useDraft } from "../ui/draft";
import { FolderField } from "../ui/folders";
import { newId } from "../ui/ids";
import { type Encounter, xpOf } from "./encounter";
import { useParty } from "./party";

type RandomTable = EntityOf<"random-table">;
type Deck = EntityOf<"deck">;
type Container = EntityOf<"container">;

const without = <Item,>(list: readonly Item[], index: number) => list.filter((_, at) => at !== index);
const replaced = <Item,>(list: readonly Item[], index: number, item: Item) =>
  list.map((one, at) => (at === index ? item : one));

/** The lowest and the highest result of some dice. */
function rangeOf(formula: string): [least: number, most: number] | undefined {
  if (!isFormula(formula)) return undefined;
  let [least, most] = [0, 0];
  for (const term of parseFormula(formula)) {
    if (term.kind !== "dice") {
      least += term.sign * term.value;
      most += term.sign * term.value;
      continue;
    }
    const count = term.keep?.count ?? term.count;
    const ends = [term.sign * count, term.sign * count * term.sides];
    least += Math.min(...ends);
    most += Math.max(...ends);
  }
  return [least, most];
}

export function RandomTableEditor({ id, saved }: EditorProps<RandomTable>) {
  const { draft, set, changes } = useDraft<RandomTable>(saved, { formula: "1d20" });
  const [pasted, setPasted] = useState<string>();
  const rows = draft.rows ?? [];
  const range = rangeOf(draft.formula ?? "");
  const [least = 1, most = Number.POSITIVE_INFINITY] = range ?? [];
  const next = Math.max(least, ...rows.map(({ to }) => to + 1));
  const missing = range
    ? Array.from({ length: Math.min(1000, most - least + 1) }, (_, at) => least + at).filter(
        (result) => !rows.some(({ from, to }) => result >= from && result <= to),
      )
    : [];
  /** Lines such as "1-3 Nothing", or only their text, which take the next numbers. */
  const paste = () => {
    let at = next;
    const more = (pasted ?? "").split("\n").flatMap((line) => {
      if (!line.trim()) return [];
      const [, from, to, text] = /^\s*(\d+)(?:\s*[-–—]\s*(\d+))?[\s.:)|]+(.+)$/.exec(line) ?? [];
      const first = from === undefined ? at : Number(from);
      const last = to === undefined ? first : Math.max(first, Number(to));
      at = last + 1;
      return [{ from: first, to: last, text: (text ?? line).trim().slice(0, 4000) }];
    });
    set({ rows: [...rows, ...more].slice(0, 200) });
    setPasted(undefined);
  };
  return (
    <EntityForm
      kind="random-table"
      id={id}
      title={id ? t.story.table : t.story.newTable}
      changes={changes}
    >
      <div className="fields">
        <TextField label={t.name} value={draft.name} onChange={(name) => set({ name })} maxLength={120} required />
        <TextField
          label={t.story.dice}
          value={draft.formula}
          onChange={(formula) => set({ formula })}
          maxLength={100}
          required
          {...(range ? {} : { error: t.chat.problems.formula })}
        />
        <FolderField kind="random-table" value={draft.folder} onChange={(folder) => set({ folder })} />
      </div>
      <ol className="result-rows">
        {rows.map((row, index) => (
          <li key={index}>
            {(["from", "to"] as const).map((end) => (
              <input
                key={end}
                type="number"
                aria-label={`${t.story[end]}, ${index + 1}`}
                value={row[end]}
                onChange={({ target }) => {
                  if (Number.isNaN(target.valueAsNumber)) return;
                  set({ rows: replaced(rows, index, { ...row, [end]: Math.trunc(target.valueAsNumber) }) });
                }}
              />
            ))}
            <textarea
              rows={1}
              aria-label={`${t.story.result}, ${index + 1}`}
              value={row.text}
              onChange={({ target }) =>
                set({ rows: replaced(rows, index, { ...row, text: target.value }) })
              }
            />
            <IconButton
              label={`${t.remove}: ${index + 1}`}
              onClick={() => set({ rows: without(rows, index) })}
            >
              <Trash2 aria-hidden />
            </IconButton>
          </li>
        ))}
      </ol>
      <Button onClick={() => set({ rows: [...rows, { from: next, to: next, text: "" }] })}>
        <Plus aria-hidden />
        {t.story.addRow}
      </Button>
      {rows.length && missing.length ? (
        <p className="field-hint">
          {t.story.missing(missing.slice(0, 12).join(", ") + (missing.length > 12 ? "…" : ""))}
        </p>
      ) : null}
      <AreaField label={t.story.paste} value={pasted} onChange={setPasted} hint={t.story.pasteHint} />
      {pasted ? <Button onClick={paste}>{t.story.addPasted}</Button> : null}
      <CheckField
        label={t.story.openTable}
        checked={draft.open ?? false}
        onChange={(open) => set({ open: open || undefined })}
      />
    </EntityForm>
  );
}

export function DeckEditor({ id, saved }: EditorProps<Deck>) {
  const { upload } = useTable();
  const { draft, set, changes } = useDraft<Deck>(saved);
  const [busy, setBusy] = useState(0);
  const [failure, setFailure] = useState<string>();
  const fileId = useId();
  const cards = draft.cards ?? [];
  const add = (more: Deck["cards"]) => set({ cards: [...cards, ...more].slice(0, 300) });
  const upCards = async ({ target }: ChangeEvent<HTMLInputElement>) => {
    const files = [...(target.files ?? [])];
    target.value = "";
    setFailure(undefined);
    const more: Deck["cards"] = [];
    for (const [index, file] of files.entries()) {
      setBusy(files.length - index);
      const image = await upload(file, setFailure);
      if (image) more.push({ id: newId("card"), name: titleOf(file), image });
    }
    add(more);
    setBusy(0);
  };
  const french = () =>
    add(
      t.story.suits.flatMap((suit) =>
        t.story.ranks.map((rank) => ({ id: newId("card"), name: t.story.cardOf(rank, suit) })),
      ),
    );
  return (
    <EntityForm kind="deck" id={id} title={id ? t.story.deck : t.story.newDeck} changes={changes}>
      <div className="fields">
        <TextField label={t.name} value={draft.name} onChange={(name) => set({ name })} maxLength={120} required />
        <FolderField kind="deck" value={draft.folder} onChange={(folder) => set({ folder })} />
      </div>
      <ol className="card-rows">
        {cards.map((card, index) => (
          <li key={card.id}>
            <input
              aria-label={`${t.name}, ${index + 1}`}
              value={card.name}
              maxLength={120}
              required
              onChange={({ target }) =>
                set({ cards: replaced(cards, index, { ...card, name: target.value }) })
              }
            />
            <input
              aria-label={`${t.story.cardText}, ${index + 1}`}
              placeholder={t.story.cardText}
              value={card.text ?? ""}
              maxLength={4000}
              onChange={({ target }) => {
                const { text: _, ...rest } = card;
                const { value } = target;
                set({ cards: replaced(cards, index, value ? { ...rest, text: value } : rest) });
              }}
            />
            <IconButton
              label={`${t.remove}: ${card.name}`}
              onClick={() => set({ cards: without(cards, index) })}
            >
              <Trash2 aria-hidden />
            </IconButton>
          </li>
        ))}
      </ol>
      <div className="button-row">
        <Button onClick={() => add([{ id: newId("card"), name: t.story.cardNumber(cards.length + 1) }])}>
          <Plus aria-hidden />
          {t.story.addCard}
        </Button>
        <label className="button button-plain" htmlFor={fileId} aria-disabled={busy > 0}>
          {busy ? t.upload.busy : t.story.addImages}
        </label>
        <input
          id={fileId}
          className="visually-hidden"
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp"
          disabled={busy > 0}
          onChange={upCards}
        />
        {cards.length ? null : <Button onClick={french}>{t.story.french}</Button>}
      </div>
      {failure ? (
        <p className="form-failure" role="alert">
          {failure}
        </p>
      ) : null}
      <CheckField
        label={t.story.openDeck}
        checked={draft.open ?? false}
        onChange={(open) => set({ open: open || undefined })}
      />
    </EntityForm>
  );
}

export function ContainerEditor({ id, saved }: EditorProps<Container>) {
  const { content, tokens, entries } = useTable();
  const { draft, set, changes } = useDraft<Container>(saved, { use: "loot" });
  const items = draft.items ?? [];
  const currency = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0, ...draft.currency };
  const known = [...content.items.values()].sort(byName);
  const tokenName = (entries.get(`token:${draft.tokenId}`) as { name?: string } | undefined)?.name;
  const near = tokens.filter(({ actor, fixed, id: one }) => (!actor && !fixed) || one === draft.tokenId);
  return (
    <EntityForm
      kind="container"
      id={id}
      title={id ? t.story.container : t.story.newContainer}
      changes={changes}
    >
      <div className="fields">
        <TextField label={t.name} value={draft.name} onChange={(name) => set({ name })} maxLength={120} required />
        <SelectField
          label={t.story.use}
          value={draft.use}
          choices={choicesOf(t.story.uses)}
          onChange={(use) => set({ use })}
          hint={t.story.useHints[draft.use ?? "loot"]}
          required
        />
        <FolderField kind="container" value={draft.folder} onChange={(folder) => set({ folder })} />
        <SelectField
          label={t.story.onToken}
          value={draft.tokenId}
          empty={t.story.noToken}
          choices={[
            ...near.map(({ id: one, name }) => [one, name] as const),
            ...(draft.tokenId && tokenName && !near.some((one) => one.id === draft.tokenId)
              ? [[draft.tokenId, tokenName] as const]
              : []),
          ]}
          onChange={(tokenId) => set({ tokenId })}
          hint={t.story.onTokenHint}
        />
      </div>
      <AreaField
        label={t.story.forPlayers}
        value={draft.description}
        onChange={(description) => set({ description })}
        rows={2}
      />
      <ul className={draft.use === "shop" ? "goods goods-shop" : "goods"}>
        {items.map((entry, index) => {
          const item = content.items.get(entry.itemId);
          const name = item?.name ?? entry.itemId;
          return (
            <li key={entry.id}>
              <span className="row-name">{name}</span>
              <input
                type="number"
                min={1}
                max={100_000}
                required
                aria-label={`${t.sheet.quantity}: ${name}`}
                value={entry.quantity}
                onChange={({ target }) =>
                  set({
                    items: replaced(items, index, {
                      ...entry,
                      quantity: Math.max(1, Math.trunc(target.valueAsNumber || 1)),
                    }),
                  })
                }
              />
              {draft.use === "shop" ? (
                <input
                  type="number"
                  min={0}
                  step="any"
                  aria-label={`${t.item.cost}: ${name}`}
                  placeholder={String(item?.cost ?? 0)}
                  value={entry.price ?? ""}
                  onChange={({ target }) => {
                    const { price: _, ...rest } = entry;
                    const price = target.valueAsNumber;
                    set({
                      items: replaced(items, index, Number.isNaN(price) ? rest : { ...rest, price }),
                    });
                  }}
                />
              ) : null}
              <IconButton
                label={`${t.remove}: ${name}`}
                onClick={() => set({ items: without(items, index) })}
              >
                <Trash2 aria-hidden />
              </IconButton>
            </li>
          );
        })}
      </ul>
      <Adder
        label={t.sheet.addItem}
        choices={known.map(({ id: itemId, name }) => [itemId, name] as const)}
        onAdd={(itemId) => set({ items: [...items, { id: newId(itemId), itemId, quantity: 1 }] })}
      />
      <div className="coins">
        {[...COINS].reverse().map((coin) => (
          <NumberField
            key={coin}
            label={t.sheet.currency[coin]}
            min={0}
            value={currency[coin]}
            onChange={(count) =>
              set({ currency: { ...currency, [coin]: Math.max(0, Math.trunc(count ?? 0)) } })
            }
          />
        ))}
      </div>
      <CheckField
        label={t.story.openContainer}
        checked={draft.open ?? false}
        onChange={(open) => set({ open: open || undefined })}
      />
      <AreaField label={t.scene.gmNotes} value={draft.notes} onChange={(notes) => set({ notes })} />
    </EntityForm>
  );
}

export function EncounterEditor({ id, saved }: EditorProps<Encounter>) {
  const { entries } = useTable();
  const { draft, set, changes } = useDraft<Encounter>(saved);
  const groups = draft.groups ?? [];
  const npcs = listOf<Npc>(entries, "npc").sort(byName);
  const others = npcs.filter(({ id: npcId }) => !groups.some((group) => group.npcId === npcId));
  return (
    <EntityForm
      kind="encounter"
      id={id}
      title={id ? t.story.encounter : t.story.newEncounter}
      changes={changes}
    >
      <div className="fields">
        <TextField label={t.name} value={draft.name} onChange={(name) => set({ name })} maxLength={120} required />
        <FolderField kind="encounter" value={draft.folder} onChange={(folder) => set({ folder })} />
      </div>
      <ul className="goods">
        {groups.map((group, index) => {
          const npc = npcs.find(({ id: npcId }) => npcId === group.npcId);
          const name = npc?.name ?? group.npcId;
          return (
            <li key={group.npcId}>
              <span className="row-name">
                {name}
                {npc ? <small>{t.story.xp(xpForChallenge(npc.challengeRating))}</small> : null}
              </span>
              <input
                type="number"
                min={1}
                max={50}
                required
                aria-label={`${t.sheet.quantity}: ${name}`}
                value={group.count}
                onChange={({ target }) => {
                  const count = Math.min(50, Math.max(1, Math.trunc(target.valueAsNumber || 1)));
                  set({ groups: replaced(groups, index, { ...group, count }) });
                }}
              />
              <IconButton
                label={`${t.remove}: ${name}`}
                onClick={() => set({ groups: without(groups, index) })}
              >
                <Trash2 aria-hidden />
              </IconButton>
            </li>
          );
        })}
      </ul>
      <Adder
        label={t.story.addCreature}
        choices={others.map(({ id: npcId, name }) => [npcId, name] as const)}
        onAdd={(npcId) => set({ groups: [...groups, { npcId, count: 1 }] })}
      />
      <p className="field-hint">{t.story.creatureHint}</p>
      <DifficultyLine groups={groups} />
      <AreaField label={t.scene.gmNotes} value={draft.notes} onChange={(notes) => set({ notes })} />
    </EntityForm>
  );
}

export function DifficultyLine({ groups }: { groups: Encounter["groups"] }) {
  const { entries } = useTable();
  const party = useParty();
  const xp = xpOf(groups, entries);
  const { level, budgets } = encounterDifficulty(party.map((member) => member.level), xp);
  return (
    <p className="facts">
      <strong className={`difficulty difficulty-${level}`}>{t.story.difficulties[level]}</strong>
      {" · "}
      {t.story.xp(xp)}
      {party.length ? ` · ${t.story.budgets(party.length, ...budgets)}` : ` · ${t.story.noParty}`}
    </p>
  );
}
