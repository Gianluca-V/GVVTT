import { describe, expect, it } from "vitest";
import { fit, moveBy, open, positionAt, SQUARE, zoomAt } from "../src/map/camera";
import { areaBetween, isRevealed } from "../src/map/fog";
import { explainDamage, explainParts, explainRoll, explainStat, shortSum, signed } from "../src/rolls/explain";
import { buildRoll, isBonus, PLAIN_OPTIONS } from "../src/rolls/request";
import { t } from "../src/i18n";
import { linkKey } from "../src/table/link";
import { freeSquare, tokensOf } from "../src/table/model";
import { changesBetween } from "../src/ui/draft";

describe("camera", () => {
  it("keeps the point under the cursor in place while zooming", () => {
    const camera = { x: 40, y: -20, zoom: 1 };
    const point = { x: 300, y: 200 };
    const before = positionAt(camera, point);
    const zoomed = zoomAt(camera, point, 1.7);
    expect(zoomed.zoom).toBeCloseTo(1.7);
    expect(positionAt(zoomed, point).x).toBeCloseTo(before.x);
    expect(positionAt(zoomed, point).y).toBeCloseTo(before.y);
    expect(zoomAt(camera, point, 1000).zoom).toBeLessThanOrEqual(4);
    expect(zoomAt(camera, point, 0.00001).zoom).toBeGreaterThan(0);
  });

  it("fits and centers a scene", () => {
    const camera = fit({ columns: 10, rows: 10 }, { width: 1000, height: 500 });
    const size = 10 * SQUARE * camera.zoom;
    expect(size).toBeLessThanOrEqual(500);
    expect(camera.x + size / 2).toBeCloseTo(500);
    expect(camera.y + size / 2).toBeCloseTo(250);
    expect(moveBy(camera, 5, -5)).toMatchObject({ x: camera.x + 5, y: camera.y - 5 });
  });

  it("opens close enough to touch a square, around whoever matters", () => {
    const scene = { columns: 30, rows: 20 };
    const phone = { width: 390, height: 330 };
    const camera = open(scene, phone, { x: 15.5, y: 10.5 });
    expect(camera.zoom * SQUARE).toBeGreaterThanOrEqual(32);
    expect(positionAt(camera, { x: 195, y: 165 })).toEqual({ x: 15.5, y: 10.5 });
    // Near a corner it shows the scene, not the emptiness around it.
    expect(open(scene, phone, { x: 0.5, y: 0.5 })).toMatchObject({ x: 0, y: 0 });
    const desktop = { width: 1100, height: 800 };
    expect(open(scene, desktop, { x: 0.5, y: 0.5 })).toEqual(fit(scene, desktop));
  });
});

describe("fog", () => {
  it("makes an area from any two corners, inside the scene", () => {
    const scene = { columns: 10, rows: 5 };
    expect(areaBetween({ x: 4, y: 3 }, { x: 2, y: 1 }, scene)).toEqual({
      x: 2,
      y: 1,
      width: 3,
      height: 3,
    });
    expect(areaBetween({ x: -3, y: 2 }, { x: 40, y: 40 }, scene)).toEqual({
      x: 0,
      y: 2,
      width: 10,
      height: 3,
    });
    expect(areaBetween({ x: 20, y: 20 }, { x: 40, y: 40 }, scene)).toBeUndefined();
  });

  it("treats missing squares as covered", () => {
    expect(isRevealed(["01"], 1, 0)).toBe(true);
    expect(isRevealed(["01"], 0, 0)).toBe(false);
    expect(isRevealed(["01"], 1, 4)).toBe(false);
  });
});

