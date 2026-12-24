import { matchesSearch, type TokenFact } from "@gvvtt/rules";
import { DatabaseSync } from "node:sqlite";
import { CONTENT_KINDS, ENTITY_SCHEMAS, type EntityOf, KINDS, type Kind } from "./entities";
import { TableError } from "./errors";
import { describeEntity, indexOf, type LogEntry, type LogFilter, type LogPage } from "./log";

export interface Change {
  kind: Kind;
  id: string;
  /** Serialized entity, or null when it did not exist. */
  before: string | null;
  after: string | null;
  /** What the trash had under the same id, which comes back to it if this is undone. */
  trashed?: string;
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

/** Who changes something. Only players have an id. */
export interface Author {
  name: string;
  playerId?: string | undefined;
}

/** A roll or a message, which are not part of the history. */
export interface StoredEntry {
  id: number;
  at: string;
  data: unknown;
}
export type StoredRoll = StoredEntry;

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
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    at TEXT NOT NULL,
    data TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS player_keys (
    player_id TEXT PRIMARY KEY,
    key_hash TEXT NOT NULL UNIQUE
  ) STRICT;
  CREATE TABLE IF NOT EXISTS explored (
    scene_id TEXT PRIMARY KEY,
    squares TEXT NOT NULL
  ) STRICT;
`;

/** Adds to the history which changes are in effect. */
const HISTORY_STATE = `
  ALTER TABLE history ADD COLUMN undone INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE history ADD COLUMN effective INTEGER NOT NULL DEFAULT 0;
  UPDATE history SET effective = id;
  CREATE INDEX history_effective ON history (undone, effective) WHERE undoes IS NULL;
  PRAGMA user_version = 1;
`;

/** Adds what the log is filtered by. */
const LOG_INDEX = `
  ALTER TABLE history ADD COLUMN player_id TEXT;
  ALTER TABLE history ADD COLUMN category TEXT NOT NULL DEFAULT 'content';
  ALTER TABLE history ADD COLUMN subjects TEXT NOT NULL DEFAULT '';
  ALTER TABLE history ADD COLUMN names TEXT NOT NULL DEFAULT '';
  PRAGMA user_version = 2;
`;

/** What tokens showed before their descriptions could be shown. */
const OLD_FACTS: readonly TokenFact[] = ["health", "conditions"];

/** Changes and rolls with the same columns. Keys sort by time, also within the same moment. */
const LOG = `
  SELECT at || ' change ' || printf('%012d', id) AS key, 'change' AS source, id, at, author,
         player_id AS playerId, category, subjects, label || ' ' || names AS text
  FROM history
  UNION ALL
  SELECT at || ' roll ' || printf('%012d', id), 'roll', id, at,
         CASE WHEN json_extract(data, '$.playerId') IS NULL THEN 'GM' ELSE coalesce(
           (SELECT json_extract(player.data, '$.name') FROM entities AS player
            WHERE player.kind = 'player' AND player.deleted_at IS NULL
              AND player.id = json_extract(rolls.data, '$.playerId')),
           json_extract(data, '$.actorName')) END,
         json_extract(data, '$.playerId'), 'roll',
         ' ' || coalesce(json_extract(data, '$.actor.kind') || ':' ||
                         json_extract(data, '$.actor.id'), '') || ' ',
         json_extract(data, '$.actorName') || ' ' ||
         coalesce(json_extract(data, '$.result.name'), '')
  FROM rolls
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

  list<K extends Kind>(kind: K): EntityOf<K>[] {
    const pending = [...this.pending.values()].filter((entry) => entry.kind === kind);
    const changed = new Set(pending.map(({ id }) => id));
    return [
      ...this.store.list(kind).filter(({ id }) => !changed.has(id)),
      ...pending.flatMap(({ data }) => (data === null ? [] : [JSON.parse(data) as EntityOf<K>])),
    ];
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
  /** Grows whenever anything changes. */
  revision = 0;
  private readonly db: DatabaseSync;
  private readonly live = new Map<Kind, Map<string, { entity: EntityOf<Kind>; data: string }>>(
    KINDS.map((kind) => [kind, new Map()]),
  );
  private latest = 0;
  private readonly memories = new Map<string, readonly string[]>();

  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
    this.db.exec(SCHEMA);
    this.db.function("matches", { deterministic: true }, (text, search) =>
      matchesSearch(String(text), String(search)) ? 1 : 0,
    );
    this.migrate();
    const rows = this.db
      .prepare("SELECT kind, id, data FROM entities WHERE deleted_at IS NULL")
      .all() as { kind: Kind; id: string; data: string }[];
    for (const { kind, id, data } of rows) this.remember(kind, id, data);
    const explored = this.db.prepare("SELECT scene_id, squares FROM explored").all() as {
      scene_id: string;
      squares: string;
    }[];
    for (const { scene_id, squares } of explored) this.memories.set(scene_id, JSON.parse(squares));
  }

