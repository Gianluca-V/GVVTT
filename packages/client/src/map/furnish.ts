import { isFloor, SIZES, type Sides, type Size, sidesOf } from "@gvvtt/rules";
import {
  Box3,
  type BufferGeometry,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  MeshDepthMaterial,
  MeshDistanceMaterial,
  Quaternion,
  RGBADepthPacking,
  Vector3,
} from "three";
import { boxOf, modelOf, propOf, sideOf, tileOf } from "../models";
import { FLOOR, isKnownFloor, tilesOf } from "../models/floors";
import type { Built, Shelf } from "../models/kit";
import { createMaterials, GHOST, type Surface } from "../models/surfaces";
import { isFigure, type SeenToken } from "../table/model";
import type { Point } from "./camera";
import { figureOf } from "./figures";
import type { Place } from "./orbit";

export { onFigure } from "./figures";

const FEET_PER_SQUARE = 5;

/** A token with a model, where it stands on the map. */
export interface Standing extends Place {
  token: SeenToken;
  model: Built;
  /** Radians, clockwise as seen from above. */
  turn: number;
  scale: number;
  /** What it stands on, when it is a piece of furniture. */
  on?: Standing;
  /** Somebody, on the base of a token of its own. */
  isFigure?: true;
  /** Somebody at 0 hit points, who lies on the floor. */
  isDown?: true;
  /** What a floor of any size is made of. Its own model is only the space that it takes. */
  tiles?: readonly Tiled[];
}

interface Tiled extends Standing {
  /** The same for the tiles that look the same. */
  key: string;
}

/** The height of the base under each figure. */
export const BASE = 0.08;
/** Figures are built for one square. The small ones are smaller than theirs. */
const FIGURE_SCALE: Record<Size, number> = {
  tiny: 0.5,
  small: 0.75,
  medium: 1,
  large: 2,
  huge: 3,
  gargantuan: 4,
};

/** Up to this height, something is a floor to whatever is on it. */
const STEP = 0.06;
/** The same for what is part of the place, such as a stage. */
const PLATFORM = 0.35;
/** Squares that something small moves to be on top of the furniture that shares its square. */
const NUDGE = 0.6;
/** Tiny things that go on the ground or on a wall. */
const ON_THE_GROUND = new Set(["torches", "mechanisms"]);
const ON_A_WALL = new Set(["lantern-wall"]);
/** Small things, besides the tiny ones, that go on top of a table. */
const ON_TOP = new Set(["writings", "riches"]);

function climbs(id: string): boolean {
  const { size, category } = propOf(id) ?? {};
  if (!category || ON_THE_GROUND.has(category) || ON_A_WALL.has(id)) return false;
  return size === "tiny" || (size === "small" && ON_TOP.has(category));
}

/** Floors first, then the rest of the place, and at last what is loose, the biggest first. */
function layerOf({ model, fixed }: SeenToken): number {
  if (isFloor(model)) return 0;
  return fixed ? 1 : 2;
}

/**
 * Where each token with a known model stands: a candle goes on top of the table under it. On a
 * map seen from above, creatures and people are the round token with their picture instead.
 */
export function arrange(tokens: readonly SeenToken[], withFigures = true): Standing[] {
  const placed: Standing[] = [];
  const order = tokens
    .filter((token) => (token.model || token.figure) && (withFigures || !isFigure(token)))
    .sort(
      (a, b) =>
        layerOf(a) - layerOf(b) ||
        squaresIn(b) - squaresIn(a) ||
        SIZES.indexOf(b.size) - SIZES.indexOf(a.size),
    );
  for (const token of order) {
    const { model: id = "", figure, color, position, size, rotation = 0, area } = token;
    const uploaded = figure && figureOf(figure.assetId);
    const isDrawn = !uploaded && area !== undefined && isKnownFloor(id);
    const { columns, rows } = sidesOf(token);
    const quarters = Math.round(rotation / 90);
    // Turning a floor turns its boards, and never the squares that it covers.
    const own = quarters % 2 ? { columns: rows, rows: columns } : { columns, rows };
    const model = uploaded ?? (isDrawn ? spaceOf(own) : modelOf(id, color));
    if (!model) continue;
    const somebody = isFigure(token);
    const [turned, grown] = uploaded ? [figure?.turn ?? 0, figure?.scale ?? 1] : [0, 1];
    const standing: Standing = {
      token,
      model,
      x: position.x + columns / 2,
      y: position.y + rows / 2,
      z: position.elevation / FEET_PER_SQUARE,
      turn: ((isDrawn ? quarters * 90 : rotation + turned) * Math.PI) / 180,
      scale: somebody ? FIGURE_SCALE[size] * grown : isDrawn ? 1 : columns / sideOf(id),
      ...(somebody ? { isFigure: true } : {}),
      ...(somebody && token.health === "down" ? { isDown: true } : {}),
    };
    settle(standing, placed, !somebody && climbs(id));
    if (somebody) standing.z += BASE;
    if (isDrawn) standing.tiles = lay(standing, id, own);
    placed.push(standing);
  }
  return placed;
}

