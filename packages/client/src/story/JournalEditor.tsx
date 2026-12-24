import { dateOf, DEFAULT_CALENDAR, minutesAt } from "@gvvtt/rules";
import { Trash2 } from "lucide-react";
import { type ChangeEvent, useId, useState } from "react";
import { type EditorProps, EntityForm } from "../editors/EntityForm";
import { t } from "../i18n";
import { titleOf } from "../sound/files";
import { type Campaign, type Journal, listOf, type SeenPlayer } from "../table/model";
import { useTable } from "../table/session";
import { AreaField, CheckField, IconButton, NumberField, SelectField, TextField, ToggleSet } from "../ui/controls";
import { useDraft } from "../ui/draft";
import { FolderField } from "../ui/folders";
import { useCalendar } from "./dates";
import { QuestFields } from "./Quest";

type Attachments = NonNullable<Journal["attachments"]>;

export function JournalEditor({ id, saved }: EditorProps<Journal>) {
  const { isGm, entries } = useTable();
  const { draft, set, changes } = useDraft<Journal>(saved);
  // Somebody else's entry can be written, but whoever made it decides who reads it.
  const decides = isGm || !id || saved.own;
  const people = listOf<SeenPlayer>(entries, "player").filter(
    ({ id: who, self }) => !self && who !== saved.playerId,
  );
  const choices = people.map(({ id: who, name }) => [who, name] as const);
  const shared = draft.visibility === "players";
  return (
    <EntityForm
      kind="journal"
      id={id}
      title={id ? t.journal.entry : isGm ? t.journal.newEntry : t.story.newNote}
      changes={changes}
      canDelete={saved.own}
    >
      <TextField
        label={t.journal.entryTitle}
        value={draft.title}
        onChange={(title) => set({ title })}
        maxLength={120}
        required
      />
      {decides ? (
        <FolderField kind="journal" value={draft.folder} onChange={(folder) => set({ folder })} />
      ) : null}
      <AreaField
        label={t.journal.text}
        value={draft.content}
        onChange={(content) => set({ content })}
        rows={14}
      />
      <details className="help">
        <summary>{t.story.help}</summary>
        <pre>{isGm ? `${t.story.helpText}\n${t.story.helpSecret}` : t.story.helpText}</pre>
      </details>
      {isGm ? <QuestFields value={draft.quest} onChange={(quest) => set({ quest })} /> : null}
      <AttachmentsField
        value={draft.attachments ?? []}
        onChange={(attachments) => set({ attachments })}
      />
      {decides ? (
        <>
          <CheckField
            label={isGm ? t.journal.shared : t.story.everybodyReads}
            checked={shared}
            onChange={(on) => set({ visibility: on ? "players" : "gm" })}
          />
          {choices.length ? (
            <>
              {shared ? null : (
                <ToggleSet
                  label={t.story.readers}
                  choices={choices}
                  chosen={draft.readers ?? []}
                  onChange={(readers) => set({ readers: readers.length ? readers : undefined })}
                />
              )}
              <ToggleSet
                label={t.story.writers}
                choices={choices}
                chosen={draft.writers ?? []}
                onChange={(writers) => set({ writers: writers.length ? writers : undefined })}
              />
            </>
          ) : null}
          <DateField value={draft.time} onChange={(time) => set({ time })} />
        </>
      ) : null}
    </EntityForm>
  );
}

/** A day of the calendar of the campaign, for what happens or happened then. */
function DateField({
  value,
  onChange,
}: {
  value: number | undefined;
  onChange(value: number | undefined): void;
}) {
  const { entries } = useTable();
  const now = (entries.get("campaign:main") as Campaign | undefined)?.time;
  const calendar = useCalendar();
  if (value === undefined && now === undefined) return null;
  return (
    <>
      <CheckField
        label={t.story.dated}
        checked={value !== undefined}
        onChange={(on) => onChange(on ? (now ?? 0) : undefined)}
      />
      {value === undefined ? null : (
        <DayFields calendar={calendar} value={value} onChange={onChange} />
      )}
    </>
  );
}

