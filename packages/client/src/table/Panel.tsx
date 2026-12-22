import type { KeyboardEvent } from "react";
import { t } from "../i18n";
import { JournalPanel } from "../prep/JournalPanel";
import { PreparePanel } from "../prep/PreparePanel";
import { NextRoll } from "../rolls/NextRoll";
import { RollPanel } from "../rolls/RollPanel";
import { SheetPanel } from "../sheet/SheetPanel";
import { Guard } from "../ui/Guard";
import { type Tab, useTable } from "./session";

export function Panel() {
  const { tab, setTab, isGm, actor } = useTable();
  const tabs: Tab[] = ["sheet", "rolls", "journal", ...(isGm ? (["prepare"] as const) : [])];

  const moveFocus = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const next = tabs[(tabs.indexOf(tab) + step + tabs.length) % tabs.length];
    if (!next) return;
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  return (
    <aside className="panel paper">
      <div className="tabs" role="tablist" aria-label={t.tabs.label} onKeyDown={moveFocus}>
        {tabs.map((id) => (
          <button
            key={id}
            id={`tab-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls="panel-content"
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
          >
            {t.tabs[id]}
          </button>
        ))}
      </div>
      <div
        id="panel-content"
        key={tab}
        className="panel-content"
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        tabIndex={-1}
      >
        <Guard key={`${actor?.kind}:${actor?.id}`}>
          {tab === "sheet" ? <SheetPanel /> : null}
          {tab === "rolls" ? <RollPanel /> : null}
          {tab === "journal" ? <JournalPanel /> : null}
          {tab === "prepare" ? <PreparePanel /> : null}
        </Guard>
      </div>
      {tab === "sheet" || tab === "rolls" ? <NextRoll /> : null}
    </aside>
  );
}
