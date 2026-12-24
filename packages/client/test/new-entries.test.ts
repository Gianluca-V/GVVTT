import { FeatSchema, ItemSchema, NpcSchema, SpellSchema } from "@gvvtt/rules";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { FeatEditor, SpellEditor } from "../src/editors/EntryEditor";
import { NpcEditor } from "../src/editors/NpcEditor";
import { LayerEditor, PinEditor, RegionEditor } from "../src/editors/PlaceEditors";
import { ItemEditor } from "../src/editors/SmallEditors";
import { PlaylistEditor } from "../src/sound/PlaylistEditor";
import { ClockEditor } from "../src/story/Clocks";
import { RecordEditor } from "../src/story/RecordEditor";
import {
  ContainerEditor,
  DeckEditor,
  EncounterEditor,
  RandomTableEditor,
} from "../src/story/StoryEditors";
import type { Changes } from "../src/ui/draft";
import { EDITABLE_SCHEMAS } from "../../server/src/entities";

const form = vi.hoisted(() => ({ changes: (): Changes | undefined => undefined }));
vi.mock("../src/editors/EntityForm", () => ({
  EntityForm: ({ changes }: typeof form) => {
    form.changes = changes;
    return null;
  },
}));
vi.mock("../src/table/session", () => ({
  useTable: () => ({
    content: { classes: new Map(), items: new Map() },
    entries: new Map(),
    tokens: [],
    scenes: [],
    isGm: true,
  }),
}));

it.each([
  ["spell", SpellEditor, SpellSchema],
  ["feat", FeatEditor, FeatSchema],
  ["item", ItemEditor, ItemSchema],
  ["npc", NpcEditor, NpcSchema],
  ["playlist", PlaylistEditor, EDITABLE_SCHEMAS.playlist],
  ["random-table", RandomTableEditor, EDITABLE_SCHEMAS["random-table"]],
  ["deck", DeckEditor, EDITABLE_SCHEMAS.deck],
  ["clock", ClockEditor, EDITABLE_SCHEMAS.clock],
  ["container", ContainerEditor, EDITABLE_SCHEMAS.container],
  ["encounter", EncounterEditor, EDITABLE_SCHEMAS.encounter],
  ["record", RecordEditor, EDITABLE_SCHEMAS.record],
  ["region", RegionEditor, EDITABLE_SCHEMAS.region, { areas: [{ x: 1, y: 2, columns: 3, rows: 1 }] }],
  ["pin", PinEditor, EDITABLE_SCHEMAS.pin, { x: 1.5, y: 2 }],
  ["layer", LayerEditor, EDITABLE_SCHEMAS.layer, { assetId: `${"0".repeat(64)}.png`, x: 0, y: 0, width: 2, height: 2 }],
] as const)("creates a %s with only a name and what the form already shows", (...[, Editor, schema, place]) => {
  // What lies on the map comes with its place, which is where somebody pressed.
  const saved = place ? { sceneId: "cave", ...place } : {};
  renderToStaticMarkup(createElement(Editor as typeof FeatEditor, { id: undefined, saved }));
  const changes = form.changes();
  const data = { id: "new", name: "Nuevo", ...saved, ...changes?.patch };
  expect(schema.safeParse(data).error?.issues ?? []).toEqual([]);
  // Nobody wrote anything yet, so closing the form has nothing to warn about.
  expect(changes?.untouched ?? true).toBe(true);
});
