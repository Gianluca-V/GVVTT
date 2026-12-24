import { Folder } from "lucide-react";
import { type ReactNode, useId } from "react";
import { t } from "../i18n";
import { listOf } from "../table/model";
import { useTable } from "../table/session";
import { TextField } from "./controls";

export interface Filed {
  id: string;
  folder?: string | undefined;
}

/** In order: what has no folder first, and then each folder by name. */
export function inFolders<Item extends Filed>(
  items: readonly Item[],
): { folder?: string; items: Item[] }[] {
  const names = [...new Set(items.flatMap(({ folder }) => (folder ? [folder] : [])))];
  const loose = items.filter(({ folder }) => !folder);
  return [
    ...(loose.length ? [{ items: loose }] : []),
    ...names
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      .map((folder) => ({ folder, items: items.filter((item) => item.folder === folder) })),
  ];
}

/** Lists of anything that has folders. Each list knows how to draw what is inside. */
export function Folders<Item extends Filed>({
  items,
  children,
}: {
  items: readonly Item[];
  children(items: Item[]): ReactNode;
}) {
  return inFolders(items).map(({ folder, items: inside }) =>
    folder ? (
      <details key={folder} className="folder">
        <summary>
          <Folder aria-hidden />
          {folder} <small>{inside.length}</small>
        </summary>
        {children(inside)}
      </details>
    ) : (
      <div key="">{children(inside)}</div>
    ),
  );
}

/** Suggests the folders that already exist, so that nobody has to spell them again. */
export function FolderField({
  kind,
  value,
  onChange,
}: {
  kind:
    | "clock"
    | "container"
    | "deck"
    | "encounter"
    | "journal"
    | "npc"
    | "playlist"
    | "random-table"
    | "record"
    | "scene";
  value: string | undefined;
  onChange(folder: string | undefined): void;
}) {
  const { entries } = useTable();
  const id = useId();
  const known = new Set(listOf<Filed>(entries, kind).flatMap(({ folder }) => folder ?? []));
  return (
    <>
      <TextField label={t.folder.label} hint={t.folder.hint} value={value} onChange={onChange} maxLength={60} list={id} />
      <datalist id={id}>
        {[...known].sort().map((folder) => (
          <option key={folder} value={folder} />
        ))}
      </datalist>
    </>
  );
}