  private migrate(): void {
    const { user_version } = this.db.prepare("PRAGMA user_version").get() as {
      user_version: number;
    };
    if (user_version >= 2) return;
    this.db.exec("BEGIN IMMEDIATE");
    try {
      if (user_version < 1) {
        this.db.exec(HISTORY_STATE);
        const undos = this.db
          .prepare("SELECT id, undoes FROM history WHERE undoes IS NOT NULL ORDER BY id")
          .all() as { id: number; undoes: number }[];
        for (const { id, undoes } of undos) this.markUndone(undoes, id);
      }
      this.db.exec(LOG_INDEX);
      this.indexHistory();
      this.keepDescriptionsHidden();
      this.db.exec("COMMIT");
    } catch (error) {
      this.rollback();
      throw error;
    }
  }

  /**
   * Older changes only have the name of their author. Whose it was at that moment comes from
   * following the history from its beginning.
   */
  private indexHistory(): void {
    const ids = this.db.prepare("SELECT id FROM history ORDER BY id").all() as { id: number }[];
    const read = this.db.prepare("SELECT author, changes FROM history WHERE id = ?");
    const load = (id: number) => {
      const { author, changes } = read.get(id) as { author: string; changes: string };
      return { author, changes: JSON.parse(changes) as Change[] };
    };
    const nameIn = (data: string | null) =>
      data === null ? undefined : (JSON.parse(data) as { name: string }).name;

    // Who was there at the beginning: whoever never changed, and what the first changes replaced.
    const names = new Map<string, string | undefined>();
    for (const { id } of ids) {
      for (const change of load(id).changes) {
        if (change.kind === "player" && !names.has(change.id)) {
          names.set(change.id, nameIn(change.before));
        }
      }
    }
    const saved = this.db.prepare("SELECT id, data FROM entities WHERE kind = 'player'").all();
    for (const { id, data } of saved as { id: string; data: string }[]) {
      if (!names.has(id)) names.set(id, nameIn(data));
    }

    const save = this.db.prepare(
      "UPDATE history SET player_id = ?, category = ?, subjects = ?, names = ? WHERE id = ?",
    );
    for (const { id } of ids) {
      const { author, changes } = load(id);
      const owners = [...names].filter(([, name]) => name === author);
      const playerId = owners.length === 1 ? owners[0]?.[0] : undefined;
      const { category, subjects, names: about } = indexOf(changes);
      save.run(playerId ?? null, category, subjects, about, id);
      for (const change of changes) {
        if (change.kind === "player") names.set(change.id, nameIn(change.after));
      }
    }
  }

  /**
   * The descriptions of older creatures were only for the GM, so the campaign goes on without
   * showing them until the GM decides. The history gets the same choice, so that undoing an older
   * change of the campaign still works and does not show them either.
   */
  private keepDescriptionsHidden(): void {
    const described = this.db
      .prepare(
        `SELECT 1 FROM entities
         WHERE kind = 'npc' AND coalesce(json_extract(data, '$.description'), '') != '' LIMIT 1`,
      )
      .get();
    if (!described) return;
    const choose = (data: string): string => {
      const campaign = JSON.parse(data) as { shows?: unknown };
      return campaign.shows ? data : JSON.stringify({ ...campaign, shows: OLD_FACTS });
    };
    const campaigns = this.db
      .prepare("SELECT id, data FROM entities WHERE kind = 'campaign'")
      .all() as { id: string; data: string }[];
    const save = this.db.prepare("UPDATE entities SET data = ? WHERE kind = 'campaign' AND id = ?");
    for (const { id, data } of campaigns) save.run(choose(data), id);

    const history = this.db
      .prepare(`SELECT id, changes FROM history WHERE instr(changes, '"kind":"campaign"') > 0`)
      .all() as { id: number; changes: string }[];
    const rewrite = this.db.prepare("UPDATE history SET changes = ? WHERE id = ?");
    for (const { id, changes } of history) {
      const chosen = (JSON.parse(changes) as Change[]).map((change) =>
        change.kind === "campaign"
          ? {
              ...change,
              before: change.before && choose(change.before),
              after: change.after && choose(change.after),
            }
          : change,
      );
      rewrite.run(JSON.stringify(chosen), id);
    }
  }

