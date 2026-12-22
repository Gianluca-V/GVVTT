import { t } from "../i18n";
import { type Entries, type HistoryItem, listOf, newestFirst } from "../table/model";

/** Labels are saved in English, for the AI agent as much as for people. */
export function describeChange(item: HistoryItem, entries: Entries): string {
  const { label, undoes } = item;
  if (undoes !== null) {
    const undone = entries.get(`history:${undoes}`) as HistoryItem | undefined;
    return t.history.undo(undone ? describeChange(undone, entries) : `#${undoes}`);
  }
  const fixed = t.history[label as "next turn"];
  if (typeof fixed === "string") return fixed;

  const [verb = "", ...words] = label.split(" ");
  const rest = words.join(" ");
  const kind = t.kinds[words[0] ?? ""] ?? "";
  const id = words.slice(1).join(" ");
  const named = nameOf(entries, words[0] ?? "", id);
  switch (verb) {
    case "create":
      return words[1] === "entities" ? t.history.createMany(words[0] ?? "") : t.history.create(kind, id);
    case "update":
      return words[0] === "campaign"
        ? t.history.update(kind, "").trim()
        : t.history.update(kind, named);
    case "delete":
      return t.history.delete(kind, named);
    case "restore":
      return t.history.restore(kind, named);
    case "remove":
      return t.history.remove(id);
    case "invite":
      return t.history.invite(rest);
    case "move":
      return t.history.move(rest);
    case "light":
      return t.history.light(rest);
    case "put":
      return t.history.putOut(rest.replace(/^out /, ""));
    case "cast":
      return t.history.cast(rest);
    case "adjust": {
      const actor = rest.replace(/^hit points of /, "");
      const known = ["character", "npc"].find((candidate) => entries.has(`${candidate}:${actor}`));
      return t.history.adjust(known ? nameOf(entries, known, actor) : actor);
    }
    default:
      return label;
  }
}

function nameOf(entries: Entries, kind: string, id: string): string {
  const found = (entries.get(`${kind}:${id}`) ?? entries.get(`trash:${kind}:${id}`)) as
    | { name?: string; title?: string }
    | undefined;
  return found?.name ?? found?.title ?? id;
}

export function latestUndoable(entries: Entries): HistoryItem | undefined {
  return listOf<HistoryItem>(entries, "history")
    .sort(newestFirst)
    .find(({ undone, undoes }) => !undone && undoes === null);
}
