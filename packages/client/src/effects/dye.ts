import { Color } from "three";
import type { Colors, Effect, Layer } from "./types";

const measuresOf = (color: string) => new Color(color).getHSL({ h: 0, s: 0, l: 0 });
/** Whether there is some color to see. What is gray, almost white or almost black has none. */
const isColorful = ({ colors }: Pick<Layer, "colors">) =>
  colors.some((color) => {
    if (!color) return false;
    const { s, l } = measuresOf(color);
    return s >= 0.2 && l > 0.08 && l < 0.93;
  });

/** The same colors in another hue: what was lighter or darker than the middle one still is. */
function recolor(colors: Colors, tint: string): Colors {
  const goal = measuresOf(tint);
  const given = colors.filter((color) => color !== undefined);
  const middle = measuresOf(given[given.length > 2 ? 1 : given.length - 1] ?? tint).l;
  const change = (color: string) => {
    const { l } = measuresOf(color);
    const light =
      l <= middle
        ? goal.l * (middle > 0 ? l / middle : 1)
        : goal.l + (1 - goal.l) * ((l - middle) / (1 - middle));
    return `#${new Color().setHSL(goal.h, goal.s, light).getHexString()}`;
  };
  const [first, second, third] = colors;
  if (!second) return [change(first)];
  return third ? [change(first), change(second), change(third)] : [change(first), change(second)];
}

/**
 * An effect with another color. What has no color of its own, like the smoke of a fire, stays as
 * it is, unless nothing in the effect has one.
 */
export function dyeEffect({ layers }: Effect, tint: string): Effect {
  const hasColor = layers.some(isColorful);
  return {
    layers: layers.map((layer) =>
      hasColor && !isColorful(layer) ? layer : { ...layer, colors: recolor(layer.colors, tint) },
    ),
  };
}
