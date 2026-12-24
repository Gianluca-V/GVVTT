import type { Backup, CampaignInfo } from "@gvvtt/server";
import { Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { locale, t } from "../i18n";
import { Section } from "../sheet/parts";
import type { Campaign } from "../table/model";
import { useTable } from "../table/session";
import { Button, IconButton, TextField } from "../ui/controls";
import { FILES } from "./api";
import { FileButton } from "./FileButton";

const MOMENT = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
const MEGABYTE = 1024 * 1024;
const sizeText = (bytes: number) =>
  `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(bytes / MEGABYTE)} MB`;

/** Every campaign of the server, their files and their copies. Only for the GM. */
export function Campaigns() {
  const [isOpen, setOpen] = useState(false);
  return (
    <Section title={t.platform.campaigns} closed onToggle={setOpen}>
      {isOpen ? <Desk /> : null}
    </Section>
  );
}

function Desk() {
  const { api, campaign, entries, goTo, ask } = useTable();
  const [campaigns, setCampaigns] = useState<CampaignInfo[]>();
  const [name, setName] = useState<string>();
  const [told, setTold] = useState<string>();
  const current = (entries.get("campaign:main") as Campaign | undefined)?.name ?? campaign;

  const refresh = useCallback(async () => setCampaigns(await api.campaigns()), [api]);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const tell = (received: { name: string; count?: number; missing: number } | undefined) => {
    if (!received) return;
    const { count, missing } = received;
    setTold(
      [count === undefined ? "" : t.platform.brought(received.name, count), missing ? t.platform.missing(missing) : ""]
        .filter(Boolean)
        .join(" "),
    );
  };

  return (
    <>
      <ul className="rows">
        {campaigns?.map(({ id, name: title, players }) => (
          <li key={id}>
            <button
              type="button"
              className="row-name"
              aria-current={id === campaign}
              aria-pressed={id === campaign}
              onClick={() => goTo(id)}
            >
              {title} <small>{t.platform.players(players)}</small>
            </button>
            <IconButton
              label={`${t.delete}: ${title}`}
              disabled={campaigns.length === 1}
              onClick={async () => {
                const answer = await ask({
                  title: t.removal.title(title),
                  text: t.platform.removeText,
                  action: t.delete,
                });
                if (!answer || !(await api.remove(id))) return;
                const next = campaigns.find((one) => one.id !== id);
                if (id === campaign && next) goTo(next.id);
                else await refresh();
              }}
            >
              <Trash2 aria-hidden />
            </IconButton>
          </li>
        ))}
      </ul>
      <form
        className="inline-form"
        onSubmit={async (event) => {
          event.preventDefault();
          const made = name?.trim() ? await api.create(name.trim()) : undefined;
          if (made) goTo(made.id);
        }}
      >
        <TextField label={t.platform.newName} value={name} onChange={setName} maxLength={120} />
        <Button type="submit" kind="primary" disabled={!name?.trim()}>
          {t.create}
        </Button>
      </form>

      <h4>{t.platform.files}</h4>
      <p className="field-hint">{t.platform.filesHint}</p>
      <div className="button-row">
        <Button onClick={() => api.save(campaign, current)}>{t.platform.saveAll}</Button>
        <FileButton
          accept={FILES}
          hint={t.platform.bringHint}
          onFile={async (file) => tell(await api.bring(campaign, file))}
        >
          {t.platform.bring}
        </FileButton>
        <FileButton
          accept={FILES}
          hint={t.platform.bringAllHint}
          onFile={async (file) => {
            const made = await api.createFrom(file);
            if (!made) return;
            tell({ name: made.name, missing: made.missing });
            await refresh();
          }}
        >
          {t.platform.bringAll}
        </FileButton>
      </div>
      {told ? (
        <p className="facts" role="status">
          {told}
        </p>
      ) : null}
      <Backups key={campaign} />
    </>
  );
}

function Backups() {
  const { api, campaign, ask } = useTable();
  const confirm = async (title: string, text: string, action: string) =>
    (await ask({ title, text, action })) !== undefined;
  const [backups, setBackups] = useState<Backup[]>();
  const refresh = useCallback(async () => setBackups(await api.backups(campaign)), [api, campaign]);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  return (
    <>
      <h4>{t.platform.backups}</h4>
      <p className="field-hint">{t.platform.backupsHint}</p>
      <Button
        onClick={async () => {
          if (await api.backUp(campaign)) await refresh();
        }}
      >
        {t.platform.backUp}
      </Button>
      <ul className="rows">
        {backups?.map(({ id, at, reason, bytes }) => {
          const when = MOMENT.format(new Date(at));
          return (
            <li key={id}>
              <span className="row-name">
                {when}{" "}
                <small>
                  {t.platform.reasons[reason]} · {sizeText(bytes)}
                </small>
              </span>
              <Button
                kind="gm"
                onClick={async () => {
                  // The table closes for a moment, and everybody comes back to the one of then.
                  if (await confirm(t.platform.goBackTitle(when), t.platform.goBackText, t.platform.goBack)) {
                    if (await api.restore(campaign, id)) await refresh();
                  }
                }}
              >
                {t.platform.goBack}
              </Button>
              <IconButton
                label={`${t.delete}: ${when}`}
                onClick={async () => {
                  if (!(await confirm(t.removal.title(when), t.platform.forGood, t.delete))) return;
                  if (await api.removeBackup(campaign, id)) await refresh();
                }}
              >
                <Trash2 aria-hidden />
              </IconButton>
            </li>
          );
        })}
      </ul>
    </>
  );
}
