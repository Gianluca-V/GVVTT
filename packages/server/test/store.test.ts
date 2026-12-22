import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Store, Table } from "../src/index";
import { GM } from "./helpers";

describe("persistence", () => {
  let folder: string;
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "gvvtt-"));
  });
  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  it("continues where it was after a restart", () => {
    const file = join(folder, "campaign.sqlite");
    const first = new Store(file);
    const table = new Table(first);
    table.execute(GM, { type: "entity.create", kind: "journal", data: { id: "a", title: "Uno" } });
    const { key, playerId } = table.execute(GM, { type: "player.invite", name: "Ana" }) as {
      key: string;
      playerId: string;
    };
    table.execute(GM, { type: "roll.formula", formula: "1d20" });
    first.close();

    const second = new Store(file);
    const reopened = new Table(second);
    expect(second.get("journal", "a")?.title).toBe("Uno");
    expect(reopened.authenticate(key)).toEqual({ role: "player", playerId });
    expect([...reopened.view(GM).keys()].some((entry) => entry.startsWith("roll:"))).toBe(true);
    reopened.execute(GM, { type: "history.undo" });
    second.close();
  });

  it("opens a campaign saved before the history kept its state", () => {
    const file = join(folder, "old.sqlite");
    const old = new DatabaseSync(file);
    const entity = (title: string) =>
      JSON.stringify({ id: "a", title, content: "", visibility: "gm", order: 0 });
    old.exec(`CREATE TABLE history (
      id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, author TEXT NOT NULL,
      label TEXT NOT NULL, undoes INTEGER REFERENCES history (id), changes TEXT NOT NULL
    ) STRICT;
    CREATE TABLE entities (
      kind TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, deleted_at TEXT,
      PRIMARY KEY (kind, id)
    ) STRICT;`);
    const add = old.prepare(
      "INSERT INTO history (at, author, label, undoes, changes) VALUES ('', 'GM', '', ?, ?)",
    );
    const change = (before: string | null, after: string | null) =>
      JSON.stringify([{ kind: "journal", id: "a", before, after }]);
    add.run(null, change(null, entity("1")));
    add.run(null, change(entity("1"), entity("2")));
    add.run(2, change(entity("2"), entity("1")));
    add.run(3, change(entity("1"), entity("2")));
    old.prepare("INSERT INTO entities (kind, id, data) VALUES ('journal', 'a', ?)").run(entity("2"));
    old.close();

    const store = new Store(file);
    expect(store.history(4).map(({ undone }) => undone)).toEqual([false, true, false, false]);
    store.undo("GM");
    expect(store.get("journal", "a")?.title).toBe("1");
    store.close();
  });

  it("ignores custom content that is no longer valid instead of locking the table", () => {
    const file = join(folder, "invalid.sqlite");
    const first = new Store(file);
    new Table(first).execute(GM, {
      type: "entity.create-many",
      entities: [
        { kind: "species", data: { id: "old", name: "Vieja", size: ["medium"] } },
        { kind: "feat", data: { id: "tough", name: "Duro", category: "general" } },
        { kind: "character", data: { id: "aria", name: "Aria", species: "old", feats: ["tough"] } },
      ],
    });
    first.close();

    const raw = new DatabaseSync(file);
    const effects = [{ target: "ac", bonus: "2@cha" }];
    const features = [{ id: "f", name: "F", effects }];
    const data = { id: "old", name: "Vieja", size: ["medium"], features };
    raw
      .prepare("UPDATE entities SET data = ? WHERE kind = 'species'")
      .run(JSON.stringify(data));
    raw.close();

    const silence = vi.spyOn(console, "error").mockImplementation(() => {});
    const second = new Store(file);
    const table = new Table(second);
    expect(table.characterSheet("aria").missingContent).toEqual(["species:old"]);
    table.execute(GM, { type: "player.invite", name: "Ana" });
    table.execute(GM, { type: "entity.create", kind: "feat", data: { name: "X", category: "general" } });
    expect(JSON.stringify(silence.mock.calls)).toContain("old");
    table.execute(GM, { type: "entity.update", kind: "species", id: "old", patch: { features: [] } });
    expect(table.characterSheet("aria").missingContent).toEqual([]);
    silence.mockRestore();
    second.close();
  });

  it("replaces a key and never stores it in clear", () => {
    const store = new Store(":memory:");
    const table = new Table(store);
    const { key, playerId } = table.execute(GM, { type: "player.invite", name: "Ana" }) as {
      key: string;
      playerId: string;
    };
    expect(JSON.stringify([store.history(10), [...table.view(GM)]])).not.toContain(key);
    const next = table.execute(GM, { type: "player.new-key", playerId }) as { key: string };
    expect(table.authenticate(key)).toBeUndefined();
    expect(table.authenticate(next.key)).toEqual({ role: "player", playerId });
    expect(table.authenticate("")).toBeUndefined();
  });
});