const squaresIn = (token: SeenToken) => {
  const { columns, rows } = sidesOf(token);
  return columns * rows;
};

/** A floor as something to stand on, without anything to draw. */
const spaceOf = ({ columns, rows }: Sides): Built => ({
  parts: new Map(),
  box: new Box3(new Vector3(-columns / 2, 0, -rows / 2), new Vector3(columns / 2, FLOOR, rows / 2)),
  glow: undefined,
  top: FLOOR,
});

function lay(floor: Standing, id: string, sides: Sides): Tiled[] {
  const { token, turn, scale } = floor;
  return tilesOf(id, sides).map((tile) => ({
    ...{ token, scale },
    ...tileOf(tile, token.color),
    ...standingAt(floor, [tile.x, 0, tile.z]),
    turn: turn + (tile.turn * Math.PI) / 180,
  }));
}

/** Whether two floors share some square, so that one has to go over the other. */
function overlap(one: SeenToken, other: SeenToken): boolean {
  const [a, b] = [sidesOf(one), sidesOf(other)];
  const [p, q] = [one.position, other.position];
  return (
    p.x < q.x + b.columns && q.x < p.x + a.columns && p.y < q.y + b.rows && q.y < p.y + a.rows
  );
}

const areaOf = (model: Built): Shelf => {
  const { min, max } = boxOf(model);
  return model.shelf ?? [min.x, min.z, max.x, max.z];
};

/** Puts something on the highest thing that can hold it. */
function settle(standing: Standing, placed: readonly Standing[], isSmall: boolean): void {
  const { x, y, z } = standing;
  const { min, max } = boxOf(standing.model);
  const own = (Math.max(max.x - min.x, max.z - min.z) / 2) * standing.scale;
  for (const under of placed) {
    if (under.isFigure) continue;
    if (under.token.position.elevation !== standing.token.position.elevation) continue;
    const rise = under.model.top * under.scale;
    if (rise === 0 || under.z + rise <= standing.z) continue;
    if (isFloor(standing.token.model) && isFloor(under.token.model)) {
      if (overlap(standing.token, under.token)) standing.z = under.z + rise;
      continue;
    }
    const isGround = rise <= STEP || (under.token.fixed === true && rise <= PLATFORM);
    if (!isGround && !isSmall) continue;
    const at = within(under, { x, y }, isGround ? 0 : own);
    if (Math.hypot(at.x - x, at.y - y) > (isGround ? 0.001 : NUDGE)) continue;
    Object.assign(standing, at, { z: under.z + rise });
    if (isGround) delete standing.on;
    else standing.on = under;
  }
}

/** The closest point to a place that is on top of something, at some distance from its edges. */
function within(under: Standing, { x, y }: Point, margin: number): Point {
  const { turn, scale } = under;
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  const [away, down] = [(x - under.x) / scale, (y - under.y) / scale];
  const [left, back, right, front] = areaOf(under.model);
  const inside = (value: number, low: number, high: number) => {
    const free = Math.min(margin / scale, (high - low) / 2);
    return Math.min(high - free, Math.max(low + free, value));
  };
  return standingAt(under, [
    inside(away * cos + down * sin, left, right),
    0,
    inside(down * cos - away * sin, back, front),
  ]);
}

/** Where a point of a model is on the map. */
export function standingAt(
  { x, y, z, turn, scale }: Standing,
  [across, up, front]: readonly [number, number, number],
): Place {
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  return {
    x: x + (across * cos - front * sin) * scale,
    y: y + (across * sin + front * cos) * scale,
    z: z + up * scale,
  };
}

/** The height of the floor of a square, for what has no model. */
export function groundUnder(placed: readonly Standing[], { x, y, elevation }: SeenToken["position"]) {
  let height = elevation / FEET_PER_SQUARE;
  for (const under of placed) {
    if (under.token.position.elevation !== elevation || !under.token.fixed) continue;
    const rise = under.model.top * under.scale;
    if (rise === 0 || rise > PLATFORM) continue;
    const at = within(under, { x, y }, 0);
    if (Math.hypot(at.x - x, at.y - y) < 0.001) height = Math.max(height, under.z + rise);
  }
  return height;
}

/** The corners of the box around a model: the four of its base, and the four over them. */
export function cornersOf(standing: Standing): Place[] {
  const { min, max } = boxOf(standing.model);
  return [Math.max(0, min.y), max.y].flatMap((up) =>
    (
      [
        [min.x, min.z],
        [max.x, min.z],
        [max.x, max.z],
        [min.x, max.z],
      ] as const
    ).map(([across, front]) => standingAt(standing, [across, up, front])),
  );
}

