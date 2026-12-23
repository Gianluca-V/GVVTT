import { isFloor, isParticles, matchesSearch } from "@gvvtt/rules";
import type { Prefab, PrefabGroup, Prop, PropCategory, PropGroup } from "@gvvtt/rules/workshop";
import { ArrowLeft, Castle, RotateCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useWorkshop } from "../catalog/Details";
import { t } from "../i18n";
import { Section } from "../sheet/parts";
import { useTable } from "../table/session";
import { Button, CheckField, TextField } from "../ui/controls";
import { EMBLEMS, Emblem, ITEM_ICONS } from "../ui/emblems";
import { ItemName } from "../ui/ItemName";
import { type Placeable, draggable } from "./carry";
import { Film, Picture } from "./Picture";
import { fits, prefabCommand, propCommand } from "./place";
import { shotOfPlace, shotOfProp } from "./shots";

type Workshop = NonNullable<ReturnType<typeof useWorkshop>>;

const GROUPS = Object.entries(t.props.groups) as [PropGroup, string][];
const PREFAB_GROUPS = Object.entries(t.props.prefabGroups) as [PrefabGroup, string][];
/** The category of whole places, among the ids of the others. */
const PLACES = "prefabs";
const RESULTS_SHOWN = 60;

/** Furniture, lights, traps and whole places, which go to the map with one touch. */
export function Props() {
  const { scene } = useTable();
  const [open, setOpen] = useState(false);
  const workshop = useWorkshop(open);
  return (
    <Section title={t.props.title} closed>
      {!open ? (
        <Button onClick={() => setOpen(true)}>{t.props.open}</Button>
      ) : !workshop ? (
        <p role="status">{t.catalog.loading}</p>
      ) : (
        <>
          {scene ? null : <p className="field-hint">{t.props.noScene}</p>}
          <Shelves workshop={workshop} />
        </>
      )}
    </Section>
  );
}

function Shelves({ workshop }: { workshop: Workshop }) {
  const [search, setSearch] = useState<string>();
  const [chosen, setChosen] = useState<string>();
  const top = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState<string>();
  const choose = (id: string | undefined) => {
    // Going back returns to the category that was open.
    setFocused(id ? undefined : chosen);
    setChosen(id);
  };
  useEffect(() => {
    if (chosen) top.current?.scrollIntoView({ block: "nearest" });
  }, [chosen]);
  const category = workshop.SHELVES.find(({ id }) => id === chosen);
  const wanted = search?.trim();

  return (
    <div ref={top} className="shelves">
      <TextField
        label={t.props.search}
        value={search}
        onChange={setSearch}
        placeholder={t.search}
      />
      {wanted ? (
        <Results workshop={workshop} wanted={wanted} />
      ) : chosen ? (
        <>
          <Button onClick={() => choose(undefined)} autoFocus>
            <ArrowLeft aria-hidden />
            {t.props.back}
          </Button>
          {category ? (
            <>
              <h4 className="shelf-title">{category.name}</h4>
              <p className="field-hint">
                {category.id === "floors" ? t.props.floorHint : t.props.hint}
              </p>
              <Models props={category.props} />
            </>
          ) : (
            <Places workshop={workshop} />
          )}
        </>
      ) : (
        <Categories workshop={workshop} focused={focused} onChoose={choose} />
      )}
    </div>
  );
}

function Categories({
  workshop: { PREFABS, SHELVES },
  focused,
  onChoose,
}: {
  workshop: Workshop;
  focused: string | undefined;
  onChoose(id: string): void;
}) {
  const tile = ({ id, name, emblem, color, props, group }: PropCategory) => (
    <button
      key={id}
      type="button"
      className="prop"
      autoFocus={focused === id}
      onClick={() => onChoose(id)}
    >
      <Emblem icon={EMBLEMS[emblem] ?? ITEM_ICONS.gear} color={color} />
      <span>
        {name}{" "}
        <small>{(group === "effects" ? t.props.effectCount : t.props.count)(props.length)}</small>
      </span>
    </button>
  );
  return (
    <>
      <button
        type="button"
        className="prop prop-places"
        autoFocus={focused === PLACES}
        onClick={() => onChoose(PLACES)}
      >
        <Emblem icon={Castle} color="#d9a441" />
        <span>
          {t.props.prefabs} <small>{t.props.prefabCount(PREFABS.length)}</small>
        </span>
      </button>
      {GROUPS.map(([group, label]) => (
        <fieldset key={group} className="props">
          <legend>{label}</legend>
          {SHELVES.filter((each) => each.group === group).map(tile)}
        </fieldset>
      ))}
    </>
  );
}

