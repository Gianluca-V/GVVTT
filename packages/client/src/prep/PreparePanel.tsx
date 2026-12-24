import type { Item } from "@gvvtt/rules";
import type { ActorRef, EditableKind } from "@gvvtt/server";
import { Copy, CopyPlus, Eye, EyeOff, MapPin, Megaphone, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { locale, t } from "../i18n";
import { LAMP_COLOR } from "../map/lighting";
import { Campaigns } from "../platform/Campaigns";
import { Modules } from "../platform/Modules";
import { Section } from "../sheet/parts";
import { linkFor } from "../table/link";
import {
  byName,
  type HistoryItem,
  isUsable,
  listOf,
  newestFirst,
  type SeenPlayer,
  sheetOf,
  type TrashItem,
} from "../table/model";
import { useRemoval } from "../table/removal";
import { useTable } from "../table/session";
import { Button, choicesOf, IconButton, SelectField, TextField, ToggleSet } from "../ui/controls";
import { Folders } from "../ui/folders";
import { ItemName } from "../ui/ItemName";
import { Encounters } from "../story/Encounters";
import { Bestiary } from "./Bestiary";
import { draggable } from "./carry";
import { describeChange, latestUndoable } from "./history";
import { placeCommand } from "./place";
import { readUvtt, UVTT_FILES } from "./uvtt";
import { OriginalItems, Props } from "./Props";

/** Makes a scene from a map that another program saved with its walls and its lamps. */
function ImportMap() {
  const { run, upload, openScene, warn } = useTable();
  const [isBusy, setBusy] = useState(false);
  const id = useId();
  const bring = async (file: File) => {
    const map = readUvtt(await file.text(), file.name.replace(/\.\w+$/, "").slice(0, 120) || t.scene.title);
    if (!map) return warn(t.prepare.notAMap);
    const assetId = map.image && (await upload(map.image));
    if (map.image && !assetId) return;
    const scene = await run<{ id: string }>({
      type: "entity.create",
      kind: "scene",
      data: { ...map.scene, ...(assetId ? { map2d: { assetId } } : {}) },
    });
    if (!scene) return;
    openScene(scene.id);
    if (map.lamps.length) {
      await run({
        type: "entity.create-many",
        entities: map.lamps.map(({ position, light }) => ({
          kind: "token",
          data: {
            sceneId: scene.id,
            name: t.token.lamp,
            position: { ...position, elevation: 0 },
            hidden: true,
            color: LAMP_COLOR,
            light,
          },
        })),
      });
    }
    if (map.lost) warn(t.prepare.lostWalls(map.lost));
  };
  return (
    <>
      <label className="button button-plain" htmlFor={id} aria-disabled={isBusy} title={t.prepare.importHint}>
        {isBusy ? t.prepare.importing : t.prepare.importMap}
      </label>
      <input
        id={id}
        className="visually-hidden"
        type="file"
        accept={UVTT_FILES}
        disabled={isBusy}
        onChange={async ({ target }) => {
          const [file] = target.files ?? [];
          target.value = "";
          if (!file) return;
          setBusy(true);
          await bring(file).finally(() => setBusy(false));
        }}
      />
    </>
  );
}

interface Named {
  id: string;
  name: string;
  folder?: string;
}

export function PreparePanel() {
  const { isAssistant } = useTable();
  return (
    <div className="prepare">
      <p className="field-hint">{t.props.dragHint}</p>
      <Scenes />
      <Actors kind="character" />
      <Actors kind="npc" />
      <Encounters />
      {isAssistant ? null : <Players />}
      <Bestiary />
      <Props />
      <Items />
      <History />
      <Trash />
      <Modules />
      {isAssistant ? null : <Campaigns />}
    </div>
  );
}

function Duplicate({ kind, id, name }: { kind: EditableKind; id: string; name: string }) {
  const { run } = useTable();
  return (
    <IconButton
      label={`${t.prepare.duplicate}: ${name}`}
      onClick={() => run({ type: "entity.copy", kind, id, name: t.prepare.copyOf(name) })}
    >
      <CopyPlus aria-hidden />
    </IconButton>
  );
}

function Scenes() {
  const { scenes, scene, openScene, edit, run } = useTable();
  return (
    <Section title={t.prepare.scenes}>
      {scenes.length ? (
        <Folders items={scenes}>
          {(some) => (
        <ul className="rows">
          {some.map(({ id, name, visible }) => (
            <li key={id} className={visible ? "" : "row-hidden"}>
              <button
                type="button"
                className="row-name"
                aria-pressed={scene?.id === id}
                onClick={() => openScene(id)}
              >
                {name}
              </button>
              <IconButton
                label={`${t.prepare.bringAll}: ${name}`}
                onClick={() => run({ type: "scene.open", sceneId: id })}
              >
                <Megaphone aria-hidden />
              </IconButton>
              <IconButton
                kind="gm"
                label={`${visible ? t.prepare.hide : t.prepare.show}: ${name}`}
                aria-pressed={!visible}
                onClick={() =>
                  run({ type: "entity.update", kind: "scene", id, patch: { visible: !visible } })
                }
              >
                {visible ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
              </IconButton>
              <Duplicate kind="scene" id={id} name={name} />
              <IconButton label={`${t.edit}: ${name}`} onClick={() => edit({ kind: "scene", id })}>
                <Pencil aria-hidden />
              </IconButton>
            </li>
          ))}
        </ul>
          )}
        </Folders>
      ) : (
        <p className="empty">{t.prepare.noScenes}</p>
      )}
      <div className="button-row">
        <Button onClick={() => edit({ kind: "scene" })}>{t.prepare.newScene}</Button>
        <ImportMap />
      </div>
    </Section>
  );
}

function Actors({ kind }: { kind: ActorRef["kind"] }) {
  const { entries, scene, tokens, openSheet, edit, run, center, select } = useTable();
  const { remove } = useRemoval();
  const actors = listOf<Named>(entries, kind).sort(byName);
  const isNpc = kind === "npc";

  const place = async (id: string) => {
    if (!scene) return;
    const sheet = sheetOf(entries, { kind, id });
    const size = isUsable(sheet) ? sheet.size : "medium";
    const command = placeCommand(entries, scene, tokens, { kind, id }, center.current, size);
    const result = await run<{ id: string } | { id: string }[]>(command);
    const created = Array.isArray(result) ? result.at(-1) : result;
    if (created) select(created.id);
  };

  return (
    <Section title={isNpc ? t.prepare.npcs : t.prepare.characters}>
      {actors.length ? (
        <Folders items={actors}>
          {(some) => (
        <ul className="rows">
          {some.map(({ id, name }) => (
            <li key={id}>
              <button
                type="button"
                className="row-name"
                onClick={() => openSheet({ kind, id })}
                {...draggable({ kind: "actor", actor: { kind, id } })}
              >
                {name}
              </button>
              <IconButton
                label={`${t.prepare.place}: ${name}`}
                disabled={!scene}
                onClick={() => place(id)}
              >
                <MapPin aria-hidden />
              </IconButton>
              <Duplicate kind={kind} id={id} name={name} />
              <IconButton label={`${t.edit}: ${name}`} onClick={() => edit({ kind, id })}>
                <Pencil aria-hidden />
              </IconButton>
              <IconButton label={`${t.delete}: ${name}`} onClick={() => remove(kind, id)}>
                <Trash2 aria-hidden />
              </IconButton>
            </li>
          ))}
        </ul>
          )}
        </Folders>
      ) : (
        <p className="empty">{isNpc ? t.prepare.noNpcs : t.prepare.noCharacters}</p>
      )}
      <Button onClick={() => edit({ kind })}>
        {isNpc ? t.prepare.newNpc : t.sheet.newCharacter}
      </Button>
    </Section>
  );
}

function Players() {
  const { entries, run, watchLink } = useTable();
  const { confirm } = useRemoval();
  const [name, setName] = useState<string>();
  const [link, setLink] = useState<{ name: string; url: string }>();
  const players = listOf<SeenPlayer>(entries, "player").sort(byName);
  const characters = listOf<Named>(entries, "character").sort(byName);

  return (
    <Section title={t.prepare.players}>
      {link ? <Invitation key={link.url} {...link} /> : null}
      {players.length ? (
        <ul className="players">
          {players.map((player) => (
            <li key={player.id}>
              <details className="entry">
                <summary>
                  {player.name}
                  {player.role === "assistant" ? <small>{t.platform.roles.assistant}</small> : null}
                </summary>
                <SelectField
                  label={t.platform.role}
                  hint={t.platform.roleHint}
                  value={player.role ?? "player"}
                  choices={choicesOf(t.platform.roles)}
                  onChange={(role) =>
                    role && run({ type: "player.update", playerId: player.id, patch: { role } })
                  }
                  required
                />
                {characters.length ? (
                  <ToggleSet
                    label={t.prepare.controls}
                    choices={characters.map(({ id, name: text }) => [id, text] as const)}
                    chosen={player.characterIds}
                    onChange={(characterIds) =>
                      run({ type: "player.update", playerId: player.id, patch: { characterIds } })
                    }
                  />
                ) : null}
                <div className="button-row">
                  {player.role === "assistant" ? null : (
                    <Button onClick={() => window.open(watchLink(player.id), "_blank", "noopener")}>
                      <Eye aria-hidden />
                      {t.prepare.watch}
                    </Button>
                  )}
                  <Button
                    onClick={async () => {
                      const result = await run<{ key: string }>({
                        type: "player.new-key",
                        playerId: player.id,
                      });
                      if (result) setLink({ name: player.name, url: linkFor(result.key) });
                    }}
                  >
                    {t.prepare.newLink}
                  </Button>
                  <Button
                    kind="gm"
                    onClick={async () => {
                      if (await confirm(player.name, t.removal.player)) {
                        await run({ type: "player.remove", playerId: player.id });
                      }
                    }}
                  >
                    {t.prepare.removePlayer}
                  </Button>
                </div>
              </details>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">{t.prepare.noPlayers}</p>
      )}
      <form
        className="inline-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!name) return;
          const result = await run<{ key: string }>({ type: "player.invite", name });
          if (!result) return;
          setLink({ name, url: linkFor(result.key) });
          setName(undefined);
        }}
      >
        <TextField label={t.prepare.playerName} value={name} onChange={setName} maxLength={120} />
        <Button type="submit" kind="primary" disabled={!name?.trim()}>
          {t.prepare.invite}
        </Button>
      </form>
    </Section>
  );
}

const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);

function Invitation({ name, url }: { name: string; url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="invitation">
      <TextField
        label={t.prepare.link(name)}
        value={url}
        onChange={() => undefined}
        hint={t.prepare.linkHint}
      />
      {LOCAL.has(location.hostname) ? <p className="warning">{t.prepare.localLink}</p> : null}
      <Button
        onClick={async () => {
          await navigator.clipboard.writeText(url).then(
            () => setCopied(true),
            () => setCopied(false),
          );
        }}
      >
        <Copy aria-hidden />
        {copied ? t.prepare.copied : t.prepare.copy}
      </Button>
    </div>
  );
}

function Items() {
  const { entries, edit, inspect } = useTable();
  const items = listOf<Item>(entries, "item").sort(byName);
  return (
    <Section title={t.prepare.items} closed>
      {items.length ? (
        <ul className="rows">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="row-name"
                onClick={() => inspect({ kind: "item", id: item.id })}
                {...draggable({ kind: "item", item })}
              >
                <ItemName item={item} />
              </button>
              <Duplicate kind="item" id={item.id} name={item.name} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">{t.prepare.noItems}</p>
      )}
      <Button onClick={() => edit({ kind: "item" })}>{t.prepare.newItem}</Button>
      <OriginalItems />
    </Section>
  );
}

const TIME = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" });

function History() {
  const { entries, run } = useTable();
  const items = listOf<HistoryItem>(entries, "history").sort(newestFirst);
  const latest = latestUndoable(entries);
  return (
    <Section title={t.prepare.history} closed>
      {items.length ? (
        <>
          <Button
            kind="gm"
            disabled={!latest}
            onClick={() => latest && run({ type: "history.undo", changeId: latest.id })}
          >
            <RotateCcw aria-hidden />
            {t.prepare.undo}
          </Button>
          <ol className="history">
            {items.map((item) => (
              <li key={item.id} className={item.undone ? "history-void" : ""}>
                <span className="history-text">{describeChange(item, entries)}</span>
                <small>
                  {item.author} · {TIME.format(new Date(item.at))}
                </small>
                {item.undone ? (
                  <b className="stamp">{t.prepare.undone}</b>
                ) : item.undoes === null ? (
                  <IconButton
                    label={`${t.prepare.undoThis}: ${describeChange(item, entries)}`}
                    onClick={() => run({ type: "history.undo", changeId: item.id })}
                  >
                    <RotateCcw aria-hidden />
                  </IconButton>
                ) : null}
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p className="empty">{t.prepare.noHistory}</p>
      )}
    </Section>
  );
}

function Trash() {
  const { entries, run } = useTable();
  const items = listOf<TrashItem>(entries, "trash").sort((a, b) =>
    b.deletedAt.localeCompare(a.deletedAt),
  );
  return (
    <Section title={t.prepare.trash} closed>
      {items.length ? (
        <ul className="rows">
          {items.map(({ kind, id, name }) => (
            <li key={`${kind}:${id}`}>
              <span className="row-name">
                {name} <small>{t.kinds[kind]}</small>
              </span>
              <Button
                onClick={() =>
                  run({ type: "entity.restore", kind: kind as EditableKind, id })
                }
              >
                {t.prepare.restore}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">{t.prepare.noTrash}</p>
      )}
    </Section>
  );
}
