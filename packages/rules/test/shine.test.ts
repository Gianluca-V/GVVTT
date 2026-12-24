import { expect, it } from "vitest";
import { lightAfter, PROPS } from "../src/workshop";

const propOf = (id: string) => PROPS.find((prop) => prop.id === id)!;
const BLUE = "#2040ff";

it("gives a fire the light of its color, and its own one back with its usual color", () => {
  const torch = propOf("torch");
  const blue = lightAfter(torch, torch.light, torch.color, BLUE);
  expect(blue).toEqual({ ...torch.light, color: BLUE });
  expect(lightAfter(torch, blue, BLUE, "#00ff00")).toMatchObject({ color: "#00ff00" });
  expect(lightAfter(torch, blue, BLUE, torch.color.toUpperCase())).toEqual(torch.light);
  const portal = propOf("portal-infernal");
  expect(lightAfter(portal, { ...portal.light!, bright: 60 }, portal.color, BLUE)).toMatchObject({ bright: 60, color: BLUE });
});

it("respects a light that somebody chose, and the fire of what is only painted", () => {
  const torch = propOf("torch");
  const chosen = { bright: 20, dim: 20, color: "#ffffff" };
  expect(lightAfter(torch, chosen, torch.color, BLUE)).toBe(chosen);
  const hearth = propOf("fireplace");
  expect(lightAfter(hearth, hearth.light, hearth.color, BLUE)).toBe(hearth.light);
  expect(lightAfter(torch, undefined, torch.color, BLUE)).toBeUndefined();
});
