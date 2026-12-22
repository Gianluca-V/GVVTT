import { DatabaseSync } from "node:sqlite";
import { CONTENT_KINDS, ENTITY_SCHEMAS, type EntityOf, KINDS, type Kind } from "./entities";
import { TableError } from "./errors";

export interface Change {
  kind: Kind;
  id: string;
  /** Serialized entity, or null when it did not exist. */
  before: string | null;
  after: string | null;
}

export interface HistoryEntry {
  id: number;
  at: string;
  author: string;
  label: string;
  undoes: number | null;
  undone: boolean;
  changes: Change[];
}

export interface StoredRoll {
  id: number;
  at: string;
  data: unknown;
}

const keyOf = (kind: Kind, id: string) => `${kind}:${id}`;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS entities (
    kind TEXT NOT NULL,
    id TEXT NOT NULL,
    data TEXT NOT NULL,
    deleted_at TEXT,
    PRIMARY KEY (kind, id)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    at TEXT NOT NULL,
    author TEXT NOT NULL,
    label TEXT NOT NULL,
    undoes INTEGER REFERENCES history (id),
    changes TEXT NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS history_undoes ON history (undoes);
  CREATE TABLE IF NOT EXISTS rolls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    at TEXT NOT NULL,
    data TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS player_keys (
    player_id TEXT PRIMARY KEY,
    key_hash TEXT NOT NULL UNIQUE
  ) STRICT;
`;

/** Pending edits. Nothing is visible outside until the transaction ends without errors. */
export class Transaction {
  readonly pending = new Map<string, { kind: Kind; id: string; data: string | null }>();

  constructor(private readonly store: Store) {}

  get<K extends Kind>(kind: K, id: string): EntityOf<K> | undefined {
    const pending = this.pending.get(keyOf(kind, id));
    if (pending) return pending.data === null ? undefined : JSON.parse(pending.data);
    return this.store.get(kind, id);
  }

  put<K extends Kind>(kind: K, entity: unknown): EntityOf<K> {
    const parsed = ENTITY_SCHEMAS[kind].parse(entity) as EntityOf<K>;
    this.pending.set(keyOf(kind, parsed.id), {
      kind,
      id: parsed.id,
      data: JSON.stringify(parsed),
    });
    return parsed;
  }

  delete(kind: Kind, id: string): void {
    this.pending.set(keyOf(kind, id), { kind, id, data: null });
  }
}

/**
 * Campaign storage. Entities live in memory and every transaction is written to SQLite before
 * it becomes visible, together with what is needed to undo it.
 */
export class Store {
  /** Grows whenever an entity that sheets depend on changes. */
  contentRevision = 0;
  private readonly db: DatabaseSync;
  private readonly live = new Map<Kind, Map<string, { entity: EntityOf<Kind>; data: string }>>(
    KINDS.map((kind) => [kind, new Map()]),
  );

  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
    this.db.exec(SCHEMA);
    const rows = this.db
      .prepare("SELECT kind, id, data FROM entities WHERE deleted_at IS NULL")
      .all() as { kind: Kind; id: string; data: string }[];
    for (const { kind, id, data } of rows) this.remember(kind, id, data);
  }

  close(): void {
    this.db.close();
  }

  get<K extends Kind>(kind: K, id: string): EntityOf<K> | undefined {
    return this.live.get(kind)?.get(id)?.entity as EntityOf<K> | undefined;
  }

  list<K extends Kind>(kind: K): EntityOf<K>[] {
    return [...(this.live.get(kind)?.values() ?? [])].map(({ entity }) => entity as EntityOf<K>);
  }

  /** True when the id is in use, even by something in the trash. */
  isTaken(kind: Kind, id: string): boolean {
    return (
      this.db.prepare("SELECT 1 FROM entities WHERE kind = ? AND id = ?").get(kind, id) !==
      undefined
    );
  }

  trash(): { kind: Kind; id: string; deletedAt: string; data: unknown }[] {
    const rows = this.db
      .prepare(
        `SELECT kind, id, data, deleted_at FROM entities
         WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC`,
      )
      .all() as { kind: Kind; id: string; data: string; deleted_at: string }[];
    return rows.map(({ kind, id, data, deleted_at }) => ({
      kind,
      id,
      deletedAt: deleted_at,
      data: JSON.parse(data),
    }));
  }

  /** Saves an entity that must always exist, outside the history. */
  initialize(kind: Kind, entity: unknown): void {
    const { id, ...rest } = ENTITY_SCHEMAS[kind].parse(entity);
    const data = JSON.stringify({ id, ...rest });
    this.db.prepare("INSERT INTO entities (kind, id, data) VALUES (?, ?, ?)").run(kind, id, data);
    this.remember(kind, id, data);
  }

  transact<T>(
    author: string,
    label: string,
    run: (tx: Transaction) => T,
  ): { result: T; changeId?: number } {
    const tx = new Transaction(this);
    const result = run(tx);
    const changes = [...tx.pending.values()]
      .map(({ kind, id, data }) => ({ kind, id, before: this.raw(kind, id), after: data }))
      .filter(({ before, after }) => before !== after);
    return changes.length === 0
      ? { result }
      : { result, changeId: this.commit(author, label, changes, null) };
  }

  /** Reverts one change, or the latest one that is still in effect. */
  undo(author: string, changeId?: number): { changeId: number; label: string } {
    const target =
      changeId === undefined
        ? this.history(1, "undoable")[0]
        : this.history(1, "all", changeId)[0];
    if (!target || target.undone) {
      throw new TableError("nothing-to-undo", "There is no change to undo");
    }
    const changes = target.changes.map(({ kind, id, before, after }) => {
      if (this.raw(kind, id) !== after) {
        throw new TableError(
          "conflict",
          `${kind} "${id}" changed after change ${target.id}; undo the later changes first`,
        );
      }
      return { kind, id, before: after, after: before };
    });
    const id = this.commit(author, `undo: ${target.label}`, changes, target.id);
    return { changeId: id, label: target.label };
  }

  history(limit: number, filter: "all" | "undoable" = "all", id?: number): HistoryEntry[] {
    const conditions = [
      ...(id === undefined ? [] : ["h.id = :id"]),
      ...(filter === "undoable" ? ["h.undoes IS NULL", "u.id IS NULL"] : []),
    ];
    const rows = this.db
      .prepare(
        `SELECT h.id, h.at, h.author, h.label, h.undoes, h.changes, u.id AS undone_by
         FROM history h LEFT JOIN history u ON u.undoes = h.id
         ${conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""}
         ORDER BY h.id DESC LIMIT :limit`,
      )
      .all({ limit, ...(id === undefined ? {} : { id }) }) as {
      id: number;
      at: string;
      author: string;
      label: string;
      undoes: number | null;
      changes: string;
      undone_by: number | null;
    }[];
    return rows.map(({ undone_by, changes, ...row }) => ({
      ...row,
      undone: undone_by !== null,
      changes: JSON.parse(changes),
    }));
  }

  addRoll(data: unknown): StoredRoll {
    const at = new Date().toISOString();
    const { lastInsertRowid } = this.db
      .prepare("INSERT INTO rolls (at, data) VALUES (?, ?)")
      .run(at, JSON.stringify(data));
    return { id: Number(lastInsertRowid), at, data };
  }

  /** The latest rolls, oldest first. */
  rolls(limit: number): StoredRoll[] {
    const rows = this.db
      .prepare("SELECT id, at, data FROM rolls ORDER BY id DESC LIMIT ?")
      .all(limit) as { id: number; at: string; data: string }[];
    return rows.reverse().map((row) => ({ ...row, data: JSON.parse(row.data) }));
  }

  setPlayerKey(playerId: string, keyHash: string): void {
    this.db
      .prepare(
        `INSERT INTO player_keys (player_id, key_hash) VALUES (?, ?)
         ON CONFLICT (player_id) DO UPDATE SET key_hash = excluded.key_hash`,
      )
      .run(playerId, keyHash);
  }

  playerByKey(keyHash: string): string | undefined {
    const row = this.db
      .prepare("SELECT player_id FROM player_keys WHERE key_hash = ?")
      .get(keyHash) as { player_id: string } | undefined;
    return row?.player_id;
  }

  private raw(kind: Kind, id: string): string | null {
    return this.live.get(kind)?.get(id)?.data ?? null;
  }

  private remember(kind: Kind, id: string, data: string | null): void {
    if (CONTENT_KINDS.has(kind)) this.contentRevision++;
    const entries = this.live.get(kind);
    if (data === null) entries?.delete(id);
    else entries?.set(id, { entity: JSON.parse(data), data });
  }

  private commit(
    author: string,
    label: string,
    changes: Change[],
    undoes: number | null,
  ): number {
    const at = new Date().toISOString();
    const save = this.db.prepare(
      `INSERT INTO entities (kind, id, data) VALUES (?, ?, ?)
       ON CONFLICT (kind, id) DO UPDATE SET data = excluded.data, deleted_at = NULL`,
    );
    const remove = this.db.prepare("UPDATE entities SET deleted_at = ? WHERE kind = ? AND id = ?");
    this.db.exec("BEGIN IMMEDIATE");
    let changeId: number;
    try {
      for (const { kind, id, after } of changes) {
        if (after === null) remove.run(at, kind, id);
        else save.run(kind, id, after);
      }
      const { lastInsertRowid } = this.db
        .prepare("INSERT INTO history (at, author, label, undoes, changes) VALUES (?, ?, ?, ?, ?)")
        .run(at, author, label, undoes, JSON.stringify(changes));
      changeId = Number(lastInsertRowid);
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
    for (const { kind, id, after } of changes) this.remember(kind, id, after);
    return changeId;
  }
}
