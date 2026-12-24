import { CircleHelp, Flame, FlameKindling, KeyRound, Plus, TriangleAlert, X } from "lucide-react";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { t } from "../i18n";
import { createApi } from "../platform/api";
import { LanguageField } from "../platform/LanguageField";
import { linkFor, linkTo } from "../table/link";
import { Button, IconButton, TextField } from "../ui/controls";
import { Dialog } from "../ui/Dialog";
import { Embers } from "../ui/Embers";
import { Help } from "./Help";
import { type Joined, JoinForm } from "./JoinForm";
import { LairView } from "./LairView";
import {
  forgetTable,
  ownerKey,
  type Saved,
  savedTables,
  saveOwnerKey,
  saveTable,
} from "./saved";
import { type Entry, entriesOf, idOf, ownerId } from "./shelf";
import { useSights } from "./useSights";

/**
 * The first page: the campaigns that this person runs or plays, which of them are open, and how to
 * join another. `waiting` is the key of a campaign that is closed now, where somebody goes in as
 * soon as it opens. `refused` is a key that stopped working.
 */
export function Home({ waiting, refused }: { waiting?: string | undefined; refused?: string | undefined }) {
  const here = location.origin;
  const [isOwnerGone] = useState(() => refused !== undefined && ownerKey() === refused);
  const [owner, setOwner] = useState(() => (isOwnerGone ? undefined : ownerKey()));
  const [tables, setTables] = useState<Saved[]>(() => {
    const saved = savedTables();
    // The invitation of a closed campaign is worth keeping, although its name is not known yet.
    if (waiting === undefined || saved.some(({ origin, key }) => origin === here && key === waiting)) return saved;
    return saveTable({ origin: here, key: waiting, name: t.home.unnamed, role: "player" });
  });
  const [notice, setNotice] = useState<string | undefined>(() => {
    if (refused === undefined) return undefined;
    if (isOwnerGone) return t.home.ownerGone;
    return tables.some(({ key }) => key === refused) ? t.home.keyRefused : t.home.linkRefused;
  });
  const [open, setOpen] = useState<"join" | "create" | "help">();
  const [forgetting, setForgetting] = useState<Entry>();
  const [chosen, setChosen] = useState(-1);
  const [name, setName] = useState<string>();
  const [isBusy, setBusy] = useState(false);

  const { sights, askAgain } = useSights([
    ...(owner === undefined ? [] : [{ id: ownerId(owner), origin: here, key: owner }]),
    ...tables.map((table) => ({ id: idOf(table), origin: table.origin, key: table.key })),
  ]);
  const own = sights.get(ownerId(owner ?? "")) ?? { state: "looking" as const };
  const entries = entriesOf(owner === undefined ? undefined : { origin: here, key: owner, sight: own }, tables, sights);
  const api = useMemo(() => createApi(owner ?? "", setNotice), [owner]);

  useEffect(() => {
    document.title = "GVVTT";
    if (isOwnerGone) saveOwnerKey(undefined);
  }, [isOwnerGone]);

  useEffect(() => {
    if (owner === undefined || own.state !== "refused") return;
    // The server started again, with another key for the GM.
    saveOwnerKey(undefined);
    setOwner(undefined);
    setNotice(t.home.ownerGone);
  }, [owner, own.state]);

  useEffect(() => {
    // Names change, and somebody can become an assistant.
    for (const table of tables) {
      const sight = sights.get(idOf(table));
      const door = sight?.state === "seen" ? sight.doors[0] : undefined;
      if (!door || door.role === "gm") continue;
      if (door.name === table.name && door.role === table.role && door.as === table.as) continue;
      setTables(saveTable({ ...table, name: door.name, role: door.role, ...(door.as ? { as: door.as } : {}) }));
      return;
    }
  }, [sights, tables]);

  const join = (joined: Joined) => {
    setOpen(undefined);
    setNotice(undefined);
    if (joined.kind === "player") {
      const { origin, name } = joined.table;
      // A new key takes the place of the one that stopped working.
      for (const table of tables) {
        const isOld = sights.get(idOf(table))?.state === "refused";
        if (isOld && table.origin === origin && table.name === name) forgetTable(table);
      }
      setTables(saveTable(joined.table));
    } else if (joined.origin === here) {
      saveOwnerKey(joined.key);
      setOwner(joined.key);
    } else location.href = `${joined.origin}/#gm=${encodeURIComponent(joined.key)}`;
  };

  const host = async ({ campaign }: Entry, isOpen: boolean) => {
    if (campaign === undefined) return;
    setBusy(true);
    await api.host(campaign, isOpen);
    askAgain(ownerId(owner ?? ""));
    setBusy(false);
  };

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!name?.trim()) return;
    setBusy(true);
    const made = await api.create(name.trim());
    setBusy(false);
    if (!made) return;
    setName(undefined);
    setOpen(undefined);
    askAgain(ownerId(owner ?? ""));
  };

  const isLooking = owner !== undefined && own.state === "looking";
  const isAway = owner !== undefined && own.state === "away";
  const isEmpty = entries.length === 0 && !isLooking && !isAway;

  return (
    <main className="home">
      <Embers count={14} />
      <LairView lit={entries.map(({ state }) => state === "hosted")} chosen={chosen} />
      <div className="home-view" />
      <header className="home-head">
        <h1>GVVTT</h1>
        <p>{t.home.motto}</p>
      </header>
      <div className="home-tools">
        <LanguageField />
        <Button onClick={() => setOpen("help")}>
          <CircleHelp aria-hidden />
          {t.home.help}
        </Button>
      </div>

      <section className="home-campaigns" aria-labelledby="home-campaigns">
        <h2 id="home-campaigns">{t.home.campaigns}</h2>
        {notice ? (
          <div className="notice notice-failure" role="alert">
            <TriangleAlert aria-hidden />
            <p>{notice}</p>
            <IconButton label={t.close} onClick={() => setNotice(undefined)}>
              <X aria-hidden />
            </IconButton>
          </div>
        ) : null}
        {isAway ? <p role="status">{t.home.serverAway}</p> : null}
        {isLooking ? <p role="status">{t.home.looking}</p> : null}
        {isEmpty ? <p>{t.home.empty}</p> : null}
        {entries.length ? (
          <ul className="home-list">
            {entries.map((entry, index) => (
              <Plate
                key={entry.id}
                entry={entry}
                isWaiting={waiting !== undefined && entry.key === waiting && entry.origin === here}
                isBusy={isBusy || (isAway && entry.role === "gm")}
                onChoose={(isChosen) => setChosen(isChosen ? index : -1)}
                onHost={(isOpen) => host(entry, isOpen)}
                onForget={() => setForgetting(entry)}
              />
            ))}
          </ul>
        ) : null}

        {open === "join" || isEmpty ? (
          <JoinForm onJoin={join} onClose={isEmpty ? undefined : () => setOpen(undefined)} />
        ) : null}
        {open === "create" ? (
          <form className="home-form plate" onSubmit={create}>
            <TextField label={t.platform.newName} value={name} onChange={setName} maxLength={120} required autoFocus />
            <div className="home-form-foot">
              <Button type="submit" kind="primary" disabled={isBusy}>
                {t.create}
              </Button>
              <Button kind="quiet" onClick={() => setOpen(undefined)}>
                {t.cancel}
              </Button>
            </div>
          </form>
        ) : null}
        <div className="home-more">
          {isEmpty || open === "join" ? null : (
            <Button onClick={() => setOpen("join")}>
              <KeyRound aria-hidden />
              {t.home.join}
            </Button>
          )}
          {owner === undefined || open === "create" ? null : (
            <Button kind="gm" onClick={() => setOpen("create")}>
              <Plus aria-hidden />
              {t.home.create}
            </Button>
          )}
        </div>
        {owner === undefined ? <p className="home-hint">{t.home.ownerHint}</p> : null}
      </section>

      {open === "help" ? <Help isOwner={owner !== undefined} onClose={() => setOpen(undefined)} /> : null}
      {forgetting ? (
        <Dialog title={t.home.forgetTitle(forgetting.name)} onClose={() => setForgetting(undefined)} narrow>
          <div className="form-body">
            <p>{t.home.forgetText}</p>
          </div>
          <footer className="form-foot">
            <Button data-first onClick={() => setForgetting(undefined)}>
              {t.cancel}
            </Button>
            <Button
              kind="gm"
              onClick={() => {
                setTables(forgetTable(forgetting));
                setForgetting(undefined);
                // Otherwise it would go in anyway when it opens.
                if (forgetting.key === waiting) location.hash = "";
              }}
            >
              {t.home.forget}
            </Button>
          </footer>
        </Dialog>
      ) : null}
    </main>
  );
}

