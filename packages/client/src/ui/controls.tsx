import { matchesSearch } from "@gvvtt/rules";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { type ChangeEvent, useId, useState } from "react";
import { t } from "../i18n";
import { useTable } from "../table/session";

type ButtonKind = "primary" | "plain" | "quiet" | "gm";

export function Button({
  kind = "plain",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: ButtonKind }) {
  return <button type={type} className={`button button-${kind} ${className}`} {...props} />;
}

/** A button with only an icon. The label is its accessible name and its tooltip. */
export function IconButton({
  label,
  kind = "quiet",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; kind?: ButtonKind }) {
  return (
    <button
      type="button"
      className={`button icon-button button-${kind} ${className}`}
      aria-label={label}
      title={label}
      {...props}
    />
  );
}

interface FieldShellProps {
  label: string;
  hint?: string;
  error?: string;
  className?: string;
}

function FieldShell({
  id,
  label,
  hint,
  error,
  className = "",
  children,
}: FieldShellProps & { id: string; children: ReactNode }) {
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="field-hint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="field-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function described(id: string, { hint, error }: FieldShellProps) {
  const ids = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ");
  return { ...(ids ? { "aria-describedby": ids } : {}), ...(error ? { "aria-invalid": true } : {}) };
}

export function TextField({
  value,
  onChange,
  required,
  autoFocus,
  placeholder,
  maxLength = 500,
  list,
  ...shell
}: FieldShellProps & {
  value: string | undefined;
  onChange(value: string | undefined): void;
  required?: boolean;
  autoFocus?: boolean;
  placeholder?: string;
  maxLength?: number;
  list?: string;
}) {
  const id = useId();
  return (
    <FieldShell id={id} {...shell}>
      <input
        id={id}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value || undefined)}
        {...{ required, autoFocus, placeholder, maxLength, list }}
        {...described(id, shell)}
      />
    </FieldShell>
  );
}

export function AreaField({
  value,
  onChange,
  rows = 4,
  ...shell
}: FieldShellProps & {
  value: string | undefined;
  onChange(value: string | undefined): void;
  rows?: number;
}) {
  const id = useId();
  return (
    <FieldShell id={id} {...shell}>
      <textarea
        id={id}
        rows={rows}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value || undefined)}
        {...described(id, shell)}
      />
    </FieldShell>
  );
}

export function NumberField({
  value,
  onChange,
  min,
  max,
  step = 1,
  required,
  ...shell
}: FieldShellProps & {
  value: number | undefined;
  onChange(value: number | undefined): void;
  min?: number;
  max?: number;
  step?: number | "any";
  required?: boolean;
}) {
  const id = useId();
  return (
    <FieldShell id={id} {...shell}>
      <input
        id={id}
        type="number"
        value={value ?? ""}
        onChange={({ target }) =>
          onChange(Number.isNaN(target.valueAsNumber) ? undefined : target.valueAsNumber)
        }
        {...{ min, max, step, required }}
        {...described(id, shell)}
      />
    </FieldShell>
  );
}

/** A number to feel rather than to know, such as how thick a cloud is. */
export function RangeField({
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  ...shell
}: FieldShellProps & {
  value: number;
  onChange(value: number): void;
  min?: number;
  max?: number;
  step?: number;
}) {
  const id = useId();
  return (
    <FieldShell id={id} {...shell}>
      <span className="range-row">
        <input
          id={id}
          type="range"
          value={value}
          onChange={({ target }) => onChange(target.valueAsNumber)}
          {...{ min, max, step }}
          {...described(id, shell)}
        />
        <output htmlFor={id}>{value}</output>
      </span>
    </FieldShell>
  );
}

export function ColorField({
  value,
  onChange,
  ...shell
}: FieldShellProps & { value: string; onChange(value: string): void }) {
  const id = useId();
  return (
    <FieldShell id={id} {...shell}>
      <input
        id={id}
        type="color"
        value={value}
        onChange={({ target }) => onChange(target.value)}
        {...described(id, shell)}
      />
    </FieldShell>
  );
}

export type Choice<Value extends string = string> = readonly [value: Value, label: string];

/** Turns the texts of a set of ids into choices, in their own order. */
export function choicesOf<Value extends string>(texts: Readonly<Record<Value, string>>) {
  return Object.entries(texts) as [Value, string][];
}

