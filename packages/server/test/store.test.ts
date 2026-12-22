import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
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
