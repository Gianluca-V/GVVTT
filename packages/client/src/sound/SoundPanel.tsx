import type { EntityOf, SeenMusic } from "@gvvtt/server";
import { Pencil, Play, SkipForward, Square, Volume2, VolumeX } from "lucide-react";
import { useEffect, useState } from "react";
import { t } from "../i18n";
import { byName, listOf } from "../table/model";
import { useTable } from "../table/session";
import { Button, IconButton } from "../ui/controls";
import { VoiceControls } from "../voice/VoiceControls";
import { trackAt } from "./listen";
import { useOwnVolume } from "./volume";

type Playlist = EntityOf<"playlist">;
type Playing = SeenMusic & { playlistId?: string };

/** How loud each one wants the table, what the GM plays, and who is talking. */
export function SoundPanel() {
  const { isGm } = useTable();
  const [volume, setVolume] = useOwnVolume();
  return (
    <section className="mixer plate" aria-label={t.sound.title}>
      <label className="mixer-volume">
        {volume ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
        <span>{t.sound.own}</span>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={Math.round(volume * 100)}
          onChange={({ target }) => setVolume(target.valueAsNumber / 100)}
        />
      </label>
      {isGm ? <Playlists /> : null}
      <VoiceControls />
    </section>
  );
}

function Playlists() {
  const { entries, edit, run } = useTable();
  const lists = listOf<Playlist>(entries, "playlist").sort(byName);
  const playing = listOf<Playing>(entries, "music");
  const boards = lists.filter(({ use }) => use === "effects");
  const going = lists.filter(({ use }) => use !== "effects");
  return (
    <div className="mixer-lists">
      {going.length ? (
        <ul className="rows">
          {going.map((list) => (
            <ListRow
              key={list.id}
              list={list}
              playing={playing.find(({ playlistId }) => playlistId === list.id)}
            />
          ))}
        </ul>
      ) : null}
      {boards.map((board) => (
        <div key={board.id} className="mixer-board">
          <div className="section-head">
            <h3>{board.name}</h3>
            <IconButton
              label={`${t.edit}: ${board.name}`}
              onClick={() => edit({ kind: "playlist", id: board.id })}
            >
              <Pencil aria-hidden />
            </IconButton>
          </div>
          <div className="button-row">
            {board.tracks.map(({ id, name }) => (
              <Button
                key={id}
                onClick={() => run({ type: "sound.effect", playlistId: board.id, trackId: id })}
              >
                {name}
              </Button>
            ))}
          </div>
        </div>
      ))}
      {lists.length ? null : <p className="empty">{t.sound.none}</p>}
      <div className="button-row">
        <Button onClick={() => edit({ kind: "playlist" })}>{t.sound.newList}</Button>
        {playing.length ? (
          <Button kind="gm" onClick={() => run({ type: "sound.stop" })}>
            {t.sound.stopAll}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function ListRow({ list, playing }: { list: Playlist; playing: Playing | undefined }) {
  const { edit, run, serverNow } = useTable();
  const { id, name, tracks, volume } = list;
  const [shown, setShown] = useState<number>();
  const [, look] = useState(0);
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => look((count) => count + 1), 1000);
    return () => clearInterval(timer);
  }, [playing]);
  const place = playing && trackAt(playing, serverNow());
  const asset = place && playing.tracks[place.index]?.assetId;
  const index = tracks.findIndex(({ assetId }) => assetId === asset);
  const next = playing?.tracks[((place?.index ?? 0) + 1) % (playing.tracks.length || 1)];
  const nextId = tracks.find(({ assetId }) => assetId === next?.assetId)?.id;
  const start = (trackId?: string) =>
    run({ type: "sound.start", playlistId: id, ...(trackId ? { trackId } : {}) });
  return (
    <li className={place ? "list-playing" : ""}>
      <IconButton
        kind="gm"
        label={`${place ? t.sound.stop : t.sound.play}: ${name}`}
        disabled={!tracks.length}
        onClick={() => (place ? run({ type: "sound.stop", playlistId: id }) : start())}
      >
        {place ? <Square aria-hidden /> : <Play aria-hidden />}
      </IconButton>
      <span className="row-name">
        {name}
        <small>{(place && tracks[index]?.name) ?? t.sound.count(tracks.length)}</small>
      </span>
      <input
        type="range"
        aria-label={`${t.sound.listVolume}: ${name}`}
        min={0}
        max={100}
        step={5}
        value={shown ?? Math.round(volume * 100)}
        onChange={({ target }) => setShown(target.valueAsNumber)}
        // Saved once, when it is let go, so that the history does not fill up.
        onPointerUp={() => saveVolume()}
        onBlur={() => saveVolume()}
      />
      {place && tracks.length > 1 ? (
        <IconButton label={`${t.sound.next}: ${name}`} onClick={() => start(nextId)}>
          <SkipForward aria-hidden />
        </IconButton>
      ) : null}
      <IconButton
        label={`${t.edit}: ${name}`}
        onClick={() => edit({ kind: "playlist", id })}
      >
        <Pencil aria-hidden />
      </IconButton>
    </li>
  );

  async function saveVolume() {
    if (shown === undefined) return;
    if (shown !== Math.round(volume * 100)) {
      await run({ type: "entity.update", kind: "playlist", id, patch: { volume: shown / 100 } });
    }
    setShown(undefined);
  }
}
