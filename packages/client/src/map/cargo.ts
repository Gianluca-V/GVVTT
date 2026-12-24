import type { EntityOf } from "@gvvtt/server";
import { type Entries, listOf } from "../table/model";

type Attached = { attachedTo?: string | undefined };

/** How many things go along with a token. Only the GM is told. */
export function cargoOf(entries: Entries, tokenId: string): number {
  const isIts = ({ attachedTo }: Attached) => attachedTo === tokenId;
  const things = (["token", "layer", "drawing", "pin", "region"] as const).flatMap((kind) =>
    listOf<Attached>(entries, kind),
  );
  const walls = listOf<EntityOf<"scene">>(entries, "scene").flatMap((scene) => scene.walls ?? []);
  return [...things, ...walls].filter(isIts).length;
}
