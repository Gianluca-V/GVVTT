import { type BufferAttribute, type BufferGeometry, Color } from "three";
import type { Built } from "./kit";
import type { Surface } from "./surfaces";

/** With less than this part of it in another color, a model still looks the same. */
const ENOUGH = 0.05;
/** Smaller parts of a model than this do not give it its color. */
const MAIN = 0.08;

/** What gives its color to a model, when that is not what the measures say. */
const MATERIALS: Readonly<Record<string, readonly Surface[]>> = {
  bones: ["plain"],
  "campfire-pot": ["fire"],
  "campfire-embers": ["fire"],
  candelabra: ["metal"],
  "candelabra-standing": ["metal"],
  "lantern-ghost": ["fire", "glass"],
  "pit-acid": ["fire", "glass"],
  potions: ["plain"],
  "weapon-rack": ["wood"],
  "window-wood": ["wood"],
};

const colorsOf = (shape: BufferGeometry | undefined) => shape?.getAttribute("color") as BufferAttribute | undefined;
const brightness = (red: number, green: number, blue: number) => red * 0.2126 + green * 0.7152 + blue * 0.0722;

/** Twice the area of a triangle. */
function areaAt(place: BufferAttribute, at: number): number {
  const [x, y, z] = [place.getX(at), place.getY(at), place.getZ(at)];
  const [ax, ay, az] = [place.getX(at + 1) - x, place.getY(at + 1) - y, place.getZ(at + 1) - z];
  const [bx, by, bz] = [place.getX(at + 2) - x, place.getY(at + 2) - y, place.getZ(at + 2) - z];
  return Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
}

interface Look {
  /** How much of the model it is, out of 1. */
  share: number;
  color: Color;
}

/** What each surface of a model looks like, and how much of the model already took its new color. */
function measure(usual: Built, made: Built) {
  const looks = new Map<Surface, Look>();
  let [all, moved] = [0, 0];
  for (const [surface, shape] of usual.parts) {
    const place = shape.getAttribute("position") as BufferAttribute;
    const [before, after] = [colorsOf(shape), colorsOf(made.parts.get(surface))];
    const color = new Color(0, 0, 0);
    let whole = 0;
    for (let at = 0; before && at < place.count; at += 3) {
      const area = areaAt(place, at);
      whole += area;
      color.r += before.getX(at) * area;
      color.g += before.getY(at) * area;
      color.b += before.getZ(at) * area;
      if (after && !isSame(before, after, at)) moved += area;
    }
    if (whole > 0) looks.set(surface, { share: whole, color: color.multiplyScalar(1 / whole) });
    all += whole;
  }
  for (const look of looks.values()) look.share /= all;
  return { looks, taken: moved / all };
}

const isSame = (one: BufferAttribute, other: BufferAttribute, at: number) =>
  Math.abs(one.getX(at) - other.getX(at)) + Math.abs(one.getY(at) - other.getY(at)) + Math.abs(one.getZ(at) - other.getZ(at)) < 0.002;

/** How much a color says of itself the same as another one, from 0 to 1. */
function likeness(one: Color, other: Color): number {
  const [a, b] = [one, other].map((color) => {
    const { h, s } = color.getHSL({ h: 0, s: 0, l: 0 });
    return [Math.cos(h * Math.PI * 2) * s, Math.sin(h * Math.PI * 2) * s] as const;
  }) as [readonly [number, number], readonly [number, number]];
  return Math.max(0, 1 - Math.hypot(a[0] - b[0], a[1] - b[1]));
}

/** The surfaces that a model has its usual color for: the most of it, and the closest to that color. */
export function materialsOf(id: string, usual: string, looks: ReadonlyMap<Surface, Look>): readonly Surface[] {
  const chosen = MATERIALS[id];
  if (chosen) return chosen;
  const color = new Color(usual);
  const score = ({ share, color: own }: Look) => (share < MAIN ? 0 : Math.sqrt(share) * (0.4 + likeness(own, color)));
  const [first] = [...looks].toSorted(([, one], [, other]) => score(other) - score(one));
  return first ? [first[0]] : [];
}

/**
 * Gives a model the color of its token, when what it is built with does not already. Its main
 * material takes that color, and each point keeps how much lighter or darker than the rest it was,
 * so the boards, the stones and their shadows are still there.
 */
export function dye(id: string, usual: { model: Built; color: string }, made: Built, tint: string): void {
  const { looks, taken } = measure(usual.model, made);
  if (!MATERIALS[id] && taken >= ENOUGH) return;
  const color = new Color(tint);
  for (const surface of materialsOf(id, usual.color, looks)) {
    const look = looks.get(surface);
    const [before, after] = [colorsOf(usual.model.parts.get(surface)), colorsOf(made.parts.get(surface))];
    if (!look || !before || !after) continue;
    const middle = Math.max(0.004, brightness(look.color.r, look.color.g, look.color.b));
    for (let at = 0; at < after.count; at++) {
      if (!isSame(before, after, at)) continue;
      const light = Math.min(3, brightness(after.getX(at), after.getY(at), after.getZ(at)) / middle);
      const [red, green, blue] = [color.r * light, color.g * light, color.b * light];
      // What does not fit in a color makes it whiter.
      const over = Math.max(0, Math.max(red, green, blue) - 1) * 0.4;
      after.setXYZ(at, Math.min(1, red + over), Math.min(1, green + over), Math.min(1, blue + over));
    }
  }
}