export function DayFields({
  calendar = DEFAULT_CALENDAR,
  value,
  onChange,
  withHour = false,
}: {
  calendar?: ReturnType<typeof useCalendar>;
  value: number;
  onChange(value: number): void;
  withHour?: boolean;
}) {
  const date = dateOf(calendar, value);
  const longest = calendar.months[date.month]?.days ?? 31;
  const change = (part: Partial<typeof date>) => {
    const next = { ...date, ...part };
    // A month that is shorter keeps its last day.
    const days = calendar.months[next.month]?.days ?? 31;
    onChange(minutesAt(calendar, { ...next, day: Math.min(next.day, days) }));
  };
  const whole = (next: number | undefined, least: number, most: number) =>
    Math.min(most, Math.max(least, Math.trunc(next ?? least)));
  return (
    <div className="fields fields-scores">
      <NumberField
        label={t.story.day}
        value={date.day}
        min={1}
        max={longest}
        onChange={(day) => change({ day: whole(day, 1, longest) })}
      />
      <SelectField
        label={t.story.month}
        value={String(date.month)}
        choices={calendar.months.map(({ name }, index) => [String(index), name] as const)}
        onChange={(month) => change({ month: Number(month) })}
        required
      />
      <NumberField
        label={t.story.year}
        value={date.year}
        min={1}
        max={20_000}
        onChange={(year) => change({ year: whole(year, 1, 20_000) })}
      />
      {withHour ? (
        <>
          <NumberField
            label={t.story.hour}
            value={date.hour}
            min={0}
            max={23}
            onChange={(hour) => change({ hour: whole(hour, 0, 23) })}
          />
          <NumberField
            label={t.story.minute}
            value={date.minute}
            min={0}
            max={59}
            onChange={(minute) => change({ minute: whole(minute, 0, 59) })}
          />
        </>
      ) : null}
    </div>
  );
}

function AttachmentsField({
  value,
  onChange,
}: {
  value: Attachments;
  onChange(value: Attachments): void;
}) {
  const { upload } = useTable();
  const [busy, setBusy] = useState(0);
  const [failure, setFailure] = useState<string>();
  const id = useId();
  const add = async ({ target }: ChangeEvent<HTMLInputElement>) => {
    const files = [...(target.files ?? [])];
    target.value = "";
    setFailure(undefined);
    let list = value;
    for (const [index, file] of files.entries()) {
      setBusy(files.length - index);
      const assetId = await upload(file, setFailure);
      if (!assetId || list.some((one) => one.assetId === assetId)) continue;
      list = [...list, { assetId, name: titleOf(file) }];
      onChange(list);
    }
    setBusy(0);
  };
  return (
    <div className="field">
      <span className="field-label">{t.story.attachments}</span>
      <ul className="tracks tracks-short">
        {value.map((one) => (
          <li key={one.assetId}>
            <input
              aria-label={t.name}
              value={one.name}
              maxLength={120}
              required
              onChange={({ target }) =>
                onChange(value.map((other) => (other === one ? { ...one, name: target.value } : other)))
              }
            />
            <IconButton
              label={`${t.remove}: ${one.name}`}
              onClick={() => onChange(value.filter((other) => other !== one))}
            >
              <Trash2 aria-hidden />
            </IconButton>
          </li>
        ))}
      </ul>
      <div className="button-row">
        <label className="button button-plain" htmlFor={id} aria-disabled={busy > 0}>
          {busy ? t.upload.busy : t.story.attach}
        </label>
        <input
          id={id}
          className="visually-hidden"
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp,application/pdf"
          disabled={busy > 0}
          onChange={add}
        />
      </div>
      {failure ? (
        <p className="form-failure" role="alert">
          {failure}
        </p>
      ) : null}
    </div>
  );
}
