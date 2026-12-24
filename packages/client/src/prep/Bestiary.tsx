import { matchesSearch } from "@gvvtt/rules";
import type { Monster } from "@gvvtt/rules/bestiary";
import { ArrowLeft, Info } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t } from "../i18n";
import { challengeText } from "../sheet/challenge";
import { Section } from "../sheet/parts";
import { useTable } from "../table/session";
import { Button, IconButton, SelectField, TextField } from "../ui/controls";
import { CREATURE_ICON } from "../ui/emblems";
import { newId } from "../ui/ids";
import { draggable } from "./carry";
import {
  CREATURE_SHELVES,
  type CreatureGroup,
  type CreatureShelf,
  isWithin,
  shelfOf,
  useCreatures,
} from "./creatures";
import { Picture } from "./Picture";
import { newCreatureCommand } from "./place";
import { shotOfLook } from "./shots";

const GROUPS = Object.entries(CREATURE_SHELVES) as [CreatureGroup, readonly CreatureShelf[]][];
const PAGE = 60;

/** The creatures of the manual, by kind and by challenge, which go to the map with one touch. */
export function Bestiary() {
  const { scene } = useTable();
  const [open, setOpen] = useState(false);
  const { creatures, failed } = useCreatures(open);
  return (
    <Section title={t.bestiary.title} closed>
      {!open ? (
        <Button onClick={() => setOpen(true)}>{t.bestiary.open}</Button>
      ) : failed ? (
        <p className="warning">{t.prepare.bestiaryFailed}</p>
      ) : !creatures ? (
        <p role="status">{t.catalog.loading}</p>
      ) : (
        <>
          {scene ? null : <p className="field-hint">{t.props.noScene}</p>}
          <Shelves creatures={creatures} />
        </>
      )}
    </Section>
  );
}

function Shelves({ creatures }: { creatures: readonly Monster[] }) {
  const [search, setSearch] = useState<string>();
  const [chosen, setChosen] = useState<CreatureShelf>();
  const [focused, setFocused] = useState<CreatureShelf>();
  const [from, setFrom] = useState<string>();
  const [to, setTo] = useState<string>();
  const top = useRef<HTMLDivElement>(null);
  const choose = (shelf: CreatureShelf | undefined) => {
    // Going back returns to the category that was open.
    setFocused(shelf ? undefined : chosen);
    setChosen(shelf);
  };
  useEffect(() => {
    if (chosen) top.current?.scrollIntoView({ block: "nearest" });
  }, [chosen]);

  const ratings = [...new Set(creatures.map(({ challengeRating = 0 }) => challengeRating))]
    .sort((a, b) => a - b)
    .map((rating) => [String(rating), challengeText(rating)] as const);
  const numberOf = (text: string | undefined) => (text === undefined ? undefined : Number(text));
  const wanted = search?.trim();
  const isFiltered = from !== undefined || to !== undefined;
  const found = creatures.filter(
    ({ name, creatureType, challengeRating = 0 }) =>
      isWithin(challengeRating, numberOf(from), numberOf(to)) &&
      (!wanted || matchesSearch(`${name} ${creatureType}`, wanted)),
  );
  const shelves = Map.groupBy(found, shelfOf);

  return (
    <div ref={top} className="shelves">
      <TextField
        label={t.bestiary.search}
        value={search}
        onChange={setSearch}
        placeholder={t.search}
      />
      <div className="fields fields-pair">
        <SelectField
          label={t.bestiary.from}
          value={from}
          onChange={setFrom}
          choices={ratings}
          empty={t.prepare.anyChallenge}
        />
        <SelectField
          label={t.bestiary.to}
          value={to}
          onChange={setTo}
          choices={ratings}
          empty={t.prepare.anyChallenge}
        />
      </div>
      {wanted ? (
        <>
          <p className="field-hint" role="status">
            {t.bestiary.found(found.length)}
          </p>
          <Creatures key={`${wanted} ${from} ${to}`} creatures={found} />
        </>
      ) : chosen ? (
        <>
          <Button onClick={() => choose(undefined)} autoFocus>
            <ArrowLeft aria-hidden />
            {t.props.back}
          </Button>
          <h4 className="shelf-title">{t.bestiary.shelves[chosen]}</h4>
          <p className="field-hint">{t.bestiary.hint}</p>
          {shelves.get(chosen) ? (
            <Creatures key={`${chosen} ${from} ${to}`} creatures={shelves.get(chosen) ?? []} />
          ) : (
            <p className="empty">{t.bestiary.none}</p>
          )}
        </>
      ) : (
        <>
          {isFiltered ? (
            <p className="field-hint" role="status">
              {t.bestiary.found(found.length)}
            </p>
          ) : null}
          {GROUPS.map(([group, own]) => {
            const full = own.filter((shelf) => shelves.has(shelf));
            if (!full.length) return null;
            return (
              <fieldset key={group} className="props">
                <legend>{t.bestiary.groups[group]}</legend>
                {full.map((shelf) => {
                  const inside = shelves.get(shelf) ?? [];
                  const shot = shotOfLook({ model: inside.at(-1)?.model });
                  return (
                    <button
                      key={shelf}
                      type="button"
                      className="prop"
                      autoFocus={focused === shelf}
                      onClick={() => choose(shelf)}
                    >
                      {shot ? <Picture shot={shot} icon={CREATURE_ICON} /> : null}
                      <span>
                        {t.bestiary.shelves[shelf]}{" "}
                        <small>{t.bestiary.count(inside.length)}</small>
                      </span>
                    </button>
                  );
                })}
              </fieldset>
            );
          })}
        </>
      )}
    </div>
  );
}

function Creatures({ creatures }: { creatures: readonly Monster[] }) {
  const { scene, tokens, center, run, select, inspect } = useTable();
  const [shown, setShown] = useState(PAGE);
  const place = async (creature: Monster) => {
    if (!scene) return;
    const npc = { ...creature, id: newId(creature.name) };
    const created = await run<{ id: string }[]>(
      newCreatureCommand(scene, tokens, npc, center.current),
    );
    const token = created?.at(-1);
    if (token) select(token.id);
  };
  return (
    <>
      <ul className="models">
        {creatures.slice(0, shown).map((creature) => {
          const { id, name, model, creatureType, challengeRating = 0 } = creature;
          const shot = shotOfLook({ model });
          return (
            <li key={id} className="model-item">
              <button
                type="button"
                className="model"
                title={creatureType}
                disabled={!scene}
                onClick={() => place(creature)}
                {...draggable({ kind: "creature", creature })}
              >
                {shot ? <Picture shot={shot} icon={CREATURE_ICON} /> : null}
                {name}
                <small>{t.sheet.challenge(challengeText(challengeRating))}</small>
              </button>
              <IconButton
                className="model-more"
                label={`${t.bestiary.card}: ${name}`}
                onClick={() => inspect({ kind: "creature", creature })}
              >
                <Info aria-hidden />
              </IconButton>
            </li>
          );
        })}
      </ul>
      {creatures.length > shown ? (
        <Button onClick={() => setShown(shown + PAGE)}>{t.log.more}</Button>
      ) : null}
    </>
  );
}
