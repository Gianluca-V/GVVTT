import { type Npc, type NpcAction, SKILLS, ABILITIES } from "@gvvtt/rules";
import { t } from "../i18n";
import { useTable } from "../table/session";
import {
  AreaField,
  Button,
  choicesOf,
  ImageField,
  NumberField,
  SelectField,
  TextField,
  ToggleSet,
} from "../ui/controls";
import { useDraft } from "../ui/draft";
import { FolderField } from "../ui/folders";
import { newId } from "../ui/ids";
import { CastingFields } from "./CastingFields";
import { Group, RemoveRow, ScoreFields } from "./CharacterEditor";
import { type EditorProps, EntityForm } from "./EntityForm";
import { LookField } from "./LookField";

const SCORES: Npc["abilities"] = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
const RESOLUTIONS = [
  ["text", t.npc.byText],
  ["attack", t.npc.byAttack],
  ["save", t.npc.bySave],
] as const;
const DELIVERIES = [
  ["melee", t.npc.melee],
  ["ranged", t.npc.ranged],
] as const;
const ON_SUCCESS = [
  ["half", t.npc.half],
  ["none", t.npc.noDamage],
] as const;

const LEGENDARY = ["uses", "lairUses", "resistances", "lairResistances"] as const;

export function NpcEditor({ id, saved }: EditorProps<Npc>) {
  const { openSheet } = useTable();
  const { draft, set, changes } = useDraft<Npc>(saved, {
    size: "medium",
    ac: 12,
    maxHp: 10,
    speed: 30,
    abilities: SCORES,
  });
  const { traits = [], actions = [], abilities = SCORES, saves = {}, skills = {} } = draft;

  return (
    <EntityForm
      kind="npc"
      id={id}
      title={id ? t.npc.title : t.npc.newTitle}
      changes={changes}
      onCreated={(created) => openSheet({ kind: "npc", id: created })}
    >
      <Group title={t.character.identity}>
        <FolderField kind="npc" value={draft.folder} onChange={(folder) => set({ folder })} />
        <div className="fields">
          <TextField
            label={t.name}
            value={draft.name}
            onChange={(name) => set({ name })}
            maxLength={120}
            required
          />
          <TextField
            label={t.npc.type}
            value={draft.creatureType}
            onChange={(creatureType) => set({ creatureType })}
            maxLength={120}
          />
          <TextField
            label={t.character.alignment}
            value={draft.alignment}
            onChange={(alignment) => set({ alignment })}
            maxLength={120}
          />
          <SelectField
            label={t.token.size}
            value={draft.size}
            onChange={(size) => set({ size })}
            choices={choicesOf(t.sizes)}
            required
          />
          <NumberField
            label={t.npc.challenge}
            value={draft.challengeRating}
            onChange={(challengeRating) => set({ challengeRating })}
            min={0}
            max={30}
            step="any"
          />
        </div>
        <ImageField
          label={t.look.image}
          assetId={draft.portrait}
          onChange={(portrait) => set({ portrait })}
        />
        <LookField value={draft} onChange={set} />
      </Group>

      <Group title={t.legendary.title}>
        <p className="field-hint">{t.legendary.hint}</p>
        <div className="fields">
          {LEGENDARY.map((field) => (
            <NumberField
              key={field}
              label={t.legendary.fields[field]}
              value={draft.legendary?.[field]}
              onChange={(value) => {
                const next = { ...draft.legendary, [field]: value };
                if (value === undefined) delete next[field];
                const { uses = 0, resistances = 0, ...lair } = next;
                set({ legendary: Object.keys(next).length ? { uses, resistances, ...lair } : undefined });
              }}
              min={0}
              max={10}
            />
          ))}
        </div>
      </Group>

      <Group title={t.sheet.abilities}>
        <div className="fields">
          <NumberField
            label={t.npc.ac}
            value={draft.ac}
            onChange={(ac) => set({ ac })}
            min={0}
            max={40}
            required
          />
          <NumberField
            label={t.npc.maxHp}
            value={draft.maxHp}
            onChange={(maxHp) => set({ maxHp })}
            min={1}
            required
          />
          <NumberField
            label={t.npc.speed}
            value={draft.speed}
            onChange={(speed) => set({ speed })}
            min={0}
            step={5}
          />
          <NumberField
            label={t.npc.darkvision}
            value={draft.darkvision}
            onChange={(darkvision) => set({ darkvision })}
            min={0}
            step={5}
          />
          <TextField
            label={t.npc.movement}
            hint={t.npc.movementHint}
            value={draft.movement}
            onChange={(movement) => set({ movement })}
            maxLength={200}
          />
          <TextField
            label={t.npc.senses}
            value={draft.senses}
            onChange={(senses) => set({ senses })}
          />
          <TextField
            label={t.npc.languages}
            value={draft.languages}
            onChange={(languages) => set({ languages })}
          />
        </div>
        <ScoreFields scores={abilities} onChange={(next) => set({ abilities: next })} />
      </Group>

      <Group title={t.sheet.saves} hint={t.npc.totalsHint}>
        <div className="fields fields-scores">
          {ABILITIES.map((ability) => (
            <NumberField
              key={ability}
              label={t.abilities[ability]}
              value={saves[ability]}
              onChange={(total) => {
                const { [ability]: _, ...rest } = saves;
                set({ saves: total === undefined ? rest : { ...rest, [ability]: total } });
              }}
            />
          ))}
        </div>
      </Group>
      <Group title={t.sheet.skills} hint={t.npc.totalsHint}>
        <div className="fields">
          {SKILLS.map((skill) => (
            <NumberField
              key={skill}
              label={t.skills[skill]}
              value={skills[skill]}
              onChange={(total) => {
                const { [skill]: _, ...rest } = skills;
                set({ skills: total === undefined ? rest : { ...rest, [skill]: total } });
              }}
            />
          ))}
        </div>
      </Group>

      <Group title={t.npc.defenses}>
        {(["resistances", "immunities", "vulnerabilities"] as const).map((field) => (
          <ToggleSet
            key={field}
            label={t.npc[field]}
            choices={choicesOf(t.damageTypes)}
            chosen={draft[field] ?? []}
            onChange={(next) => set({ [field]: next })}
          />
        ))}
        <ToggleSet
          label={t.npc.conditionImmunities}
          choices={choicesOf(t.conditions)}
          chosen={draft.conditionImmunities ?? []}
          onChange={(conditionImmunities) => set({ conditionImmunities })}
        />
      </Group>

      <Group title={t.npc.actions}>
        {actions.map((action) => (
          <ActionFields
            key={action.id}
            action={action}
            onChange={(next) =>
              set({ actions: actions.map((other) => (other.id === action.id ? next : other)) })
            }
            onRemove={() => set({ actions: actions.filter((other) => other.id !== action.id) })}
          />
        ))}
        <Button
          onClick={() =>
            set({
              actions: [
                ...actions,
                {
                  id: newId("action"),
                  name: "",
                  description: "",
                  kind: "action",
                  attack: {
                    type: "melee",
                    bonus: 4,
                    reach: 5,
                    damage: [{ formula: "1d6 + 2", type: "slashing" }],
                  },
                },
              ],
            })
          }
        >
          {t.npc.addAction}
        </Button>
      </Group>

      <Group title={t.casting.title} hint={t.casting.hint}>
        <CastingFields
          value={draft.spellcasting}
          onChange={(spellcasting) => set({ spellcasting })}
        />
      </Group>

      <Group title={t.npc.traits}>
        {traits.map((trait) => {
          const change = (next: Partial<typeof trait>) =>
            set({
              traits: traits.map((other) => (other.id === trait.id ? { ...other, ...next } : other)),
            });
          return (
            <div key={trait.id} className="entry-fields">
              <div className="row-fields">
                <TextField
                  label={t.name}
                  value={trait.name}
                  onChange={(name) => change({ name: name ?? "" })}
                  maxLength={120}
                  required
                />
                <RemoveRow
                  label={trait.name}
                  onRemove={() => set({ traits: traits.filter((other) => other.id !== trait.id) })}
                />
              </div>
              <AreaField
                label={t.description}
                rows={2}
                value={trait.description}
                onChange={(description) => change({ description: description ?? "" })}
              />
            </div>
          );
        })}
        <Button
          onClick={() =>
            set({ traits: [...traits, { id: newId("trait"), name: "", description: "" }] })
          }
        >
          {t.npc.addTrait}
        </Button>
      </Group>

      <Group title={t.sheet.story}>
        <AreaField
          label={t.npc.publicText}
          value={draft.description}
          onChange={(description) => set({ description })}
        />
        <AreaField
          label={t.npc.backstory}
          value={draft.backstory}
          onChange={(backstory) => set({ backstory })}
        />
        <AreaField
          label={t.npc.gmNotes}
          value={draft.gmNotes}
          onChange={(gmNotes) => set({ gmNotes })}
        />
      </Group>
    </EntityForm>
  );
}