  /** Always later than the previous one since the campaign was opened, so that the log keeps the order of what happened. */
  private now(): string {
    this.latest = Math.max(Date.now(), this.latest + 1);
    return new Date(this.latest).toISOString();
  }

  /** Changes and rolls, newest first. */
  log(filter: LogFilter & { characterIds?: readonly string[] }): LogPage {
    const { categories, by, playerId, text, cursor, limit = 50, characterIds = [] } = filter;
    const conditions = ["1 = 1"];
    const values: (string | number)[] = [];
    const require = (condition: string, ...parameters: (string | number)[]) => {
      conditions.push(condition);
      values.push(...parameters);
    };
    if (cursor !== undefined) require("key < ?", cursor);
    if (by) require(`playerId IS ${by === "gm" ? "" : "NOT "}NULL`);
    if (categories) {
      require(`category IN (${categories.map(() => "?").join(", ")})`, ...categories);
    }
    if (playerId !== undefined) {
      const touched = characterIds.map(() => "OR instr(subjects, ?) > 0").join(" ");
      require(`(playerId = ? ${touched})`, playerId, ...characterIds.map((id) => ` character:${id} `));
    }
    if (text?.trim()) require("matches(coalesce(author, '') || ' ' || text, ?) = 1", text);
    const rows = this.db
      .prepare(
        `SELECT key, source, id FROM (${LOG}) WHERE ${conditions.join(" AND ")}
         ORDER BY key DESC LIMIT ?`,
      )
      .all(...values, limit + 1) as { key: string; source: LogEntry["source"]; id: number }[];
    const page = rows.slice(0, limit);
    const last = page.at(-1);
    return {
      entries: page.map(({ key, source, id }) =>
        source === "roll" ? this.loggedRoll(key, id) : this.loggedChange(key, id),
      ),
      ...(rows.length > limit && last ? { next: last.key } : {}),
    };
  }

  private loggedRoll(key: string, id: number): LogEntry {
    const { at, data } = this.db.prepare("SELECT at, data FROM rolls WHERE id = ?").get(id) as {
      at: string;
      data: string;
    };
    const roll = JSON.parse(data) as { playerId?: string; actorName: string };
    const { playerId, actorName } = roll;
    const author = (playerId && this.get("player", playerId)?.name) || (playerId ? actorName : "GM");
    return {
      ...{ key, source: "roll", id, at, author, category: "roll", label: "roll", undone: false },
      ...(playerId ? { playerId } : {}),
      entities: [],
      roll,
    };
  }

  private loggedChange(key: string, id: number): LogEntry {
    const row = this.db
      .prepare(
        `SELECT at, author, player_id, category, label, undoes, undone, subjects, names, changes
         FROM history WHERE id = ?`,
      )
      .get(id) as {
      at: string;
      author: string;
      player_id: string | null;
      category: LogEntry["category"];
      label: string;
      undoes: number | null;
      undone: number;
      subjects: string;
      names: string;
      changes: string;
    };
    const { at, author, player_id, category, label, undoes, undone, subjects, names } = row;
    const entities = (JSON.parse(row.changes) as Change[]).map(describeEntity);
    if (entities.length === 0) {
      // A note changed nothing, but it still says who it is about.
      const [kind = "", subject = ""] = subjects.trim().split(":");
      const about = { kind: kind as Kind, id: subject, name: names, action: "update" as const };
      entities.push({ ...about, fields: [] });
    }
    return {
      ...{ key, source: "change", id, at, author, category, label, entities },
      undone: undone === 1,
      ...(player_id === null ? {} : { playerId: player_id }),
      ...(undoes === null ? {} : { undoes }),
    };
  }

  /** Something that happened without changing anything, for the log. It cannot be undone. */
  note(author: Author, label: string, subject: { kind: Kind; id: string; name: string }): void {
    const { kind, id, name } = subject;
    const data = JSON.stringify({ name });
    const { category, subjects, names } = indexOf([{ kind, id, before: data, after: data }]);
    this.db
      .prepare(
        `INSERT INTO history (at, author, player_id, label, category, subjects, names, changes)
         VALUES (?, ?, ?, ?, ?, ?, ?, '[]')`,
      )
      .run(this.now(), author.name, author.playerId ?? null, label, category, subjects, names);
  }

  /** SQLite may have rolled back already, for example when the disk is full. */
  private rollback(): void {
    if (this.db.isTransaction) this.db.exec("ROLLBACK");
  }

