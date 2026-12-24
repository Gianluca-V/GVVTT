import { type Corner, type Grid, shiftOf, sidesOf, type Wall } from "@gvvtt/rules";
import type { EntityOf, Scene, Token } from "./entities";
import { TableError } from "./errors";
import { MAX_SQUARES } from "./places";
import type { Store, Transaction } from "./store";

/** What a token takes along: a ship with its crew, its sails, its hull and what happens on board. */
export const CARGO_KINDS = ["token", "layer", "drawing", "pin", "region"] as const;
export type CargoKind = (typeof CARGO_KINDS)[number];

/** Part of a map, in squares. */
export interface Box {
  x: number;
  y: number;
  columns: number;
  rows: number;
}

type Shelf = Pick<Transaction, "get" | "list">;

/** From one place to another, as the things that go along see it. */
interface Motion {
  sceneId: string;
  by: Corner & { elevation: number };
  /** Quarters of a turn, clockwise. */
  turns: number;
  degrees: number;
  pivot: Corner;
  grids: [from: Grid | undefined, to: Grid | undefined];
}

const mod = (value: number, by: number) => ((value % by) + by) % by;
/** So that many small turns do not add up to a crooked one. */
function tidy(value: number): number {
  const near = Math.round(value * 1000) / 1000;
  return Math.abs(value - near) < 1e-7 ? near : value;
}

function motionOf(from: Token, to: Token, grids: Motion["grids"]): Motion {
  const { columns, rows } = sidesOf(from);
  const [before, after] = [from.rotation ?? 0, to.rotation ?? 0];
  // Hexagons have no quarters of a turn.
  const isTurning = grids.every((grid) => grid?.shape !== "hex");
  const { x, y } = from.position;
  return {
    sceneId: to.sceneId,
    by: {
      x: to.position.x + shiftOf(grids[1], to.position.y) - x - shiftOf(grids[0], y),
      y: to.position.y - y,
      elevation: to.position.elevation - from.position.elevation,
    },
    // Halfway between two quarters, what stands on squares waits for the next one.
    turns: isTurning ? mod(Math.round(after / 90) - Math.round(before / 90), 4) : 0,
    degrees: isTurning ? mod(after - before, 360) : 0,
    // The corners of the grid stay on corners of the grid.
    pivot: { x: x + columns / 2, y: y + rows / 2 - ((columns + rows) % 2) / 2 },
    grids,
  };
}

function around({ pivot, by }: Motion, { x, y }: Corner, degrees: number): Corner {
  const turn = (degrees * Math.PI) / 180;
  const [right, down] = [x - pivot.x, y - pivot.y];
  return {
    x: tidy(pivot.x + right * Math.cos(turn) - down * Math.sin(turn) + by.x),
    y: tidy(pivot.y + right * Math.sin(turn) + down * Math.cos(turn) + by.y),
  };
}

/** Something that covers whole squares. */
function squares(motion: Motion, { x, y, columns, rows }: Box): Box {
  const { turns, grids } = motion;
  const middle = { x: x + shiftOf(grids[0], y) + columns / 2, y: y + rows / 2 };
  const isAcross = turns % 2 === 1;
  const sides = { columns: isAcross ? rows : columns, rows: isAcross ? columns : rows };
  const to = around(motion, middle, turns * 90);
  const top = tidy(to.y - sides.rows / 2);
  const left = tidy(to.x - sides.columns / 2 - shiftOf(grids[1], top));
  const isLoose = grids[1]?.shape === "none";
  return { x: isLoose ? left : Math.round(left), y: isLoose ? top : Math.round(top), ...sides };
}

const onMap = <T extends Corner>(motion: Motion, at: T): Corner => around(motion, at, motion.turns * 90);

const stretch = <T extends { from: Corner; to: Corner }>(motion: Motion, line: T): T => ({
  ...line,
  from: onMap(motion, line.from),
  to: onMap(motion, line.to),
});