/** Where the table of a campaign is. */
function enter({ origin, key, role, campaign }: Entry): void {
  const link = role === "gm" ? linkTo(key, campaign) : linkFor(encodeURIComponent(key));
  location.href = link.replace(location.origin, origin);
}

function Plate({
  entry,
  isWaiting,
  isBusy,
  onChoose,
  onHost,
  onForget,
}: {
  entry: Entry;
  isWaiting: boolean;
  isBusy: boolean;
  onChoose(isChosen: boolean): void;
  onHost(isOpen: boolean): void;
  onForget(): void;
}) {
  const { name, role, as, state, people } = entry;
  const isLit = state === "hosted";
  const isGm = role === "gm";
  const others = people.filter((one) => one !== as);
  const Fire = isLit ? Flame : FlameKindling;
  return (
    <li
      className={isLit ? "campaign campaign-lit plate" : "campaign plate"}
      onPointerEnter={() => onChoose(true)}
      onPointerLeave={() => onChoose(false)}
      onFocus={() => onChoose(true)}
      onBlur={() => onChoose(false)}
    >
      <h3>{name}</h3>
      <p className="campaign-role">{isGm ? t.home.asGm : t.home.asPlayer(role === "assistant", as)}</p>
      <p className="campaign-state" role="status">
        <Fire aria-hidden />
        <b>{t.home.states[state]}</b>
        {isLit ? <span>{others.length ? t.home.there(others) : t.home.nobody}</span> : null}
      </p>
      {isWaiting && state !== "refused" ? <p className="campaign-wait">{t.home.waiting}</p> : null}
      {state === "refused" ? <p className="campaign-wait">{t.home.askAnother}</p> : null}
      <div className="campaign-actions">
        {isGm && !isLit ? (
          <>
            <Button kind="gm" disabled={isBusy} onClick={() => onHost(true)}>
              {t.home.host}
            </Button>
            <Button disabled={isBusy} onClick={() => enter(entry)} title={t.home.prepareHint}>
              {t.home.prepare}
            </Button>
          </>
        ) : null}
        {isLit ? (
          <Button kind="primary" onClick={() => enter(entry)}>
            {t.home.enter}
          </Button>
        ) : null}
        {isGm && isLit ? (
          <Button kind="quiet" disabled={isBusy} onClick={() => onHost(false)} title={t.home.stopHint}>
            {t.home.stop}
          </Button>
        ) : null}
        {!isGm && !isWaiting && (state === "offline" || state === "unknown") ? (
          <Button onClick={() => enter(entry)}>{state === "unknown" ? t.home.enter : t.home.wait}</Button>
        ) : null}
        {isGm ? null : (
          <Button kind="quiet" onClick={onForget}>
            {t.home.forget}
          </Button>
        )}
      </div>
    </li>
  );
}
