import { SPANISH_BESTIARY } from "@gvvtt/rules/bestiary";
import { ORIGINAL_CREATURES } from "@gvvtt/rules/workshop";
import { describe, expect, it } from "vitest";
import { CREATURE_MODELS } from "../src/models/creatures/index";
import { modelOf } from "../src/models/index";

const CREATURES = [...SPANISH_BESTIARY, ...ORIGINAL_CREATURES];

describe("the models of the bestiary", () => {
  it("has one for each creature, and none of somebody else", () => {
    expect(Object.keys(CREATURE_MODELS).toSorted()).toEqual(CREATURES.map(({ model }) => model).toSorted());
  });

  it("does not paint a creature with the color of its token", () => {
    expect(modelOf("creature-wolf", "#ff0000")).toBe(modelOf("creature-wolf", "#0000ff"));
  });

  it.each(Object.keys(CREATURE_MODELS))("builds %s inside one square", (id) => {
    const model = modelOf(id, "#ffffff");
    if (!model) throw new Error("There is no model");
    const [low, high] = [[9, 9, 9], [-9, -9, -9]];
    let triangles = 0;
    for (const part of model.parts.values()) {
      const values = part.getAttribute("position").array;
      triangles += values.length / 9;
      for (let at = 0; at < values.length; at++) {
        const value = values[at] ?? Number.NaN;
        if (!Number.isFinite(value)) throw new Error(`A point of ${id} is not a number`);
        low[at % 3] = Math.min(low[at % 3] ?? 0, value);
        high[at % 3] = Math.max(high[at % 3] ?? 0, value);
      }
    }
    expect(triangles).toBeGreaterThan(300);
    expect(triangles).toBeLessThan(30_000);
    for (const axis of [0, 2]) {
      expect(low[axis]).toBeGreaterThan(-0.56);
      expect(high[axis]).toBeLessThan(0.56);
    }
    expect(low[1]).toBeGreaterThanOrEqual(-0.001);
    expect(high[1]).toBeGreaterThan(0.08);
    expect(high[1]).toBeLessThan(1.5);
  });
});