function movedToken(motion: Motion, token: Token): Token {
  const { x, y } = squares(motion, { ...token.position, ...sidesOf(token) });
  const rotation = ((token.rotation ?? 0) + motion.turns * 90) % 360;
  return {
    ...token,
    sceneId: motion.sceneId,
    position: { x, y, elevation: token.position.elevation + motion.by.elevation },
    ...(token.rotation === undefined && rotation === 0 ? {} : { rotation }),
  };
}

function movedThing<K extends CargoKind>(motion: Motion, kind: K, thing: EntityOf<K>): EntityOf<K> {
  const { sceneId } = motion;
  switch (kind) {
    case "token":
      return movedToken(motion, thing as Token) as EntityOf<K>;
    case "layer": {
      const layer = thing as EntityOf<"layer">;
      const { x, y, width, height, rotation = 0 } = layer;
      const middle = around(motion, { x: x + width / 2, y: y + height / 2 }, motion.degrees);
      const turned = mod(rotation + motion.degrees, 360);
      return {
        ...{ ...layer, sceneId, x: tidy(middle.x - width / 2), y: tidy(middle.y - height / 2) },
        ...(layer.rotation === undefined && turned === 0 ? {} : { rotation: turned }),
      } as EntityOf<K>;
    }
    case "drawing": {
      const drawing = thing as EntityOf<"drawing">;
      const points = drawing.points.map((point) => onMap(motion, point));
      return { ...drawing, sceneId, points } as EntityOf<K>;
    }
    case "pin":
      return { ...thing, sceneId, ...onMap(motion, thing as EntityOf<"pin">) };
    default: {
      const region = thing as EntityOf<"region">;
      return {
        ...{ ...region, sceneId },
        areas: region.areas.map((area) => squares(motion, area)),
        does: region.does.map((deed) => (deed.type === "door" ? stretch(motion, deed) : deed)),
      } as EntityOf<K>;
    }
  }
}

/** Nothing that a token carries can end where there is no map. */
function assertFits(scene: Scene, kind: CargoKind | "wall", thing: object): void {
  const inside = ({ x, y, columns, rows }: Box, right: number, bottom: number) =>
    x >= 0 && y >= 0 && x + columns <= right && y + rows <= bottom;
  const at = (corner: Corner): Box => ({ ...corner, columns: 0, rows: 0 });
  const isInside =
    kind === "token"
      ? inside({ ...(thing as Token).position, ...sidesOf(thing as Token) }, scene.columns, scene.rows)
      : kind === "wall"
        ? [(thing as Wall).from, (thing as Wall).to].every((end) =>
            inside(at(end), scene.columns + 0.5, scene.rows),
          )
        : kind === "region"
          ? (thing as EntityOf<"region">).areas.every((area) => inside(area, MAX_SQUARES, MAX_SQUARES))
          : true;
  if (!isInside) throw new TableError("carried", "Something that it carries would leave the map");
}

const isSamePlace = (a: Token, b: Token): boolean =>
  a.sceneId === b.sceneId &&
  a.position.x === b.position.x &&
  a.position.y === b.position.y &&
  a.position.elevation === b.position.elevation &&
  (a.rotation ?? 0) === (b.rotation ?? 0);

/** Every token that goes along with some others, directly or on something else that goes. */
export function carriedBy(tokens: readonly Token[], carriers: Iterable<string>): Token[] {
  const known = new Set(carriers);
  const line = [...known];
  const carried: Token[] = [];
  for (const id of line) {
    for (const token of tokens) {
      if (token.attachedTo !== id || known.has(token.id)) continue;
      known.add(token.id);
      line.push(token.id);
      carried.push(token);
    }
  }
  return carried;
}

/** Whether a token goes along with another one, directly or not. */
export function isCarriedBy(shelf: Shelf, token: Pick<Token, "id" | "attachedTo">, id: string): boolean {
  const seen = new Set<string>();
  for (let at: typeof token | undefined = token; at && !seen.has(at.id); ) {
    if (at.id === id) return true;
    seen.add(at.id);
    at = at.attachedTo === undefined ? undefined : shelf.get("token", at.attachedTo);
  }
  return false;
}

