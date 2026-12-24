import type { GameRecord, RecordField } from "@gvvtt/server";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { type EditorProps, EntityForm } from "../editors/EntityForm";
import { t } from "../i18n";
import { byName, listOf, type SeenPlayer } from "../table/model";
import { useTable } from "../table/session";
import {
  Adder,
  AreaField,
  CheckField,
  choicesOf,
  IconButton,
  ImageField,
  TextField,
  ToggleSet,
} from "../ui/controls";
import { useDraft } from "../ui/draft";
import { FolderField } from "../ui/folders";
import { newId } from "../ui/ids";
import { formulaOf } from "./record";

const EMPTY: { [Type in RecordField["type"]]: Omit<Extract<RecordField, { type: Type }>, "id" | "label"> } = {
  number: { type: "number", value: 0 },
  counter: { type: "counter", value: 0, max: 10 },
  text: { type: "text", value: "" },
  check: { type: "check", value: false },
  roll: { type: "roll", formula: "1d20" },
  heading: { type: "heading" },
};

export function RecordEditor({ id, saved }: EditorProps<GameRecord>) {
  const { isGm, entries } = useTable();
  const { draft, set, changes } = useDraft<GameRecord>(saved);
  const fields = draft.fields ?? [];
  const players = listOf<SeenPlayer>(entries, "player").sort(byName);
  const put = (index: number, change: object) =>
    set({ fields: fields.map((one, at) => (at === index ? ({ ...one, ...change } as RecordField) : one)) });
  const move = (index: number, step: number) => {
    const next = [...fields];
    const [one] = next.splice(index, 1);
    if (one) next.splice(index + step, 0, one);
    set({ fields: next });
  };
  return (
    <EntityForm
      kind="record"
      id={id}
      title={id ? t.records.one : t.records.newTitle}
      changes={changes}
    >
      <div className="fields">
        <TextField label={t.name} value={draft.name} onChange={(name) => set({ name })} maxLength={120} required />
        {isGm ? <FolderField kind="record" value={draft.folder} onChange={(folder) => set({ folder })} /> : null}
      </div>
      <ImageField label={t.token.image} assetId={draft.image} onChange={(image) => set({ image })} />
      <AreaField
        label={t.description}
        value={draft.description}
        onChange={(description) => set({ description: description ?? "" })}
      />
      <p className="field-hint">{t.records.hint}</p>
      <ol className="record-rows">
        {fields.map((field, index) => (
          <li key={field.id}>
            <span className="record-type">{t.records.types[field.type]}</span>
            <input
              aria-label={`${t.name}, ${index + 1}`}
              value={field.label}
              maxLength={60}
              required
              onChange={({ target }) => put(index, { label: target.value })}
            />
            <FieldValue field={field} fields={fields} onChange={(change) => put(index, change)} />
            <span className="record-tools">
              <IconButton
                label={`${t.sound.earlier}: ${field.label}`}
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                <ChevronUp aria-hidden />
              </IconButton>
              <IconButton
                label={`${t.sound.later}: ${field.label}`}
                disabled={index === fields.length - 1}
                onClick={() => move(index, 1)}
              >
                <ChevronDown aria-hidden />
              </IconButton>
              <IconButton
                label={`${t.remove}: ${field.label}`}
                onClick={() => set({ fields: fields.filter((_, at) => at !== index) })}
              >
                <Trash2 aria-hidden />
              </IconButton>
            </span>
          </li>
        ))}
      </ol>
      <Adder
        label={t.records.add}
        choices={choicesOf(t.records.types)}
        onAdd={(type) => {
          const kind = type as RecordField["type"];
          const field = { ...EMPTY[kind], id: newId("field"), label: t.records.types[kind] };
          set({ fields: [...fields, field as RecordField].slice(0, 200) });
        }}
      />
      {isGm ? (
        <>
          <ToggleSet
            label={t.records.players}
            choices={players.map(({ id: who, name }) => [who, name] as const)}
            chosen={draft.players ?? []}
            onChange={(chosen) => set({ players: chosen })}
          />
          <CheckField
            label={t.records.open}
            checked={draft.open ?? false}
            onChange={(open) => set({ open: open || undefined })}
          />
          <AreaField
            label={t.npc.gmNotes}
            value={draft.gmNotes}
            onChange={(gmNotes) => set({ gmNotes: gmNotes ?? "" })}
          />
        </>
      ) : null}
    </EntityForm>
  );
}

function FieldValue({
  field,
  fields,
  onChange,
}: {
  field: RecordField;
  fields: readonly RecordField[];
  onChange(change: object): void;
}) {
  const number = (key: "value" | "max", value: number, label: string) => (
    <input
      type="number"
      aria-label={`${label}: ${field.label}`}
      title={label}
      value={value}
      onChange={({ target }) =>
        Number.isNaN(target.valueAsNumber) || onChange({ [key]: target.valueAsNumber })
      }
    />
  );
  switch (field.type) {
    case "heading":
      return <span />;
    case "text":
      return (
        <textarea
          rows={1}
          aria-label={`${t.records.value}: ${field.label}`}
          value={field.value}
          maxLength={4000}
          onChange={({ target }) => onChange({ value: target.value })}
        />
      );
    case "number":
      return number("value", field.value, t.records.value);
    case "counter":
      return (
        <span className="record-pair">
          {number("value", field.value, t.records.value)}
          {number("max", field.max, t.character.maximum)}
        </span>
      );
    case "check":
      return (
        <CheckField
          label={t.records.marked}
          checked={field.value}
          onChange={(value) => onChange({ value })}
        />
      );
    case "roll":
      return (
        <input
          aria-label={`${t.rolls.formula}: ${field.label}`}
          aria-invalid={formulaOf(field.formula, fields) === undefined}
          title={formulaOf(field.formula, fields) ? t.rolls.formula : t.records.badFormula}
          value={field.formula}
          maxLength={200}
          placeholder={t.records.formulaHint}
          onChange={({ target }) => onChange({ formula: target.value })}
        />
      );
  }
}
