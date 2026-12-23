import { BEASTS, SWARMS } from "./roster/beasts";
import { MONSTERS } from "./roster/monsters";
import { PEOPLE } from "./roster/people";
import { NPC_MODELS } from "./roster/npcs";
import type { Build } from "./roster/shapes";

export { NPC_MODELS };

/** How each creature of the bestiary is built, by the id of its model. They fill one square. */
export const CREATURE_MODELS: Readonly<Record<string, Build>> = Object.fromEntries(
  Object.entries({ ...PEOPLE, ...BEASTS, ...SWARMS, ...MONSTERS }).map(([id, build]) => [`creature-${id}`, build]),
);