describe("rolls", () => {
  it("explains where every number of a test comes from", () => {
    const explained = explainRoll({
      kind: "test",
      test: { kind: "skill", skill: "stealth" },
      automaticFailure: [],
      d20: {
        mode: "disadvantage",
        dice: [15, 4],
        rerolled: 0,
        natural: 4,
        parts: [
          { source: { kind: "ability", id: "dex" }, value: 3 },
          { source: { kind: "custom", name: "Bendición" }, value: 2, formula: "1d4", rolls: [2] },
        ],
        total: 9,
        advantage: [],
        disadvantage: [{ kind: "situation", id: "noisy-armor" }],
      },
    });
    expect(explained.title).toBe("Sigilo");
    expect(explained.total).toBe(9);
    expect(explained.lines).toEqual([
      { label: "d20 (desventaja)", value: "4", detail: "15 · 4" },
      { label: "Destreza", value: "+3" },
      { label: "Bendición", value: "+2", detail: "1d4: 2" },
    ]);
    expect(explained.notes).toEqual(["Desventaja: armadura ruidosa"]);
    const sum = explained.lines.reduce((total, { value }) => total + Number(value), 0);
    expect(sum).toBe(explained.total);
  });

  it("marks criticals and automatic misses, and the totals the GM keeps short", () => {
    const attack = (natural: number, critical: boolean) =>
      explainRoll({
        kind: "attack",
        name: "Arco",
        distance: 30,
        attack: {
          critical,
          automaticMiss: natural === 1,
          criticalOnHit: false,
          warnings: ["out-of-range"],
          d20: {
            mode: "normal",
            dice: [natural],
            rerolled: 0,
            natural,
            parts: [],
            total: natural,
            advantage: [],
            disadvantage: [],
          },
        },
      });
    expect(attack(20, true).mark).toBe("critical");
    expect(attack(1, false).mark).toBe("miss");
    expect(attack(5, false).notes).toEqual(["Distancia: 30 pies"]);
    expect(attack(5, false).warning).toBe("Fuera de alcance");
    expect([3, 0, -2].map(signed)).toEqual(["+3", "+0", "−2"]);
  });

  it("writes the sum of a roll in one line and explains damage before rolling it", () => {
    const lines = [
      { label: "d20 (ventaja)", value: "15", detail: "15 · 4" },
      { label: "Destreza", value: "+3" },
    ];
    expect(shortSum(lines)).toBe("d20 (ventaja) 15 · Destreza +3");
    const source = { kind: "base" } as const;
    // The others add to the base, so only they carry a sign.
    expect(explainParts([{ source, value: 30 }])).toEqual([{ label: "Base", value: "30" }]);
    const strength = { source: { kind: "ability", id: "str" } as const, value: 3 };
    expect(
      explainDamage([
        { source, type: "slashing", formula: "1d8", parts: [strength] },
        { source, type: "fire", formula: "1d6", parts: [] },
      ]),
    ).toEqual([
      { label: "Daño (cortante)", value: "1d8" },
      { label: "Fuerza", value: "+3" },
      { label: "Daño (fuego)", value: "1d6" },
    ]);
  });
});

describe("tokens", () => {
  const token = {
    id: "t",
    sceneId: "cave",
    name: "Trasgo",
    size: "small",
    color: "#888888",
    position: { x: 0, y: 0, elevation: 0 },
  };

  it("reads the same facts from the view of the GM and of a player", () => {
    const sheet = { currentHp: 3, maxHp: { total: 10, parts: [] }, conditions: ["prone"] };
    const gm = new Map<string, unknown>([
      ["token:t", { ...token, hidden: true, actor: { kind: "npc", id: "goblin" } }],
      ["token:other", { ...token, id: "other", sceneId: "forest" }],
      ["sheet:npc:goblin", sheet],
    ]);
    expect(tokensOf(gm, "cave")).toMatchObject([
      { id: "t", hidden: true, health: "bloodied", conditions: ["prone"], hp: { current: 3, max: 10 } },
    ]);
    const player = new Map<string, unknown>([
      ["token:t", { ...token, conditions: ["prone"], health: "bloodied", characterId: "aria" }],
    ]);
    const [seen] = tokensOf(player, "cave");
    expect(seen).toMatchObject({ health: "bloodied", actor: { kind: "character", id: "aria" } });
    expect(seen?.hp).toBeUndefined();
    // The owner has the sheet, so the exact numbers are not a secret.
    const [own] = tokensOf(new Map([...player, ["sheet:character:aria", sheet]]), "cave");
    expect(own?.hp).toEqual({ current: 3, max: 10 });
  });
});

