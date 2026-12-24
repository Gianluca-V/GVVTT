import { useState } from "react";

/** A form may leave any field empty while somebody is writing. */
export type Draft<T> = { [Key in keyof T]?: T[Key] | undefined };

export interface Changes {
  patch: Record<string, unknown>;
  unset: string[];
  /** Only the values that the form starts with, which nobody chose. */
  untouched?: boolean;
}

/** Only what changed, so that two people can edit different fields at the same time. */
export function changesBetween(before: object, after: object): Changes | undefined {
  const old = before as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  const unset: string[] = [];
  for (const [field, value] of Object.entries(after)) {
    if (JSON.stringify(value) === JSON.stringify(old[field])) continue;
    if (value === undefined) unset.push(field);
    else patch[field] = value;
  }
  return Object.keys(patch).length || unset.length ? { patch, unset } : undefined;
}

/** `defaults` are what a new entity starts with; they are saved even if nobody touches them. */
export function useDraft<T extends object>(saved: Draft<T>, defaults?: Draft<T>) {
  // Kept from the moment the form opened, to know what this person changed.
  const [initial] = useState(saved);
  const [start] = useState<Draft<T>>({ ...defaults, ...saved });
  const [draft, setDraft] = useState(start);
  return {
    draft,
    set: (change: Draft<T>) => setDraft((current) => ({ ...current, ...change })),
    changes: (): Changes | undefined => {
      const changes = changesBetween(initial, draft);
      return changes && !changesBetween(start, draft) ? { ...changes, untouched: true } : changes;
    },
  };
}
