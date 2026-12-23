import { distanceBetween } from "@gvvtt/rules";
import { createHash, randomBytes } from "node:crypto";
import type { EntityOf } from "./entities";
import type { Store } from "./store";
import type { Table } from "./table";

type Playlist = EntityOf<"playlist">;

/** A list that sounds. Each page works out alone where it goes from the moment it began. */
export interface SeenMusic {
  id: number;
  startedAt: number;
  loop: boolean;
  volume: number;
  tracks: { assetId: string; seconds: number }[];
}

/** Something that sounds in a place, as loud as this person hears it. */
export interface SeenNoise {
  id: string;
  sceneId: string;
  assetId: string;
  volume: number;
}

/** What sounds now. It is not saved: after a restart there is silence. */
export class Player {
  private readonly playing = new Map<string, { id: number; startedAt: number; order: string[] }>();
  private last = 0;

  constructor(private readonly store: Store) {}

  start(playlist: Playlist, trackId?: string): void {
    const { id, use, shuffle, tracks } = playlist;
    // Only one music at a time. The rain goes on under it.
    if (use === "music") {
      for (const other of [...this.playing.keys()]) {
        if (this.store.get("playlist", other)?.use === "music") this.playing.delete(other);
      }
    }
    const ids = tracks.map((track) => track.id);
    const from = trackId === undefined ? 0 : ids.indexOf(trackId);
    const others = [...ids.slice(from), ...ids.slice(0, from)];
    const [first, ...rest] = trackId === undefined && shuffle ? shuffled(others) : others;
    const order = first === undefined ? [] : [first, ...(shuffle ? shuffled(rest) : rest)];
    this.playing.delete(id);
    this.playing.set(id, { id: ++this.last, startedAt: Date.now(), order });
  }

  stop(playlistId?: string): void {
    if (playlistId === undefined) this.playing.clear();
    else this.playing.delete(playlistId);
  }

  /** Without names, which could tell what comes next. */
  music(): { playlistId: string; music: SeenMusic }[] {
    return [...this.playing].flatMap(([playlistId, { id, startedAt, order }]) => {
      const playlist = this.store.get("playlist", playlistId);
      if (!playlist) return [];
      const { loop, volume } = playlist;
      const tracks = order.flatMap((trackId) => {
        const track = playlist.tracks.find((one) => one.id === trackId);
        return track ? [{ assetId: track.assetId, seconds: track.seconds }] : [];
      });
      return [{ playlistId, music: { id, startedAt, loop, volume, tracks } }];
    });
  }
}

function shuffled<T>(items: readonly T[]): T[] {
  const left = [...items];
  const result: T[] = [];
  while (left.length) result.push(...left.splice(Math.floor(Math.random() * left.length), 1));
  return result;
}

/** The id of a hidden token can say what it is, so players get another. */
const SECRET = randomBytes(16);
const aliasOf = (tokenId: string) =>
  createHash("sha256").update(SECRET).update(tokenId).digest("hex").slice(0, 16);

/** What the characters of a player hear around them, louder the nearer they are. */
export function noisesFor(table: Table, playerId: string): SeenNoise[] {
  const tokens = table.store.list("token");
  const sources = tokens.filter(({ sound }) => sound !== undefined);
  if (sources.length === 0) return [];
  const ears = tokens
    .filter(({ id }) => table.ownsToken(playerId, id))
    .map((token) => table.walks.placed(token));
  return sources.flatMap((source) => {
    const { id, sceneId, sound } = source;
    if (!sound || !table.store.get("scene", sceneId)?.visible) return [];
    const place = table.walks.placed(source);
    const near = ears.filter((ear) => ear.sceneId === sceneId);
    const distance = Math.min(...near.map((ear) => distanceBetween(ear, place)));
    const volume = Math.round(sound.volume * (1 - distance / sound.radius) * 100) / 100;
    if (!(volume > 0)) return [];
    return [{ id: aliasOf(id), sceneId, assetId: sound.assetId, volume }];
  });
}
