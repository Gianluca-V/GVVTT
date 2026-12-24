import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
} from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { TableError } from "./errors";
import type { Parcel } from "./parcel";
import { Store } from "./store";
import { type Actor, Table } from "./table";

/** The tables that a server has open. */
export interface Hall {
  /** The first one is where the GM goes without saying another. */
  ids(): string[];
  get(id: string): Table | undefined;
  /** Tells about a table that closes, or that begins again from another moment. */
  onGone(listener: (table: Table) => void): () => void;
  /** Whether others than the GM can come in. */
  isHosted(id: string): boolean;
  onHosted(listener: (id: string) => void): () => void;
}

export const hallOf = (table: Table): Hall => ({
  ids: () => [FIRST],
  get: (id) => (id === FIRST ? table : undefined),
  onGone: () => () => {},
  isHosted: () => true,
  onHosted: () => () => {},
});

export interface CampaignInfo {
  id: string;
  name: string;
  players: number;
}

export type BackupReason = "hand" | "daily" | "before";
export interface Backup {
  id: string;
  /** When, in ISO format. */
  at: string;
  reason: BackupReason;
  bytes: number;
}

const FIRST = "main";
/** How many copies of each reason are kept. Those made by hand stay until somebody deletes them. */
const KEPT: Record<Exclude<BackupReason, "hand">, number> = { daily: 10, before: 5 };
const HOUR = 60 * 60 * 1000;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const BACKUP = /^(\d{4}-\d\d-\d\d)T(\d\d)-(\d\d)-(\d\d)-(\d{3})Z-(hand|daily|before)$/;

/**
 * Every campaign of a folder, each in its own file. The first one is `campaign.sqlite`, which was
 * the only one before there could be others.
 */
export class Campaigns implements Hall {
  private readonly open = new Map<string, Table>();
  private readonly listeners = new Set<(table: Table) => void>();
  /** Only while the server runs: the GM decides again each time who can come in. */
  private readonly hosted = new Set<string>();
  private readonly doormen = new Set<(id: string) => void>();
  private readonly timer: NodeJS.Timeout;

  constructor(
    readonly folder: string,
    private readonly options: { pace?: number; now?: () => Date } = {},
  ) {
    mkdirSync(join(folder, "campaigns"), { recursive: true });
    const others = readdirSync(join(folder, "campaigns"))
      .flatMap((name) => /^(.+)\.sqlite$/.exec(name)?.[1] ?? [])
      .filter((id) => ID.test(id) && id !== FIRST)
      .sort();
    if (existsSync(this.fileOf(FIRST)) || others.length === 0) this.start(FIRST);
    for (const id of others) this.start(id);
    this.backUpDaily();
    this.timer = setInterval(() => this.backUpDaily(), HOUR);
    this.timer.unref();
  }

  ids(): string[] {
    return [...this.open.keys()];
  }

  get(id: string): Table | undefined {
    return this.open.get(id);
  }