export function SelectField<Value extends string>({
  value,
  onChange,
  choices,
  empty,
  required,
  ...shell
}: FieldShellProps & {
  value: Value | undefined;
  onChange(value: Value | undefined): void;
  choices: readonly Choice<Value>[];
  /** Text of the choice that leaves the field empty. */
  empty?: string;
  required?: boolean;
}) {
  const id = useId();
  // Something that no longer exists still shows, so that opening a form never changes it.
  const unknown = value !== undefined && !choices.some(([choice]) => choice === value);
  return (
    <FieldShell id={id} {...shell}>
      <select
        id={id}
        value={value ?? ""}
        onChange={({ target }) => onChange((target.value || undefined) as Value | undefined)}
        {...{ required }}
        {...described(id, shell)}
      >
        {empty !== undefined || value === undefined ? <option value="">{empty ?? ""}</option> : null}
        {unknown ? <option value={value}>{value}</option> : null}
        {choices.map(([choice, label]) => (
          <option key={choice} value={choice}>
            {label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function CheckField({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: ReactNode;
  checked: boolean;
  onChange(checked: boolean): void;
  disabled?: boolean;
}) {
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={({ target }) => onChange(target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}

/** Chosen values as toggles, for short lists such as conditions. */
export function ToggleSet<Value extends string>({
  label,
  choices,
  chosen,
  onChange,
  disabled,
}: {
  label: string;
  choices: readonly Choice<Value>[];
  chosen: readonly Value[];
  onChange(chosen: Value[]): void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="toggles" disabled={disabled}>
      <legend>{label}</legend>
      {choices.map(([value, text]) => {
        const on = chosen.includes(value);
        return (
          <button
            key={value}
            type="button"
            className="toggle"
            aria-pressed={on}
            onClick={() => onChange(on ? chosen.filter((v) => v !== value) : [...chosen, value])}
          >
            {text}
          </button>
        );
      })}
    </fieldset>
  );
}

/** A choice from a long list that adds something and empties itself. */
const LONG_LIST = 40;
const RESULTS_SHOWN = 30;

/** Finds something in a long list by typing part of its name. */
export function Finder({
  label,
  choices,
  open = false,
  onPick,
}: {
  label: string;
  choices: readonly (readonly [value: string, label: string, detail?: string])[];
  /** Shows results before anything is typed. */
  open?: boolean;
  onPick(value: string): void;
}) {
  const [search, setSearch] = useState<string>();
  const found =
    search?.trim() || open
      ? choices.filter(([, name, detail]) => matchesSearch(`${name} ${detail ?? ""}`, search ?? ""))
      : undefined;
  return (
    <div
      className="finder"
      // Enter picks the only result; it never submits the form around the finder.
      onKeyDown={(event) => {
        if (event.key !== "Enter" || !(event.target instanceof HTMLInputElement)) return;
        event.preventDefault();
        const [only] = found ?? [];
        if (only && found?.length === 1) onPick(only[0]);
      }}
    >
      <TextField label={label} value={search} onChange={setSearch} placeholder={t.search} />
      {found ? (
        <>
          <p className="field-hint" role="status">
            {t.found(found.length, RESULTS_SHOWN)}
          </p>
          <ul className="rows finder-results">
            {found.slice(0, RESULTS_SHOWN).map(([value, name, detail]) => (
              <li key={value}>
                <button type="button" className="row-name" onClick={() => onPick(value)}>
                  {name}
                  {detail ? <small> {detail}</small> : null}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

export function Adder({
  label,
  choices,
  onAdd,
}: {
  label: string;
  choices: readonly Choice[];
  onAdd(value: string): void;
}) {
  if (choices.length > LONG_LIST) {
    return <Finder label={label} choices={choices} onPick={onAdd} />;
  }
  return (
    <SelectField
      label={label}
      value={undefined}
      choices={choices}
      empty="…"
      onChange={(value) => value && onAdd(value)}
    />
  );
}

/** Uploads an image as soon as it is chosen and keeps its id. */
export function ImageField({
  label,
  assetId,
  onChange,
  withVideos = false,
}: {
  label: string;
  assetId: string | undefined;
  withVideos?: boolean;
  onChange(assetId: string | undefined, size?: { width: number; height: number }): void;
}) {
  const { upload } = useTable();
  const [busy, setBusy] = useState(false);
  const id = useId();

  const choose = async ({ target }: ChangeEvent<HTMLInputElement>) => {
    const file = target.files?.[0];
    target.value = "";
    if (!file) return;
    setBusy(true);
    const uploaded = await upload(file);
    if (uploaded) onChange(uploaded, await imageSize(file));
    setBusy(false);
  };

  return (
    <div className="field image-field">
      <span className="field-label">{label}</span>
      <div className="image-field-row">
        {assetId ? <Picture assetId={assetId} /> : null}
        <label className="button button-plain" htmlFor={id} aria-disabled={busy}>
          {busy ? t.upload.busy : assetId ? t.upload.change : t.upload.choose}
        </label>
        <input
          id={id}
          className="visually-hidden"
          type="file"
          accept={withVideos ? `${PICTURES},video/mp4,video/webm` : PICTURES}
          disabled={busy}
          onChange={choose}
        />
        {assetId ? (
          <Button kind="quiet" onClick={() => onChange(undefined)}>
            {t.remove}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

const PICTURES = "image/png,image/jpeg,image/webp";

const isVideo = (assetId: string): boolean => /\.(mp4|webm)$/.test(assetId);

/** An image, or a video without sound that begins again. */
export function Picture({ assetId, className }: { assetId: string; className?: string }) {
  return isVideo(assetId) ? (
    <video className={className} src={assetUrl(assetId)} autoPlay loop muted playsInline />
  ) : (
    <img className={className} src={assetUrl(assetId)} alt="" draggable={false} />
  );
}

/** The size of an image or of a video that somebody chose. */
export async function imageSize(
  file: File,
): Promise<{ width: number; height: number } | undefined> {
  if (!file.type.startsWith("video/")) {
    const bitmap = await createImageBitmap(file).catch(() => undefined);
    const size = bitmap && { width: bitmap.width, height: bitmap.height };
    bitmap?.close();
    return size;
  }
  const video = document.createElement("video");
  const url = URL.createObjectURL(file);
  const size = await new Promise<{ width: number; height: number } | undefined>((resolve) => {
    video.onloadedmetadata = () => resolve({ width: video.videoWidth, height: video.videoHeight });
    video.onerror = () => resolve(undefined);
    video.src = url;
  });
  URL.revokeObjectURL(url);
  return size;
}

export function assetUrl(assetId: string): string {
  return `/assets/${encodeURIComponent(assetId.toWellFormed())}`;
}
