import { isFloor, type LightRadius, type Size } from "@gvvtt/rules";
import type { ActorRef, EntityOf } from "@gvvtt/server";
import type { Entries, SeenToken } from "../table/model";

/** What changes in many tokens at once. Whatever is missing stays as it was in each one. */
export interface ManyChange {
  size?: Size | undefined;
  elevation?: number | undefined;
  color?: string | undefined;
  /** "same" for what the campaign says. */
  bar?: NonNullable<SeenToken["bar"]> | "same" | undefined;
  /** Null puts it out. */
  light?: LightRadius | null | undefined;
  shows?: NonNullable<EntityOf<"token">["shows"]> | undefined;
  hidden?: boolean | undefined;
  fixed?: boolean | undefined;
}

type Update = { kind: "token"; id: string; patch: Record<string, unknown>; unset?: string[] };

/** The part of the change that means something for each token. */
export function updatesFor(tokens: readonly SeenToken[], change: ManyChange): Update[] {
  const { size, elevation, color, bar, light, shows, hidden, fixed } = change;
  return tokens.flatMap((token) => {
    const { id, position, actor, model, figure } = token;
    const patch: Record<string, unknown> = {
      // A floor covers its own squares, whatever its size.
      ...(size && !isFloor(model) ? { size } : {}),
      ...(elevation === undefined ? {} : { position: { ...position, elevation } }),
      ...(color ? { color } : {}),
      ...(bar && bar !== "same" && actor ? { bar } : {}),
      ...(light ? { light } : {}),
      ...(shows ? { shows } : {}),
      ...(hidden === undefined ? {} : { hidden }),
      ...(fixed && (model || figure) ? { fixed } : {}),
    };
    const unset = [
      ...(bar === "same" ? ["bar"] : []),
      ...(light === null ? ["light"] : []),
      ...(fixed === false ? ["fixed"] : []),
    ];
    if (Object.keys(patch).length + unset.length === 0) return [];
    return [{ kind: "token", id, patch, ...(unset.length ? { unset } : {}) }];
  });
}

const withoutNumber = (name: string): string => name.replace(/ \d+$/, "");

/** What a token has in common with its copies. Nothing for heroes, who are like nobody else. */
function likeness({ actor, model, figure, image, emblem }: SeenToken, entries: Entries): string | undefined {
  if (actor?.kind === "character") return undefined;
  if (actor) {
    const { name } = (entries.get(keyOf(actor)) ?? {}) as { name?: string };
    return name && `npc:${withoutNumber(name)}`;
  }
  const look = model ?? figure ?? image ?? emblem;
  return look && `look:${look}`;
}
const keyOf = ({ kind, id }: ActorRef): string => `${kind}:${id}`;

/** The tokens of the scene that are the same creature or the same thing as some of the chosen ones. */
export function alike(
  chosen: readonly SeenToken[],
  tokens: readonly SeenToken[],
  entries: Entries,
): SeenToken[] {
  const wanted = new Set(chosen.flatMap((token) => likeness(token, entries) ?? []));
  const ids = new Set(chosen.map(({ id }) => id));
  return tokens.filter((token) => ids.has(token.id) || wanted.has(likeness(token, entries) ?? ""));
}
