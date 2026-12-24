import type { Door } from "@gvvtt/server";
import type { Sight } from "./lookout";
import type { Saved } from "./saved";

/** One campaign in the list of somebody. */
export interface Entry {
  id: string;
  origin: string;
  key: string;
  /** Missing while its server has never answered. */
  campaign?: string;
  name: string;
  role: Door["role"];
  as?: string;
  state: "looking" | "hosted" | "offline" | "refused" | "unknown";
  people: readonly string[];
}

export const idOf = ({ origin, key }: Pick<Saved, "origin" | "key">): string => `${origin} ${key}`;

/** Each key of the GM is looked at on its own: what is known of an old one says nothing of the next. */
export const ownerId = (key: string): string => `gm ${key}`;

/** Those of the GM of this server first, and then those that somebody joined. */
export function entriesOf(
  owner: { origin: string; key: string; sight: Sight } | undefined,
  saved: readonly Saved[],
  sights: ReadonlyMap<string, Sight>,
): Entry[] {
  const sight = owner?.sight;
  const isAway = sight?.state === "away";
  const own = (sight && "doors" in sight && sight.doors) || [];
  return [
    ...own.map((door): Entry => ({
      ...{ id: `gm ${door.campaign}`, origin: owner?.origin ?? "", key: owner?.key ?? "" },
      ...{ campaign: door.campaign, name: door.name, role: door.role, people: isAway ? [] : door.people },
      state: door.isHosted && !isAway ? "hosted" : "offline",
    })),
    ...saved.map((table): Entry => {
      const sight = sights.get(idOf(table)) ?? { state: "looking" };
      const door = sight.state === "seen" ? sight.doors[0] : undefined;
      const { origin, key, as } = table;
      return {
        ...{ id: idOf(table), origin, key, name: door?.name ?? table.name, role: door?.role ?? table.role },
        ...(door ? { campaign: door.campaign } : {}),
        ...((door?.as ?? as) ? { as: door?.as ?? as } : {}),
        state: door ? (door.isHosted ? "hosted" : "offline") : stateOf(sight),
        people: door?.people ?? [],
      };
    }),
  ];
}

const stateOf = ({ state }: Sight): Entry["state"] =>
  state === "away" ? "offline" : state === "seen" ? "looking" : state;
