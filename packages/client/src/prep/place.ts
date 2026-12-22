import type { Character, Npc, Size } from "@gvvtt/rules";
import type { ActorRef, Command } from "@gvvtt/server";
import { type Entries, freeSquare, listOf, type SeenScene, type SeenToken } from "../table/model";
import { newId } from "../ui/ids";

/** Colors that stay apart from each other on most maps. */
const COLORS = { character: "#2f7f86", npc: "#8c4a3f" };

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
        },
      },
      { kind: "token", data: { ...token, name, actor: { kind: "npc", id } } },
    ],
  };
}
