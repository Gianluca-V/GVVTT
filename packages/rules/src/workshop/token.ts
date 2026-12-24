import type { Prop } from "./props";

/** The data of the token of a prop. */
export function tokenOfProp(prop: Prop) {
  const { id, name, size, color, emblem, light, description, gmNotes, hidden = false, fixed } = prop;
  return {
    ...{ name, size, color, emblem, model: id, description, hidden },
    ...(light ? { light } : {}),
    ...(gmNotes ? { gmNotes } : {}),
    ...(fixed ? { fixed } : {}),
  };
}
