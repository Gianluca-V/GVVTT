import type { Actor, Table } from "./table";

export interface SignalPoint {
  /** In squares, from the top left corner of the scene. */
  x: number;
  y: number;
}

/** Something that is not saved, and whoever is not there misses it. */
export type Signal =
  | Pointing
  | { kind: "sound"; assetId: string; volume: number }
  /** Somebody needs the game to stop. Nobody learns who. */
  | { kind: "stop" }
  /** The GM holds it up for the players, or for some of them. */
  | { kind: "show"; title: string; text?: string; assetId?: string; to?: string[] };

/** Something that somebody points at. */
export type Pointing = { sceneId: string; by: { id: string; name: string } } & (
  | {
      kind: "ping";
      at: SignalPoint;
      /** The GM brings everybody to look at it. */
      pull?: true;
    }
  /** Without points, nobody measures any longer. */
  | { kind: "ruler"; points: SignalPoint[] }
);

/** The id of the GM in what is not saved, which no player can have because of the colon. */
export const GM_ID = ":gm";
export const idOfActor = (actor: Actor): string => (actor.role === "gm" ? GM_ID : actor.playerId);

/** What this person sees of a signal, or nothing. */
export function signalFor(table: Table, actor: Actor, signal: Signal): Signal | undefined {
  if (signal.kind === "sound" || signal.kind === "stop") return signal;
  if (signal.kind === "show") {
    if (actor.role === "gm") return signal;
    const { to, ...shown } = signal;
    return !to || to.includes(actor.playerId) ? shown : undefined;
  }
  // Whoever measures already sees their own ruler, without waiting for the server.
  if (signal.kind === "ruler" && signal.by.id === idOfActor(actor)) return undefined;
  if (actor.role === "gm") return signal;
  return table.store.get("scene", signal.sceneId)?.visible ? signal : undefined;
}
