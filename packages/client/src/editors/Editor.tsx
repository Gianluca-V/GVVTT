import { useTable } from "../table/session";
import { CampaignEditor, ItemEditor, JournalEditor, SceneEditor, TokenEditor } from "./SmallEditors";
import { CharacterEditor } from "./CharacterEditor";
import { FeatEditor, SpellEditor } from "./EntryEditor";
import { NpcEditor } from "./NpcEditor";
import { PlaylistEditor } from "../sound/PlaylistEditor";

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
    case "feat":
      return <FeatEditor key={key} {...props} />;
    case "spell":
      return <SpellEditor key={key} {...props} />;
    case "item":
      return <ItemEditor key={key} {...props} />;
    case "journal":
      return <JournalEditor key={key} {...props} />;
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
