import {
  BookOpen,
  Dices,
  Hammer,
  History,
  LibraryBig,
  PanelRightClose,
  PanelRightOpen,
  PictureInPicture2,
  ScrollText,
  Tent,
} from "lucide-react";
import type { SeenMessage } from "@gvvtt/server";
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { t } from "../i18n";
import { CatalogPanel } from "../catalog/CatalogPanel";
import { LogPanel } from "../prep/LogPanel";
import { PreparePanel } from "../prep/PreparePanel";
import { NextRoll } from "../rolls/NextRoll";
import { RollPanel } from "../rolls/RollPanel";
import { SheetPanel } from "../sheet/SheetPanel";
import { GroupPanel } from "../story/GroupPanel";
import { JournalPanel } from "../story/JournalPanel";
import { IconButton } from "../ui/controls";
import { Guard } from "../ui/Guard";
import { GM_ID } from "../talk/chat";
import { listOf, type SeenPlayer } from "./model";
import { type Tab, useTable } from "./session";

const ICONS = {
  sheet: ScrollText,
  rolls: Dices,
  journal: BookOpen,
  group: Tent,
  catalog: LibraryBig,
  prepare: Hammer,
  log: History,
};

/** How many messages of the others arrived since this person last looked at them. */
function useUnread(isLooking: boolean): number {
  const { entries, isGm } = useTable();
  const messages = useMemo(() => listOf<SeenMessage>(entries, "chat"), [entries]);
  const newest = Math.max(0, ...messages.map(({ id }) => id));
  // What was said before opening the page is not new.
  const [seen, setSeen] = useState(newest);
  if (isLooking && seen < newest) setSeen(newest);
  const self = listOf<SeenPlayer>(entries, "player").find((player) => player.self)?.id;
  const own = isGm ? GM_ID : self;
  return isLooking ? 0 : messages.filter(({ id, by }) => id > seen && by !== own).length;
}

/** The panel on the side. Folded, only its tabs remain and the map takes the room. */
export function Panel({ only }: { only?: string | undefined }) {
  const { tab, setTab, panelOpen, setPanelOpen, isGm, actor, detach } = useTable();
  const first = useRef(only);
  useEffect(() => {
    if (first.current && first.current in ICONS) setTab(first.current as Tab);
    first.current = undefined;
  });
  const unread = useUnread(panelOpen && tab === "rolls");
  const tabs: Tab[] = [
    ...(["sheet", "rolls", "journal", "group", "catalog"] as const),
    ...(isGm ? (["prepare", "log"] as const) : []),
  ];

  const moveFocus = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const next = tabs[(tabs.indexOf(tab) + step + tabs.length) % tabs.length];
    if (!next) return;
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  return (
    <aside className={panelOpen ? "panel plate" : "panel panel-folded plate"}>
      <div className="panel-head">
        <div className={isGm ? "tabs tabs-many" : "tabs"} role="tablist" aria-label={t.tabs.label} onKeyDown={moveFocus}>
          {tabs.map((id) => {
            const Icon = ICONS[id];
            return (
              <button
                key={id}
                id={`tab-${id}`}
                type="button"
                role="tab"
                aria-selected={tab === id}
                aria-controls="panel-content"
                tabIndex={tab === id ? 0 : -1}
                title={t.tabs[id]}
                onClick={() => setTab(id)}
              >
                <Icon aria-hidden />
                <span>{t.tabs[id]}</span>
                {id === "rolls" && unread ? (
                  <b className="unread" aria-label={`${unread} ${t.chat.unread}`}>
                    {unread}
                  </b>
                ) : null}
              </button>
            );
          })}
        </div>
        {only === undefined && panelOpen ? (
          <IconButton className="panel-fold" label={t.tabs.detach} onClick={() => detach(tab)}>
            <PictureInPicture2 aria-hidden />
          </IconButton>
        ) : null}
        <IconButton
          hidden={only !== undefined}
          className="panel-fold"
          label={panelOpen ? t.tabs.fold : t.tabs.unfold}
          aria-expanded={panelOpen}
          aria-controls="panel-content"
          onClick={() => setPanelOpen(!panelOpen)}
        >
          {panelOpen ? <PanelRightClose aria-hidden /> : <PanelRightOpen aria-hidden />}
        </IconButton>
      </div>
      <div
        id="panel-content"
        key={tab}
        className="panel-content"
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        tabIndex={-1}
        hidden={!panelOpen}
      >
        <Guard key={`${actor?.kind}:${actor?.id}`}>
          {tab === "sheet" ? <SheetPanel /> : null}
          {tab === "rolls" ? <RollPanel /> : null}
          {tab === "journal" ? <JournalPanel /> : null}
          {tab === "group" ? <GroupPanel /> : null}
          {tab === "catalog" ? <CatalogPanel /> : null}
          {tab === "log" && isGm ? <LogPanel /> : null}
          {tab === "prepare" ? <PreparePanel /> : null}
        </Guard>
      </div>
      {panelOpen && (tab === "sheet" || tab === "rolls") ? <NextRoll /> : null}
    </aside>
  );
}
