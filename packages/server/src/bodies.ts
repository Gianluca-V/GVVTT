import { FormSchema, type Npc, NpcSchema, type Position, type Sides, sidesOf } from "@gvvtt/rules";
import { npcFromMonster, SPANISH_BESTIARY } from "@gvvtt/rules/bestiary";
import { ORIGINAL_CREATURES } from "@gvvtt/rules/workshop";
import type { EntityOf, Scene, Token } from "./entities";
import { TableError } from "./errors";

/** A creature of the program, as it comes. */
export function creatureOfManual(id: string): Npc {
  const found = [...SPANISH_BESTIARY, ...ORIGINAL_CREATURES].find((one) => one.id === id);
  if (!found) throw new TableError("not-found", `There is no creature "${id}"`);
  return NpcSchema.parse({ ...npcFromMonster(found), id });
}

type Form = NonNullable<EntityOf<"character">["form"]>;

/** The part of a creature that somebody takes when they turn into it. */
export function formOf(creature: Npc, kind: Form["kind"]): Omit<Form, "worn"> {
  const taken = Object.entries(creature).filter(([field]) => field in FormSchema.shape);
  return FormSchema.parse({ ...Object.fromEntries(taken), kind });
}

type Looks = Pick<Token, "size" | "image" | "model" | "figure">;

const looksOf = ({ size, image, model, figure }: Looks): Looks => ({
  size,
  ...(image ? { image } : {}),
  ...(model ? { model } : {}),
  ...(figure ? { figure } : {}),
});
export const wornBy = (token: Token): Form["worn"][number] => ({ tokenId: token.id, ...looksOf(token) });

/** A token with other looks, which stays inside of its scene when it grows. */
export function dressed(token: Token, looks: Looks, scene: Scene | undefined): Token {
  const { image: _, model: __, figure: ___, ...bare } = token;
  const next = { ...bare, ...looksOf(looks) };
  if (!scene) return next;
  const { columns, rows } = sidesOf(next);
  const { position } = token;
  const x = Math.max(0, Math.min(position.x, scene.columns - columns));
  const y = Math.max(0, Math.min(position.y, scene.rows - rows));
  return { ...next, position: { ...position, x, y } };
}

/** Free places for several creatures of the same size, the nearest first. */
export function placesAround(
  scene: Scene,
  tokens: readonly Token[],
  { columns, rows }: Sides,
  at: { x: number; y: number },
  count: number,
): Position[] {
  const boxes = tokens
    .filter(({ sceneId, actor }) => sceneId === scene.id && actor)
    .map(({ position, ...token }) => ({ x: position.x, y: position.y, ...sidesOf(token) }));
  const isFree = (x: number, y: number) =>
    boxes.every(
      (box) =>
        x >= box.x + box.columns || x + columns <= box.x || y >= box.y + box.rows || y + rows <= box.y,
    );
  const [last, bottom] = [Math.max(0, scene.columns - columns), Math.max(0, scene.rows - rows)];
  const start = {
    x: Math.max(0, Math.min(Math.round(at.x), last)),
    y: Math.max(0, Math.min(Math.round(at.y), bottom)),
  };
  const places: Position[] = [];
  const most = Math.max(scene.columns, scene.rows);
  for (let ring = 0; ring <= most && places.length < count; ring++) {
    for (let y = Math.max(0, start.y - ring); y <= Math.min(bottom, start.y + ring); y++) {
      for (let x = Math.max(0, start.x - ring); x <= Math.min(last, start.x + ring); x++) {
        const isOnRing = Math.max(Math.abs(x - start.x), Math.abs(y - start.y)) === ring;
        if (!isOnRing || places.length >= count || !isFree(x, y)) continue;
        boxes.push({ x, y, columns, rows });
        places.push({ x, y, elevation: 0 });
      }
    }
  }
  // A full scene has them one over the other rather than nowhere.
  while (places.length < count) places.push({ ...start, elevation: 0 });
  return places;
}
