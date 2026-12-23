import { describe, expect, it } from "vitest";
import {
  coinsOf,
  dateOf,
  DEFAULT_CALENDAR,
  encounterDifficulty,
  levelForExperience,
  minutesAt,
  MINUTES_PER_DAY,
  pay,
  publicText,
  rollInText,
  sectionsOf,
  shareCoins,
  toggleSecret,
  worthOf,
  xpForChallenge,
} from "../src/index";

const NONE = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };

describe("secrets inside a text", () => {
  const TEXT = [
    "La posada está llena.",
    ":::secreto",
    "El posadero es un espía.",
    ":::",
    "Hay sopa.",
    ":::revelado",
    "La sopa tiene veneno.",
    ":::",
    "Fin.",
  ].join("\n");

  it("never reach whoever may not know them", () => {
    const seen = publicText(TEXT);
    expect(seen).not.toContain("espía");
    expect(seen).not.toContain("secreto");
    expect(seen).toContain("Hay sopa.");
    expect(seen).toContain("La sopa tiene veneno.");
  });

  it("stay hidden when somebody forgets to close them or writes them in another way", () => {
    expect(publicText("Uno\n:::secreto\nDos")).toBe("Uno");
    expect(publicText("Uno\r\n  ::: SECRETO \r\nDos\r\n:::\r\nTres")).toBe("Uno\nTres");
    expect(publicText("Uno\n:::secret la llave\nDos\n::::\nTres")).toBe("Uno");
    // Something inside that looks like another block does not open it early.
    expect(publicText("Uno\n:::secreto\nDos\n:::revelado\nTres\n:::\nCuatro")).not.toContain("Tres");
  });

  it("can be revealed one by one, and hidden again", () => {
    const two = "a\n:::secreto\nb\n:::\nc\n:::secreto\nd\n:::";
    const once = toggleSecret(two, 1);
    expect(publicText(once)).not.toContain("b");
    expect(publicText(once)).toContain("d");
    expect(toggleSecret(once, 1)).toBe(two);
    expect(sectionsOf(once).map(({ kind }) => kind)).toEqual(["text", "secret", "text", "revealed"]);
  });

  it("does not touch a text without them", () => {
    expect(publicText("Hola\n\n::: no\nChau")).toBe("Hola\n\n::: no\nChau");
  });
});

describe("coins", () => {
  it("are worth what the manual says", () => {
    expect(worthOf({ cp: 5, sp: 2, ep: 1, gp: 3, pp: 1 })).toBe(5 + 20 + 50 + 300 + 1000);
    expect(coinsOf(1234)).toEqual({ ...NONE, cp: 4, sp: 3, gp: 12 });
  });

  it("pay with change when it is not exact", () => {
    expect(pay({ ...NONE, gp: 5, sp: 3 }, 120)).toEqual({ ...NONE, gp: 4, sp: 1 });
    expect(pay({ ...NONE, pp: 1 }, 1)).toEqual({ ...NONE, gp: 9, sp: 9, cp: 9 });
    expect(pay({ ...NONE, gp: 1 }, 101)).toBeUndefined();
    for (const cost of [1, 7, 49, 50, 99, 345, 1665]) {
      const purse = { cp: 5, sp: 6, ep: 2, gp: 5, pp: 1 };
      const left = pay(purse, cost);
      expect(left && worthOf(left)).toBe(worthOf(purse) - cost);
      expect(Object.values(left ?? {}).every((count) => count >= 0)).toBe(true);
    }
  });

  it("are shared in equal parts, and what cannot be shared stays", () => {
    const { each, left } = shareCoins({ ...NONE, gp: 10, cp: 2 }, 3);
    expect(each).toEqual({ ...NONE, gp: 3 });
    expect(left).toEqual({ ...NONE, gp: 1, cp: 2 });
  });
});

describe("experience", () => {
  it("tells the level that somebody reached", () => {
    expect([0, 299, 300, 6500, 355_000, 999_999].map(levelForExperience)).toEqual([1, 1, 2, 5, 20, 20]);
  });

  it("measures an encounter against the characters", () => {
    expect([0, 0.125, 0.25, 1, 5, 30].map(xpForChallenge)).toEqual([10, 25, 50, 200, 1800, 155_000]);
    // Four characters of level 1: 200, 300 and 400.
    const party = [1, 1, 1, 1];
    expect(encounterDifficulty(party, 0)).toMatchObject({ level: "none" });
    expect(encounterDifficulty(party, 150)).toMatchObject({ level: "trivial" });
    expect(encounterDifficulty(party, 200)).toMatchObject({ level: "low", budgets: [200, 300, 400] });
    expect(encounterDifficulty(party, 300)).toMatchObject({ level: "moderate" });
    expect(encounterDifficulty(party, 400)).toMatchObject({ level: "high" });
    expect(encounterDifficulty(party, 401)).toMatchObject({ level: "deadly" });
    expect(encounterDifficulty([], 100)).toMatchObject({ level: "none" });
  });
});

describe("dates", () => {
  it("go from minutes to a day of the calendar and back", () => {
    expect(dateOf(DEFAULT_CALENDAR, 0)).toMatchObject({ year: 1, month: 0, day: 1, weekday: 0, hour: 0 });
    const minutes = minutesAt(DEFAULT_CALENDAR, { year: 3, month: 1, day: 28, hour: 21, minute: 5 });
    expect(dateOf(DEFAULT_CALENDAR, minutes)).toMatchObject({ year: 3, month: 1, day: 28, hour: 21, minute: 5 });
    expect(dateOf(DEFAULT_CALENDAR, minutes + 3 * 60)).toMatchObject({ month: 2, day: 1, hour: 0 });
    expect(dateOf(DEFAULT_CALENDAR, 365 * MINUTES_PER_DAY)).toMatchObject({ year: 2, month: 0, day: 1 });
  });

  it("work with the calendar of another world", () => {
    const moons = { months: [{ name: "Alta", days: 10 }, { name: "Baja", days: 5 }], weekdays: ["Uno", "Dos"] };
    expect(dateOf(moons, 12 * MINUTES_PER_DAY)).toMatchObject({ year: 1, month: 1, day: 3, weekday: 0 });
  });
});

it("rolls the dice that are written inside a text", () => {
  const rolled = rollInText("Aparecen [[2d4]] lobos y [[1d1]] oso, [[no]].", () => 3);
  expect(rolled).toBe("Aparecen 6 lobos y 1 oso, [[no]].".replace("1 oso", `${3} oso`));
});