  /**
   * Undoing an undo puts the original change back in effect, so the state alternates along the
   * chain. A change that is back in effect counts as recent as the undo that revived it.
   */
  private markUndone(target: number, by: number): void {
    const parent = this.db.prepare("SELECT undoes FROM history WHERE id = ?");
    const undo = this.db.prepare("UPDATE history SET undone = 1 WHERE id = ?");
    const revive = this.db.prepare("UPDATE history SET undone = 0, effective = ? WHERE id = ?");
    let current: number | null = target;
    for (let undone = true; current !== null; undone = !undone) {
      if (undone) undo.run(current);
      else revive.run(by, current);
      current = (parent.get(current) as { undoes: number | null }).undoes;
    }
  }

  /** Who can come in. */
  keys(): { playerId: string; hash: string }[] {
    return this.db.prepare("SELECT player_id AS playerId, key_hash AS hash FROM player_keys").all() as {
      playerId: string;
      hash: string;
    }[];
  }

  /** Those of now, so that going back in time does not open the door to an old key. */
  replaceKeys(keys: readonly { playerId: string; hash: string }[]): void {
    this.db.exec("DELETE FROM player_keys");
    const add = this.db.prepare("INSERT INTO player_keys (player_id, key_hash) VALUES (?, ?)");
    for (const { playerId, hash } of keys) add.run(playerId, hash);
  }

