import type { Character, Npc, NpcInput, Size } from "@gvvtt/rules";
import type { Prop } from "@gvvtt/rules/workshop";
import type { ActorRef, Command } from "@gvvtt/server";
import { type Entries, freeSquare, listOf, type SeenScene, type SeenToken } from "../table/model";
import { newId } from "../ui/ids";

/** The color of a token tells its side: old copper for the party, blood for its enemies. */
const COLORS = { character: "#4fa39a", npc: "#e5534b" };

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
    color: COLORS[actor.kind],
    hidden: actor.kind === "npc",
    ...(entity.portrait ? { image: entity.portrait } : {}),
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
  const { id, name, size = "medium", portrait } = npc;
  const token = {
    sceneId: scene.id,
    name,
    size,
    position: { ...freeSquare(scene, tokens, wanted, size), elevation: 0 },
    color: COLORS.npc,
    hidden: true,
    actor: { kind: "npc", id },
    ...(portrait ? { image: portrait } : {}),
  };
  return {
    type: "entity.create-many",
    entities: [
      { kind: "npc", data: { ...npc } },
      { kind: "token", data: token },
    ],
  };
}

/** Furniture and the like. Only traps enter hidden. */
export function propCommand(
  scene: SeenScene,
  tokens: readonly SeenToken[],
  prop: Prop,
  wanted: { x: number; y: number },
): Command {
  const { name, size, color, emblem, light, description, gmNotes, hidden = false } = prop;
  return {
    type: "entity.create",
    kind: "token",
    data: {
      sceneId: scene.id,
      position: { ...freeSquare(scene, tokens, wanted, size), elevation: 0 },
      ...{ name, size, color, emblem, description, hidden },
      ...(light ? { light } : {}),
      ...(gmNotes ? { gmNotes } : {}),
    },
  };
}
