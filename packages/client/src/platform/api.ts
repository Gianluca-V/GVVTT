import type { Backup, CampaignInfo, EditableKind, ModuleInfo } from "@gvvtt/server";
import { failureText } from "../i18n";

/** What somebody takes from one campaign to another. The rest goes with its scene. */
const PORTABLE: ReadonlySet<EditableKind> = new Set<EditableKind>([
  ...(["character", "npc", "scene", "journal", "playlist", "random-table", "deck", "clock"] as const),
  ...(["encounter", "container", "record", "item", "spell", "feat"] as const),
]);
export const isPortable = (kind: EditableKind): boolean => PORTABLE.has(kind);

export const FILES = ".gvvtt,.zip";

/** What came in a file. */
export interface Received {
  name: string;
  count: number;
  /** Images and sounds that the file named and did not bring. */
  missing: number;
  root?: { kind: EditableKind; id: string };
}

/** What is done with whole campaigns, apart from the table itself. */
export function createApi(key: string, warn: (message: string) => void) {
  /** Resolves to undefined after telling the person what went wrong. */
  const ask = async (method: string, path: string, body?: Blob | string): Promise<Response | undefined> => {
    try {
      const response = await fetch(`/api${path}`, {
        method,
        headers: { authorization: `Bearer ${key}` },
        ...(body === undefined ? {} : { body }),
      });
      if (response.ok) return response;
      const { error } = (await response.json().catch(() => ({}))) as {
        error?: { code: string; message: string };
      };
      warn(failureText(error?.code ?? "internal", error?.message ?? ""));
    } catch {
      warn(failureText("offline", ""));
    }
    return undefined;
  };
  const json = async <Result>(method: string, path: string, body?: Blob | string) =>
    (await ask(method, path, body))?.json() as Promise<Result | undefined>;
  const at = (id: string) => `/campaigns/${encodeURIComponent(id)}`;

  return {
    campaigns: async () =>
      (await json<{ campaigns: CampaignInfo[] }>("GET", "/campaigns"))?.campaigns,
    create: (name: string) => json<CampaignInfo>("POST", "/campaigns", JSON.stringify({ name })),
    createFrom: (file: File) =>
      json<CampaignInfo & { missing: number }>("POST", "/campaigns?file", file),
    remove: (id: string) => json<object>("DELETE", at(id)),
    host: (id: string, isOpen: boolean) => json<object>(isOpen ? "POST" : "DELETE", `${at(id)}/host`),
    bring: (id: string, file: File) => json<Received>("POST", `${at(id)}/import`, file),
    bringModule: (id: string, module: string) =>
      json<Received>("POST", `${at(id)}/import?module=${encodeURIComponent(module)}`),
    backups: async (id: string) =>
      (await json<{ backups: Backup[] }>("GET", `${at(id)}/backups`))?.backups,
    backUp: (id: string) => json<Backup>("POST", `${at(id)}/backups`),
    restore: (id: string, backup: string) =>
      json<object>("POST", `${at(id)}/backups/${backup}/restore`),
    removeBackup: (id: string, backup: string) =>
      json<object>("DELETE", `${at(id)}/backups/${backup}`),
    modules: async () => (await json<{ modules: ModuleInfo[] }>("GET", "/modules"))?.modules,
    /** Saves in this computer the whole campaign, or one thing with what it needs. */
    async save(id: string, name: string, one?: { kind: EditableKind; id: string }): Promise<void> {
      const query = one ? `?${new URLSearchParams({ kind: one.kind, id: one.id })}` : "";
      const response = await ask("GET", `${at(id)}/export${query}`);
      // The connection can be lost in the middle of a big file.
      const file = await response?.blob().catch(() => warn(failureText("offline", "")));
      if (file) download(file, `${name.replace(/[\\/:*?"<>|]+/g, " ").trim() || "campaign"}.gvvtt`);
    },
  };
}
export type Api = ReturnType<typeof createApi>;

function download(file: Blob, name: string): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Some browsers begin to read it a moment later.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
