import { npcFromMonster, SPANISH_BESTIARY } from "@gvvtt/rules/bestiary";
import { ORIGINAL_ITEMS, PROPS } from "@gvvtt/rules/workshop";
import { type Actor, Store, Table } from "@gvvtt/server";
import { describe, expect, it } from "vitest";
import { t } from "../src/i18n";
import { describeChange } from "../src/prep/history";
import { newCreatureCommand, propCommand } from "../src/prep/place";
import {
  createContentReader,
  type HistoryItem,
  listOf,
  type SeenScene,
  tokensOf,
} from "../src/table/model";
import { EMBLEMS } from "../src/ui/emblems";

const GM: Actor = { role: "gm", name: "GM" };

function createTable() {
  const table = new Table(new Store(":memory:"));
  table.execute(GM, {
    type: "entity.create",
    kind: "scene",
    data: { id: "cave", name: "Cueva", visible: true },
  });
  const { playerId } = table.execute(GM, { type: "player.invite", name: "Ana" }) as {
    playerId: string;
  };
  const scene = table.view(GM).get("scene:cave") as SeenScene;
  return { table, scene, ana: { role: "player", playerId } as Actor };
}

describe("things ready to use", () => {
  it("puts every prop on the map, each with a drawing and a name for it", () => {
    const { table, scene, ana } = createTable();
    for (const prop of PROPS) {
      expect(EMBLEMS[prop.emblem], prop.emblem).toBeDefined();
      expect(t.emblems[prop.emblem], prop.emblem).toBeDefined();
      table.execute(GM, propCommand(scene, tokensOf(table.view(GM), "cave"), prop, { x: 0, y: 0 }));
    }
    const seen = tokensOf(table.view(ana), "cave");
    expect(seen.length).toBe(PROPS.filter(({ hidden }) => !hidden).length);
    const chest = seen.find(({ name }) => name === "Cofre");
    expect(chest).toMatchObject({ emblem: "chest", model: "chest", details: { description: expect.any(String) } });
    expect(JSON.stringify([...table.view(ana)])).not.toContain("CD 15");
  });

  it("creates a creature with its token as one change", () => {
    const { table, scene } = createTable();
    const wolf = SPANISH_BESTIARY.find(({ id }) => id === "wolf");
    if (!wolf) throw new Error("wolf");
    const npc = { ...npcFromMonster(wolf), id: "wolf-1" };
    table.execute(GM, newCreatureCommand(scene, [], npc, { x: 3, y: 3 }));
    expect(tokensOf(table.view(GM), "cave")).toMatchObject([{ name: wolf.name, hidden: true }]);
    table.execute(GM, { type: "history.undo" });
    expect(table.store.list("npc")).toEqual([]);
  });
});

describe("what the page of a player has at hand", () => {
  it("has the color of an item but not how rare it is", () => {
    const { table } = createTable();
    const read = createContentReader();
    const rare = (isGm: boolean) =>
      [...read(table.view(GM), isGm).items.values()].filter((item) => item.rarity).length;
    expect(rare(true)).toBeGreaterThan(200);
    expect(rare(false)).toBe(0);
    const items = [...read(table.view(GM), false).items.values()];
    expect(items.filter(({ nameColor }) => nameColor).length).toBeGreaterThan(200);
  });

  it("keeps a change to an entry of the manual under the same id", () => {
    const { table } = createTable();
    const read = createContentReader();
    const fireball = read(table.view(GM), true).spells.get("fireball");
    const data = { ...fireball, description: "Otra." };
    table.execute(GM, { type: "entity.create", kind: "spell", data });
    expect(read(table.view(GM), true).spells.get("fireball")?.description).toBe("Otra.");
    for (const item of ORIGINAL_ITEMS) {
      table.execute(GM, { type: "entity.create", kind: "item", data: { ...item } });
    }
  });
});

describe("history of states and legendary actions", () => {
  it("is told in Spanish", () => {
    const { table } = createTable();
    table.execute(GM, {
      type: "entity.create",
      kind: "npc",
      data: { id: "boss", name: "Jefa", ac: 15, maxHp: 20, legendary: { uses: 3, resistances: 1 }, actions: [{ id: "a", name: "Garra", kind: "legendary" }] },
    });
    const told = () => {
      const entries = table.view(GM);
      const [latest] = listOf<HistoryItem>(entries, "history").sort((a, b) => b.id - a.id);
      return latest && describeChange(latest, entries);
    };
    const actor = { kind: "npc", id: "boss" } as const;
    table.execute(GM, { type: "condition.set", actor, add: ["prone"] });
    expect(told()).toBe("Cambió los estados de Jefa");
    table.execute(GM, { type: "legendary.spend", npcId: "boss", actionId: "a" });
    expect(told()).toBe("Acción legendaria de Jefa: Garra");
    table.execute(GM, { type: "legendary.resist", npcId: "boss" });
    expect(told()).toBe("Resistencia legendaria de Jefa");
  });
});
