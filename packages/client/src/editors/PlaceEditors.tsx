import type { DamageType, Wall } from "@gvvtt/rules";
import type { Deed, EntityOf } from "@gvvtt/server";
import { t } from "../i18n";
import { testName } from "../rolls/explain";
import { TESTS } from "../rolls/Requests";
import { byName, type Journal, listOf, type SeenToken } from "../table/model";
import { useTable } from "../table/session";
import {
  Adder,
  AreaField,
  Button,
  CheckField,
  type Choice,
  ColorField,
  choicesOf,
  ImageField,
  NumberField,
  RangeField,
  SelectField,
  TextField,
} from "../ui/controls";
import { useDraft } from "../ui/draft";
import { type EditorProps, EntityForm } from "./EntityForm";
import { Group, RemoveRow } from "./CharacterEditor";

type Layer = EntityOf<"layer">;
type Pin = EntityOf<"pin">;
type Region = EntityOf<"region">;

export function LayerEditor({ id, saved }: EditorProps<Layer>) {
  const { draft, set, changes } = useDraft<Layer>(saved, { opacity: 1, rotation: 0, order: 0 });
  return (
    <EntityForm kind="layer" id={id} title={t.layer.title} changes={changes} narrow>
      <TextField label={t.name} value={draft.name} onChange={(name) => set({ name })} maxLength={120} required />
      <ImageField
        label={t.layer.picture}
        assetId={draft.assetId}
        onChange={(assetId) => assetId && set({ assetId })}
        withVideos
      />
      <CheckField
        label={t.layer.above}
        checked={draft.above ?? false}
        onChange={(above) => set({ above })}
      />
      <CheckField
        label={t.layer.hidden}
        checked={draft.hidden ?? false}
        onChange={(hidden) => set({ hidden })}
      />
      <RangeField
        label={t.layer.opacity}
        value={draft.opacity ?? 1}
        onChange={(opacity) => set({ opacity })}
        min={0}
        max={1}
        step={0.05}
      />
      <div className="fields">
        <NumberField label={t.layer.width} value={draft.width} onChange={(width) => set({ width })} min={0.1} max={1000} step={0.1} required />
        <NumberField label={t.layer.height} value={draft.height} onChange={(height) => set({ height })} min={0.1} max={1000} step={0.1} required />
        <NumberField label={t.layer.x} value={draft.x} onChange={(x) => set({ x })} min={-1000} max={1000} step={0.1} required />
        <NumberField label={t.layer.y} value={draft.y} onChange={(y) => set({ y })} min={-1000} max={1000} step={0.1} required />
        <NumberField label={t.token.rotation} value={draft.rotation} onChange={(rotation) => set({ rotation })} min={0} max={360} />
        <NumberField label={t.layer.order} value={draft.order} onChange={(order) => set({ order })} min={-1000} max={1000} />
      </div>
    </EntityForm>
  );
}

export function PinEditor({ id, saved }: EditorProps<Pin>) {
  const { entries } = useTable();
  const { draft, set, changes } = useDraft<Pin>(saved, { icon: "note", color: "#f2c14e" });
  return (
    <EntityForm kind="pin" id={id} title={id ? t.pin.title : t.pin.newTitle} changes={changes} narrow>
      <TextField label={t.name} value={draft.name} onChange={(name) => set({ name })} maxLength={120} required />
      <SelectField
        label={t.pin.entry}
        hint={t.pin.entryHint}
        value={draft.journalId}
        empty={t.pin.noEntry}
        choices={journalChoices(listOf<Journal>(entries, "journal"))}
        onChange={(journalId) => set({ journalId })}
      />
      <div className="fields">
        <SelectField
          label={t.pin.icon}
          value={draft.icon}
          choices={choicesOf(t.pin.icons)}
          required
          onChange={(icon) => set({ icon })}
        />
        <ColorField label={t.token.color} value={draft.color ?? "#f2c14e"} onChange={(color) => set({ color })} />
      </div>
      <CheckField
        label={t.token.hidden}
        checked={draft.hidden ?? false}
        onChange={(hidden) => set({ hidden })}
      />
    </EntityForm>
  );
}

const journalChoices = (journals: readonly Journal[]): Choice[] =>
  journals.map(({ id, title }) => [id, title] as const).sort(([, a], [, b]) => a.localeCompare(b));

