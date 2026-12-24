import { type Command, Store, Table } from "@gvvtt/server";
import { describe, expect, it } from "vitest";
import { t } from "../src/i18n";
import { deletionOf } from "../src/table/removal";

const GM = { role: "gm", name: "GM" } as const;

function createTable() {
  const table = new Table(new Store(":memory:"));
  const gm = (command: Command) => table.execute(GM, command);
  gm({ type: "entity.create", kind: "scene", data: { id: "cave", name: "Cueva" } });
  gm({ type: "entity.create", kind: "npc", data: { id: "bat", name: "Murciélago", ac: 12, maxHp: 1 } });
  const place = (id: string, actor?: object) =>
    gm({
      type: "entity.create",
      kind: "token",
      data: { id, name: id, sceneId: "cave", position: { x: 1, y: 1, elevation: 0 }, ...(actor ? { actor } : {}) },
    });
  return { place, ask: (kind: "npc" | "token", id: string) => deletionOf(table.view(GM), kind, id) };
}

describe("what is asked before deleting", () => {
  it("offers to delete the creature with its last token, so that it is not left in the lists", () => {
    const { place, ask } = createTable();
    place("one", { kind: "npc", id: "bat" });
    expect(ask("token", "one")).toMatchObject({ also: t.removal.creature("Murciélago") });
    place("two", { kind: "npc", id: "bat" });
    expect(ask("token", "one").also).toBeUndefined();
    expect(ask("npc", "bat")).toMatchObject({
      title: t.removal.title("Murciélago"),
      also: t.removal.tokens(2),
    });
  });

  it("asks nothing more for a thing on its own", () => {
    const { place, ask } = createTable();
    place("barrel");
    expect(ask("token", "barrel").also).toBeUndefined();
    expect(ask("npc", "bat").also).toBeUndefined();
  });
});
