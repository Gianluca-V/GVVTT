import type { EntityOf } from "@gvvtt/server";
import { type ChangeEvent, useId, useState } from "react";
import { t } from "../i18n";
import { useTable } from "../table/session";
import { Button, NumberField, RangeField } from "../ui/controls";
import { SOUND_FILES } from "./files";

type Sound = NonNullable<EntityOf<"token">["sound"]>;

/** What sounds around a token, such as a fire or a crowd. */
export function SoundFields({
  sound,
  onChange,
}: {
  sound: Sound | undefined;
  onChange(sound: Sound | undefined): void;
}) {
  const { upload } = useTable();
  const [busy, setBusy] = useState(false);
  const id = useId();
  const choose = async ({ target }: ChangeEvent<HTMLInputElement>) => {
    const file = target.files?.[0];
    target.value = "";
    if (!file) return;
    setBusy(true);
    const assetId = await upload(file);
    if (assetId) onChange({ radius: 60, volume: 0.8, ...sound, assetId });
    setBusy(false);
  };
  return (
    <div className="field">
      <span className="field-label">{t.sound.around}</span>
      <div className="button-row">
        <label className="button button-plain" htmlFor={id} aria-disabled={busy}>
          {busy ? t.upload.busy : sound ? t.sound.change : t.sound.choose}
        </label>
        <input
          id={id}
          className="visually-hidden"
          type="file"
          accept={SOUND_FILES}
          disabled={busy}
          onChange={choose}
        />
        {sound ? (
          <Button kind="quiet" onClick={() => onChange(undefined)}>
            {t.remove}
          </Button>
        ) : null}
      </div>
      {sound ? (
        <div className="fields">
          <NumberField
            label={t.sound.radius}
            value={sound.radius}
            min={5}
            max={1000}
            step={5}
            onChange={(radius = 5) => onChange({ ...sound, radius })}
          />
          <RangeField
            label={t.sound.volume}
            value={Math.round(sound.volume * 100)}
            step={5}
            onChange={(volume) => onChange({ ...sound, volume: volume / 100 })}
          />
        </div>
      ) : null}
      <p className="field-hint">{t.sound.aroundHint}</p>
    </div>
  );
}
