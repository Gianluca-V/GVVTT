import { useEffect, useRef, useState } from "react";
import { followed, Lookout, type Sight } from "./lookout";

export interface Watched {
  id: string;
  origin: string;
  key: string;
}

/** What is known now of each key, and how to ask again without waiting. */
export function useSights(watched: readonly Watched[]) {
  const [sights, setSights] = useState<ReadonlyMap<string, Sight>>(new Map());
  const lookouts = useRef(new Map<string, Lookout>());
  const latest = useRef(watched);
  latest.current = watched;
  const ids = watched.map(({ id }) => id).join("\n");

  useEffect(() => {
    const open = lookouts.current;
    const wanted = new Map(latest.current.map((one) => [one.id, one]));
    for (const [id, lookout] of open) {
      if (wanted.has(id)) continue;
      lookout.stop();
      open.delete(id);
      // Whoever comes back later is looked at again from the start.
      setSights((known) => new Map([...known].filter(([one]) => one !== id)));
    }
    for (const [id, { origin, key }] of wanted) {
      if (open.has(id)) continue;
      const tell = (sight: Sight) =>
        setSights((known) => new Map(known).set(id, followed(known.get(id), sight)));
      open.set(id, new Lookout(origin, key, tell));
    }
  }, [ids]);

  useEffect(
    () => () => {
      for (const lookout of lookouts.current.values()) lookout.stop();
      lookouts.current.clear();
    },
    [],
  );

  return { sights, askAgain: (id: string) => lookouts.current.get(id)?.ask() };
}
