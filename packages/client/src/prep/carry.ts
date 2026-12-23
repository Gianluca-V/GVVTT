import type { Item } from "@gvvtt/rules";
import type { Monster } from "@gvvtt/rules/bestiary";
import type { Prop, prefabAt } from "@gvvtt/rules/workshop";
import type { ActorRef } from "@gvvtt/server";
import type { DragEvent } from "react";

/** A whole place with its turn already chosen. */
export interface Placeable {
  name: string;
  columns: number;
  rows: number;
  build(sceneId: string, corner: { x: number; y: number }): ReturnType<typeof prefabAt>;
}

/** What somebody drags from a list to the map. */
export type Cargo =
  | { kind: "actor"; actor: ActorRef }
  | { kind: "creature"; creature: Monster }
  | { kind: "prop"; prop: Prop }
  | { kind: "prefab"; prefab: Placeable }
  | { kind: "item"; item: Item };

// The browser hides what is dragged until it is dropped, and the map needs its size before that.
let cargo: Cargo | undefined;

export const carried = (): Cargo | undefined => cargo;

/** Makes a row or a button go to the map by dragging it. */
export function draggable(load: Cargo, isGm = true) {
  if (!isGm) return {};
  return {
    draggable: true,
    onDragStart: (event: DragEvent<HTMLElement>) => {
      cargo = load;
      event.dataTransfer.effectAllowed = "copy";
      // Firefox does not start without some data.
      event.dataTransfer.setData("text/plain", event.currentTarget.textContent ?? "");
    },
    onDragEnd: () => {
      cargo = undefined;
    },
  };
}
