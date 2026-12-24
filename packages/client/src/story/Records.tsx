import type { RecordField } from "@gvvtt/server";
import { Dices, Minus, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import { Section } from "../sheet/parts";
import { byName, listOf } from "../table/model";
import { useTable } from "../table/session";
import { assetUrl, Button, CheckField, IconButton } from "../ui/controls";
import { Folders } from "../ui/folders";
import { OpenToggle } from "./OpenToggle";
import { formulaOf, type SeenRecord, withValue } from "./record";

/** Sheets of any other game, or of what the sheets of the manual do not have. */
export function Records() {
  const { entries, edit, isWatching } = useTable();
  const records = listOf<SeenRecord>(entries, "record").sort(byName);
  return (
    <Section title={t.records.title}>
      {records.length ? (
        <Folders items={records}>
          {(some) =>
            some.map((record) => (
              <details key={record.id} className="entry">
                <summary>{record.name}</summary>
                <RecordView record={record} />
              </details>
            ))
          }
        </Folders>
      ) : (
        <p className="empty">{t.records.none}</p>
      )}
      {isWatching ? null : (
        <Button onClick={() => edit({ kind: "record" })}>{t.records.newTitle}</Button>
      )}
    </Section>
  );
}

/** A sheet to play with: its numbers, its boxes and its rolls. */
export function RecordView({ record }: { record: SeenRecord }) {
  const { isGm, isWatching, edit, run, rollOptions } = useTable();
  const { id, name, image, description, gmNotes, open, fields } = record;
  const canWrite = (isGm || record.mine === true) && !isWatching;
  const save = (field: RecordField, value: string | number | boolean) =>
    run({ type: "entity.update", kind: "record", id, patch: { fields: withValue(fields, field.id, value) } });
  const roll = (field: RecordField, formula: string) =>
    run({
      type: "roll.formula",
      formula,
      label: `${name}: ${field.label}`.slice(0, 120),
      ...(rollOptions.secret ? { secret: true } : {}),
      ...(rollOptions.blind && !isGm ? { blind: true } : {}),
    });
  return (
    <div className="note">
      {image ? <img className="record-image" src={assetUrl(image)} alt="" /> : null}
      {description ? <p className="prose">{description}</p> : null}
      {isGm && gmNotes ? (
        <aside className="secret">
          <p className="prose">{gmNotes}</p>
        </aside>
      ) : null}
      <dl className="record-fields">
        {fields.map((field) => {
          if (field.type === "heading") return <dt key={field.id} className="record-heading">{field.label}</dt>;
          return (
            <div key={field.id} className={`record-field record-${field.type}`}>
              {field.type === "check" ? null : <dt>{field.label}</dt>}
              <dd>
                {field.type === "text" ? <p className="prose">{field.value || "—"}</p> : null}
                {field.type === "number" || field.type === "counter" ? (
                  <Count field={field} canWrite={canWrite} onChange={(value) => save(field, value)} />
                ) : null}
                {field.type === "check" ? (
                  <CheckField
                    label={field.label}
                    checked={field.value}
                    disabled={!canWrite}
                    onChange={(value) => save(field, value)}
                  />
                ) : null}
                {field.type === "roll" ? <Roll field={field} fields={fields} onRoll={roll} /> : null}
              </dd>
            </div>
          );
        })}
      </dl>
      {canWrite ? (
        <div className="button-row">
          <Button onClick={() => edit({ kind: "record", id })}>
            <Pencil aria-hidden />
            {t.edit}
          </Button>
          {isGm ? <OpenToggle kind="record" id={id} name={name} open={open} /> : null}
        </div>
      ) : null}
    </div>
  );
}

function Count({
  field,
  canWrite,
  onChange,
}: {
  field: Extract<RecordField, { type: "number" | "counter" }>;
  canWrite: boolean;
  onChange(value: number): void;
}) {
  const [draft, setDraft] = useState<string>();
  const { label, value } = field;
  const most = field.type === "counter" ? field.max : undefined;
  const to = (next: number) => {
    const inside = most === undefined ? next : Math.min(most, Math.max(0, next));
    if (Number.isFinite(inside) && inside !== value) onChange(inside);
  };
  if (!canWrite) return <output>{most === undefined ? value : `${value}/${most}`}</output>;
  return (
    <span className="stepper" role="group" aria-label={label}>
      <IconButton label={`${label} −1`} disabled={most !== undefined && value <= 0} onClick={() => to(value - 1)}>
        <Minus aria-hidden />
      </IconButton>
      <input
        type="number"
        aria-label={label}
        value={draft ?? value}
        onChange={({ target }) => setDraft(target.value)}
        onBlur={() => {
          if (draft?.trim()) to(Number(draft));
          setDraft(undefined);
        }}
        onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
      />
      {most === undefined ? null : <span>/ {most}</span>}
      <IconButton
        label={`${label} +1`}
        disabled={most !== undefined && value >= most}
        onClick={() => to(value + 1)}
      >
        <Plus aria-hidden />
      </IconButton>
    </span>
  );
}

function Roll({
  field,
  fields,
  onRoll,
}: {
  field: Extract<RecordField, { type: "roll" }>;
  fields: readonly RecordField[];
  onRoll(field: RecordField, formula: string): void;
}) {
  const { isWatching } = useTable();
  const formula = formulaOf(field.formula, fields);
  return (
    <Button
      disabled={!formula || isWatching}
      title={formula ? field.formula : t.records.badFormula}
      onClick={() => formula && onRoll(field, formula)}
    >
      <Dices aria-hidden />
      {formula ?? field.formula}
    </Button>
  );
}
