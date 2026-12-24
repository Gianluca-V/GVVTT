import { useEffect } from "react";
import { latestRedoable, latestUndoable } from "../prep/history";
import { useRemoval } from "./removal";
import { useTable } from "./session";

/** Whether a key goes to a field, where it writes or erases text. */
export const isWriting = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches("input:not([type=checkbox]), textarea, select"));

/** The keys that work anywhere on the page, unless somebody is writing or has a form open. */
export function useShortcuts(): void {
  const { isGm, isWatching, entries, run, selected, group, copy, paste, duplicate } = useTable();
  const { removeTokens } = useRemoval();
  useEffect(() => {
    if (!isGm || isWatching) return;
    const press = (event: KeyboardEvent) => {
      if (isWriting(event.target) || document.querySelector("dialog[open]")) return;
      if (event.key === "Delete" && group.length > 0 && !event.repeat) {
        event.preventDefault();
        void removeTokens(group);
        return;
      }
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      const isRedo = key === "y" || (key === "z" && event.shiftKey);
      if (key === "z" || key === "y") {
        const change = isRedo ? latestRedoable(entries) : latestUndoable(entries);
        event.preventDefault();
        // While the key stays down, each one waits for the table instead of piling up.
        if (change && !event.repeat) void run({ type: "history.undo", changeId: change.id });
        return;
      }
      const hasSomething = selected !== undefined || group.length > 0;
      // Text that somebody marked on the page is copied as always.
      if (key === "c" && hasSomething && !String(getSelection())) {
        event.preventDefault();
        copy();
      } else if (key === "v") {
        if (paste()) event.preventDefault();
      } else if (key === "d" && hasSomething) {
        event.preventDefault();
        if (!event.repeat) duplicate();
      }
    };
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  });
}
