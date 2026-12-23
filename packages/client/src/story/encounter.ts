import { type Npc, xpForChallenge } from "@gvvtt/rules";
import type { Command, EntityOf } from "@gvvtt/server";
import { placeCommand } from "../prep/place";
import type { Entries, SeenScene, SeenToken } from "../table/model";
import { newId } from "../ui/ids";

export type Encounter = EntityOf<"encounter">;
type Groups = Encounter["groups"];
type CreateMany = Extract<Command, { type: "entity.create-many" }>;

export const xpOf = (groups: Groups, entries: Entries): number =>
  groups.reduce((sum, { npcId, count }) => {
    const npc = entries.get(`npc:${npcId}`) as Npc | undefined;
    return sum + (npc ? xpForChallenge(npc.challengeRating) * count : 0);
  }, 0);

/** Puts every creature on the map as one change. They enter hidden. */
export function encounterCommand(
  entries: Entries,
  scene: SeenScene,
  tokens: readonly SeenToken[],
  groups: Groups,
  at: { x: number; y: number },
): { command: CreateMany; tokenIds: string[] } {
  // Each one looks for its place and its number as if the previous ones were already there.
  const known = new Map(entries);
  const placed = [...tokens];
  const entities: CreateMany["entities"] = [];
  const tokenIds: string[] = [];
  for (const { npcId, count } of groups) {
    const npc = entries.get(`npc:${npcId}`) as Npc | undefined;
    for (let made = 0; npc && made < count; made++) {
      const actor = { kind: "npc", id: npcId } as const;
      const command = placeCommand(known, scene, placed, actor, at, npc.size);
      const some =
        command.type === "entity.create-many"
          ? command.entities
          : command.type === "entity.create"
            ? [{ kind: command.kind, data: command.data }]
            : [];
      for (const { kind, data } of some) {
        const id = kind === "token" ? newId(String(data.name)) : String(data.id);
        const entity = { ...data, id };
        entities.push({ kind, data: entity });
        known.set(`${kind}:${id}`, entity);
        if (kind !== "token") continue;
        placed.push(entity as unknown as SeenToken);
        tokenIds.push(id);
      }
    }
  }
  return { command: { type: "entity.create-many", entities }, tokenIds };
}
