import { useEffect, useId, useMemo, useState } from "react";
import { t } from "../i18n";
import { Dialog } from "../ui/Dialog";
import { everything, find, type Found } from "./find";
import { KeysDialog } from "./KeysDialog";
import { type Tab, useTable } from "./session";
import { isWriting } from "./shortcuts";

/** Ctrl+K goes anywhere by name, and ? tells what each key does. */
export function Finders() {
  const [open, setOpen] = useState<"find" | "keys">();
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (document.querySelector("dialog[open]") || event.altKey) return;
      const isFind = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k";
      const isKeys = event.key === "?" && !event.ctrlKey && !event.metaKey && !isWriting(event.target);
      if (!isFind && !isKeys) return;
      event.preventDefault();
      setOpen(isFind ? "find" : "keys");
    };
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  }, []);
  if (open === "find") return <FindDialog onClose={() => setOpen(undefined)} onKeys={() => setOpen("keys")} />;
  if (open === "keys") return <KeysDialog onClose={() => setOpen(undefined)} />;
  return null;
}

function FindDialog({ onClose, onKeys }: { onClose(): void; onKeys(): void }) {
  const table = useTable();
  const { entries, content, isGm, controls, people, raiseHand, stopGame } = table;
  const [text, setText] = useState("");
  const [at, setAt] = useState(0);
  const listId = useId();
  const all = useMemo(() => {
    const tabs: Tab[] = ["sheet", "rolls", "journal", "group", "catalog"];
    return everything(entries, content, {
      isGm,
      controls: (id) => controls({ kind: "character", id }),
      tabs: isGm ? [...tabs, "prepare", "log"] : tabs,
    });
    // Who controls what comes with the entries.
  }, [entries, content, isGm]);
  const found = find(all, text);
  const index = Math.min(at, Math.max(0, found.length - 1));

  const go = ({ place }: Found) => {
    onClose();
    switch (place.to) {
      case "tab":
        return table.setTab(place.id as Tab);
      case "scene":
        return table.openScene(place.id);
      case "journal":
        return table.read(place.id);
      case "sheet":
        return table.openSheet({ kind: place.kind, id: place.id });
      case "subject":
        return table.inspect(place.subject);
      case "edit":
        return table.edit(place.editing);
      case "token":
        return table.goToToken(place.id, place.sceneId);
      case "do":
        if (place.id === "keys") return onKeys();
        if (place.id === "stop") return stopGame();
        return raiseHand(!people.find(({ self }) => self)?.hand);
    }
  };

  return (
    <Dialog title={t.finder.title} onClose={onClose} narrow>
      <div className="form-body finder">
        <input
          type="search"
          data-first
          role="combobox"
          aria-expanded={found.length > 0}
          aria-controls={listId}
          aria-activedescendant={found[index] ? `${listId}-${index}` : undefined}
          aria-label={t.finder.title}
          placeholder={t.finder.hint}
          value={text}
          onChange={({ target }) => {
            setText(target.value);
            setAt(0);
          }}
          onKeyDown={(event) => {
            const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
            const chosen = found[index];
            if (step && found.length) setAt((index + step + found.length) % found.length);
            else if (event.key === "Enter" && chosen) go(chosen);
            else return;
            event.preventDefault();
          }}
        />
        <ul id={listId} role="listbox" aria-label={t.finder.title}>
          {found.map((one, place) => (
            <li
              key={one.key}
              id={`${listId}-${place}`}
              role="option"
              aria-selected={place === index}
              onClick={() => go(one)}
              onPointerMove={() => setAt(place)}
            >
              {one.name} <small>{one.detail}</small>
            </li>
          ))}
        </ul>
        {text.trim() && !found.length ? <p className="empty">{t.found(0, 0)}</p> : null}
      </div>
    </Dialog>
  );
}