export function RegionEditor({ id, saved }: EditorProps<Region>) {
  const { scenes, entries, scene } = useTable();
  const { draft, set, changes } = useDraft<Region>(saved, {
    color: "#c9500f",
    on: "enter",
    who: "characters",
  });
  const areas = draft.areas ?? [{ x: 0, y: 0, columns: 1, rows: 1 }];
  const does = draft.does ?? [];
  const sceneId = draft.sceneId ?? scene?.id ?? "";
  const doors = scenes.find((one) => one.id === sceneId)?.walls?.filter(({ door }) => door) ?? [];
  const hidden = listOf<SeenToken>(entries, "token").filter((token) => token.sceneId === sceneId);
  const journals = listOf<Journal>(entries, "journal");
  const playlists = listOf<EntityOf<"playlist">>(entries, "playlist");
  const first: Partial<Record<Deed["type"], Deed>> = {
    message: { type: "message", text: "", to: "table" },
    ask: { type: "ask", test: { kind: "save", ability: "dex" }, dc: 13, label: "" },
    damage: { type: "damage", formula: "2d6", damageType: "piercing", label: "" },
    teleport: { type: "teleport", sceneId, x: 0, y: 0 },
    light: { type: "light", light: "dark" },
    pause: { type: "pause" },
    // These need something to choose from.
    ...(doors[0] ? { door: { type: "door", from: doors[0].from, to: doors[0].to, open: true } } : {}),
    ...(hidden[0] ? { reveal: { type: "reveal", tokenId: hidden[0].id } } : {}),
    ...(journals[0] ? { show: { type: "show", journalId: journals[0].id } } : {}),
    ...soundOf(playlists),
  };
  const change = (index: number, deed: Deed) => set({ does: does.with(index, deed) });
  return (
    <EntityForm kind="region" id={id} title={id ? t.region.title : t.region.newTitle} changes={changes}>
      <div className="fields">
        <TextField label={t.name} value={draft.name} onChange={(name) => set({ name })} maxLength={120} required />
        <ColorField label={t.token.color} value={draft.color ?? "#c9500f"} onChange={(color) => set({ color })} />
        <SelectField
          label={t.region.on}
          value={draft.on}
          choices={choicesOf(t.region.ons)}
          required
          onChange={(on) => set({ on })}
        />
        <SelectField
          label={t.region.who}
          value={draft.who}
          choices={choicesOf(t.region.whos)}
          required
          onChange={(who) => set({ who })}
        />
      </div>
      <CheckField label={t.region.difficult} checked={draft.difficult ?? false} onChange={(difficult) => set({ difficult })} />
      <CheckField label={t.region.shown} checked={draft.shown ?? false} onChange={(shown) => set({ shown })} />
      <CheckField label={t.region.stops} checked={draft.stops ?? false} onChange={(stops) => set({ stops })} />
      <CheckField label={t.region.once} checked={draft.once ?? false} onChange={(once) => set({ once })} />
      <CheckField label={t.region.off} checked={draft.off ?? false} onChange={(off) => set({ off })} />

      <Group title={t.region.does} hint={t.region.doesHint}>
        <ol className="deeds">
          {does.map((deed, index) => (
            // They have no id, and only change places when one is removed.
            <li key={index}>
              <header>
                <strong>{t.region.deeds[deed.type]}</strong>
                <RemoveRow
                  label={t.region.deeds[deed.type]}
                  onRemove={() => set({ does: does.toSpliced(index, 1) })}
                />
              </header>
              <DeedFields
                deed={deed}
                onChange={(next) => change(index, next)}
                doors={doors}
                tokens={hidden}
                journals={journals}
                playlists={playlists}
              />
            </li>
          ))}
        </ol>
        {does.length < 10 ? (
          <Adder
            label={t.region.addDeed}
            choices={(Object.keys(first) as Deed["type"][]).map((type) => [type, t.region.deeds[type]] as const)}
            onAdd={(type) => {
              const deed = first[type as Deed["type"]];
              if (deed) set({ does: [...does, deed] });
            }}
          />
        ) : null}
      </Group>

      <Group title={t.region.areas} hint={t.region.areasHint}>
        {areas.map((area, index) => (
          <div key={index} className="fields region-area">
            {(["x", "y", "columns", "rows"] as const).map((field) => (
              <NumberField
                key={field}
                label={t.region.sides[field]}
                value={area[field]}
                min={field === "x" || field === "y" ? 0 : 1}
                max={200}
                required
                onChange={(value = 1) => set({ areas: areas.with(index, { ...area, [field]: value }) })}
              />
            ))}
            {areas.length > 1 ? (
              <RemoveRow
                label={t.region.part(index + 1)}
                onRemove={() => set({ areas: areas.toSpliced(index, 1) })}
              />
            ) : null}
          </div>
        ))}
        <Button onClick={() => set({ areas: [...areas, { ...(areas.at(-1) ?? { x: 0, y: 0, columns: 1, rows: 1 }) }] })}>
          {t.region.addArea}
        </Button>
      </Group>
    </EntityForm>
  );
}

function soundOf(playlists: readonly EntityOf<"playlist">[]): { sound?: Deed } {
  const list = playlists.find(({ tracks }) => tracks.length > 0);
  const [track] = list?.tracks ?? [];
  return list && track ? { sound: { type: "sound", playlistId: list.id, trackId: track.id } } : {};
}

