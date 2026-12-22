import type { Feat, Spell } from "@gvvtt/rules";
import { t } from "../i18n";
import { useTable } from "../table/session";
import {
  AreaField,
  CheckField,
  choicesOf,
  ImageField,
  SelectField,
  TextField,
  ToggleSet,
} from "../ui/controls";
import { useDraft } from "../ui/draft";
import { type EditorProps, EntityForm } from "./EntityForm";

/** A feat. Its effects on the numbers of the sheet stay as they are. */
export function FeatEditor({ id, saved }: EditorProps<Feat>) {
  const { draft, set, changes } = useDraft<Feat>(saved, { category: "general" });
  return (
    <EntityForm kind="feat" id={id} title={t.catalog.feat} changes={changes}>
      <EntryFields draft={draft} set={set}>
        <SelectField
          label={t.catalog.category}
          value={draft.category}
          onChange={(category) => set({ category })}
          choices={choicesOf(t.catalog.categories)}
          required
        />
      </EntryFields>
    </EntityForm>
  );
}

const LEVELS = Array.from({ length: 10 }, (_, level) => [
  String(level),
  level === 0 ? t.sheet.cantrips : t.sheet.spellLevel(level),
] as const);

export function SpellEditor({ id, saved }: EditorProps<Spell>) {
  const { content } = useTable();
  const { draft, set, changes } = useDraft<Spell>(saved, { level: 1, school: "evocation" });
  return (
    <EntityForm kind="spell" id={id} title={t.catalog.spell} changes={changes}>
      <EntryFields draft={draft} set={set}>
        <div className="fields">
          <SelectField
            label={t.character.level}
            value={String(draft.level ?? 1)}
            onChange={(level) => set({ level: Number(level) })}
            choices={LEVELS}
          />
          <SelectField
            label={t.catalog.school}
            value={draft.school}
            onChange={(school) => set({ school })}
            choices={choicesOf(t.schools)}
            required
          />
          <TextField
            label={t.catalog.castingTime}
            value={draft.castingTime}
            onChange={(castingTime) => set({ castingTime })}
            maxLength={200}
          />
          <TextField
            label={t.catalog.range}
            value={draft.rangeText ?? (draft.range ? t.feet(draft.range) : undefined)}
            onChange={(rangeText) => set({ rangeText })}
            maxLength={200}
          />
          <TextField
            label={t.catalog.components}
            value={draft.components}
            onChange={(components) => set({ components })}
          />
          <TextField
            label={t.catalog.duration}
            value={draft.duration}
            onChange={(duration) => set({ duration })}
            maxLength={200}
          />
        </div>
        <div className="check-row">
          <CheckField
            label={t.sheet.concentration}
            checked={draft.concentration ?? false}
            onChange={(concentration) => set({ concentration })}
          />
          <CheckField
            label={t.sheet.ritual}
            checked={draft.ritual ?? false}
            onChange={(ritual) => set({ ritual })}
          />
        </div>
        <ToggleSet
          label={t.character.classes}
          choices={[...content.classes.values()].map(({ id: value, name }) => [value, name] as const)}
          chosen={draft.classes ?? []}
          onChange={(classes) => set({ classes })}
        />
      </EntryFields>
    </EntityForm>
  );
}

function EntryFields({
  draft,
  set,
  children,
}: {
  draft: { name?: string | undefined; description?: string | undefined; image?: string | undefined; gmNotes?: string | undefined };
  set(change: { name?: string | undefined; description?: string | undefined; image?: string | undefined; gmNotes?: string | undefined }): void;
  children?: React.ReactNode;
}) {
  return (
    <>
      <TextField
        label={t.name}
        value={draft.name}
        onChange={(name) => set({ name })}
        maxLength={120}
        required
      />
      <ImageField label={t.token.image} assetId={draft.image} onChange={(image) => set({ image })} />
      {children}
      <AreaField
        label={t.details.publicText}
        value={draft.description}
        onChange={(description) => set({ description })}
        rows={8}
      />
      <AreaField
        label={t.details.secret}
        value={draft.gmNotes}
        onChange={(gmNotes) => set({ gmNotes })}
      />
    </>
  );
}
