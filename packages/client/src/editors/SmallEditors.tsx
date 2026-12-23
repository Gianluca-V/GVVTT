import { isFloor, type Item, nameColorOf, shownFacts, sidesOf, TOKEN_FACTS } from "@gvvtt/rules";
import type { EntityOf } from "@gvvtt/server";
import { useWorkshop } from "../catalog/Details";
import { t } from "../i18n";
import { type Campaign, isFigure, type SeenScene } from "../table/model";
import { useTable } from "../table/session";
import {
  AreaField,
  Button,
  CheckField,
  ColorField,
  choicesOf,
  ImageField,
  NumberField,
  SelectField,
  TextField,
  ToggleSet,
} from "../ui/controls";
import { useDraft } from "../ui/draft";
import { EMBLEMS } from "../ui/emblems";
import { FolderField } from "../ui/folders";
import { ItemName } from "../ui/ItemName";
import { type EditorProps, EntityForm } from "./EntityForm";
import { SoundFields } from "../sound/SoundFields";
import { LightFields } from "./LightFields";
import { LookField } from "./LookField";
import { FogFields } from "./FogFields";
import { ModelField } from "./ModelField";

const FACTS = TOKEN_FACTS.map((fact) => [fact, t.details.facts[fact]] as const);

export function CampaignEditor({ id, saved }: EditorProps<EntityOf<"campaign">>) {
  const { draft, set, changes } = useDraft(saved);
  return (
    <EntityForm kind="campaign" id={id} title={t.journal.campaign} changes={changes}>
      <TextField
        label={t.name}
        value={draft.name}
        onChange={(name) => set({ name })}
        maxLength={120}
        required
      />
      <AreaField
        label={t.journal.synopsis}
        value={draft.synopsis}
        onChange={(synopsis) => set({ synopsis })}
      />
      <AreaField
        label={t.journal.story}
        value={draft.story}
        onChange={(story) => set({ story })}
        rows={10}
      />
      <AreaField
        label={t.journal.gmNotes}
        value={draft.gmNotes}
        onChange={(gmNotes) => set({ gmNotes })}
      />
      <ToggleSet
        label={t.details.showsAlways}
        choices={FACTS}
        chosen={shownFacts({}, draft)}
        onChange={(shows) => set({ shows })}
      />
      <p className="field-hint">{t.details.showsAlwaysHint}</p>
      <SelectField
        label={t.bars.all}
        value={draft.bars ?? "hurt"}
        onChange={(bars) => set({ bars })}
        choices={choicesOf(t.bars.when)}
        hint={t.bars.hint}
        required
      />
    </EntityForm>
  );
}

export function JournalEditor({ id, saved }: EditorProps<EntityOf<"journal">>) {
  const { draft, set, changes } = useDraft(saved);
  return (
    <EntityForm
      kind="journal"
      id={id}
      title={id ? t.journal.entry : t.journal.newEntry}
      changes={changes}
    >
      <TextField
        label={t.journal.entryTitle}
        value={draft.title}
        onChange={(title) => set({ title })}
        maxLength={120}
        required
      />
      <FolderField kind="journal" value={draft.folder} onChange={(folder) => set({ folder })} />
      <AreaField
        label={t.journal.text}
        value={draft.content}
        onChange={(content) => set({ content })}
        rows={14}
      />
      <CheckField
        label={t.journal.shared}
        checked={draft.visibility === "players"}
        onChange={(shared) => set({ visibility: shared ? "players" : "gm" })}
      />
    </EntityForm>
  );
}