  /** Writes a copy of the campaign as it is now in another file. */
  copyTo(path: string): void {
    this.db.prepare("VACUUM INTO ?").run(path);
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

  /** The latest changes without their content, light enough to send after every change. */
  historySummary(limit: number): Omit<HistoryEntry, "changes">[] {
    const rows = this.db
      .prepare(`SELECT id, at, author, label, undoes, undone FROM history WHERE changes != '[]'
         ORDER BY id DESC LIMIT ?`)
      .all(limit) as (Omit<HistoryEntry, "changes" | "undone"> & { undone: number })[];
    return rows.map((row) => ({ ...row, undone: row.undone === 1 }));
  }

  trashSummary(limit: number): { kind: Kind; id: string; name: string; deletedAt: string }[] {
    return this.db
      .prepare(
        `SELECT kind, id, deleted_at AS deletedAt,
                coalesce(json_extract(data, '$.name'), json_extract(data, '$.title'), id) AS name
         FROM entities WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC LIMIT ?`,
      )
      .all(limit) as { kind: Kind; id: string; name: string; deletedAt: string }[];
  }

  /** Saves an entity that must always exist, outside the history. */
  initialize(kind: Kind, entity: unknown): void {
    const { id, ...rest } = ENTITY_SCHEMAS[kind].parse(entity);
    const data = JSON.stringify({ id, ...rest });
    this.db.prepare("INSERT INTO entities (kind, id, data) VALUES (?, ?, ?)").run(kind, id, data);
    this.remember(kind, id, data);
  }

  transact<T>(
    author: string | Author,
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

  /** What undoing reverts: one change, or the latest one that is still in effect. */
  undoable(changeId?: number): HistoryEntry | undefined {
    return changeId === undefined
      ? this.history(1, "undoable")[0]
      : this.history(1, "all", changeId)[0];
  }

  /** Reverts one change, or the latest one that is still in effect. */
  undo(author: string | Author, changeId?: number): { changeId: number; label: string } {
    const target = this.undoable(changeId);
    if (!target || target.undone || target.changes.length === 0) {
      throw new TableError("nothing-to-undo", "There is no change to undo");
    }
    const changes = target.changes.map(({ kind, id, before, after, trashed }) => {
      if (this.raw(kind, id) !== after) {
        throw new TableError(
          "conflict",
          `${kind} "${id}" changed after change ${target.id}; undo the later changes first`,
        );
      }
      return { kind, id, before: after, after: before, ...(trashed ? { trashed } : {}) };
    });
    const id = this.commit(author, `undo: ${target.label}`, changes, target.id);
    return { changeId: id, label: target.label };
  }

  history(limit: number, filter: "all" | "undoable" = "all", id?: number): HistoryEntry[] {
    const conditions = [
      ...(id === undefined ? [] : ["id = :id"]),
      ...(filter === "undoable" ? ["undoes IS NULL", "undone = 0", "changes != '[]'"] : []),
    ];
    const rows = this.db
      .prepare(
        `SELECT id, at, author, label, undoes, undone, changes FROM history
         ${conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""}
         ORDER BY ${filter === "undoable" ? "effective" : "id"} DESC LIMIT :limit`,
      )
      .all({ limit, ...(id === undefined ? {} : { id }) }) as {
      id: number;
      at: string;
      author: string;
      label: string;
      undoes: number | null;
      undone: number;
      changes: string;
    }[];
    return rows.map(({ undone, changes, ...row }) => ({
      ...row,
      undone: undone === 1,
      changes: JSON.parse(changes),
    }));
  }

  addRoll(data: unknown): StoredRoll {
    return this.append("rolls", data);
  }

  /** Every roll of the campaign, one at a time. */
  *everyRoll(): Generator<unknown> {
    for (const row of this.db.prepare("SELECT data FROM rolls ORDER BY id").iterate()) {
      yield JSON.parse((row as { data: string }).data);
    }
  }

  /** The latest rolls, oldest first. */
  rolls(limit: number): StoredRoll[] {
    return this.latestOf("rolls", limit);
  }

  addMessage(data: unknown): StoredEntry {
    return this.append("messages", data);
  }

  /** The latest messages, oldest first. */
  messages(limit: number): StoredEntry[] {
    return this.latestOf("messages", limit);
  }

  removeMessage(id: number): void {
    this.db.prepare("DELETE FROM messages WHERE id = ?").run(id);
  }

  private append(list: "rolls" | "messages", data: unknown): StoredEntry {
    const at = this.now();
    const { lastInsertRowid } = this.db
      .prepare(`INSERT INTO ${list} (at, data) VALUES (?, ?)`)
      .run(at, JSON.stringify(data));
    return { id: Number(lastInsertRowid), at, data };
  }

  private latestOf(list: "rolls" | "messages", limit: number): StoredEntry[] {
    const rows = this.db
      .prepare(`SELECT id, at, data FROM ${list} ORDER BY id DESC LIMIT ?`)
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

  /** What the party has seen of a scene, by rows. "1" marks an explored square. */
  explored(sceneId: string): readonly string[] {
    return this.memories.get(sceneId) ?? [];
  }

  /**
   * Replaces what the party has seen of a scene. It is outside the history: it changes with every
   * step, and undoing an edit must not depend on where everybody has walked since.
   */
  explore(sceneId: string, squares: readonly string[]): void {
    this.db
      .prepare(
        `INSERT INTO explored (scene_id, squares) VALUES (?, ?)
         ON CONFLICT (scene_id) DO UPDATE SET squares = excluded.squares`,
      )
      .run(sceneId, JSON.stringify(squares));
    this.memories.set(sceneId, squares);
  }

  private raw(kind: Kind, id: string): string | null {
    return this.live.get(kind)?.get(id)?.data ?? null;
  }

  private remember(kind: Kind, id: string, data: string | null): void {
    this.revision++;
    if (CONTENT_KINDS.has(kind)) this.contentRevision++;
    const entries = this.live.get(kind);
    if (data === null) entries?.delete(id);
    else entries?.set(id, { entity: JSON.parse(data), data });
  }

  private commit(
    author: string | Author,
    label: string,
    asked: Change[],
    undoes: number | null,
  ): number {
    const inTrash = this.db.prepare(
      "SELECT data FROM entities WHERE kind = ? AND id = ? AND deleted_at IS NOT NULL",
    );
    const changes = asked.map((change) => {
      if (change.before !== null) return change;
      const { data } = (inTrash.get(change.kind, change.id) ?? {}) as { data?: string };
      return data === undefined || data === change.after ? change : { ...change, trashed: data };
    });
    const at = this.now();
    const { name, playerId }: Author = typeof author === "string" ? { name: author } : author;
    const { category, subjects, names } = indexOf(changes);
    const save = this.db.prepare(
      `INSERT INTO entities (kind, id, data) VALUES (?, ?, ?)
       ON CONFLICT (kind, id) DO UPDATE SET data = excluded.data, deleted_at = NULL`,
    );
    const remove = this.db.prepare(
      "UPDATE entities SET deleted_at = ?, data = coalesce(?, data) WHERE kind = ? AND id = ?",
    );
    this.db.exec("BEGIN IMMEDIATE");
    let changeId: number;
    try {
      for (const { kind, id, after, trashed } of changes) {
        if (after === null) remove.run(at, trashed ?? null, kind, id);
        else save.run(kind, id, after);
      }
      const { lastInsertRowid } = this.db
        .prepare(
          `INSERT INTO history
             (at, author, player_id, label, undoes, category, subjects, names, changes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          at,
          name,
          playerId ?? null,
          label,
          undoes,
          category,
          subjects,
          names,
          JSON.stringify(changes),
        );
      changeId = Number(lastInsertRowid);
      this.db.prepare("UPDATE history SET effective = id WHERE id = ?").run(changeId);
      if (undoes !== null) this.markUndone(undoes, changeId);
      this.db.exec("COMMIT");
    } catch (error) {
      this.rollback();
      throw error;
    }
    for (const { kind, id, after } of changes) this.remember(kind, id, after);
    return changeId;
  }
}
