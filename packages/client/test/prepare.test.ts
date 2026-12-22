import { type Command, Store, Table } from "@gvvtt/server";
import { beforeEach, describe, expect, it } from "vitest";
import { describeChange } from "../src/prep/history";
import { placeCommand } from "../src/prep/place";
import { type HistoryItem, listOf, newestFirst, type SeenScene, tokensOf } from "../src/table/model";

const GM = { role: "gm", name: "GM" } as const;

describe("preparing a session on a real table", () => {
  let table: Table;
  const gm = (command: Command) => table.execute(GM, command);
  const view = () => table.view(GM);
  const place = (kind: "npc" | "character", id: string) =>
    gm(
      placeCommand(
        view(),
        view().get("scene:cave") as SeenScene,
        tokensOf(view(), "cave"),
        { kind, id },
        { x: 5, y: 5 },
        "medium",
      ),
    );
  const latest = () => {
    const [item] = listOf<HistoryItem>(view(), "history").sort(newestFirst);
    return item ? describeChange(item, view()) : undefined;
  };

  beforeEach(() => {
    table = new Table(new Store(":memory:"));
    gm({ type: "entity.create", kind: "scene", data: { id: "cave", name: "Cueva" } });
    gm({ type: "entity.create", kind: "npc", data: { id: "goblin", name: "Trasgo", ac: 15, maxHp: 10 } });
  });

  it("gives every creature on the map its own hit points", () => {
    place("npc", "goblin");
    gm({ type: "hp.adjust", actor: { kind: "npc", id: "goblin" }, damage: 10 });
    place("npc", "goblin");
    place("npc", "goblin");
    const tokens = tokensOf(view(), "cave");
    expect(tokens.map(({ name }) => name).sort()).toEqual(["Trasgo", "Trasgo 2", "Trasgo 3"]);
    expect(new Set(tokens.map(({ actor }) => actor?.id)).size).toBe(3);
    expect(tokens.map(({ hp }) => hp?.current).sort((a = 0, b = 0) => a - b)).toEqual([0, 10, 10]);
    expect(new Set(tokens.map(({ position }) => `${position.x},${position.y}`)).size).toBe(3);
    expect(tokens.every(({ hidden }) => hidden)).toBe(true);
  });

  it("shares one character among all its tokens and shows them at once", () => {
    gm({ type: "entity.create", kind: "character", data: { id: "aria", name: "Aria" } });
    place("character", "aria");
    place("character", "aria");
    const tokens = tokensOf(view(), "cave");
    expect(tokens.map(({ actor }) => actor?.id)).toEqual(["aria", "aria"]);
    expect(tokens.every(({ hidden }) => !hidden)).toBe(true);
  });

  it("describes each change in Spanish", () => {
    expect(latest()).toBe("Creó NPC Trasgo");
    gm({ type: "entity.update", kind: "npc", id: "goblin", patch: { ac: 16 } });
    expect(latest()).toBe("Editó NPC Trasgo");
    gm({ type: "hp.adjust", actor: { kind: "npc", id: "goblin" }, damage: 1 });
    expect(latest()).toBe("Cambió los PG de Trasgo");
    gm({ type: "fog.set", sceneId: "cave", area: { x: 0, y: 0, width: 1, height: 1 }, revealed: true });
    expect(latest()).toBe("Descubrió una zona");
    gm({ type: "history.undo" });
    expect(latest()).toBe("Deshizo: Descubrió una zona");
    gm({ type: "entity.delete", kind: "npc", id: "goblin" });
    expect(latest()).toBe("Borró NPC Trasgo");
    gm({ type: "entity.restore", kind: "npc", id: "goblin" });
    expect(latest()).toBe("Restauró NPC Trasgo");
    const { playerId } = gm({ type: "player.invite", name: "Ana" }) as { playerId: string };
    expect(latest()).toBe("Invitó a Ana");
    gm({ type: "player.update", playerId, patch: { name: "Ana María" } });
    expect(latest()).toBe("Editó jugador Ana María");
    place("npc", "goblin");
    const [token] = tokensOf(view(), "cave");
    gm({ type: "token.move", tokenId: token?.id ?? "", path: [{ x: 0, y: 0 }] });
    expect(latest()).toBe("Movió a Trasgo");
    gm({ type: "token.light", tokenId: token?.id ?? "", light: { bright: 20, dim: 20 } });
    expect(latest()).toBe("Encendió la luz de Trasgo");
    gm({ type: "token.light", tokenId: token?.id ?? "" });
    expect(latest()).toBe("Apagó la luz de Trasgo");
    const stretch = { from: { x: 0, y: 0 }, to: { x: 1, y: 0 } };
    gm({ type: "wall.place", sceneId: "cave", walls: [{ ...stretch, door: "closed" }] });
    expect(latest()).toBe("Dibujó paredes o puertas");
    gm({ type: "door.set", sceneId: "cave", ...stretch, open: true });
    expect(latest()).toBe("Abrió una puerta");
    gm({ type: "door.set", sceneId: "cave", ...stretch, open: false });
    expect(latest()).toBe("Cerró una puerta");
    gm({ type: "wall.erase", sceneId: "cave", ...stretch });
    expect(latest()).toBe("Borró una pared o una puerta");
    gm({ type: "combat.start", sceneId: "cave", tokenIds: [token?.id ?? ""] });
    expect(latest()).toBe("Empezó el combate");
    gm({ type: "combat.next", sceneId: "cave" });
    expect(latest()).toBe("Pasó de turno");
    gm({ type: "combat.end", sceneId: "cave" });
    expect(latest()).toBe("Terminó el combate");
  });
});
