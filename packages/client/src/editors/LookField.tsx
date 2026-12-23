import { type Figure, matchesSearch } from "@gvvtt/rules";
import { type ChangeEvent, useId, useState } from "react";
import { useWorkshop } from "../catalog/Details";
import { t } from "../i18n";
import { useCreatures } from "../prep/creatures";
import { Picture, Turntable } from "../prep/Picture";
import { shotOfLook } from "../prep/shots";
import { useTable } from "../table/session";
import { Button, NumberField, TextField } from "../ui/controls";
import { CREATURE_ICON } from "../ui/emblems";

interface Worn {
  model?: string | undefined;
  figure?: Figure | undefined;
}

/** The 3D model of somebody: one from the gallery, or a file of their own. */
export function LookField({
  value: { model, figure },
  onChange,
}: {
  value: Worn;
  onChange(change: Worn): void;
}) {
  const { upload } = useTable();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [choosing, setChoosing] = useState(false);
  const id = useId();

  const choose = async ({ target }: ChangeEvent<HTMLInputElement>) => {
    const file = target.files?.[0];
    target.value = "";
    if (!file) return;
    setFailure(undefined);
    setBusy(true);
    const assetId = await upload(file, setFailure);
    if (assetId) {
      if (await isReadable(assetId)) onChange({ figure: { assetId, scale: 1, turn: 0 } });
      else setFailure(t.look.unreadable);
    }
    setBusy(false);
  };
  // The browser does not send a form with a required field that is empty.
  const change = (part: Partial<Record<"scale" | "turn", number | undefined>>) =>
    onChange({ figure: { ...figure, ...part } as Figure });

  return (
    <fieldset className="model-field look-field">
      <legend className="field-label">{t.look.model}</legend>
      <div className="look-row">
        <Turntable look={{ model, figure }} />
        <div className="look-choices">
          <label className="button button-plain" htmlFor={id} aria-disabled={busy}>
            {busy ? t.upload.busy : figure ? t.look.changeFile : t.look.chooseFile}
          </label>
          <input
            id={id}
            className="visually-hidden"
            type="file"
            accept=".glb,model/gltf-binary"
            disabled={busy}
            onChange={choose}
            aria-describedby={`${id}-hint`}
          />
          <Button aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>
            {t.look.gallery}
          </Button>
          {figure || model ? (
            <Button
              kind="quiet"
              onClick={() => onChange(figure ? { figure: undefined } : { model: undefined })}
            >
              {figure && model ? t.look.removeFile : t.remove}
            </Button>
          ) : null}
        </div>
      </div>
      <p id={`${id}-hint`} className="field-hint">
        {t.look.hint}
      </p>
      {failure ? (
        <p className="field-error" role="alert">
          {failure}
        </p>
      ) : null}
      {figure ? (
        <div className="fields">
          <NumberField
            label={t.look.scale}
            hint={t.look.scaleHint}
            value={figure.scale}
            onChange={(scale) => change({ scale })}
            min={0.1}
            max={10}
            step="any"
            required
          />
          <NumberField
            label={t.look.turn}
            hint={t.look.turnHint}
            value={figure.turn}
            onChange={(turn) => change({ turn })}
            min={0}
            max={359}
            required
          />
        </div>
      ) : null}
      {choosing ? (
        <Gallery
          chosen={figure ? undefined : model}
          onChoose={(next) => {
            onChange({ model: next, figure: undefined });
            setChoosing(false);
          }}
        />
      ) : null}
    </fieldset>
  );
}

const SHOWN = 60;

/** Everybody that comes with the program. Players only see people, and not the monsters. */
function Gallery({ chosen, onChoose }: { chosen: string | undefined; onChoose(id: string): void }) {
  const { isGm } = useTable();
  const [search, setSearch] = useState<string>();
  const workshop = useWorkshop(true);
  const { creatures } = useCreatures(isGm);
  if (!workshop) return <p role="status">{t.catalog.loading}</p>;
  const people = workshop.PROP_CATEGORIES.filter(({ group }) => group === "people").flatMap(
    ({ name: kind, props }) => props.map(({ id, name }) => ({ id, name, kind })),
  );
  const beings = (creatures ?? []).flatMap(({ model, name, creatureType = "" }) =>
    model ? [{ id: model, name, kind: creatureType }] : [],
  );
  const found = [...people, ...beings].filter(({ name, kind }) =>
    matchesSearch(`${name} ${kind}`, search ?? ""),
  );
  return (
    <div className="gallery">
      <TextField
        label={t.look.search}
        value={search}
        onChange={setSearch}
        placeholder={t.search}
      />
      <p className="field-hint" role="status">
        {t.found(found.length, SHOWN)}
      </p>
      <ul className="models">
        {found.slice(0, SHOWN).map(({ id, name, kind }) => {
          const shot = shotOfLook({ model: id });
          return (
            <li key={id}>
              <button
                type="button"
                className="model"
                title={kind}
                aria-pressed={chosen === id}
                onClick={() => onChoose(id)}
              >
                {shot ? <Picture shot={shot} icon={CREATURE_ICON} /> : null}
                {name}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

async function isReadable(assetId: string): Promise<boolean> {
  try {
    const { figureOf, loadFigure } = await import("../map/figures");
    await loadFigure(assetId);
    return figureOf(assetId) !== undefined;
  } catch {
    return false;
  }
}
