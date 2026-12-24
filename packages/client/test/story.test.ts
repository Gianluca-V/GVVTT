import { createContent } from "@gvvtt/rules";
import { describe, expect, it } from "vitest";
import { describeChange } from "../src/prep/history";
import { encounterCommand, xpOf } from "../src/story/encounter";
import { linksIn, targetOf } from "../src/story/links";
import { parseInline, parseText } from "../src/story/markdown";
import type { Entries, SeenScene } from "../src/table/model";

describe("the text of the journal", () => {
  it("understands titles, lists, quotes, tables and paragraphs", () => {
    const text = [
      "# Título", "", "Uno", "dos", "", "- a", "- b", "", "1. x", "2. y", "", "> cita", "> más",
      "", "---", "", "| A | B |", "|---|:-:|", "| 1 | 2 |",
    ].join("\n");
    expect(parseText(text)).toEqual([
      { kind: "heading", level: 1, text: "Título" },
      { kind: "paragraph", text: "Uno\ndos" },
      { kind: "list", ordered: false, items: ["a", "b"] },
      { kind: "list", ordered: true, items: ["x", "y"] },
      { kind: "quote", text: "cita\nmás" },
      { kind: "rule" },
      { kind: "table", head: ["A", "B"], rows: [["1", "2"]] },
    ]);
  });

  it("understands what is inside a line", () => {
    expect(parseInline("a **b *c*** d")).toEqual([
      "a ",
      { kind: "strong", children: ["b ", { kind: "em", children: ["c"] }] },
      " d",
    ]);
    expect(parseInline("ver [[El posadero|a él]] y [[/r 2d6+3]]")).toEqual([
      "ver ",
      { kind: "wiki", name: "El posadero", label: "a él" },
      " y ",
      { kind: "roll", formula: "2d6+3" },
    ]);
    expect(parseInline("[web](https://example.com/a_b_c)")).toEqual([
      { kind: "link", href: "https://example.com/a_b_c", label: "web" },
    ]);
  });

  it("leaves alone what only looks like something", () => {
    for (const text of ["2 * 3 * 4", "un_nombre_así", "**", "[[]]", "a ] b", "[x](javascript:alert(1))"]) {
      expect(parseInline(text)).toEqual([text]);
    }
  });

  it("does not take long for a long line", () => {
    const start = Date.now();
    parseInline("*".repeat(20_000));
    parseInline("[[".repeat(10_000));
    parseInline("**a ".repeat(5000));
    expect(Date.now() - start).toBeLessThan(1000);
  });
});

describe("links between things", () => {
  const entries: Entries = new Map<string, unknown>([
    ["journal:posada", { id: "posada", title: "La Posada" }],
    ["npc:bruno", { id: "bruno", name: "Brúno" }],
  ]);

  it("find something by its name, with or without accents", () => {
    const content = createContent({});
    expect(targetOf("la posada", entries, content)).toEqual({ kind: "journal", id: "posada" });
    expect(targetOf("Bruno", entries, content)).toEqual({ kind: "npc", id: "bruno" });
    expect(targetOf("Nadie", entries, content)).toBeUndefined();
  });

  it("tell what a text mentions", () => {
    expect(linksIn("- Ir a [[La Posada]]\n\n> **[[Bruno|él]]**")).toEqual(["La Posada", "Bruno"]);
  });
});

describe("prepared encounters", () => {
  const scene = { id: "s", name: "S", columns: 10, rows: 10 } as SeenScene;
  const goblin = { id: "goblin", name: "Goblin", size: "small", challengeRating: 0.25 };
  const ogre = { id: "ogro", name: "Ogro", size: "large", challengeRating: 2 };
  const entries: Entries = new Map([["npc:goblin", goblin], ["npc:ogro", ogre]]);
  const groups = [{ npcId: "goblin", count: 3 }, { npcId: "ogro", count: 1 }];

  it("are worth the experience of their creatures", () => {
    expect(xpOf(groups, entries)).toBe(3 * 50 + 450);
  });

  it("enter the map at once, each creature with its own sheet and its own place", () => {
    const { command, tokenIds } = encounterCommand(entries, scene, [], groups, { x: 5, y: 5 });
    const made = command.entities.filter(({ kind }) => kind === "token").map(({ data }) => data);
    expect(made).toHaveLength(4);
    expect(made.map(({ id }) => id)).toEqual(tokenIds);
    expect(made.map(({ name }) => name)).toEqual(["Goblin", "Goblin 2", "Goblin 3", "Ogro"]);
    expect(new Set(made.map(({ actor }) => (actor as { id: string }).id)).size).toBe(4);
    expect(new Set(made.map(({ position }) => JSON.stringify(position))).size).toBe(4);
    expect(made.every(({ hidden }) => hidden)).toBe(true);
    expect(command.entities.filter(({ kind }) => kind === "npc")).toHaveLength(2);
  });
});

it("tells the history of the group", () => {
  const entries: Entries = new Map<string, unknown>([
    ["deck:destino", { id: "destino", name: "Destino" }],
    ["container:cofre", { id: "cofre", name: "Cofre" }],
    ["character:aria", { id: "aria", name: "Aria" }],
  ]);
  const describe = (label: string) =>
    describeChange({ id: 1, at: "", author: "", label, undoes: null, undone: false }, entries);
  expect(describe("shuffle deck destino")).toBe("Mezcló Destino");
  expect(describe("draw deck destino")).toBe("Sacó cartas de Destino");
  expect(describe("exchange cofre aria")).toBe("Aria usó Cofre");
  expect(describe("share coins of cofre")).toBe("Repartió las monedas de Cofre");
  expect(describe("give 100 experience")).toBe("Dio 100 de experiencia");
  expect(describe("advance time 60")).toBe("Pasó el tiempo");
});