function Results({ workshop, wanted }: { workshop: Workshop; wanted: string }) {
  const props = workshop.SHELVES.flatMap((category) =>
    category.props.filter(({ name, description }) =>
      matchesSearch(`${name} ${category.name} ${description}`, wanted),
    ),
  );
  const places = workshop.PREFABS.filter(({ name, description }) =>
    matchesSearch(`${name} ${description} ${t.props.prefabs}`, wanted),
  );
  return (
    <>
      <p className="field-hint" role="status">
        {t.found(props.length + places.length, RESULTS_SHOWN + places.length)}
      </p>
      {places.length ? <Places workshop={{ ...workshop, PREFABS: places }} /> : null}
      <Models props={props.slice(0, RESULTS_SHOWN)} />
    </>
  );
}

function Models({ props }: { props: readonly Prop[] }) {
  const { scene, tokens, center, run, select, floor, drawFloor, setPanelOpen } = useTable();
  const place = async (prop: Prop) => {
    if (!scene) return;
    if (isFloor(prop.id)) {
      drawFloor(floor?.id === prop.id ? undefined : prop);
      // On a small screen the panel leaves no room for the map.
      if (matchMedia("(max-width: 48rem)").matches) setPanelOpen(false);
      return;
    }
    const command = propCommand(scene, tokens, prop, center.current);
    const created = await run<{ id: string }>(command);
    if (created) select(created.id);
  };
  return (
    <ul className="models">
      {props.map((prop) => (
        <li key={prop.id}>
          <button
            type="button"
            className="model"
            title={prop.description}
            disabled={!scene}
            {...(isFloor(prop.id) ? { "aria-pressed": floor?.id === prop.id } : {})}
            onClick={() => place(prop)}
            {...draggable({ kind: "prop", prop })}
          >
            {isParticles(prop.id) ? (
              <Film
                id={prop.id}
                icon={EMBLEMS[prop.emblem] ?? ITEM_ICONS.gear}
                color={prop.color}
              />
            ) : (
              <Picture
                shot={shotOfProp(prop)}
                icon={EMBLEMS[prop.emblem] ?? ITEM_ICONS.gear}
                color={prop.color}
              />
            )}
            {prop.name}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Places({ workshop: { PREFABS, prefabArea, prefabAt } }: { workshop: Workshop }) {
  const { scene, center, run, warn } = useTable();
  const [turns, setTurns] = useState(0);
  const [floors, setFloors] = useState(true);
  const placeableOf = (prefab: Prefab): Placeable => ({
    name: prefab.name,
    ...prefabArea(prefab, { turns }),
    build: (sceneId, corner) => prefabAt(prefab, sceneId, corner, { turns, floors }),
  });
  const place = (placeable: Placeable) => {
    if (!scene) return;
    const { name, columns, rows } = placeable;
    if (!fits(scene, placeable)) return warn(t.props.tooBig(name, columns, rows));
    void run(prefabCommand(scene, placeable, center.current));
  };
  return (
    <>
      <h4 className="shelf-title">{t.props.prefabs}</h4>
      <p className="field-hint">{t.props.prefabHint}</p>
      <div className="place-options">
        <CheckField label={t.props.floors} checked={floors} onChange={setFloors} />
        <Button onClick={() => setTurns((turns + 1) % 4)}>
          <RotateCw aria-hidden />
          {t.props.turn}
        </Button>
      </div>
      {floors ? null : <p className="field-hint">{t.props.floorsHint}</p>}
      {PREFAB_GROUPS.map(([group, label]) => {
        const places = PREFABS.filter((each) => each.group === group);
        if (!places.length) return null;
        return (
          <section key={group}>
            <h5 className="shelf-title">{label}</h5>
            <ul className="models models-places">
              {places.map((prefab) => {
                const placeable = placeableOf(prefab);
                return (
                  <li key={prefab.id}>
                    <button
                      type="button"
                      className="model"
                      title={prefab.description}
                      disabled={!scene}
                      onClick={() => place(placeable)}
                      {...draggable({ kind: "prefab", prefab: placeable })}
                    >
                      <Picture
                        shot={shotOfPlace(placeable, `${prefab.id} ${turns} ${floors}`)}
                        icon={Castle}
                        color="#d9a441"
                      />
                      {prefab.name}
                      <small>{t.props.squares(placeable.columns, placeable.rows)}</small>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </>
  );
}

/** Items of our own. Each one becomes part of the campaign, free to change. */
export function OriginalItems() {
  const { entries, edit } = useTable();
  const [open, setOpen] = useState(false);
  const workshop = useWorkshop(open);
  if (!open) return <Button onClick={() => setOpen(true)}>{t.props.items}</Button>;
  return (
    <ul className="rows">
      {workshop?.ORIGINAL_ITEMS.filter(({ id }) => !entries.has(`item:${id}`)).map((item) => (
        <li key={item.id}>
          <button
            type="button"
            className="row-name"
            onClick={() => edit({ kind: "item", template: item })}
          >
            <ItemName item={item} /> <small>{item.rarity && t.rarities[item.rarity]}</small>
          </button>
        </li>
      ))}
    </ul>
  );
}