export function SceneEditor({ id, saved }: EditorProps<SeenScene>) {
  const { openScene, run } = useTable();
  const { draft, set, changes } = useDraft<SeenScene>({ columns: 30, rows: 20, ...saved });
  const { columns, rows } = draft;
  const coverAll = (revealed: boolean) =>
    id && columns && rows
      ? run({
          type: "fog.set",
          sceneId: id,
          area: { x: 0, y: 0, width: columns, height: rows },
          revealed,
        })
      : undefined;
  return (
    <EntityForm
      kind="scene"
      id={id}
      title={id ? t.scene.title : t.scene.newTitle}
      changes={changes}
      onCreated={openScene}
    >
      <TextField
        label={t.name}
        value={draft.name}
        onChange={(name) => set({ name })}
        maxLength={120}
        required
      />
      <FolderField kind="scene" value={draft.folder} onChange={(folder) => set({ folder })} />
      <ImageField
        label={t.scene.map}
        assetId={draft.map2d?.assetId}
        onChange={(assetId, size) =>
          set({
            map2d: assetId ? { assetId } : undefined,
            // The squares keep the shape of the image, so that it is never stretched.
            ...(size && columns
              ? {
                  rows: Math.min(200, Math.max(1, Math.round((columns * size.height) / size.width))),
                }
              : {}),
          })
        }
      />
      <ModelField
        value={draft.map3d}
        columns={columns ?? 30}
        // The image of the scene, when there is one, already decides its shape.
        onChange={(map3d, rows) => set({ map3d, ...(rows && !draft.map2d ? { rows } : {}) })}
      />
      <div className="fields">
        <NumberField
          label={t.scene.columns}
          value={columns}
          onChange={(next) => set({ columns: next })}
          min={1}
          max={200}
          required
          hint={t.scene.gridHint}
        />
        <NumberField
          label={t.scene.rows}
          value={rows}
          onChange={(next) => set({ rows: next })}
          min={1}
          max={200}
          required
        />
      </div>
      <CheckField
        label={t.scene.visible}
        checked={draft.visible ?? false}
        onChange={(visible) => set({ visible })}
      />
      <FogFields draft={draft} set={set} />
      {id && saved.fog ? (
        <div className="button-row">
          <Button onClick={() => coverAll(true)}>{t.scene.revealAll}</Button>
          <Button onClick={() => coverAll(false)}>{t.scene.coverAll}</Button>
        </div>
      ) : null}
      <AreaField
        label={t.description}
        value={draft.description}
        onChange={(description) => set({ description })}
      />
      <AreaField
        label={t.scene.gmNotes}
        value={draft.gmNotes}
        onChange={(gmNotes) => set({ gmNotes })}
      />
    </EntityForm>
  );
}

export function TokenEditor({ id, saved }: EditorProps<EntityOf<"token">>) {
  const { draft, set, changes } = useDraft(saved);
  const { entries } = useTable();
  const campaign = entries.get("campaign:main") as Campaign | undefined;
  const workshop = useWorkshop(true);
  const models = workshop?.PROP_CATEGORIES.filter(({ group }) => group !== "people")
    .flatMap(({ name: category, props }) =>
      props.map(({ id, name }) => [id, `${category}: ${name}`] as const),
    );
  // A thing chooses among the props, and somebody among the people and the creatures.
  const isSomebody = draft.actor !== undefined || isFigure(draft);
  const paint = (color: string) => {
    const prop = workshop?.PROPS.find(({ id }) => id === draft.model);
    const light = prop && workshop?.lightAfter(prop, draft.light, draft.color ?? prop.color, color);
    set({ color, ...(light ? { light } : {}) });
  };
  const sides = sidesOf({ ...draft, size: draft.size ?? "medium" });
  return (
    <EntityForm kind="token" id={id} title={t.token.title} changes={changes}>
      <TextField
        label={t.token.publicName}
        value={draft.name}
        onChange={(name) => set({ name })}
        maxLength={120}
        required
      />
      <div className="fields">
        {isFloor(draft.model) ? (
          <>
            <NumberField
              label={t.token.columns}
              value={sides.columns}
              onChange={(columns) => set({ area: { ...sides, columns: columns ?? 1 } })}
              min={1}
              max={200}
              required
            />
            <NumberField
              label={t.token.rows}
              value={sides.rows}
              onChange={(rows) => set({ area: { ...sides, rows: rows ?? 1 } })}
              min={1}
              max={200}
              required
            />
          </>
        ) : (
          <SelectField
            label={t.token.size}
            value={draft.size}
            onChange={(size) => set({ size })}
            choices={choicesOf(t.sizes)}
            required
          />
        )}
        <NumberField
          label={t.token.elevation}
          value={draft.position?.elevation}
          onChange={(elevation) =>
            draft.position && set({ position: { ...draft.position, elevation: elevation ?? 0 } })
          }
          min={-1000}
          max={1000}
        />
        <label className="field">
          {t.token.color}
          <input
            type="color"
            value={draft.color ?? "#888888"}
            onChange={({ target }) => paint(target.value)}
          />
        </label>
      </div>
      {draft.actor ? (
        <SelectField
          label={t.bars.one}
          value={draft.bar}
          onChange={(bar) => set({ bar })}
          choices={choicesOf(t.bars.when)}
          empty={t.bars.same}
        />
      ) : null}
      <LightFields light={draft.light} onChange={(light) => set({ light })} />
      <SoundFields sound={draft.sound} onChange={(sound) => set({ sound })} />
      {isSomebody ? (
        <LookField value={draft} onChange={set} />
      ) : (
        <SelectField
          label={t.token.model}
          value={draft.model}
          onChange={(model) => set({ model })}
          choices={models ?? []}
          empty={t.token.noModel}
        />
      )}
      {draft.model || draft.figure ? (
        <>
          <NumberField
            label={t.token.rotation}
            value={draft.rotation}
            onChange={(rotation) => set({ rotation })}
            min={0}
            max={359}
          />
          <CheckField
            label={t.token.fixed}
            checked={draft.fixed ?? false}
            onChange={(fixed) => set({ fixed: fixed || undefined })}
          />
        </>
      ) : null}
      <ImageField
        label={t.token.image}
        assetId={draft.image}
        onChange={(image) => set({ image })}
      />
      {draft.image ? null : (
        <SelectField
          label={t.token.emblem}
          value={draft.emblem}
          onChange={(emblem) => set({ emblem })}
          choices={Object.keys(EMBLEMS).map((id) => [id, t.emblems[id] ?? id] as const)}
          empty={t.token.initials}
        />
      )}
      <AreaField
        label={t.details.publicText}
        {...(draft.actor?.kind === "npc" ? { hint: t.details.npcTextHint } : {})}
        value={draft.description}
        onChange={(description) => set({ description })}
      />
      <AreaField
        label={t.details.secret}
        hint={t.details.secretHint}
        value={draft.gmNotes}
        onChange={(gmNotes) => set({ gmNotes })}
      />
      <ToggleSet
        label={t.details.shows}
        choices={FACTS}
        chosen={shownFacts(draft, campaign)}
        onChange={(shows) => set({ shows })}
      />
      <CheckField
        label={t.token.hidden}
        checked={draft.hidden ?? false}
        onChange={(hidden) => set({ hidden })}
      />
    </EntityForm>
  );
}

