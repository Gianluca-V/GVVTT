import {
  createLineOfSight,
  createWatch,
  daylightAt,
  distanceBetween,
  type Lamp,
  type LineOfSight,
  type Viewer,
  type Watched,
} from "@gvvtt/rules";
import type { Scene, Token } from "./entities";
import type { Table } from "./table";

/** What a person knows of a scene with automatic vision, by rows. */
export interface SceneVision {
  id: string;
  /** "1" marks a square that the party has seen or that the GM revealed. */
  explored: string[];
  /** "1" marks a square seen in dim light and "2" one seen clearly, both right now. */
  sight: string[];
  /** Squares that a shadow crosses, by their place in the scene, and which parts are in sight. */
  edges: Watched["edges"];
  /** The light of the scene, which anybody there can tell. */
  light: Scene["light"];
  /**
   * Where lamps shine brighter than the scene: "1" for dim light and "2" for bright. Players only
   * get the squares in their sight.
   */
  lit?: string[];
}

export const seesAlone = ({ fog, autoVision }: Scene): boolean => fog && autoVision;

/** Walls only matter while the scene works out what everybody sees. */
export const wallsOf = (scene: Scene): Scene["walls"] => (seesAlone(scene) ? (scene.walls ?? []) : []);

/** What sees works by squares. Somebody can stand between them in a scene that has none. */
export function onSquares<T extends { position: Token["position"] }>(token: T): T {
  const { position } = token;
  const [x, y] = [Math.round(position.x), Math.round(position.y)];
  return x === position.x && y === position.y ? token : { ...token, position: { ...position, x, y } };
}

interface Looking {
  token: Token;
  viewer: Viewer;
}

/** Works out what each player sees. The same walls and squares are computed only once. */
export class Watch {
  private readonly lines = new Map<string, { walls: Scene["walls"]; grid: string; see: LineOfSight }>();
  private readonly cache = new Map<string, Watched & { looking: Looking[] }>();
  private revision = "";

  constructor(private readonly table: Table) {}

  /** What a player sees with their own tokens, or the whole party when no player is given. */
  sight(scene: Scene, playerId?: string): string[] {
    return this.look(scene, playerId).sight;
  }

  /** The light of a scene, which outdoors is the one of the hour. */
  private light({ light, daylight }: Scene): Scene["light"] {
    const time = daylight ? this.table.store.get("campaign", "main")?.time : undefined;
    return time === undefined ? light : daylightAt(time);
  }

  /** What a single token sees, whoever it is, and nothing that it remembers. */
  eyes(scene: Scene, tokenId: string): SceneVision {
    const { sight, edges, lit } = this.look(scene, undefined, tokenId);
    return { id: scene.id, explored: scene.revealed, sight, edges, light: this.light(scene), ...(lit ? { lit } : {}) };
  }

  private look(scene: Scene, playerId?: string, tokenId?: string): Watched & { looking: Looking[] } {
    const { store, walks } = this.table;
    if (playerId !== undefined && store.get("campaign", "main")?.sharesSight) playerId = undefined;
    const revision = `${store.revision} ${walks.revision}`;
    if (this.revision !== revision) {
      this.cache.clear();
      this.revision = revision;
    }
    const key = `${scene.id}:${playerId ?? ""}:${tokenId ?? ""}`;
    const known = this.cache.get(key);
    if (known) return known;
    const watchers =
      playerId === undefined ? store.list("player").map(({ id }) => id) : [playerId];
    const tokens = store
      .list("token")
      .filter(({ sceneId }) => sceneId === scene.id)
      .map((token) => onSquares(walks.placed(token)));
    const looking = tokens
      .filter(({ id }) =>
        tokenId === undefined
          ? watchers.some((watcher) => this.table.ownsToken(watcher, id))
          : id === tokenId,
      )
      .map((token) => ({ token, viewer: this.viewer(token) }));
    const lamps = tokens.flatMap((token): Lamp[] => {
      const light = this.table.lightOf(token);
      const { position, size, rotation: facing } = token;
      if (!light) return [];
      const { bright, dim, angle, darkness } = light;
      return [{ position, size, facing, bright, dim, angle, darkness }];
    });
    const watch = createWatch({ ...scene, light: this.light(scene), lamps }, this.lineOfSight(scene));
    const seen = { ...watch(looking.map(({ viewer }) => viewer)), looking };
    this.cache.set(key, seen);
    return seen;
  }

  isInSight(scene: Scene, playerId: string, square: { x: number; y: number }): boolean {
    return (this.sight(scene, playerId)[square.y]?.[square.x] ?? "0") !== "0";
  }

