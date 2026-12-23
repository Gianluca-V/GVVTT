import { BUILDING } from "./building";
import { DANGER } from "./danger";
import { FURNITURE } from "./furniture";
import { type Built, Kit } from "./kit";
import { LIGHTS } from "./lights";
import { NATURE } from "./nature";
import { PLACES } from "./places";
import { TREASURE } from "./treasure";

/** How each prop is built, by its id. */
export const MODELS: Readonly<Record<string, (kit: Kit) => void>> = { ...FURNITURE, ...LIGHTS, ...NATURE, ...TREASURE, ...DANGER, ...PLACES, ...BUILDING };

const built = new Map<string, Built>();

/** The parts of a model. Each one is built once, and again for each color of its cloth. */
export function modelOf(id: string, tint: string): Built | undefined {
  const build = MODELS[id];
  if (!build) return undefined;
  const key = `${id} ${tint}`;
  const known = built.get(key);
  if (known) return known;
  const kit = new Kit(id, tint);
  build(kit);
  const made = kit.finish();
  built.set(key, made);
  return made;
}
