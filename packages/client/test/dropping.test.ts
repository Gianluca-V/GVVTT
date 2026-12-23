import type { Item } from "@gvvtt/rules";
import { SPANISH_BESTIARY } from "@gvvtt/rules/bestiary";
import { PROPS } from "@gvvtt/rules/workshop";
import { type Actor, type Command, Store, Table } from "@gvvtt/server";
import { describe, expect, it } from "vitest";
import type { Cargo } from "../src/prep/carry";
import { cornerFor, dropCommand, pictureCommand } from "../src/prep/place";
import { type SeenScene, tokensOf } from "../src/table/model";

const GM: Actor = { role: "gm", name: "GM" };

function createTable() {
  const table = new Table(new Store(":memory:"));
  const gm = (command: Command) => table.execute(GM, command);
  gm({
    type: "entity.create",
    kind: "scene",
    data: { id: "cave", name: "Cueva", columns: 20, rows: 10, visible: true },
  });
  const { playerId } = gm({ type: "player.invite", name: "Ana" }) as { playerId: string };
  const view = () => table.view(GM);
  const scene = view().get("scene:cave") as SeenScene;
  const tokens = (actor: Actor = GM) => tokensOf(table.view(actor), "cave");
  const drop = (cargo: Cargo, x: number, y: number) =>
    gm(dropCommand(view(), scene, tokens(), cargo, { x, y }));
  return { table, gm, scene, tokens, drop, ana: { role: "player", playerId } as Actor };
}

const propOf = (id: string): Cargo => {
  const prop = PROPS.find((one) => one.id === id);
  if (!prop) throw new Error(id);
  return { kind: "prop", prop };
};

describe("what is dropped on the map", () => {
  it("leaves things right there, even on top of others", () => {
    const { drop, tokens } = createTable();
    drop(propOf("table"), 6, 4);
    drop(propOf("candles"), 6, 4);
    expect(tokens().map(({ name, position: { x, y } }) => [name, x, y])).toEqual(
      expect.arrayContaining([
        ["Mesa", 6, 4],
        ["Velas", 6, 4],
      ]),
    );
  });

  it("looks for a free space for creatures", () => {
    const { drop, tokens } = createTable();
    const creature = SPANISH_BESTIARY.find(({ id }) => id === "wolf");
    if (!creature) throw new Error("wolf");
    drop({ kind: "creature", creature }, 3, 3);
    drop({ kind: "creature", creature }, 3, 3);
    const places = tokens().map(({ position: { x, y } }) => `${x},${y}`);
    expect(places).toContain("3,3");
    expect(new Set(places).size).toBe(2);
    expect(tokens().every(({ actor, hidden }) => actor?.kind === "npc" && hidden)).toBe(true);
  });

  it("puts a prepared character where it was left", () => {
    const { gm, drop, tokens } = createTable();
    gm({ type: "entity.create", kind: "character", data: { id: "aria", name: "Aria" } });
    drop({ kind: "actor", actor: { kind: "character", id: "aria" } }, 7, 2);
    expect(tokens()).toMatchObject([{ position: { x: 7, y: 2 }, actor: { id: "aria" } }]);
  });

  it("keeps everything inside the scene, with its middle under the pointer", () => {
    const { scene } = createTable();
    expect(cornerFor(scene, { x: 5, y: 5 }, "huge")).toEqual({ x: 4, y: 4 });
    expect(cornerFor(scene, { x: 19, y: 9 }, "huge")).toEqual({ x: 17, y: 7 });
    expect(cornerFor(scene, { x: 0, y: 0 }, "huge")).toEqual({ x: 0, y: 0 });
  });

  it("shows players an item without what it hides", () => {
    const { drop, tokens, ana } = createTable();
    const item = {
      id: "orb",
      name: "Orbe",
      kind: "treasure",
      description: "Late con SECRETO.",
      gmNotes: "Es una trampa SECRETA.",
      hides: ["description"],
      light: { bright: 10, dim: 10 },
    } as unknown as Item;
    drop({ kind: "item", item }, 2, 2);
    expect(tokens(ana)).toMatchObject([{ name: "Orbe", glow: { bright: 10, dim: 10 } }]);
    expect(JSON.stringify(tokens(ana))).not.toContain("SECRET");
    expect(tokens()[0]?.gmNotes).toContain("Late con SECRETO.");
  });

  it("names a picture after its file", () => {
    const { scene, gm, tokens } = createTable();
    const image = `${"a".repeat(64)}.png`;
    gm(pictureCommand(scene, "puente_de-piedra.png", image, { x: 1, y: 1 }));
    expect(tokens()).toMatchObject([{ name: "puente de piedra", image, hidden: false }]);
  });
});
