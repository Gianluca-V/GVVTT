import { ABILITIES, type Character, SKILLS } from "@gvvtt/rules";
import { Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { t } from "../i18n";
import { byName } from "../table/model";
import { useRemoval } from "../table/removal";
import { useTable } from "../table/session";
import {
  Adder,
  AreaField,
  Button,
  type Choice,
  choicesOf,
  IconButton,
  ImageField,
  NumberField,
  SelectField,
  TextField,
} from "../ui/controls";
import { type Draft, useDraft } from "../ui/draft";
import { newId } from "../ui/ids";
import { type EditorProps, EntityForm } from "./EntityForm";
import { LookField } from "./LookField";
import { ScorePlanner } from "./ScorePlanner";

const DEFAULT_SCORES: Character["abilities"] = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
const RECHARGES = choicesOf(t.character.recharges);
const TRAINING = [
  ["proficient", t.character.proficient],
  ["expertise", t.character.expertise],
] as const;

export function namesOf<T extends { id: string; name: string }>(
  content: ReadonlyMap<string, T>,
  keep: (entry: T) => boolean = () => true,
): Choice[] {
  return [...content.values()]
    .filter(keep)
    .sort(byName)
    .map(({ id, name }) => [id, name] as const);
}

export function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="group">
      <h3>{title}</h3>
      {hint ? <p className="field-hint">{hint}</p> : null}
      {children}
    </section>
  );
}

