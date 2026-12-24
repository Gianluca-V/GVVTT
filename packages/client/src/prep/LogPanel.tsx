import type { LogCategory, LogEntry, LoggedEntity, LogPage } from "@gvvtt/server";
import { RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { locale, t } from "../i18n";
import { RollEntry } from "../rolls/RollEntry";
import { byName, type Entries, listOf, type SeenPlayer, type SeenRoll } from "../table/model";
import { useTable } from "../table/session";
import { Button, choicesOf, IconButton, SelectField, TextField, ToggleSet } from "../ui/controls";
import { describeChange } from "./history";

const TIME = new Intl.DateTimeFormat(locale, {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
const PAGE = 40;

/** Everything that happened, for the GM: who, what, and what it was before. */
export function LogPanel() {
  const { entries, run } = useTable();
  const [who, setWho] = useState<string>();
  const [categories, setCategories] = useState<LogCategory[]>([]);
  const [text, setText] = useState<string>();
  const [log, setLog] = useState<LogPage>();
  const [loading, setLoading] = useState(false);
  const latest = useRef(0);

  const ask = useCallback(
    (limit: number, cursor?: string) =>
      run<LogPage>({
        type: "log.query",
        limit,
        ...(categories.length ? { categories } : {}),
        ...(who === "gm" || who === "players" ? { by: who } : who ? { playerId: who } : {}),
        ...(text?.trim() ? { text } : {}),
        ...(cursor ? { cursor } : {}),
      }),
    [run, categories, who, text],
  );

  // Anything that happens changes the entries, so the log also follows what others do.
  useEffect(() => {
    const request = ++latest.current;
    const timer = setTimeout(async () => {
      const page = await ask(PAGE);
      if (page && request === latest.current) setLog(page);
    }, 250);
    return () => clearTimeout(timer);
  }, [ask, entries]);

  const more = async () => {
    if (!log?.next) return;
    const request = latest.current;
    setLoading(true);
    const page = await ask(PAGE, log.next);
    setLoading(false);
    if (!page || request !== latest.current) return;
    const { next } = page;
    setLog({ entries: [...log.entries, ...page.entries], ...(next ? { next } : {}) });
  };

  const players = listOf<SeenPlayer>(entries, "player").sort(byName);
  return (
    <div className="log">
      <SelectField
        label={t.log.who}
        value={who}
        onChange={setWho}
        empty={t.log.everyone}
        choices={[
          ["gm", t.log.gm],
          ["players", t.log.players],
          ...players.map(({ id, name }) => [id, name] as const),
        ]}
      />
      <TextField label={t.log.search} value={text} onChange={setText} maxLength={200} />
      <ToggleSet
        label={t.log.about}
        choices={choicesOf(t.log.categories)}
        chosen={categories}
        onChange={setCategories}
      />
      {log?.entries.length === 0 ? <p className="empty">{t.log.empty}</p> : null}
      <ol className="log-list">
        {log?.entries.map((entry) => (
          <LogRow key={entry.key} entry={entry} entries={entries} />
        ))}
      </ol>
      {log?.next ? (
        <Button disabled={loading} onClick={more}>
          {t.log.more}
        </Button>
      ) : null}
    </div>
  );
}

function LogRow({ entry, entries }: { entry: LogEntry; entries: Entries }) {
  const { run } = useTable();
  const { id, at, author, category, undone, undoes, source } = entry;
  const head = (
    <small className="log-head">
      <time dateTime={at}>{TIME.format(new Date(at))}</time> · {author} ·{" "}
      {t.log.categories[category]}
    </small>
  );
  if (source === "roll") {
    return (
      <li>
        {head}
        <ul>
          <RollEntry roll={entry.roll as SeenRoll} />
        </ul>
      </li>
    );
  }
  const text = describeChange({ ...entry, undoes: undoes ?? null }, entries, entry.entities);
  const changed = entry.entities.filter(({ fields }) => fields.length);
  const canUndo = !undone && undoes === undefined && entry.entities.some(isRealChange);
  return (
    <li className={undone ? "history-void" : ""}>
      {head}
      <div className="log-main">
        <span className="history-text">{text}</span>
        {undone ? <b className="stamp">{t.prepare.undone}</b> : null}
        {canUndo ? (
          <IconButton
            label={`${t.prepare.undoThis}: ${text}`}
            onClick={() => run({ type: "history.undo", changeId: id })}
          >
            <RotateCcw aria-hidden />
          </IconButton>
        ) : null}
      </div>
      {changed.length ? (
        <details className="log-changes">
          <summary>{t.log.changes}</summary>
          {changed.map(({ kind, id: entityId, name, fields }) => (
            <dl key={`${kind}:${entityId}`} className="known">
              <div>
                <dt>{name}</dt>
                <dd>
                  <ul>
                    {fields.map(({ field, before, after }) => (
                      <li key={field}>
                        {t.log.fields[field] ?? field}
                        {before === undefined && after === undefined
                          ? null
                          : `: ${readable(before)} → ${readable(after)}`}
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            </dl>
          ))}
        </details>
      ) : null}
    </li>
  );
}

/** A note, such as casting a cantrip, changed nothing that can come back. */
const isRealChange = ({ action, fields }: LoggedEntity) => action !== "update" || fields.length > 0;

function readable(value: string | number | boolean | undefined): string {
  if (value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? t.yes : t.log.no;
  // Lists of conditions are saved with their ids.
  return String(value)
    .split(", ")
    .map((word) => (t.conditions as Record<string, string>)[word] ?? word)
    .join(", ");
}
