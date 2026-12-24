import { t } from "../i18n";
import { type Entries, type HistoryItem, listOf, newestFirst } from "../table/model";

/** Labels are saved in English, for the AI agent as much as for people. */
/** `touched` gives the names of what is no longer at the table. */
export function describeChange(
  item: HistoryItem,
  entries: Entries,
  touched: readonly { kind: string; id: string; name: string }[] = [],
): string {
  const nameOf = (kind: string, id: string) =>
    knownName(entries, kind, id) ?? touched.find((one) => one.kind === kind && one.id === id)?.name ?? id;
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
  const actorName = (actorId: string) => {
    const kinds = ["character", "npc"];
    const found = kinds.find((one) => nameOf(one, actorId) !== actorId);
    return found ? nameOf(found, actorId) : actorId;
  };
  const named = nameOf(words[0] ?? "", id);
  // Several things at once say how many instead of which.
  if (/^\d+ (entities|tokens)$/.test(rest) && verb !== "create") {
    const [count = ""] = words;
    if (verb === "move") return t.history.moveMany(count);
    if (verb === "copy") return t.history.copyMany(count);
    if (verb === "update") return t.history.updateMany(count);
    if (verb === "delete") return t.history.deleteMany(count);
  }
  switch (verb) {
    case "short":
    case "long":
      return t.history.rest[verb](rest.replace(/^rest of /, "").split(", ").map(actorName).join(", "));
    case "copy":
      return t.history.copy(kind, named);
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
    case "give": {
      if (rest.endsWith(" experience")) return t.history.experience(words[0] ?? "");
      const [, what = "", whom = ""] = /^(.*) to (.*)$/.exec(rest) ?? [];
      return t.history.give(what, whom.split(", ").map(actorName).join(", "));
    }
    case "remove":
      if (rest.startsWith("effect of ")) return t.history.takeEffect(actorName(rest.slice(10)));
      return t.history.remove(id);
    case "import":
      return t.history.import(rest);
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
    case "use":
      return t.history.use(rest);
    case "shuffle":
      return t.history.shuffle(named);
    case "draw":
      if (!rest) return t.history.sketch;
      return t.history.draw(named);
    case "play":
      return t.history.playCard(named);
    case "exchange":
      return t.history.exchange(actorName(words[1] ?? ""), nameOf("container", words[0] ?? ""));
    case "share":
      return t.history.share(nameOf("container", words.at(-1) ?? ""));
    case "advance":
      return Number(words[1]) < 0 ? t.history.timeBack : t.history.time;
    case "take":
      return t.history.takeForm(actorName(words.at(-1) ?? ""), rest.replace(/^form of (.*) \S+$/, "$1"));
    case "leave":
      return t.history.leaveForm(actorName(words.at(-1) ?? ""));
    case "summon":
      return t.history.summon(words[0] ?? "", words.slice(1).join(" "));
    case "dismiss":
      return t.history.dismiss(rest.split(", ").map(actorName).join(", "));
    case "shoot":
      return t.history.shoot(actorName(rest));
    case "heroic":
      return t.history.inspiration(actorName(words.at(-1) ?? ""));
    case "gather":
      return t.history.gather(actorName(words.at(-1) ?? ""));
    case "erase":
      return /^\d+ drawings$/.test(rest) ? t.history.eraseDrawings(words[0] ?? "") : label;
    case "region":
      return t.history.region(rest.replace(/^under /, ""));
    case "adjust": {
      const actor = rest.replace(/^hit points of /, "");
      if (/^\d+ creatures$/.test(actor)) return t.history.adjustMany(actor.split(" ")[0] ?? "");
      return t.history.adjust(actorName(actor));
    }
    case "change":
      if (rest.startsWith("concentration of ")) return t.history.concentration(actorName(rest.slice(17)));
      return t.history.conditions(actorName(rest.replace(/^conditions of /, "")));
    case "follow": {
      const [, leader = "", who = ""] = /^(.*): (.*)$/.exec(rest) ?? [];
      return t.history.follow(who, leader);
    }
    case "stop":
      return t.history.unfollow(rest.replace(/^following: /, ""));
    case "attach":
      return t.history.attach(words[0] ?? "", rest.replace(/^\d+ things to /, ""));
    case "detach":
      return rest.startsWith("from ") ? t.history.detachAll(rest.slice(5)) : t.history.detach(rest);
    case "roll":
      return t.history.rollHitPoints(words.at(-2) ?? "");
    case "legendary": {
      const [, what, npcId = "", action] = /^(action|resistance) of ([^:]+)(?:: (.*))?$/.exec(rest) ?? [];
      return what === "resistance"
        ? t.history.resistance(actorName(npcId))
        : t.history.legendary(actorName(npcId), action);
    }
    default:
      return label;
  }
}

function knownName(entries: Entries, kind: string, id: string): string | undefined {
  const found = (entries.get(`${kind}:${id}`) ?? entries.get(`trash:${kind}:${id}`)) as
    | { name?: string; title?: string }
    | undefined;
  return found?.name ?? found?.title;
}

/** What Ctrl+Z took back, until somebody changes something else. */
export function latestRedoable(entries: Entries): HistoryItem | undefined {
  const [latest] = listOf<HistoryItem>(entries, "history").sort(newestFirst);
  return latest && latest.undoes !== null && !latest.undone ? latest : undefined;
}

export function latestUndoable(entries: Entries): HistoryItem | undefined {
  return listOf<HistoryItem>(entries, "history")
    .sort(newestFirst)
    .find(({ undone, undoes }) => !undone && undoes === null);
}
