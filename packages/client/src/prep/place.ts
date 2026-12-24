import { type Character, type Item, type Npc, type NpcInput, SIDE_COLORS, type Sides, type Size, squaresOf, tokenOfProp, withoutRarity } from "@gvvtt/rules";
import type { Prop } from "@gvvtt/rules/workshop";
import type { ActorRef, Command } from "@gvvtt/server";
import {
  type Entries,
  freeSquare,
  isUsable,
  listOf,
  type SeenScene,
  type SeenToken,
  sheetOf,
} from "../table/model";
import { newId } from "../ui/ids";
import type { Cargo, Placeable } from "./carry";

/** How the token of somebody looks: its picture in 2D, and its model in both. */
const looksOf = ({ portrait, model, figure }: Pick<NpcInput, "portrait" | "model" | "figure">) => ({
  ...(portrait ? { image: portrait } : {}),
  ...(model ? { model } : {}),
  ...(figure ? { figure } : {}),
});

/**
 * Puts a character or a creature on the map. Hit points live in the creature, so each token after
 * the first gets a creature of its own.
 */
export function placeCommand(
  entries: Entries,
  scene: SeenScene,
  tokens: readonly SeenToken[],
  actor: ActorRef,
  wanted: { x: number; y: number },
  size: Size,
): Command {
  const entity = entries.get(`${actor.kind}:${actor.id}`) as Character | Npc;
  const placed = listOf<{ actor?: ActorRef }>(entries, "token").some(
    (token) => token.actor?.kind === actor.kind && token.actor.id === actor.id,
  );
  const position = { ...freeSquare(scene, tokens, wanted, size), elevation: 0 };
  const token = {
    sceneId: scene.id,
    name: entity.name,
    size,
    position,
    color: SIDE_COLORS[actor.kind],
    hidden: actor.kind === "npc",
    ...looksOf(entity),
  };
  if (actor.kind === "character" || !placed) {
    return { type: "entity.create", kind: "token", data: { ...token, actor } };
  }
  const names = new Set(listOf<{ name: string }>(entries, "npc").map(({ name }) => name));
  const base = entity.name.replace(/ \d+$/, "");
  let number = 2;
  while (names.has(`${base} ${number}`)) number++;
  const name = `${base} ${number}`;
  const id = newId(base);
  return {
    type: "entity.create-many",
    entities: [
      {
        kind: "npc",
        data: {
          ...entity,
          id,
          name,
          damageTaken: 0,
          temporaryHp: 0,
          conditions: [],
          activeEffects: [],
          exhaustion: 0,
          statuses: [],
          legendarySpent: 0,
          resistancesSpent: 0,
          rechargeSpent: [],
          spellUses: {},
          spellSlotsSpent: [],
        },
      },
      { kind: "token", data: { ...token, name, actor: { kind: "npc", id } } },
    ],
  };
}

/** Creates a creature and its token as one change. It enters hidden, like the others. */
export function newCreatureCommand(
  scene: SeenScene,
  tokens: readonly SeenToken[],
  npc: NpcInput,
  wanted: { x: number; y: number },
): Command {
  const { id, name, size = "medium" } = npc;
  const token = {
    sceneId: scene.id,
    name,
    size,
    position: { ...freeSquare(scene, tokens, wanted, size), elevation: 0 },
    color: SIDE_COLORS.npc,
    hidden: true,
    actor: { kind: "npc", id },
    ...looksOf(npc),
  };
  return {
    type: "entity.create-many",
    entities: [
      { kind: "npc", data: { ...npc } },
      { kind: "token", data: token },
    ],
  };
}

interface Square {
  x: number;
  y: number;
}

/** The corner of something of that size whose middle falls on a square, always inside the scene. */
export function cornerFor(scene: Sides, { x, y }: Square, size: Size | Sides): Square {
  const { columns, rows } =
    typeof size === "string" ? { columns: squaresOf(size), rows: squaresOf(size) } : size;
  const within = (at: number, side: number, length: number) =>
    Math.min(Math.max(0, length - side), Math.max(0, at - Math.floor((side - 1) / 2)));
  return { x: within(x, columns, scene.columns), y: within(y, rows, scene.rows) };
}

export const fits = (scene: Sides, { columns, rows }: Sides): boolean =>
  columns <= scene.columns && rows <= scene.rows;

/** The squares that something takes on the map. */
export function areaOf(entries: Entries, cargo: Cargo): Sides {
  if (cargo.kind === "prefab") return cargo.prefab;
  const side = squaresOf(sizeOf(entries, cargo));
  return { columns: side, rows: side };
}

function sizeOf(entries: Entries, cargo: Exclude<Cargo, { kind: "prefab" }>): Size {
  switch (cargo.kind) {
    case "actor": {
      const sheet = sheetOf(entries, cargo.actor);
      return isUsable(sheet) ? sheet.size : "medium";
    }
    case "creature":
      return cargo.creature.size ?? "medium";
    case "prop":
      return cargo.prop.size;
    case "item":
      return ITEM_SIZE;
  }
}