const list = (text: string | undefined) =>
  (text ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

export function CharacterEditor({ id, saved }: EditorProps<Character>) {
  const { content, openSheet, isGm } = useTable();
  const { draft, set, changes } = useDraft<Character>({
    abilities: DEFAULT_SCORES,
    classes: [],
    skills: {},
    feats: [],
    spells: [],
    resources: [],
    weaponMasteries: [],
    ...saved,
  });
  // These two are written as text and saved as lists.
  const words = useDraft<{ languages: string; tools: string }>({
    languages: saved.languages?.join(", "),
    tools: saved.tools?.join(", "),
  });
  const { classes = [], skills = {}, feats = [], spells = [], resources = [] } = draft;
  const { weaponMasteries = [], abilities = DEFAULT_SCORES } = draft;

  const allChanges = () => {
    const own = changes();
    const texts = words.changes();
    if (!texts) return own;
    const { languages, tools } = words.draft;
    return {
      patch: { ...own?.patch, languages: list(languages), tools: list(tools) },
      unset: own?.unset ?? [],
    };
  };

  return (
    <EntityForm
      kind="character"
      id={id}
      title={id ? t.character.title : t.character.newTitle}
      changes={allChanges}
      onCreated={(created) => openSheet({ kind: "character", id: created })}
    >
      <Group title={t.character.identity}>
        <div className="fields">
          <TextField
            label={t.name}
            value={draft.name}
            onChange={(name) => set({ name })}
            maxLength={120}
            required
          />
          <SelectField
            label={t.character.species}
            value={draft.species}
            onChange={(species) => set({ species })}
            choices={namesOf(content.species)}
            empty="—"
          />
          <SelectField
            label={t.character.background}
            value={draft.background}
            onChange={(background) => set({ background })}
            choices={namesOf(content.backgrounds)}
            empty="—"
          />
          <SelectField
            label={t.character.size}
            value={draft.size}
            onChange={(size) => set({ size })}
            choices={choicesOf(t.sizes)}
            empty="—"
          />
          <TextField
            label={t.character.alignment}
            value={draft.alignment}
            onChange={(alignment) => set({ alignment })}
          />
          <TextField label={t.character.age} value={draft.age} onChange={(age) => set({ age })} />
          <TextField
            label={t.npc.senses}
            hint={t.character.sensesHint}
            value={draft.senses}
            maxLength={300}
            onChange={(senses) => set({ senses })}
          />
        </div>
        <ImageField
          label={t.look.image}
          assetId={draft.portrait}
          onChange={(portrait) => set({ portrait })}
        />
        <LookField value={draft} onChange={set} />
      </Group>

      <Group title={t.character.classes}>
        {classes.map((entry, index) => {
          const change = (next: Partial<Character["classes"][number]>) =>
            set({ classes: classes.map((other, i) => (i === index ? { ...other, ...next } : other)) });
          return (
            <div key={index} className="row-fields">
              <SelectField
                label={t.character.class}
                value={entry.classId || undefined}
                onChange={(classId) =>
                  set({
                    classes: classes.map((other, i) =>
                      i === index ? { classId: classId ?? "", level: other.level } : other,
                    ),
                  })
                }
                choices={namesOf(content.classes)}
                required
              />
              <NumberField
                label={t.character.level}
                value={entry.level || undefined}
                onChange={(level) => change({ level: level ?? 0 })}
                min={1}
                max={20}
                required
              />
              <SelectField
                label={t.character.subclass}
                value={entry.subclassId}
                onChange={(subclassId) => {
                  const { subclassId: _, ...rest } = entry;
                  const next = subclassId ? { ...rest, subclassId } : rest;
                  set({ classes: classes.map((other, i) => (i === index ? next : other)) });
                }}
                choices={namesOf(content.subclasses, ({ classId }) => classId === entry.classId)}
                empty="—"
              />
              <RemoveRow
                label={t.character.class}
                onRemove={() => set({ classes: classes.filter((_, i) => i !== index) })}
              />
            </div>
          );
        })}
        <Button onClick={() => set({ classes: [...classes, { classId: "", level: 1 }] })}>
          {t.character.addClass}
        </Button>
      </Group>

      <Group title={t.character.scores} hint={t.character.scoresHint}>
        <ScorePlanner
          raisable={(draft.background && content.backgrounds.get(draft.background)?.abilities) || []}
          onUse={(next) => set({ abilities: next })}
        />
        <ScoreFields scores={abilities} onChange={(next) => set({ abilities: next })} />
      </Group>

      <Group title={t.character.skills} hint={t.character.skillsHint}>
        <div className="fields">
          {SKILLS.map((skill) => (
            <SelectField
              key={skill}
              label={t.skills[skill]}
              value={skills[skill]}
              choices={TRAINING}
              empty="—"
              onChange={(training) => {
                const { [skill]: _, ...rest } = skills;
                set({ skills: training ? { ...rest, [skill]: training } : rest });
              }}
            />
          ))}
        </div>
      </Group>

      <Group title={t.character.feats}>
        <Picked
          ids={feats}
          nameOf={(feat) => content.feats.get(feat)?.name}
          onChange={(next) => set({ feats: next })}
        />
        <Adder
          label={t.character.addFeat}
          choices={[...content.feats.values()]
            .filter(({ id }) => !feats.includes(id))
            .sort(byName)
            .map(({ id, name, category }) => [
              id,
              category === "invocation" || category === "metamagic"
                ? `${name} (${t.character.classOptions[category]})`
                : name,
            ])}
          onAdd={(feat) => set({ feats: [...feats, feat] })}
        />
      </Group>

      <Group title={t.character.spells}>
        <Picked
          ids={spells.map(({ spellId }) => spellId)}
          nameOf={(spell) => content.spells.get(spell)?.name}
          onChange={(ids) => set({ spells: spells.filter(({ spellId }) => ids.includes(spellId)) })}
        />
        <Adder
          label={t.character.addSpell}
          choices={[...content.spells.values()]
            .filter((spell) => !spells.some(({ spellId }) => spellId === spell.id))
            .sort((a, b) => a.level - b.level || byName(a, b))
            .map(({ id: spell, name, level }) => [spell, `${level} · ${name}`] as const)}
          onAdd={(spellId) => {
            const owner = classes.find(({ classId }) =>
              content.spells.get(spellId)?.classes.includes(classId),
            );
            const entry = { spellId, prepared: true, ...(owner ? { classId: owner.classId } : {}) };
            set({ spells: [...spells, entry] });
          }}
        />
      </Group>

      <Group title={t.character.resources}>
        {resources.map((resource) => {
          const change = (next: Partial<typeof resource>) =>
            set({
              resources: resources.map((other) =>
                other.id === resource.id ? { ...other, ...next } : other,
              ),
            });
          return (
            <div key={resource.id} className="row-fields">
              <TextField
                label={t.name}
                value={resource.name}
                onChange={(name) => change({ name: name ?? "" })}
                required
              />
              <NumberField
                label={t.character.maximum}
                value={resource.max}
                onChange={(max) => change({ max: max ?? 0 })}
                min={0}
              />
              <SelectField
                label={t.character.recharge}
                value={resource.recharge}
                onChange={(recharge) => recharge && change({ recharge })}
                choices={RECHARGES}
              />
              <RemoveRow
                label={resource.name}
                onRemove={() =>
                  set({ resources: resources.filter((other) => other.id !== resource.id) })
                }
              />
            </div>
          );
        })}
        <Button
          onClick={() =>
            set({
              resources: [
                ...resources,
                { id: newId("resource"), name: "", max: 1, used: 0, recharge: "long-rest" },
              ],
            })
          }
        >
          {t.character.addResource}
        </Button>
      </Group>

      <Group title={t.character.masteries}>
        <Picked
          ids={weaponMasteries}
          nameOf={(item) => content.items.get(item)?.name}
          onChange={(next) => set({ weaponMasteries: next })}
        />
        <Adder
          label={t.add}
          choices={namesOf(
            content.items,
            (item) => item.weapon?.mastery !== undefined && !weaponMasteries.includes(item.id),
          )}
          onAdd={(item) => set({ weaponMasteries: [...weaponMasteries, item] })}
        />
        <div className="fields">
          <TextField
            label={t.character.languages}
            hint={t.character.commas}
            value={words.draft.languages}
            onChange={(languages) => words.set({ languages })}
          />
          <TextField
            label={t.character.tools}
            hint={t.character.commas}
            value={words.draft.tools}
            onChange={(tools) => words.set({ tools })}
          />
          <NumberField
            label={t.character.maxHp}
            hint={t.character.maxHpHint}
            value={draft.maxHpOverride}
            onChange={(maxHpOverride) => set({ maxHpOverride })}
            min={1}
          />
        </div>
      </Group>

      <Group title={t.character.story}>
        {(
          [
            "appearance",
            "personality",
            "ideals",
            "bonds",
            "flaws",
            "backstory",
            "notes",
          ] as const
        ).map((field) => (
          <AreaField
            key={field}
            label={t.character[field]}
            rows={field === "backstory" ? 8 : 2}
            value={draft[field]}
            onChange={(value) => set({ [field]: value } as Draft<Character>)}
          />
        ))}
        {isGm ? (
          <AreaField
            label={t.details.secret}
            hint={t.details.secretHint}
            value={draft.gmNotes}
            onChange={(gmNotes) => set({ gmNotes })}
          />
        ) : null}
      </Group>
    </EntityForm>
  );
}

export function ScoreFields({
  scores,
  onChange,
}: {
  scores: Character["abilities"];
  onChange(scores: Character["abilities"]): void;
}) {
  return (
    <div className="fields fields-scores">
      {ABILITIES.map((ability) => (
        <NumberField
          key={ability}
          label={t.abilities[ability]}
          value={scores[ability] || undefined}
          onChange={(score) => onChange({ ...scores, [ability]: score ?? 0 })}
          min={1}
          max={30}
          required
        />
      ))}
    </div>
  );
}

export function RemoveRow({ label, onRemove }: { label: string; onRemove(): void }) {
  const { confirm } = useRemoval();
  return (
    <IconButton
      label={`${t.remove} ${label}`}
      onClick={async () => {
        if (await confirm(label)) onRemove();
      }}
    >
      <Trash2 aria-hidden />
    </IconButton>
  );
}

function Picked({
  ids,
  nameOf,
  onChange,
}: {
  ids: readonly string[];
  nameOf(id: string): string | undefined;
  onChange(ids: string[]): void;
}) {
  if (!ids.length) return null;
  return (
    <ul className="picked">
      {ids.map((id) => {
        const name = nameOf(id) ?? id;
        return (
          <li key={id}>
            {name}
            <RemoveRow label={name} onRemove={() => onChange(ids.filter((other) => other !== id))} />
          </li>
        );
      })}
    </ul>
  );
}
