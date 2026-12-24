import { CharacterSchema, createContent, createSrdPack, deriveCharacter, SPANISH_SRD } from "@gvvtt/rules";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { Paper } from "../src/sheet/PrintSheet";

const content = createContent(createSrdPack(SPANISH_SRD));
vi.mock("../src/table/session", () => ({ useTable: () => ({ content }) }));

it("prints what a character has, but not what only the GM knows", () => {
  const character = CharacterSchema.parse({
    id: "aria",
    name: "Aria",
    classes: [{ classId: "wizard", level: 3 }],
    abilities: { str: 8, dex: 14, con: 13, int: 17, wis: 12, cha: 10 },
    spells: [
      { spellId: "fire-bolt", classId: "wizard" },
      { spellId: "magic-missile", classId: "wizard", prepared: true },
      { spellId: "shield", classId: "wizard", prepared: false },
    ],
    inventory: [
      { id: "staff", itemId: "quarterstaff", equipped: true },
      { id: "arrows", itemId: "torch", quantity: 5 },
    ],
    backstory: "Nació en un faro.",
    gmNotes: "SECRET-NOTES",
  });
  const props = { character, sheet: deriveCharacter(character, content), lines: ["Mago 3"] };
  const paper = renderToStaticMarkup(createElement(Paper, props));
  for (const text of ["Aria", "Mago 3", "3d6", "Nació en un faro.", "5 × ", "+5", "☐☐☐☐"]) {
    expect(paper).toContain(text);
  }
  expect(paper).toContain(`(${content.spells.get("shield")?.name})`);
  expect(paper).not.toContain(`(${content.spells.get("magic-missile")?.name})`);
  expect(paper).not.toContain("SECRET-NOTES");
});
