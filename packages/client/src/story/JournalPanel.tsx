import { hasSecrets, matchesSearch, publicText, toggleSecret } from "@gvvtt/rules";
import { FileText, Pencil, Presentation } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t } from "../i18n";
import { type Campaign, type Journal, listOf, type SeenPlayer } from "../table/model";
import { useTable } from "../table/session";
import { assetUrl, Button, IconButton, TextField } from "../ui/controls";
import { Folders } from "../ui/folders";
import { dateText, useCalendar } from "./dates";
import { mentions } from "./links";
import { Prose, SecretProse, useVisit } from "./Prose";
import { QuestGoals, questText } from "./Quest";
import { type Showable, ShowDialog } from "./ShowDialog";

const isPdf = (assetId: string) => assetId.endsWith(".pdf");

export function JournalPanel() {
  const { entries, isGm, edit, isWatching } = useTable();
  const [search, setSearch] = useState<string>();
  const [showing, setShowing] = useState<Showable>();
  const campaign = entries.get("campaign:main") as Campaign | undefined;
  const journal = listOf<Journal>(entries, "journal").sort(
    (a, b) => a.order - b.order || a.title.localeCompare(b.title),
  );
  const found = search?.trim()
    ? journal.filter(({ title, content }) => matchesSearch(`${title} ${content}`, search))
    : undefined;
  const secrets = [
    [t.journal.story, campaign?.story],
    [t.journal.gmNotes, campaign?.gmNotes],
  ] as const;
  const entry = (one: Journal) => (
    <Entry key={one.id} entry={one} journal={journal} onShow={setShowing} />
  );

  return (
    <>
      {campaign ? (
        <section className="section">
          <div className="section-head">
            <h2>{campaign.name}</h2>
            {isGm ? (
              <IconButton
                label={`${t.edit}: ${campaign.name}`}
                onClick={() => edit({ kind: "campaign", id: "main" })}
              >
                <Pencil aria-hidden />
              </IconButton>
            ) : null}
          </div>
          {campaign.synopsis ? <Prose text={campaign.synopsis} /> : null}
          {secrets.map(([label, text]) =>
            text ? (
              <details key={label} className="entry entry-gm">
                <summary>{label}</summary>
                <Prose text={text} />
              </details>
            ) : null,
          )}
        </section>
      ) : null}
      <section className="section">
        {journal.length > 1 ? (
          <TextField label={t.story.search} value={search} onChange={setSearch} placeholder={t.search} />
        ) : null}
        {found ? (
          <>
            <p className="field-hint" role="status">
              {t.found(found.length, found.length)}
            </p>
            {found.map(entry)}
          </>
        ) : journal.length ? (
          <Folders items={journal}>{(some) => some.map(entry)}</Folders>
        ) : (
          <p className="empty">{t.journal.empty}</p>
        )}
        {isWatching ? null : (
          <Button kind="primary" onClick={() => edit({ kind: "journal" })}>
            {isGm ? t.journal.newEntry : t.story.newNote}
          </Button>
        )}
      </section>
      {showing ? <ShowDialog what={showing} onClose={() => setShowing(undefined)} /> : null}
    </>
  );
}

function Entry({
  entry,
  journal,
  onShow,
}: {
  entry: Journal;
  journal: readonly Journal[];
  onShow(what: Showable): void;
}) {
  const { entries, isGm, edit, run, reading, read } = useTable();
  const visit = useVisit();
  const calendar = useCalendar();
  const { id, title, content, visibility, attachments = [], time, own, canWrite, quest } = entry;
  const isRead = reading === id;
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!isRead || !box.current) return;
    // It may be inside a folder that is closed.
    const folder = box.current.closest<HTMLDetailsElement>("details.folder");
    if (folder) folder.open = true;
    box.current.open = true;
    box.current.scrollIntoView({ block: "nearest" });
    read(undefined);
  }, [isRead, read]);

  const players = listOf<SeenPlayer>(entries, "player");
  const readers = players.filter(({ id: who }) =>
    [...(entry.readers ?? []), ...(entry.writers ?? [])].includes(who),
  );
  const mark =
    visibility === "gm"
      ? readers.length
        ? readers.map(({ name }) => name).join(", ")
        : own
          ? t.story.onlyYou
          : t.journal.onlyGm
      : undefined;
  const author =
    entry.by ?? (entry.playerId && players.find(({ id: who }) => who === entry.playerId)?.name);
  const mentioned = journal.filter((other) => other.id !== id && mentions(other.content, title));

  return (
    <details ref={box} className={visibility === "gm" && isGm ? "entry entry-gm" : "entry"}>
      <summary>
        {title}
        {quest ? <small>{questText(quest)}</small> : null}
        {mark ? <small>{mark}</small> : null}
      </summary>
      <div className="note">
        {author || time !== undefined ? (
          <p className="facts">
            {[author && t.story.by(author), time !== undefined && dateText(calendar, time)]
              .filter(Boolean)
              .join(" · ")}
          </p>
        ) : null}
        <SecretProse
          text={content}
          onToggle={
            isGm
              ? (secret) =>
                  run({
                    type: "entity.update",
                    kind: "journal",
                    id,
                    patch: { content: toggleSecret(content, secret) },
                  })
              : undefined
          }
        />
        {quest ? <QuestGoals id={id} quest={quest} /> : null}
        {attachments.length ? (
          <ul className="attachments">
            {attachments.map(({ assetId, name }) => (
              <li key={assetId}>
                <a href={assetUrl(assetId)} target="_blank" rel="noreferrer">
                  {isPdf(assetId) ? <FileText aria-hidden /> : <img src={assetUrl(assetId)} alt="" />}
                  <span>{name}</span>
                </a>
                {isGm && !isPdf(assetId) ? (
                  <IconButton
                    kind="gm"
                    label={`${t.story.showTitle}: ${name}`}
                    onClick={() => onShow({ title: name, assetId })}
                  >
                    <Presentation aria-hidden />
                  </IconButton>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        {mentioned.length ? (
          <p className="facts">
            {t.story.mentioned}{" "}
            {mentioned.map((other, index) => (
              <span key={other.id}>
                {index ? ", " : ""}
                <button
                  type="button"
                  className="text-link"
                  onClick={() => visit({ kind: "journal", id: other.id })}
                >
                  {other.title}
                </button>
              </span>
            ))}
          </p>
        ) : null}
        {isGm || canWrite ? (
          <div className="button-row">
            <Button onClick={() => edit({ kind: "journal", id })}>{t.edit}</Button>
            {isGm ? (
              <Button
                kind="gm"
                onClick={() => {
                  // Showing an entry never tells its secrets.
                  const image = attachments.find(({ assetId }) => !isPdf(assetId))?.assetId;
                  onShow({ title, text: publicText(content).slice(0, 20_000), assetId: image });
                }}
              >
                <Presentation aria-hidden />
                {t.story.showTitle}
              </Button>
            ) : null}
            {isGm && hasSecrets(content) ? <small>{t.story.showsNoSecrets}</small> : null}
          </div>
        ) : null}
      </div>
    </details>
  );
}
