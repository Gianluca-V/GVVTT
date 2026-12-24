import { useTable } from "../table/session";
import { CampaignEditor, ItemEditor, SceneEditor, TokenEditor } from "./SmallEditors";
import { LayerEditor, PinEditor, RegionEditor } from "./PlaceEditors";
import { CharacterEditor } from "./CharacterEditor";
import { FeatEditor, SpellEditor } from "./EntryEditor";
import { NpcEditor } from "./NpcEditor";
import { PlaylistEditor } from "../sound/PlaylistEditor";
import { ClockEditor } from "../story/Clocks";
import { JournalEditor } from "../story/JournalEditor";
import { RecordEditor } from "../story/RecordEditor";
import {
  ContainerEditor,
  DeckEditor,
  EncounterEditor,
  RandomTableEditor,
} from "../story/StoryEditors";

/** The form that is open, if any. */
export function Editor() {
  const { editing, entries } = useTable();
  if (!editing) return null;
  const { kind, id, template } = editing;
  const saved = id ? entries.get(`${kind}:${id}`) : undefined;
  // Somebody else can delete it meanwhile.
  if (id && !saved) return null;
  const key = `${kind}:${id ?? "new"}`;
  const props = { id, saved: (saved ?? template ?? {}) as never };
  switch (kind) {
    case "campaign":
      return <CampaignEditor key={key} {...props} />;
    case "character":
      return <CharacterEditor key={key} {...props} />;
    case "clock":
      return <ClockEditor key={key} {...props} />;
    case "container":
      return <ContainerEditor key={key} {...props} />;
    case "deck":
      return <DeckEditor key={key} {...props} />;
    case "encounter":
      return <EncounterEditor key={key} {...props} />;
    case "random-table":
      return <RandomTableEditor key={key} {...props} />;
    case "record":
      return <RecordEditor key={key} {...props} />;
    case "feat":
      return <FeatEditor key={key} {...props} />;
    case "spell":
      return <SpellEditor key={key} {...props} />;
    case "item":
      return <ItemEditor key={key} {...props} />;
    case "journal":
      return <JournalEditor key={key} {...props} />;
    case "layer":
      return <LayerEditor key={key} {...props} />;
    case "pin":
      return <PinEditor key={key} {...props} />;
    case "region":
      return <RegionEditor key={key} {...props} />;
    case "npc":
      return <NpcEditor key={key} {...props} />;
    case "playlist":
      return <PlaylistEditor key={key} {...props} />;
    case "scene":
      return <SceneEditor key={key} {...props} />;
    case "token":
      return <TokenEditor key={key} {...props} />;
  }
}