type Damage = NonNullable<NpcAction["attack"]>["damage"];

function ActionFields({
  action,
  onChange,
  onRemove,
}: {
  action: NpcAction;
  onChange(action: NpcAction): void;
  onRemove(): void;
}) {
  const { attack, save, ...text } = action;
  const resolution = attack ? "attack" : save ? "save" : "text";
  const damage = attack?.damage ?? save?.damage ?? [];

  const setResolution = (next: typeof resolution | undefined) => {
    if (next === "attack") {
      onChange({ ...text, attack: { type: "melee", bonus: 4, reach: 5, damage } });
    } else if (next === "save") {
      onChange({ ...text, save: { ability: "dex", dc: 12, onSuccess: "half", damage } });
    } else {
      onChange(text);
    }
  };
  const setAttack = (change: Partial<NonNullable<NpcAction["attack"]>>) =>
    attack && onChange({ ...text, attack: { ...attack, ...change } });
  const setSave = (change: Partial<NonNullable<NpcAction["save"]>>) =>
    save && onChange({ ...text, save: { ...save, ...change } });
  const setDamage = (next: Damage) =>
    attack ? setAttack({ damage: next }) : setSave({ damage: next });

  return (
    <div className="entry-fields">
      <div className="row-fields">
        <TextField
          label={t.name}
          value={action.name}
          onChange={(name) => onChange({ ...action, name: name ?? "" })}
          maxLength={120}
          required
        />
        <SelectField
          label={t.npc.kind}
          value={action.kind}
          onChange={(kind) => kind && onChange({ ...action, kind })}
          choices={choicesOf(t.sheet.actionKinds)}
        />
        <SelectField
          label={t.npc.resolves}
          value={resolution}
          onChange={setResolution}
          choices={RESOLUTIONS}
        />
        {action.kind === "legendary" ? (
          <NumberField
            label={t.legendary.cost}
            value={action.cost ?? 1}
            onChange={(cost) => onChange({ ...action, cost: cost ?? 1 })}
            min={1}
            max={5}
          />
        ) : null}
        <NumberField
          label={t.recharge.field}
          value={action.recharge}
          onChange={(recharge) => {
            const { recharge: _, ...rest } = action;
            onChange(recharge === undefined ? rest : { ...rest, recharge });
          }}
          min={2}
          max={6}
        />
        <RemoveRow label={action.name} onRemove={onRemove} />
      </div>
      {attack ? (
        <div className="fields">
          <SelectField
            label={t.npc.delivery}
            value={attack.type}
            onChange={(type) => {
              if (!type) return;
              const { range, ...rest } = attack;
              const ranged = { range: range ?? { normal: 80, long: 320 } };
              onChange({
                ...text,
                attack: { ...rest, type, ...(type === "ranged" ? ranged : {}) },
              });
            }}
            choices={DELIVERIES}
          />
          <NumberField
            label={t.npc.attackBonus}
            value={attack.bonus}
            onChange={(bonus) => setAttack({ bonus: bonus ?? 0 })}
            min={-20}
            max={40}
          />
          {attack.range ? (
            <>
              <NumberField
                label={t.npc.normalRange}
                value={attack.range.normal}
                onChange={(normal) =>
                  attack.range && setAttack({ range: { ...attack.range, normal: normal ?? 5 } })
                }
                min={5}
                step={5}
              />
              <NumberField
                label={t.npc.longRange}
                value={attack.range.long}
                onChange={(long) =>
                  attack.range && setAttack({ range: { ...attack.range, long: long ?? 5 } })
                }
                min={5}
                step={5}
              />
            </>
          ) : (
            <NumberField
              label={t.npc.reach}
              value={attack.reach}
              onChange={(reach) => setAttack({ reach: reach ?? 5 })}
              min={5}
              step={5}
            />
          )}
        </div>
      ) : null}
      {save ? (
        <div className="fields">
          <SelectField
            label={t.npc.saveAbility}
            value={save.ability}
            onChange={(ability) => ability && setSave({ ability })}
            choices={choicesOf(t.abilities)}
          />
          <NumberField
            label={t.npc.dc}
            value={save.dc}
            onChange={(dc) => setSave({ dc: dc ?? 10 })}
            min={1}
            max={40}
          />
          <SelectField
            label={t.npc.onSuccess}
            value={save.onSuccess}
            onChange={(onSuccess) => onSuccess && setSave({ onSuccess })}
            choices={ON_SUCCESS}
          />
        </div>
      ) : null}
      {resolution === "text" ? null : (
        <>
          {damage.map((part, index) => {
            const change = (next: Partial<typeof part>) =>
              setDamage(damage.map((other, i) => (i === index ? { ...other, ...next } : other)));
            return (
              <div key={index} className="row-fields">
                <TextField
                  label={t.npc.damageFormula}
                  value={part.formula}
                  onChange={(formula) => change({ formula: formula ?? "" })}
                  required
                />
                <SelectField
                  label={t.npc.damageType}
                  value={part.type}
                  onChange={(type) => type && change({ type })}
                  choices={choicesOf(t.damageTypes)}
                />
                <RemoveRow
                  label={t.npc.damageFormula}
                  onRemove={() => setDamage(damage.filter((_, i) => i !== index))}
                />
              </div>
            );
          })}
          <Button onClick={() => setDamage([...damage, { formula: "1d6", type: "fire" }])}>
            {t.npc.addDamage}
          </Button>
        </>
      )}
      <AreaField
        label={t.description}
        rows={2}
        value={action.description}
        onChange={(description) => onChange({ ...action, description: description ?? "" })}
      />
    </div>
  );
}