/** Whether something is part of the ground, and never covers what is behind it. */
export const isGround = (standing: Standing): boolean =>
  boxOf(standing.model).max.y * standing.scale <= PLATFORM && standing.on === undefined;

/** Which of these surfaces let the light through. */
const CLEAR = new Set<Surface>(["glass", "water", "fire"]);

/** Everything that decides how the models look, to draw them again only when it changes. */
export const lookOf = (standings: readonly Standing[]): string =>
  standings
    .map((standing) => {
      const { x, y, z, turn, scale, isDown, token, tiles } = standing;
      const { columns, rows } = tiles ? sidesOf(token) : { columns: 0, rows: 0 };
      return [alike(standing), x, y, z, turn, scale, isDown, columns, rows].join();
    })
    .join(";");

/**
 * The models on the map. Those that are the same are drawn at once, since a forest has the same
 * tree many times. `cover` adds the fog and the grid of the map to what they are made of.
 */
export class Furniture extends Group {
  private readonly solid: Record<Surface, Material>;
  private readonly ghost: Record<Surface, Material>;
  private readonly shadow = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  private readonly lampShadow = new MeshDistanceMaterial();
  private readonly own = new Map<string, Material>();
  private look = "";

  constructor(private readonly cover: (material: Material) => void = () => undefined) {
    super();
    this.solid = createMaterials(false, cover);
    this.ghost = createMaterials(true, cover);
    cover(this.shadow);
    cover(this.lampShadow);
  }

  /** Whether something changed. */
  put(standings: readonly Standing[]): boolean {
    const look = lookOf(standings);
    if (look === this.look) return false;
    this.look = look;
    this.empty();
    const pieces = standings.flatMap((standing): readonly Standing[] => standing.tiles ?? [standing]);
    for (const same of Map.groupBy(pieces, alike).values()) {
      const [first] = same;
      if (!first) continue;
      const { hidden } = first.token;
      const draw = (shape: BufferGeometry, material: Material, isClear: boolean, isLit = true) => {
        const mesh = new InstancedMesh(shape, material, same.length);
        for (const [index, standing] of same.entries()) mesh.setMatrixAt(index, matrixOf(standing));
        mesh.castShadow = !hidden && !isClear;
        mesh.receiveShadow = isLit;
        mesh.customDepthMaterial = this.shadow;
        mesh.customDistanceMaterial = this.lampShadow;
        this.add(mesh);
      };
      for (const [surface, shape] of first.model.parts) {
        const material = (hidden ? this.ghost : this.solid)[surface];
        draw(shape, material, CLEAR.has(surface), surface !== "fire");
      }
      for (const { shape, material } of first.model.own ?? []) {
        draw(shape, this.ownOf(material, hidden), material.transparent);
      }
    }
    return true;
  }

  /** The material of an uploaded model, with what this map adds to it. */
  private ownOf(material: Material, isGhost: boolean): Material {
    const key = `${material.uuid} ${isGhost}`;
    const known = this.own.get(key);
    if (known) return known;
    const made = material.clone();
    if (isGhost) {
      made.transparent = true;
      made.opacity *= GHOST;
    }
    this.cover(made);
    this.own.set(key, made);
    return made;
  }

  /** The shapes stay: every map shares them. */
  private empty(): void {
    for (const mesh of this.children as InstancedMesh[]) mesh.dispose();
    this.clear();
  }

  dispose(): void {
    this.empty();
    for (const materials of [this.solid, this.ghost]) {
      for (const material of Object.values(materials)) material.dispose();
    }
    for (const material of this.own.values()) material.dispose();
    this.shadow.dispose();
    this.lampShadow.dispose();
  }
}

/** The color of a figure is its own, so its token may have any. */
function alike(standing: Standing) {
  const { token, isFigure, model: { own } } = standing;
  const { model, figure, color, hidden } = token;
  if ("key" in standing) return `${standing.key} ${hidden}`;
  return `${own ? figure?.assetId : model} ${isFigure ? "" : color} ${hidden}`;
}

const UP = new Vector3(0, 1, 0);

/** The grid has its rows towards the viewer and its heights upwards, as three.js expects. */
function matrixOf({ x, y, z, turn, scale, model, isDown }: Standing): Matrix4 {
  const matrix = new Matrix4().compose(
    new Vector3(x, z, y),
    new Quaternion().setFromAxisAngle(UP, -turn),
    new Vector3(scale, scale, scale),
  );
  if (!isDown) return matrix;
  // On its back, with its middle where it stood.
  const { min, max } = boxOf(model);
  return matrix.multiply(
    new Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, -min.z, max.y / 2),
  );
}