/** The squares around a token and what it carries, without the creatures on board. */
export function holdOf(shelf: Shelf, carrier: Token): Box {
  const grid = shelf.get("scene", carrier.sceneId)?.grid;
  const boxes: Box[] = [boxOf("token", carrier, grid)];
  for (const kind of CARGO_KINDS) {
    for (const thing of shelf.list(kind)) {
      if (thing.attachedTo !== carrier.id || thing.sceneId !== carrier.sceneId) continue;
      if (!("actor" in thing && thing.actor)) boxes.push(boxOf(kind, thing, grid));
    }
  }
  for (const wall of shelf.get("scene", carrier.sceneId)?.walls ?? []) {
    if (wall.attachedTo === carrier.id) boxes.push(boxAround([wall.from, wall.to]));
  }
  return boxAround(boxes.flatMap(({ x, y, columns, rows }) => [{ x, y }, { x: x + columns, y: y + rows }]));
}

/** The smallest box with some points inside. */
function boxAround(points: readonly Corner[]): Box {
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, columns: Math.max(...xs) - x, rows: Math.max(...ys) - y };
}

export function boxOf(kind: CargoKind, thing: object, grid?: Grid): Box {
  const shifted = (box: Box): Box => ({ ...box, x: box.x + shiftOf(grid, box.y) });
  switch (kind) {
    case "token":
      return shifted({ ...(thing as Token).position, ...sidesOf(thing as Token) });
    case "layer": {
      const { x, y, width, height, rotation = 0 } = thing as EntityOf<"layer">;
      const turn = (rotation * Math.PI) / 180;
      const [cos, sin] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
      const [columns, rows] = [tidy(width * cos + height * sin), tidy(width * sin + height * cos)];
      return { x: x + (width - columns) / 2, y: y + (height - rows) / 2, columns, rows };
    }
    case "drawing":
      return boxAround((thing as EntityOf<"drawing">).points);
    case "pin":
      return boxAround([thing as EntityOf<"pin">]);
    case "region":
      return boxAround(
        (thing as EntityOf<"region">).areas
          .map(shifted)
          .flatMap(({ x, y, columns, rows }) => [{ x, y }, { x: x + columns, y: y + rows }]),
      );
  }
}

const SLACK = 0.02;
export const isWithin = (inner: Box, outer: Box): boolean =>
  inner.x >= outer.x - SLACK &&
  inner.y >= outer.y - SLACK &&
  inner.x + inner.columns <= outer.x + outer.columns + SLACK &&
  inner.y + inner.rows <= outer.y + outer.rows + SLACK;

/** Whether a wall is inside a box. The one of the house next door only touches its edge. */
export function isWallWithin({ from, to }: Pick<Wall, "from" | "to">, box: Box, withEdge: boolean): boolean {
  const line = boxAround([from, to]);
  if (!isWithin(line, box)) return false;
  if (withEdge) return true;
  const isOnEdge =
    (from.x === to.x && (from.x <= box.x || from.x >= box.x + box.columns)) ||
    (from.y === to.y && (from.y <= box.y || from.y >= box.y + box.rows));
  return !isOnEdge;
}

/** The same thing with a copy of its carrier, as it stands with the first one. */
export function besideCopy<K extends CargoKind>(
  shelf: Shelf,
  [original, copy]: [Token, Token],
  kind: K,
  thing: EntityOf<K>,
): EntityOf<K> {
  const [there, here] = [original, copy].map(({ sceneId }) => shelf.get("scene", sceneId));
  const next = movedThing(motionOf(original, copy, [there?.grid, here?.grid]), kind, thing);
  if (here) assertFits(here, kind, next);
  return next;
}

export function wallBesideCopy(shelf: Shelf, [original, copy]: [Token, Token], wall: Wall): Wall {
  const [there, here] = [original, copy].map(({ sceneId }) => shelf.get("scene", sceneId));
  const next = stretch(motionOf(original, copy, [there?.grid, here?.grid]), wall);
  if (here) assertFits(here, "wall", next);
  return next;
}

/**
 * Whatever is attached to a token that moved or turned goes along, whoever moved it and however.
 * Something that already moved by itself in the same change stays where it went.
 */