const doorKey = ({ from, to }: Pick<Wall, "from" | "to">) => `${from.x},${from.y} → ${to.x},${to.y}`;

function DeedFields({
  deed,
  onChange,
  doors,
  tokens,
  journals,
  playlists,
}: {
  deed: Deed;
  onChange(deed: Deed): void;
  doors: readonly Wall[];
  tokens: readonly SeenToken[];
  journals: readonly Journal[];
  playlists: readonly EntityOf<"playlist">[];
}) {
  const { scenes } = useTable();
  switch (deed.type) {
    case "message":
      return (
        <>
          <AreaField label={t.region.text} value={deed.text} rows={3} onChange={(text = "") => onChange({ ...deed, text })} />
          <SelectField
            label={t.region.to}
            value={deed.to}
            choices={choicesOf(t.region.tos)}
            required
            onChange={(to) => to && onChange({ ...deed, to })}
          />
        </>
      );
    case "teleport":
      return (
        <div className="fields">
          <SelectField
            label={t.scene.title}
            value={deed.sceneId}
            choices={scenes.map(({ id, name }) => [id, name] as const)}
            required
            onChange={(sceneId) => sceneId && onChange({ ...deed, sceneId })}
          />
          {(["x", "y"] as const).map((side) => (
            <NumberField
              key={side}
              label={t.region.sides[side]}
              value={deed[side]}
              min={0}
              max={199}
              required
              onChange={(value = 0) => onChange({ ...deed, [side]: value })}
            />
          ))}
        </div>
      );
    case "light":
      return (
        <SelectField
          label={t.scene.light}
          value={deed.light}
          choices={choicesOf(t.scene.lights)}
          required
          onChange={(light) => light && onChange({ ...deed, light })}
        />
      );
    case "ask": {
      const { test } = deed;
      const chosen = TESTS.find(([, one]) => testName(one) === testName(test))?.[0];
      return (
        <div className="fields">
          <SelectField
            label={t.requests.test}
            value={chosen}
            choices={TESTS.map(([id, one]) => [id, testName(one)] as const)}
            required
            onChange={(id) => {
              const next = TESTS.find(([one]) => one === id)?.[1];
              if (next) onChange({ ...deed, test: next });
            }}
          />
          <NumberField
            label={t.requests.dcLabel}
            value={deed.dc}
            min={1}
            max={40}
            onChange={(dc) => {
              const { dc: _, ...rest } = deed;
              onChange(dc === undefined ? rest : { ...rest, dc });
            }}
          />
          <TextField label={t.requests.why} value={deed.label} maxLength={120} onChange={(label = "") => onChange({ ...deed, label })} />
        </div>
      );
    }
    case "damage":
      return (
        <div className="fields">
          <TextField label={t.item.damage} value={deed.formula} required onChange={(formula = "") => onChange({ ...deed, formula })} />
          <SelectField
            label={t.region.damageType}
            value={deed.damageType}
            choices={choicesOf<DamageType>(t.damageTypes)}
            required
            onChange={(damageType) => damageType && onChange({ ...deed, damageType })}
          />
          <TextField label={t.region.source} value={deed.label} maxLength={120} onChange={(label = "") => onChange({ ...deed, label })} />
        </div>
      );
    case "door":
      return (
        <div className="fields">
          <SelectField
            label={t.region.door}
            value={doorKey(deed)}
            choices={doors.map((door) => [doorKey(door), doorKey(door)] as const)}
            required
            onChange={(key) => {
              const door = doors.find((one) => doorKey(one) === key);
              if (door) onChange({ ...deed, from: door.from, to: door.to });
            }}
          />
          <CheckField label={t.region.opens} checked={deed.open} onChange={(open) => onChange({ ...deed, open })} />
        </div>
      );
    case "reveal":
      return (
        <SelectField
          label={t.token.title}
          value={deed.tokenId}
          choices={tokens.map(({ id, name }) => [id, name] as const)}
          required
          onChange={(tokenId) => tokenId && onChange({ ...deed, tokenId })}
        />
      );
    case "show":
      return (
        <SelectField
          label={t.pin.entry}
          value={deed.journalId}
          choices={journalChoices(journals)}
          required
          onChange={(journalId) => journalId && onChange({ ...deed, journalId })}
        />
      );
    case "sound":
      return (
        <SelectField
          label={t.region.sound}
          value={`${deed.playlistId}/${deed.trackId}`}
          choices={[...playlists].sort(byName).flatMap(({ id, name, tracks }) =>
            tracks.map((track) => [`${id}/${track.id}`, `${name}: ${track.name}`] as const),
          )}
          required
          onChange={(key) => {
            const [playlistId, trackId] = key?.split("/") ?? [];
            if (playlistId && trackId) onChange({ ...deed, playlistId, trackId });
          }}
        />
      );
    case "pause":
      return null;
  }
}
