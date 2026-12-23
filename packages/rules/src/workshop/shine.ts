import type { LightRadius } from "../content";
import type { Prop } from "./props";

/** Things whose color is the one of their fire or of their magic, and not the one of their wood. */
const SHINES =
  /^(fx-|campfire|bonfire|torch|brazier(?!-gold)|crystal|portal|rune|mirror$|pedestal-orb$|control-stone$|cauldron$|lantern-(ghost|paper)$|pit-(lava|acid)$|rock-lava$|mushrooms-glowing$)/;

const isSame = (one: string, other: string) => one.toLowerCase() === other.toLowerCase();

/**
 * The light of something that shines, after its color changes: a blue fire gives a blue light.
 * A light with a color that somebody chose for it stays as it is.
 */
export function lightAfter(
  prop: Pick<Prop, "id" | "color" | "light">,
  light: LightRadius | undefined,
  before: string,
  after: string,
): LightRadius | undefined {
  if (!light || !SHINES.test(prop.id)) return light;
  const isOwn = light.color === prop.light?.color || isSame(light.color ?? "", before);
  if (!isOwn) return light;
  const { color: _, ...reach } = light;
  const color = isSame(after, prop.color) ? prop.light?.color : after;
  return { ...reach, ...(color ? { color } : {}) };
}