  /** Whether somebody of a player sees a creature in sight that is invisible. */
  spots(scene: Scene, playerId: string, token: Token): boolean {
    return this.look(scene, playerId).looking.some(({ token: own, viewer }) => {
      const { blind, blindsight = 0, truesight = 0, seesInvisible = 0 } = viewer;
      const reach = Math.max(blindsight, blind ? 0 : Math.max(truesight, seesInvisible));
      return reach > 0 && distanceBetween(own, token, scene.grid) <= reach;
    });
  }

  /** Whether somebody of a player feels a creature through the ground, whatever is between them. */
  feels(scene: Scene, playerId: string, token: Token): boolean {
    const isDown = ({ position }: Token) => position.elevation === 0;
    if (!token.actor || !isDown(token)) return false;
    return this.look(scene, playerId).looking.some(
      ({ token: own, viewer: { tremorsense = 0 } }) =>
        tremorsense > 0 && isDown(own) && distanceBetween(own, token, scene.grid) <= tremorsense,
    );
  }

  /** Whether a player sees that square or the party has been there. */
  isKnown(scene: Scene, playerId: string, { x, y }: { x: number; y: number }): boolean {
    return (
      scene.revealed[y]?.[x] === "1" ||
      this.table.store.explored(scene.id)[y]?.[x] === "1" ||
      this.isInSight(scene, playerId, { x, y })
    );
  }

  vision(scene: Scene, playerId?: string): SceneVision {
    const { revealed } = scene;
    const explored = this.table.store.explored(scene.id);
    const { sight, edges, lit } = this.look(scene, playerId);
    const known =
      playerId === undefined || !lit
        ? lit
        : lit.map((row, y) =>
            row.replace(/[12]/g, (level, x) => {
              const seen = sight[y]?.[x] ?? "0";
              return seen < level ? seen : level;
            }),
          );
    // Even an answer full of nothing would tell that there is a lamp out of sight.
    const isLit = known?.some((row) => /[12]/.test(row));
    return {
      id: scene.id,
      explored: merge(scene, (x, y) => revealed[y]?.[x] === "1" || explored[y]?.[x] === "1"),
      sight,
      edges,
      light: this.light(scene),
      ...(isLit ? { lit: known } : {}),
    };
  }

  /** Adds to the memory of the party what it sees now, in the scenes that players can open. */
  remember(): void {
    const { store } = this.table;
    for (const scene of store.list("scene")) {
      if (!scene.visible || !seesAlone(scene)) continue;
      const [before, sight] = [store.explored(scene.id), this.sight(scene)];
      const isNew = sight.some((row, y) =>
        [...row].some((mark, x) => mark !== "0" && before[y]?.[x] !== "1"),
      );
      if (!isNew) continue;
      store.explore(
        scene.id,
        merge(
          extentOf(scene, before),
          (x, y) => before[y]?.[x] === "1" || (sight[y]?.[x] ?? "0") !== "0",
        ),
      );
    }
  }

  forget(scene: Scene, area: { x: number; y: number; width: number; height: number }): void {
    const before = this.table.store.explored(scene.id);
    const isInside = (x: number, y: number) =>
      x >= area.x && x < area.x + area.width && y >= area.y && y < area.y + area.height;
    if (before.length === 0) return;
    this.table.store.explore(
      scene.id,
      merge(extentOf(scene, before), (x, y) => before[y]?.[x] === "1" && !isInside(x, y)),
    );
  }

  private viewer(token: Token): Viewer {
    const { position, size } = token;
    const sheet = this.table.trySheet(token);
    if (!sheet) return { position, size, darkvision: 0, blind: false };
    const { currentHp, conditions, darkvision, senses } = sheet;
    if (currentHp <= 0 || conditions.includes("unconscious")) {
      return { position, size, darkvision: 0, blind: true };
    }
    return { position, size, ...senses, darkvision, blind: conditions.includes("blinded") };
  }

  private lineOfSight(scene: Scene): LineOfSight {
    const { id, walls, columns, rows } = scene;
    const grid = `${columns}x${rows} ${JSON.stringify(scene.grid)}`;
    const known = this.lines.get(id);
    if (known?.walls === walls && known.grid === grid) return known.see;
    const see = createLineOfSight(scene);
    this.lines.set(id, { walls, grid, see });
    return see;
  }
}

interface Extent {
  columns: number;
  rows: number;
}

/** What was explored before a scene got smaller is kept, in case it grows again. */
function extentOf({ columns, rows }: Scene, explored: readonly string[]): Extent {
  return {
    columns: Math.max(columns, ...explored.map(({ length }) => length)),
    rows: Math.max(rows, explored.length),
  };
}

function merge(
  { columns, rows }: Extent,
  isMarked: (x: number, y: number) => boolean,
): string[] {
  return Array.from({ length: rows }, (_, y) =>
    Array.from({ length: columns }, (_, x) => (isMarked(x, y) ? "1" : "0")).join(""),
  );
}
