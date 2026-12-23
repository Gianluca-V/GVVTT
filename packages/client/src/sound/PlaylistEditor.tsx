import type { EntityOf } from "@gvvtt/server";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { type ChangeEvent, useId, useState } from "react";
import { type EditorProps, EntityForm } from "../editors/EntityForm";
import { t } from "../i18n";
import { useTable } from "../table/session";
import { CheckField, choicesOf, IconButton, RangeField, SelectField, TextField } from "../ui/controls";
import { useDraft } from "../ui/draft";
import { FolderField } from "../ui/folders";
import { newId } from "../ui/ids";
import { lengthOf, SOUND_FILES, titleOf } from "./files";

type Playlist = EntityOf<"playlist">;
type Track = Playlist["tracks"][number];

const minutes = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export function PlaylistEditor({ id, saved }: EditorProps<Playlist>) {
  const { upload } = useTable();
  const { draft, set, changes } = useDraft<Playlist>({ use: "music", loop: true, ...saved });
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(0);
  const fileId = useId();
  const tracks = draft.tracks ?? [];
  const replace = (index: number, track: Track) =>
    set({ tracks: tracks.map((one, place) => (place === index ? track : one)) });
  const move = (index: number, by: number) => {
    const next = [...tracks];
    next.splice(index + by, 0, ...next.splice(index, 1));
    set({ tracks: next });
  };

  const add = async ({ target }: ChangeEvent<HTMLInputElement>) => {
    const files = [...(target.files ?? [])];
    target.value = "";
    setFailure(undefined);
    let list = tracks;
    for (const [index, file] of files.entries()) {
      setBusy(files.length - index);
      const seconds = await lengthOf(file);
      if (!seconds) {
        setFailure(t.sound.unreadable(file.name));
        continue;
      }
      const assetId = await upload(file, setFailure);
      if (!assetId) continue;
      list = [...list, { id: newId("sound"), name: titleOf(file), assetId, seconds }];
      set({ tracks: list });
    }
    setBusy(0);
  };

  return (
    <EntityForm
      kind="playlist"
      id={id}
      title={id ? t.sound.list : t.sound.newList}
      changes={changes}
    >
      <TextField
        label={t.name}
        value={draft.name}
        onChange={(name) => set({ name })}
        maxLength={120}
        required
      />
      <div className="fields">
        <SelectField
          label={t.sound.use}
          value={draft.use}
          choices={choicesOf(t.sound.uses)}
          onChange={(use) => set({ use })}
          hint={t.sound.useHints[draft.use ?? "music"]}
          required
        />
        <FolderField
          kind="playlist"
          value={draft.folder}
          onChange={(folder) => set({ folder })}
        />
      </div>
      <RangeField
        label={t.sound.listVolume}
        value={Math.round((draft.volume ?? 0.6) * 100)}
        step={5}
        onChange={(volume) => set({ volume: volume / 100 })}
      />
      {draft.use === "effects" ? null : (
        <>
          <CheckField
            label={t.sound.loop}
            checked={draft.loop ?? true}
            onChange={(loop) => set({ loop })}
          />
          <CheckField
            label={t.sound.shuffle}
            checked={draft.shuffle ?? false}
            onChange={(shuffle) => set({ shuffle: shuffle || undefined })}
          />
        </>
      )}
      <ol className="tracks">
        {tracks.map((track, index) => (
          <li key={track.id}>
            <input
              aria-label={t.sound.trackName}
              value={track.name}
              maxLength={120}
              required
              onChange={({ target }) => replace(index, { ...track, name: target.value })}
            />
            <small>{minutes(track.seconds)}</small>
            <IconButton
              label={`${t.sound.earlier}: ${track.name}`}
              disabled={index === 0}
              onClick={() => move(index, -1)}
            >
              <ArrowUp aria-hidden />
            </IconButton>
            <IconButton
              label={`${t.sound.later}: ${track.name}`}
              disabled={index === tracks.length - 1}
              onClick={() => move(index, 1)}
            >
              <ArrowDown aria-hidden />
            </IconButton>
            <IconButton
              label={`${t.remove}: ${track.name}`}
              onClick={() => set({ tracks: tracks.filter((one) => one !== track) })}
            >
              <Trash2 aria-hidden />
            </IconButton>
          </li>
        ))}
      </ol>
      <div className="button-row">
        <label className="button button-plain" htmlFor={fileId} aria-disabled={busy > 0}>
          {busy ? t.sound.uploading(busy) : t.sound.add}
        </label>
        <input
          id={fileId}
          className="visually-hidden"
          type="file"
          multiple
          accept={SOUND_FILES}
          disabled={busy > 0}
          onChange={add}
        />
      </div>
      <p className="field-hint">{t.sound.rights}</p>
      {failure ? (
        <p className="form-failure" role="alert">
          {failure}
        </p>
      ) : null}
    </EntityForm>
  );
}
