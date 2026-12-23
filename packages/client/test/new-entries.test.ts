import { FeatSchema, ItemSchema, NpcSchema, SpellSchema } from "@gvvtt/rules";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { FeatEditor, SpellEditor } from "../src/editors/EntryEditor";
import { NpcEditor } from "../src/editors/NpcEditor";
import { ItemEditor } from "../src/editors/SmallEditors";
import { PlaylistEditor } from "../src/sound/PlaylistEditor";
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
  ["container", ContainerEditor, EDITABLE_SCHEMAS.container],
  ["encounter", EncounterEditor, EDITABLE_SCHEMAS.encounter],
] as const)("creates a %s with only a name and what the form already shows", (_, Editor, schema) => {
  renderToStaticMarkup(createElement(Editor as typeof FeatEditor, { id: undefined, saved: {} }));
  const changes = form.changes();
  const data = { id: "new", name: "Nuevo", ...changes?.patch };
  expect(schema.safeParse(data).error?.issues ?? []).toEqual([]);
  // Nobody wrote anything yet, so closing the form has nothing to warn about.
  expect(changes?.untouched ?? true).toBe(true);
});
