import { isParticles } from "@gvvtt/rules";
import { PROPS } from "@gvvtt/rules/workshop";
import { Color } from "three";
import { describe, expect, it } from "vitest";
import { keptOf } from "../src/effects/places";
import { isFigure, modelOf } from "../src/models/index";
import type { Built } from "../src/models/kit";
import type { SeenToken } from "../src/table/model";

/** How much of a model has another color, out of 1. */
function changed(one: Built, other: Built): number {
  let [all, moved] = [0, 0];
  for (const [surface, shape] of one.parts) {
    const place = shape.getAttribute("position");
    const [before, after] = [shape, other.parts.get(surface)].map((part) => part?.getAttribute("color"));
    if (!before || !after) throw new Error(`There is no ${surface}`);
    for (let at = 0; at < place.count; at += 3) {
      const [a, b, c] = [0, 1, 2].map((corner) => [place.getX(at + corner), place.getY(at + corner), place.getZ(at + corner)]);
      const [u, v] = [b, c].map((to) => to?.map((value, axis) => value - (a?.[axis] ?? 0)) ?? []) as [number[], number[]];
      const cross = [0, 1, 2].map((axis) => {
        const [next, last] = [(axis + 1) % 3, (axis + 2) % 3];
        return (u[next] ?? 0) * (v[last] ?? 0) - (u[last] ?? 0) * (v[next] ?? 0);
      });
      const area = Math.hypot(...cross);
      const far = Math.hypot(before.getX(at) - after.getX(at), before.getY(at) - after.getY(at), before.getZ(at) - after.getZ(at));
      all += area;
      if (far > 0.04) moved += area;
    }
  }
  return moved / all;
}

const SOLID = PROPS.filter(({ id }) => !isParticles(id) && !isFigure(id));

describe("the color of a prop", () => {
  it.each(SOLID.map(({ id, color }) => [id, color] as const))("shows on %s", (id, color) => {
    const [usual, dyed] = [modelOf(id, color), modelOf(id, "#2040ff")];
    if (!usual || !dyed) throw new Error("There is no model");
    expect(changed(usual, dyed)).toBeGreaterThan(0.03);
  });

  it("keeps the usual look, however the color is written", () => {
    expect(modelOf("table", "#9A6B43")).toBe(modelOf("table", "#9a6b43"));
  });

  it("dyes the wood of a table and keeps the light and the dark of its boards", () => {
    const wood = modelOf("table", "#2040ff")?.parts.get("wood")?.getAttribute("color");
    if (!wood) throw new Error("There is no wood");
    const tones = new Set<string>();
    for (let at = 0; at < wood.count; at++) {
      expect(wood.getZ(at)).toBeGreaterThan(wood.getX(at));
      tones.add(wood.getZ(at).toFixed(2));
    }
    expect(tones.size).toBeGreaterThan(5);
  });

  const effectOf = (model: string, color: string) => {
    const token: SeenToken = {
      ...{ id: "a", sceneId: "cave", name: "Efecto", size: "medium", hidden: false, conditions: [] },
      ...{ position: { x: 0, y: 0, elevation: 0 }, model, color },
    };
    const [kept] = keptOf([token]);
    if (!kept) throw new Error(`There is no ${model}`);
    return kept.effect;
  };
  const hueOf = (color: string) => new Color(color).getHSL({ h: 0, s: 0, l: 0 }).h;

  it.each(PROPS.filter(({ id }) => isParticles(id)).map(({ id, color }) => [id, color] as const))(
    "shows on the particles of %s",
    (id, color) => {
      const [usual, dyed] = [effectOf(id, color), effectOf(id, "#20ff40")];
      expect(dyed).not.toEqual(usual);
      expect(effectOf(id, "#20ff40")).toBe(dyed);
      const greens = dyed.layers.flatMap(({ colors }) => colors).filter((each) => each && Math.abs(hueOf(each) - hueOf("#20ff40")) < 0.05);
      expect(greens.length).toBeGreaterThan(0);
    },
  );

  it("does not dye the smoke of a fire", () => {
    const [usual, dyed] = [effectOf("fx-blaze", "#e8641c"), effectOf("fx-blaze", "#20ff40")];
    const smokeOf = ({ layers }: typeof usual) =>
      layers.filter((layer) => layer.kind === "particles" && layer.sprite === "smoke");
    expect(smokeOf(usual).length).toBeGreaterThan(0);
    expect(smokeOf(dyed)).toEqual(smokeOf(usual));
  });
});
