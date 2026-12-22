import { type ChangeEvent, useId, useState } from "react";
import { t } from "../i18n";
import { type Bounds, placeModel } from "../map/model3d";
import type { SeenScene } from "../table/model";
import { useTable } from "../table/session";
import { assetUrl, Button, NumberField } from "../ui/controls";

type Model = NonNullable<SeenScene["map3d"]>;

/** Uploads a 3D model, and places it so that it covers the grid. */
export function ModelField({
  value,
  columns,
  onChange,
}: {
  value: Model | undefined;
  columns: number;
  /** Also tells the rows that the model covers, when it was placed by itself. */
  onChange(value: Model | undefined, rows?: number): void;
}) {
  const { upload } = useTable();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();
  const id = useId();

  const fitToGrid = async (assetId: string, rotation: number) => {
    const bounds = await measure(assetId);
    if (!bounds) return setFailure(t.scene.modelUnreadable);
    const { rows, ...placed } = placeModel(bounds, rotation, columns);
    onChange({ assetId, ...placed }, rows);
  };

  const work = async (task: () => Promise<void>) => {
    setFailure(undefined);
    setBusy(true);
    await task();
    setBusy(false);
  };

  const choose = ({ target }: ChangeEvent<HTMLInputElement>) => {
    const file = target.files?.[0];
    target.value = "";
    if (!file) return;
    void work(async () => {
      const uploaded = await upload(file, setFailure);
      if (uploaded) await fitToGrid(uploaded, 0);
    });
  };

  // The browser does not send a form with a required field that is empty.
  const change = (part: Partial<Record<"scale" | "rotation", number | undefined>>) =>
    onChange({ ...value, ...part } as Model);
  const move = (part: Partial<Record<"x" | "y" | "z", number | undefined>>) =>
    onChange({ ...value, offset: { ...value?.offset, ...part } } as Model);

  return (
    <fieldset className="model-field">
      <legend className="field-label">{t.scene.model}</legend>
      <div className="image-field-row">
        <label className="button button-plain" htmlFor={id} aria-disabled={busy}>
          {busy ? t.upload.busy : value ? t.scene.changeModel : t.scene.chooseModel}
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
        {value ? (
          <>
            <Button
              disabled={busy}
              onClick={() => work(() => fitToGrid(value.assetId, value.rotation ?? 0))}
            >
              {t.scene.fitModel}
            </Button>
            <Button kind="quiet" onClick={() => onChange(undefined)}>
              {t.remove}
            </Button>
          </>
        ) : null}
      </div>
      <p id={`${id}-hint`} className="field-hint">
        {t.scene.modelHint}
      </p>
      {failure ? (
        <p className="field-error" role="alert">
          {failure}
        </p>
      ) : null}
      {value ? (
        <div className="fields">
          <NumberField
            label={t.scene.modelScale}
            value={value.scale}
            onChange={(scale) => change({ scale })}
            min={0.001}
            max={10_000}
            step="any"
            required
          />
          <NumberField
            label={t.scene.modelRotation}
            value={value.rotation}
            onChange={(rotation) => change({ rotation })}
            min={-360}
            max={360}
            step="any"
            required
          />
          <NumberField
            label={t.scene.modelColumn}
            value={value.offset.x}
            onChange={(x) => move({ x })}
            step="any"
            required
          />
          <NumberField
            label={t.scene.modelRow}
            value={value.offset.y}
            onChange={(y) => move({ y })}
            step="any"
            required
          />
          <NumberField
            label={t.scene.modelHeight}
            value={value.offset.z}
            onChange={(z) => move({ z })}
            step="any"
            required
          />
        </div>
      ) : null}
    </fieldset>
  );
}

async function measure(assetId: string): Promise<Bounds | undefined> {
  try {
    const { boundsOf, disposeOf, loadModel } = await import("../map/Stage");
    const model = await loadModel(assetUrl(assetId));
    const bounds = boundsOf(model);
    disposeOf(model);
    return bounds;
  } catch {
    return undefined;
  }
}