export function carry(tx: Transaction, saved: Pick<Store, "get" | "list">): void {
  const changed = [...tx.pending.values()].filter(({ kind }) => kind === "token");
  const gone = new Set(changed.filter(({ data }) => data === null).map(({ id }) => id));
  if (gone.size > 0) release(tx, gone);
  const own = changed.flatMap(({ id }) => {
    const [from, to] = [saved.get("token", id), tx.get("token", id)];
    return from && to && !isSamePlace(from, to) ? [id] : [];
  });
  if (own.length === 0) return;
  const known = new Set(own);
  const line = [...own];
  for (const id of line) {
    const [from, to] = [saved.get("token", id), tx.get("token", id)];
    if (!from || !to) continue;
    const [there, here] = [tx.get("scene", from.sceneId), tx.get("scene", to.sceneId)];
    if (!here) continue;
    const motion = motionOf(from, to, [there?.grid, here.grid]);
    for (const kind of CARGO_KINDS) {
      for (const thing of tx.list(kind)) {
        if (thing.attachedTo !== id || thing.sceneId !== from.sceneId) continue;
        if (kind === "token" && known.has(thing.id)) continue;
        if (kind === "token") {
          known.add(thing.id);
          line.push(thing.id);
        }
        const next = movedThing(motion, kind, thing as EntityOf<typeof kind>);
        assertFits(here, kind, next);
        tx.put(kind, next);
      }
    }
    carryWalls(tx, motion, id, [there, here]);
  }
  for (const id of own) leaveBoard(tx, saved, id);
}

function carryWalls(tx: Transaction, motion: Motion, id: string, [there, here]: [Scene | undefined, Scene]): void {
  const walls = there?.walls ?? [];
  if (!there || !walls.some(({ attachedTo }) => attachedTo === id)) return;
  const next = walls.map((wall) => (wall.attachedTo === id ? stretch(motion, wall) : wall));
  for (const wall of next) if (wall.attachedTo === id) assertFits(here, "wall", wall);
  if (there.id === here.id) {
    tx.put("scene", { ...there, walls: next });
    return;
  }
  const isGoing = ({ attachedTo }: Wall) => attachedTo === id;
  tx.put("scene", { ...there, walls: next.filter((wall) => !isGoing(wall)) });
  tx.put("scene", { ...here, walls: [...(here.walls ?? []), ...next.filter(isGoing)] });
}

/** A creature that walks off the deck stays on land when the ship leaves. */
function leaveBoard(tx: Transaction, saved: Pick<Store, "get" | "list">, id: string): void {
  const [from, to] = [saved.get("token", id), tx.get("token", id)];
  if (!from?.actor || !to?.attachedTo || from.attachedTo !== to.attachedTo) return;
  const isOnBoard = (shelf: Shelf, token: Token): boolean => {
    const carrier = shelf.get("token", token.attachedTo ?? "");
    if (!carrier || carrier.sceneId !== token.sceneId) return false;
    return isWithin(boxOf("token", token, shelf.get("scene", token.sceneId)?.grid), holdOf(shelf, carrier));
  };
  if (!isOnBoard(saved as Shelf, from) || isOnBoard(tx, to)) return;
  const { attachedTo: _, ...free } = to;
  tx.put("token", free);
}

/** Things that nothing carries any longer stay where they are. */
export function release(tx: Transaction, carriers: ReadonlySet<string>): number {
  let count = 0;
  for (const kind of CARGO_KINDS) {
    for (const { attachedTo, ...thing } of tx.list(kind)) {
      if (attachedTo === undefined || !carriers.has(attachedTo)) continue;
      tx.put(kind, thing);
      count++;
    }
  }
  for (const scene of tx.list("scene")) {
    const isTheirs = ({ attachedTo }: Wall) => attachedTo !== undefined && carriers.has(attachedTo);
    if (!scene.walls?.some(isTheirs)) continue;
    const walls = scene.walls.map((wall) => {
      const { attachedTo: _, ...free } = wall;
      return isTheirs(wall) ? free : wall;
    });
    count += scene.walls.filter(isTheirs).length;
    tx.put("scene", { ...scene, walls });
  }
  return count;
}
