import { expect, it } from "vitest";
import { matchesSearch } from "../src/index";

it("finds every word of a search in any order, without accents or capitals", () => {
  expect(matchesSearch("Dragón rojo adulto", "ROJO dragon")).toBe(true);
  expect(matchesSearch("Dragón rojo adulto", "dragon azul")).toBe(false);
  expect(matchesSearch("Dragón rojo adulto", " ")).toBe(true);
});
