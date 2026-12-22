import type { CharacterSheet, NpcSheet } from "@gvvtt/rules";
import type { ActorRef } from "@gvvtt/server";
import { t } from "../i18n";
import { byName, isUsable, listOf, sheetOf } from "../table/model";
import { useTable } from "../table/session";
import { Button } from "../ui/controls";
import { CharacterView } from "./CharacterView";
import { NpcView } from "./NpcView";

interface Named {
  id: string;
  name: string;
}

export function SheetPanel() {
  const { entries, actor, isGm, controls, ownCharacters, openSheet, edit } = useTable();
  if (!actor) {
    return (
      <div className="empty empty-panel">
        <h2>{t.sheet.empty}</h2>
        <p>{isGm ? t.sheet.emptyGm : t.sheet.emptyPlayer}</p>
        {isGm ? null : (
          <Button kind="primary" onClick={() => edit({ kind: "character" })}>
            {t.sheet.newCharacter}
          </Button>
        )}
      </div>
    );
  }

  const characters = listOf<Named>(entries, "character")
    .filter(({ id }) => isGm || ownCharacters.includes(id))
    .sort(byName);
  const npcs = listOf<Named>(entries, "npc").sort(byName);
  const refOf = (value: string): ActorRef => {
    const [kind, id] = value.split(":") as [ActorRef["kind"], string];
    return { kind, id };
  };
  const entity = entries.get(`${actor.kind}:${actor.id}`);
  const sheet = sheetOf(entries, actor);

  return (
    <>
      {characters.length + npcs.length > 1 ? (
        <select
          className="sheet-choice"
          aria-label={t.sheet.choose}
          value={`${actor.kind}:${actor.id}`}
          onChange={({ target }) => openSheet(refOf(target.value))}
        >
          {characters.map(({ id, name }) => (
            <option key={id} value={`character:${id}`}>
              {name}
            </option>
          ))}
          {npcs.length ? (
            <optgroup label={t.prepare.npcs}>
              {npcs.map(({ id, name }) => (
                <option key={id} value={`npc:${id}`}>
                  {name}
                </option>
              ))}
            </optgroup>
          ) : null}
        </select>
      ) : null}
      {!controls(actor) || !entity ? null : isUsable(sheet) ? (
        actor.kind === "character" ? (
          <CharacterView key={actor.id} actor={actor} sheet={sheet as CharacterSheet} />
        ) : (
          <NpcView key={actor.id} actor={actor} sheet={sheet as NpcSheet} />
        )
      ) : (
        <div className="empty empty-panel">
          <p>{t.sheet.unavailable}</p>
          <Button onClick={() => edit({ kind: actor.kind, id: actor.id })}>{t.edit}</Button>
        </div>
      )}
    </>
  );
}