  onGone(listener: (table: Table) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  isHosted(id: string): boolean {
    return this.hosted.has(id);
  }

  /** Opens a campaign to its players, or leaves the GM alone in it. */
  host(id: string, isOpen: boolean): void {
    this.find(id);
    if (this.isHosted(id) === isOpen) return;
    if (isOpen) this.hosted.add(id);
    else this.hosted.delete(id);
    for (const listener of this.doormen) listener(id);
  }

  onHosted(listener: (id: string) => void): () => void {
    this.doormen.add(listener);
    return () => this.doormen.delete(listener);
  }

  list(): CampaignInfo[] {
    return [...this.open].map(([id, { store }]) => ({
      id,
      name: store.get("campaign", "main")?.name ?? id,
      players: store.list("player").length,
    }));
  }

  /** `parcel` is a whole campaign that comes from a file. */
  create(actor: Actor, name: string, parcel?: Parcel): CampaignInfo {
    const id = this.freeId(name);
    const table = this.start(id);
    try {
      if (parcel) table.fill(actor, parcel);
      else table.execute(actor, { type: "entity.update", kind: "campaign", id: "main", patch: { name } });
    } catch (error) {
      this.stop(id);
      this.erase(this.fileOf(id));
      throw error;
    }
    return this.infoOf(id);
  }

  /** Nothing is lost: it goes with its copies to the folder `deleted`. */
  remove(id: string): void {
    this.find(id);
    if (this.open.size === 1) throw new TableError("invalid", "The only campaign cannot be deleted");
    this.stop(id);
    this.hosted.delete(id);
    const folder = join(this.folder, "deleted", `${id}-${stamp(this.now())}`);
    mkdirSync(folder, { recursive: true });
    renameSync(this.fileOf(id), join(folder, "campaign.sqlite"));
    if (existsSync(this.backupsOf(id))) renameSync(this.backupsOf(id), join(folder, "backups"));
  }

  /** The latest first. */
  backups(id: string): Backup[] {
    this.find(id);
    if (!existsSync(this.backupsOf(id))) return [];
    return readdirSync(this.backupsOf(id))
      .flatMap((file): Backup[] => {
        const name = file.replace(/\.sqlite$/, "");
        const [, day, hour, minute, second, milli, reason] = BACKUP.exec(name) ?? [];
        if (!day || name === file) return [];
        const at = `${day}T${hour}:${minute}:${second}.${milli}Z`;
        const { size: bytes } = statSync(join(this.backupsOf(id), file));
        return [{ id: name, at, reason: reason as BackupReason, bytes }];
      })
      .sort((a, b) => b.at.localeCompare(a.at));
  }

  backUp(id: string, reason: BackupReason = "hand"): Backup {
    const table = this.find(id);
    mkdirSync(this.backupsOf(id), { recursive: true });
    const at = this.now();
    let name = `${stamp(at)}-${reason}`;
    // Two in the same instant.
    while (existsSync(this.backupFile(id, name))) {
      at.setMilliseconds(at.getMilliseconds() + 1);
      name = `${stamp(at)}-${reason}`;
    }
    const partial = join(this.backupsOf(id), `${name}.partial`);
    rmSync(partial, { force: true });
    table.store.copyTo(partial);
    renameSync(partial, this.backupFile(id, name));
    if (reason !== "hand") {
      const old = this.backups(id).filter((one) => one.reason === reason);
      for (const one of old.slice(KEPT[reason])) rmSync(this.backupFile(id, one.id), { force: true });
    }
    return { id: name, at: at.toISOString(), reason, bytes: statSync(this.backupFile(id, name)).size };
  }

  /** What there is now is kept first, so this can also be undone. */
  restore(id: string, backupId: string): void {
    const table = this.find(id);
    const source = this.backupFile(id, this.findBackup(id, backupId).id);
    assertReadable(source);
    // Aside, since making room for this copy could delete the one that is wanted.
    const next = `${this.fileOf(id)}.next`;
    copyFileSync(source, next);
    const previous = this.backupFile(id, this.backUp(id, "before").id);
    const keys = table.store.keys();
    this.stop(id);
    this.erase(this.fileOf(id));
    renameSync(next, this.fileOf(id));
    try {
      this.start(id).store.replaceKeys(keys);
    } catch (error) {
      this.stop(id);
      this.erase(this.fileOf(id));
      copyFileSync(previous, this.fileOf(id));
      this.start(id);
      throw error;
    }
  }

  removeBackup(id: string, backupId: string): void {
    rmSync(this.backupFile(id, this.findBackup(id, backupId).id));
  }

  close(): void {
    clearInterval(this.timer);
    for (const id of this.ids()) this.stop(id);
  }

  private backUpDaily(): void {
    const today = this.now().toISOString().slice(0, 10);
    for (const id of this.ids()) {
      try {
        const last = this.backups(id).find(({ reason }) => reason === "daily");
        if (last?.at.slice(0, 10) !== today) this.backUp(id, "daily");
      } catch (error) {
        // Without room for a copy, people can still play.
        console.error(`"${id}" could not be backed up`, error);
      }
    }
  }

  private find(id: string): Table {
    const table = this.open.get(id);
    if (!table) throw new TableError("not-found", `There is no campaign "${id}"`);
    return table;
  }

  private findBackup(id: string, backupId: string): Backup {
    const backup = this.backups(id).find((one) => one.id === backupId);
    if (!backup) throw new TableError("not-found", `There is no backup "${backupId}"`);
    return backup;
  }

  private infoOf(id: string): CampaignInfo {
    return this.list().find((one) => one.id === id) as CampaignInfo;
  }

  private start(id: string): Table {
    const { pace } = this.options;
    const table = new Table(new Store(this.fileOf(id)), pace === undefined ? {} : { pace });
    this.open.set(id, table);
    return table;
  }

  private stop(id: string): void {
    const table = this.open.get(id);
    if (!table) return;
    this.open.delete(id);
    for (const listener of this.listeners) listener(table);
    table.walks.finish();
    table.store.close();
  }

  private erase(file: string): void {
    for (const end of ["", "-wal", "-shm"]) rmSync(`${file}${end}`, { force: true });
  }

  private freeId(name: string): string {
    const base =
      name
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 40)
        .replace(/^-+|-+$/g, "") || "campaign";
    for (let suffix = 1; ; suffix++) {
      const id = suffix === 1 ? base : `${base}-${suffix}`;
      if (id !== FIRST && !this.open.has(id) && !existsSync(this.fileOf(id))) return id;
    }
  }

  private fileOf(id: string): string {
    return id === FIRST
      ? join(this.folder, "campaign.sqlite")
      : join(this.folder, "campaigns", `${id}.sqlite`);
  }

  private backupsOf(id: string): string {
    return join(this.folder, "backups", id);
  }

  private backupFile(id: string, backupId: string): string {
    return join(this.backupsOf(id), `${backupId}.sqlite`);
  }

  private now(): Date {
    return this.options.now?.() ?? new Date();
  }
}

/** A moment as part of the name of a file. */
const stamp = (at: Date) => at.toISOString().replaceAll(/[:.]/g, "-");

function assertReadable(file: string): void {
  let isFine = false;
  try {
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      const { quick_check } = db.prepare("PRAGMA quick_check").get() as { quick_check: string };
      isFine = quick_check === "ok";
    } finally {
      db.close();
    }
  } catch {
    // It is not a database.
  }
  if (!isFine) throw new TableError("invalid", "That backup is damaged");
}
