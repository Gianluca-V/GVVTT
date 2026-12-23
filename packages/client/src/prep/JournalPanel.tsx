import { Pencil } from "lucide-react";
import { t } from "../i18n";
import { type Campaign, type Journal, listOf } from "../table/model";
import { useTable } from "../table/session";
import { Button, IconButton } from "../ui/controls";
import { Folders } from "../ui/folders";

export function JournalPanel() {
  const { entries, isGm, edit } = useTable();
  const campaign = entries.get("campaign:main") as Campaign | undefined;
  const journal = listOf<Journal>(entries, "journal").sort(
    (a, b) => a.order - b.order || a.title.localeCompare(b.title),
  );
  const secrets = [
    [t.journal.story, campaign?.story],
    [t.journal.gmNotes, campaign?.gmNotes],
  ] as const;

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
          {campaign.synopsis ? <p className="prose">{campaign.synopsis}</p> : null}
          {secrets.map(([label, text]) =>
            text ? (
              <details key={label} className="entry entry-gm">
                <summary>{label}</summary>
                <p className="prose">{text}</p>
              </details>
            ) : null,
          )}
        </section>
      ) : null}
      <section className="section">
        {journal.length ? (
          <Folders items={journal}>
            {(some) => some.map(({ id, title, content, visibility }) => (
            <details key={id} className={visibility === "gm" ? "entry entry-gm" : "entry"}>
              <summary>
                {title}
                {visibility === "gm" ? <small>{t.journal.onlyGm}</small> : null}
              </summary>
              <p className="prose">{content}</p>
              {isGm ? (
                <Button onClick={() => edit({ kind: "journal", id })}>{t.edit}</Button>
              ) : null}
            </details>
            ))}
          </Folders>
        ) : (
          <p className="empty">{t.journal.empty}</p>
        )}
        {isGm ? (
          <Button kind="primary" onClick={() => edit({ kind: "journal" })}>
            {t.journal.newEntry}
          </Button>
        ) : null}
      </section>
    </>
  );
}
