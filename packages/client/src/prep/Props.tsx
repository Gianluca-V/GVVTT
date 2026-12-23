import type { Prop, PropGroup } from "@gvvtt/rules/workshop";
import { useState } from "react";
import { useWorkshop } from "../catalog/Details";
import { t } from "../i18n";
import { Section } from "../sheet/parts";
import { useTable } from "../table/session";
import { Button } from "../ui/controls";
import { EMBLEMS, Emblem, ITEM_ICONS } from "../ui/emblems";
import { ItemName } from "../ui/ItemName";
import { draggable } from "./carry";
import { propCommand } from "./place";

const GROUPS = Object.entries(t.props.groups) as [PropGroup, string][];

/** Furniture, lights, traps and the like, which go to the map with one touch. */
export function Props() {
  const { scene, tokens, center, run, select } = useTable();
  const [open, setOpen] = useState(false);
  const workshop = useWorkshop(open);
  const place = async (prop: Prop) => {
    if (!scene) return;
    const command = propCommand(scene, tokens, prop, center.current);
    const created = await run<{ id: string }>(command);
    if (created) select(created.id);
  };
  return (
    <Section title={t.props.title} closed>
      {!open ? (
        <Button onClick={() => setOpen(true)}>{t.props.open}</Button>
      ) : !workshop ? (
        <p role="status">{t.catalog.loading}</p>
      ) : (
        <>
          <p className="field-hint">{scene ? t.props.hint : t.props.noScene}</p>
          {GROUPS.map(([group, label]) => (
            <fieldset key={group} className="props" disabled={!scene}>
              <legend>{label}</legend>
              {workshop.PROP_CATEGORIES.filter((each) => each.group === group).flatMap(({ props }) => props).map((prop) => (
                <button key={prop.id} type="button" className="prop" onClick={() => place(prop)} {...draggable({ kind: "prop", prop })}>
                  <Emblem icon={EMBLEMS[prop.emblem] ?? ITEM_ICONS.gear} color={prop.color} />
                  {prop.name}
                </button>
              ))}
            </fieldset>
          ))}
        </>
      )}
    </Section>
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