/**
 * Puts what somebody dragged on the square where they left it. Creatures look for a free space
 * around it; a thing stays right there, since a candle goes on top of a table.
 */
export function dropCommand(
  entries: Entries,
  scene: SeenScene,
  tokens: readonly SeenToken[],
  cargo: Cargo,
  square: Square,
): Command {
  if (cargo.kind === "prefab") return prefabCommand(scene, cargo.prefab, square);
  const size = sizeOf(entries, cargo);
  const corner = cornerFor(scene, square, size);
  switch (cargo.kind) {
    case "actor":
      return placeCommand(entries, scene, tokens, cargo.actor, corner, size);
    case "creature": {
      const { creature } = cargo;
      return newCreatureCommand(scene, tokens, { ...creature, id: newId(creature.name) }, corner);
    }
    case "prop":
      return propCommand(scene, [], cargo.prop, corner);
    case "item":
      return itemCommand(scene, cargo.item, corner);
  }
}

const ITEM_SIZE: Size = "tiny";
const ITEM_EMBLEMS: Record<Item["kind"], string> = {
  weapon: "sword",
  armor: "shield",
  gear: "crate",
  consumable: "potion",
  tool: "key",
  treasure: "gem",
};

/** An item on the ground, with its picture and its text. Players read only what it does not hide. */
export function itemCommand(scene: SeenScene, item: Item, corner: Square): Command {
  const { name, image, description, gmNotes, hides = [], light } = item;
  const secrets = [gmNotes, hides.includes("description") ? description : ""].filter(Boolean);
  return {
    type: "entity.create",
    kind: "token",
    data: {
      sceneId: scene.id,
      name,
      size: ITEM_SIZE,
      position: { ...corner, elevation: 0 },
      color: "#d9a441",
      emblem: ITEM_EMBLEMS[item.kind],
      hidden: false,
      ...(image ? { image } : {}),
      ...(light ? { light } : {}),
      ...(hides.includes("description") ? {} : { description: withoutRarity(description) }),
      ...(secrets.length ? { gmNotes: secrets.join("\n\n") } : {}),
    },
  };
}

/**
 * Turns a model clockwise. What is part of the place, or carries something that stands on squares,
 * stays along the lines of the grid.
 */
export function turnCommand({ id, rotation = 0, fixed }: SeenToken, carries = false): Command {
  const next = (carries ? Math.floor(rotation / 90) * 90 + 90 : rotation + (fixed ? 90 : 45)) % 360;
  return { type: "entity.update", kind: "token", id, patch: { rotation: next } };
}

/** A picture from the computer of the GM, as something on the map. */
export function pictureCommand(scene: SeenScene, name: string, image: string, corner: Square): Command {
  return {
    type: "entity.create",
    kind: "token",
    data: {
      sceneId: scene.id,
      name: name.replace(/\.[^.]*$/, "").replace(/[-_]+/g, " ").trim().slice(0, 120) || name,
      position: { ...corner, elevation: 0 },
      hidden: false,
      image,
    },
  };
}

/** Furniture and the like. Only traps enter hidden. */
export function propCommand(
  scene: SeenScene,
  tokens: readonly SeenToken[],
  prop: Prop,
  wanted: { x: number; y: number },
): Command {
  // What is part of the place only leaves room for its own kind: a table goes on a floor.
  const others = tokens
    .filter(({ fixed = false }) => fixed === (prop.fixed ?? false))
    .map(({ position, size, model, area }) => ({ position, size, model, area }));
  return {
    type: "entity.create",
    kind: "token",
    data: {
      sceneId: scene.id,
      position: { ...freeSquare(scene, others, wanted, prop.size), elevation: 0 },
      ...tokenOfProp(prop),
    },
  };
}

interface Rectangle extends Square {
  width: number;
  height: number;
}

/** A floor from one square to another. A path goes along its longest side. */
export function floorCommand(scene: SeenScene, prop: Prop, { x, y, width, height }: Rectangle): Command {
  return {
    type: "entity.create",
    kind: "token",
    data: {
      sceneId: scene.id,
      position: { x, y, elevation: 0 },
      area: { columns: width, rows: height },
      ...(prop.id === "floor-path" && width > height ? { rotation: 90 } : {}),
      ...tokenOfProp(prop),
    },
  };
}

/** Makes a floor cover other squares. */
export function stretchCommand({ id, position }: SeenToken, { x, y, width, height }: Rectangle): Command {
  return {
    type: "entity.update",
    kind: "token",
    id,
    patch: { position: { ...position, x, y }, area: { columns: width, rows: height } },
  };
}

/** A whole place, as one change. Each thing inside becomes a token of its own. */
export function prefabCommand(scene: SeenScene, prefab: Placeable, middle: Square): Command {
  const { tokens, walls } = prefab.build(scene.id, cornerFor(scene, middle, prefab));
  return {
    type: "entity.create-many",
    entities: tokens.map((data) => ({ kind: "token", data })),
    ...(walls.length ? { walls: { sceneId: scene.id, walls } } : {}),
  };
}