const WEAPON_CATEGORIES = [
  ["simple", t.item.simple],
  ["martial", t.item.martial],
] as const;
const DELIVERIES = [
  ["melee", t.npc.melee],
  ["ranged", t.npc.ranged],
] as const;

export function ItemEditor({ id, saved }: EditorProps<Item>) {
  const { draft, set, changes } = useDraft<Item>(saved, { kind: "gear" });
  const { weapon, armor } = draft;
  const setWeapon = (change: Partial<NonNullable<Item["weapon"]>>) =>
    weapon && set({ weapon: { ...weapon, ...change } });
  const setArmor = (change: Partial<NonNullable<Item["armor"]>>) =>
    armor && set({ armor: { ...armor, ...change } });

  const setKind = (kind: Item["kind"] | undefined) =>
    set({
      kind,
      weapon:
        kind === "weapon"
          ? (weapon ?? {
              category: "simple",
              type: "melee",
              damage: "1d6",
              damageType: "slashing",
              properties: [],
              magicBonus: 0,
              extraDamage: [],
            })
          : undefined,
      armor:
        kind === "armor"
          ? (armor ?? { category: "light", ac: 11, stealthDisadvantage: false, magicBonus: 0 })
          : undefined,
    });

  return (
    <EntityForm
      kind="item"
      id={id}
      title={id ? t.item.title : t.item.newTitle}
      changes={changes}
    >
      <TextField
        label={t.name}
        value={draft.name}
        onChange={(name) => set({ name })}
        maxLength={120}
        required
      />
      <div className="fields">
        <SelectField
          label={t.item.kind}
          value={draft.kind}
          onChange={setKind}
          choices={choicesOf(t.item.kinds)}
          required
        />
        <NumberField
          label={t.item.weight}
          value={draft.weight}
          onChange={(weight) => set({ weight })}
          min={0}
          step="any"
        />
        <NumberField
          label={t.item.cost}
          value={draft.cost}
          onChange={(cost) => set({ cost })}
          min={0}
          step="any"
        />
      </div>
      <div className="fields">
        <SelectField
          label={t.item.rarity}
          value={draft.rarity}
          onChange={(rarity) => set({ rarity })}
          choices={choicesOf(t.rarities)}
          empty={t.item.noRarity}
          hint={t.item.rarityHint}
        />
        <ColorField
          label={t.item.nameColor}
          value={nameColorOf(draft as Item) ?? "#f3e6d3"}
          onChange={(nameColor) => set({ nameColor })}
        />
        <p className="item-sample">
          <ItemName item={{ ...(draft as Item), name: draft.name ?? t.name }} />
          {draft.nameColor ? (
            <Button kind="quiet" onClick={() => set({ nameColor: undefined })}>
              {t.item.rarityColor}
            </Button>
          ) : null}
        </p>
      </div>
      <ImageField label={t.token.image} assetId={draft.image} onChange={(image) => set({ image })} />
      <LightFields
        light={draft.light}
        onChange={(light) => set({ light })}
        hint={t.light.itemHint}
      />
      {weapon ? (
        <>
          <div className="fields">
            <SelectField
              label={t.item.category}
              value={weapon.category}
              onChange={(category) => category && setWeapon({ category })}
              choices={WEAPON_CATEGORIES}
            />
            <SelectField
              label={t.npc.delivery}
              value={weapon.type}
              onChange={(type) => type && setWeapon({ type })}
              choices={DELIVERIES}
            />
            <TextField
              label={t.item.damage}
              value={weapon.damage}
              onChange={(damage) => setWeapon({ damage: damage ?? "" })}
              placeholder="1d8"
              required
            />
            <SelectField
              label={t.npc.damageType}
              value={weapon.damageType}
              onChange={(damageType) => damageType && setWeapon({ damageType })}
              choices={choicesOf(t.damageTypes)}
            />
            <TextField
              label={t.item.versatile}
              value={weapon.versatileDamage}
              onChange={(damage) => {
                const { versatileDamage: _, ...rest } = weapon;
                set({ weapon: damage ? { ...rest, versatileDamage: damage } : rest });
              }}
            />
            <NumberField
              label={t.item.magicBonus}
              value={weapon.magicBonus}
              onChange={(magicBonus) => setWeapon({ magicBonus: magicBonus ?? 0 })}
              min={0}
              max={10}
            />
            <NumberField
              label={t.npc.normalRange}
              value={weapon.range?.normal}
              onChange={(normal) => {
                const { range, ...rest } = weapon;
                set({
                  weapon: normal
                    ? { ...rest, range: { normal, long: Math.max(normal, range?.long ?? normal) } }
                    : rest,
                });
              }}
              min={5}
              step={5}
            />
            {weapon.range ? (
              <NumberField
                label={t.npc.longRange}
                value={weapon.range.long}
                onChange={(long) =>
                  weapon.range &&
                  setWeapon({ range: { ...weapon.range, long: long ?? weapon.range.normal } })
                }
                min={5}
                step={5}
              />
            ) : null}
          </div>
          <ToggleSet
            label={t.item.properties}
            choices={choicesOf(t.properties)}
            chosen={weapon.properties}
            onChange={(properties) => setWeapon({ properties })}
          />
        </>
      ) : null}
      {armor ? (
        <div className="fields">
          <SelectField
            label={t.item.category}
            value={armor.category}
            onChange={(category) => category && setArmor({ category })}
            choices={choicesOf(t.item.armorCategory)}
          />
          <NumberField
            label={t.item.armorAc}
            value={armor.ac}
            onChange={(ac) => setArmor({ ac: ac ?? 0 })}
            min={0}
            max={30}
          />
          <NumberField
            label={t.item.magicBonus}
            value={armor.magicBonus}
            onChange={(magicBonus) => setArmor({ magicBonus: magicBonus ?? 0 })}
            min={0}
            max={10}
          />
        </div>
      ) : null}
      <CheckField
        label={t.item.attunement}
        checked={draft.attunement ?? false}
        onChange={(attunement) => set({ attunement })}
      />
      <AreaField
        label={t.details.publicText}
        value={draft.description}
        onChange={(description) => set({ description })}
      />
      <ToggleSet
        label={t.item.hides}
        choices={choicesOf(t.item.hidden)}
        chosen={draft.hides ?? []}
        onChange={(hides) => set({ hides })}
      />
      <p className="field-hint">{t.item.hidesHint}</p>
      <AreaField
        label={t.details.secret}
        hint={t.details.secretHint}
        value={draft.gmNotes}
        onChange={(gmNotes) => set({ gmNotes })}
      />
    </EntityForm>
  );
}