describe("next roll", () => {
  it("accepts the bonus that its own hint shows, and rejects what the table would reject", () => {
    expect([t.options.bonusHint, "", " ", "2", "-1", "1d4"].every(isBonus)).toBe(true);
    expect(["1d4, 2", "dos", "1d"].some(isBonus)).toBe(false);
  });

  const actor = { kind: "character", id: "aria" } as const;
  const context = {
    options: { ...PLAIN_OPTIONS, mode: "advantage" as const, bonus: " 1d4 ", secret: true, activate: ["rage"] },
    tokenId: "t-aria",
    targetTokenId: "t-goblin",
  };

  it("adds the options to a test and to an attack", () => {
    const test = { kind: "initiative" } as const;
    expect(buildRoll({ type: "roll.test", actor, test }, context)).toEqual({
      type: "roll.test",
      actor,
      test,
      tokenId: "t-aria",
      secret: true,
      activate: ["rage"],
      options: { advantage: true, bonus: "1d4" },
    });
    const attack = { kind: "weapon", entryId: "bow" } as const;
    expect(buildRoll({ type: "roll.attack", actor, attack }, context)).toMatchObject({
      targetTokenId: "t-goblin",
      options: { advantage: true, bonus: "1d4" },
    });
  });

  it("keeps blind rolls to tests, and the cover to what rolls a d20", () => {
    const options = { ...PLAIN_OPTIONS, blind: true, cover: "half" as const };
    const attack = { kind: "weapon", entryId: "bow" } as const;
    const rolled = (request: Parameters<typeof buildRoll>[0]) => buildRoll(request, { options });
    expect(rolled({ type: "roll.test", actor, test: { kind: "initiative" } })).toMatchObject({ blind: true });
    expect(rolled({ type: "roll.attack", actor, attack })).toMatchObject({ options: { cover: "half" } });
    expect(rolled({ type: "roll.attack", actor, attack })).not.toHaveProperty("blind");
    expect(rolled({ type: "roll.damage", actor, attack, critical: false })).not.toHaveProperty("options.cover");
  });

  it("leaves the d20 options out of damage and healing", () => {
    const attack = { kind: "weapon", entryId: "bow" } as const;
    expect(
      buildRoll({ type: "roll.damage", actor, attack, critical: true }, context),
    ).toMatchObject({ options: { bonus: "1d4" }, critical: true, targetTokenId: "t-goblin" });
    const healing = buildRoll({ type: "roll.healing", actor, spellId: "cure-wounds" }, context);
    expect(healing).toMatchObject({ options: { bonus: "1d4" } });
    expect(healing).not.toHaveProperty("targetTokenId");
  });

  it("sends nothing extra when there is nothing to say", () => {
    const test = { kind: "initiative" } as const;
    expect(buildRoll({ type: "roll.test", actor, test }, { options: PLAIN_OPTIONS })).toEqual({
      type: "roll.test",
      actor,
      test,
    });
  });

  it("shows what a number of the sheet is made of before rolling", () => {
    const explained = explainStat({
      parts: [
        { source: { kind: "ability", id: "dex" }, value: 3 },
        { source: { kind: "proficiency" }, value: 2 },
      ],
      dice: [{ source: { kind: "custom", name: "Bendición" }, formula: "1d4" }],
      advantage: [],
      disadvantage: [{ kind: "condition", id: "poisoned" }],
      rerollOnes: false,
      automaticFailure: [],
    });
    expect(explained.text).toBe("+5 + 1d4");
    expect(explained.lines).toEqual([
      { label: "Destreza", value: "+3" },
      { label: "Competencia", value: "+2" },
      { label: "Bendición", value: "1d4" },
    ]);
    expect(explained.notes).toEqual(["Desventaja: envenenado"]);
  });
});

describe("editing", () => {
  it("sends only the fields that changed", () => {
    const before = { id: "a", name: "Aria", age: "20", scores: { str: 10 }, tools: ["x"] };
    const after = { id: "a", name: "Ari", age: undefined, scores: { str: 10 }, tools: ["x", "y"] };
    expect(changesBetween(before, after)).toEqual({
      patch: { name: "Ari", tools: ["x", "y"] },
      unset: ["age"],
    });
    expect(changesBetween(before, before)).toBeUndefined();
  });

  it("places a new token on the closest free square", () => {
    const scene = { columns: 3, rows: 3 };
    const at = (x: number, y: number, size: "medium" | "large" = "medium") => ({
      size,
      position: { x, y, elevation: 0 },
    });
    expect(freeSquare(scene, [], { x: 1, y: 1 }, "medium")).toEqual({ x: 1, y: 1 });
    expect(freeSquare(scene, [at(0, 0, "large")], { x: 1, y: 1 }, "medium")).toMatchObject({ x: 2 });
    expect(freeSquare(scene, [], { x: 9, y: 9 }, "large")).toEqual({ x: 1, y: 1 });
    const full = [0, 1, 2].flatMap((x) => [0, 1, 2].map((y) => at(x, y)));
    expect(freeSquare(scene, full, { x: 1, y: 1 }, "medium")).toEqual({ x: 1, y: 1 });
  });

  it("finds the key in a link", () => {
    expect(linkKey("http://localhost:4000/#key=abc-_1")).toBe("abc-_1");
    expect(linkKey("#key=abc")).toBe("abc");
    expect(linkKey("http://localhost:4000/")).toBeUndefined();
    expect(linkKey("#key=")).toBeUndefined();
  });
});
