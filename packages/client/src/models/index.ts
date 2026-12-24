import { squaresOf } from "@gvvtt/rules";
import { type Prop, PROPS } from "@gvvtt/rules/workshop";
import { Box3 } from "three";
import { BUILDING } from "./building";
import { CREATURE_MODELS, NPC_MODELS } from "./creatures";
import { DANGER } from "./danger";
import { dye } from "./dye";
import { buildTile, type Tile } from "./floors";
import { FURNITURE } from "./furniture";
import { type Built, Kit } from "./kit";
import { LIGHTS } from "./lights";
import { NATURE } from "./nature";
import { PLACES } from "./places";
import { TREASURE } from "./treasure";

/** How each prop is built, by its id. */
export const MODELS: Readonly<Record<string, (kit: Kit) => void>> = { ...FURNITURE, ...LIGHTS, ...NATURE, ...TREASURE, ...DANGER, ...PLACES, ...BUILDING, ...NPC_MODELS };

/** Creatures and people stand on their token, with its ring and its name, instead of being the token. */
export const isFigure = (id: string): boolean =>
  Object.hasOwn(CREATURE_MODELS, id) || Object.hasOwn(NPC_MODELS, id);

const props = new Map(PROPS.map((prop) => [prop.id, prop]));
const built = new Map<string, Built>();

/** The parts of a model. Each one is built once, and again for each color of its token. */
export function modelOf(id: string, tint: string): Built | undefined {
  const build = [MODELS, CREATURE_MODELS].find((models) => Object.hasOwn(models, id))?.[id];
  if (!build) return undefined;
  // The color of a figure is its own, and not that of its token.
  const color = tint.toLowerCase();
  const key = isFigure(id) ? id : `${id} ${color}`;
  const known = built.get(key);
  if (known) return known;
  const kit = new Kit(id, color);
  build(kit);
  const made = kit.finish();
  const usual = isFigure(id) ? undefined : props.get(id)?.color.toLowerCase();
  if (usual && usual !== color) {
    const model = modelOf(id, usual);
    if (model) dye(id, { model, color: usual }, made, color);
  }
  built.set(key, made);
  return made;
}

export const propOf = (id: string): Prop | undefined => props.get(id);

/** One of the tiles of a floor that is as big as somebody drew it. */
export function tileOf(tile: Tile, tint: string): { model: Built; key: string } {
  const { id, wide, deep, isFine } = tile;
  const color = tint.toLowerCase();
  const key = `${id} ${color} ${wide}x${deep} ${isFine}`;
  const known = built.get(key);
  if (known) return { model: known, key };
  const kit = new Kit(id, color);
  buildTile(kit, tile);
  const model = kit.finish();
  built.set(key, model);
  return { model, key };
}

/** The squares per side that a model is built for. */
export const sideOf = (id: string): number =>
  isFigure(id) ? 1 : squaresOf(props.get(id)?.size ?? "medium");

const boxes = new WeakMap<Built, Box3>();

/** The box around a model, in its own measures. */
export function boxOf(model: Built): Box3 {
  if (model.box) return model.box;
  const known = boxes.get(model);
  if (known) return known;
  const box = new Box3();
  for (const part of [...model.parts.values(), ...(model.own ?? []).map(({ shape }) => shape)]) {
    part.computeBoundingBox();
    if (part.boundingBox) box.union(part.boundingBox);
  }
  boxes.set(model, box);
  return box;
}
