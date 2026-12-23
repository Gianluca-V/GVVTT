import { isParticles, squaresOf } from "@gvvtt/rules";
import { PROPS as ALL } from "@gvvtt/rules/workshop";
import { describe, expect, it } from "vitest";
import { isFigure, MODELS, modelOf } from "../src/models/index";

// The particles are drawn by the effects.
const PROPS = ALL.filter(({ id }) => !isParticles(id));

describe("the models of the props", () => {
  it("has one for each prop, and none that nobody can place", () => {
    expect(Object.keys(MODELS).toSorted()).toEqual(PROPS.map(({ id }) => id).toSorted());
  });

  it("knows nothing about other ids", () => {
    expect(modelOf("goblin", "#ffffff")).toBeUndefined();
  });

  it.each(PROPS.map((prop) => [prop.id, prop] as const))("builds %s inside its place on the map", (id, prop) => {
    const model = modelOf(id, prop.color);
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
    expect(triangles).toBeGreaterThan(30);
    expect(triangles).toBeLessThan(36_000);
    // Fires and branches may go a little over the edge.
    const half = squaresOf(prop.size) / 2 + 0.3;
    for (const axis of [0, 2]) {
      expect(low[axis]).toBeGreaterThan(-half);
      expect(high[axis]).toBeLessThan(half);
    }
    expect(low[1]).toBeGreaterThan(-0.25);
    expect(high[1]).toBeLessThan(5);
    // Whoever carries a lantern does not light the scene until the GM says so.
    if (!isFigure(id)) expect(Boolean(model.glow)).toBe(Boolean(prop.light));
  });
});
