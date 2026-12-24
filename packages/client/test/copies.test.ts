import { expect, it } from "vitest";
import { createEncounter, GM } from "../../server/test/helpers";
import { placeCommand } from "../src/prep/place";
import { type SeenScene, tokensOf } from "../src/table/model";

it("gives a second creature its own states and legendary uses", () => {
  const { table, store, gm } = createEncounter();
  const actor = { kind: "npc", id: "goblin" } as const;
  const patch = { legendary: { uses: 3, resistances: 3 } };
  gm({ type: "entity.update", ...actor, patch });
  gm({ type: "legendary.spend", npcId: "goblin" });
  gm({ type: "legendary.resist", npcId: "goblin" });
  gm({ type: "condition.set", actor, addStatuses: ["Marcado"] });

  const entries = table.view(GM);
  const scene = entries.get("scene:cave") as SeenScene;
  const tokens = tokensOf(entries, "cave");
  const [copy] = gm(placeCommand(entries, scene, tokens, actor, { x: 0, y: 0 }, "medium")) as {
    id: string;
  }[];
  const npc = store.get("npc", copy?.id ?? "");
  expect(npc?.statuses ?? []).toEqual([]);
  expect(npc?.legendarySpent ?? 0).toBe(0);
  expect(npc?.resistancesSpent ?? 0).toBe(0);
});
