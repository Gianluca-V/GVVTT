import { type Actor, type Command, Store, Table } from "../src/index";

export const GM: Actor = { role: "gm", name: "GM" };

/** A table in memory whose dice always show the same face, capped by the die. */
export function createTable(face = 10) {
  const store = new Store(":memory:");
  const table = new Table(store, { rng: (sides) => Math.min(face, sides) });
  const gm = (command: Command) => table.execute(GM, command);
  return { store, table, gm };
}

/** A scene with a player character, a visible goblin and a hidden assassin. */
export function createEncounter(face = 10) {
  const context = createTable(face);
  const { table, gm } = context;

  gm({
    type: "entity.create",
    kind: "scene",
    data: { id: "cave", name: "Cueva", columns: 20, rows: 10, visible: true, gmNotes: "SECRET-SCENE" },
  });
  const invite = gm({ type: "player.invite", name: "Ana" }) as { playerId: string; key: string };
  const ana: Actor = { role: "player", playerId: invite.playerId };
  const other = gm({ type: "player.invite", name: "Beto" }) as { playerId: string; key: string };
  const beto: Actor = { role: "player", playerId: other.playerId };

  table.execute(ana, {
    type: "entity.create",
    kind: "character",
    data: {
      id: "aria",
      name: "Aria",
      backstory: "SECRET-ARIA",
      classes: [{ classId: "fighter", level: 1 }],
      abilities: { str: 16, dex: 14 },
      inventory: [{ id: "bow", itemId: "longbow", equipped: true }],
    },
  });
  gm({
    type: "entity.create",
    kind: "npc",
    data: {
      id: "goblin",
      name: "Goblin",
      ac: 15,
      maxHp: 10,
      gmNotes: "SECRET-GOBLIN",
      actions: [
        {
          id: "bite",
          name: "Mordisco",
          attack: { type: "melee", bonus: 4, damage: [{ formula: "1d6", type: "piercing" }] },
        },
      ],
    },
  });
  gm({
    type: "entity.create",
    kind: "npc",
    data: { id: "assassin", name: "SECRET-ASSASSIN", ac: 17, maxHp: 40 },
  });

  const token = (id: string, kind: "character" | "npc", x: number, hidden = false) =>
    gm({
      type: "entity.create",
      kind: "token",
      data: {
        id: `t-${id}`,
        sceneId: "cave",
        actor: { kind, id },
        name: id === "assassin" ? "SECRET-ASSASSIN" : id,
        position: { x, y: 0, elevation: 0 },
        hidden,
      },
    });
  token("aria", "character", 0);
  token("goblin", "npc", 6);
  token("assassin", "npc", 1, true);

  return { ...context, ana, beto, invite };
}

/** The smallest binary glTF file that carries this content. */
export function glb(json: unknown): Buffer<ArrayBuffer> {
  const text = Buffer.from(JSON.stringify(json));
  const body = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, " ")]);
  const head = Buffer.alloc(20);
  head.write("glTF", 0, "latin1");
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(20 + body.length, 8);
  head.writeUInt32LE(body.length, 12);
  head.write("JSON", 16, "latin1");
  return Buffer.concat([head, body]);
}
