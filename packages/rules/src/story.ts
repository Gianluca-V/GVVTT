import { isFormula, type Rng, rollFormula } from "./dice";

/** A part of a text. The number of a secret counts both the hidden and the revealed ones. */
export type TextSection =
  | { kind: "text"; text: string }
  | { kind: "secret" | "revealed"; text: string; secret: number };

const OPENING = /^\s*:::\s*(secreto|secret|revelado|revealed)\b/i;
const CLOSING = /^\s*:::\s*$/;
const isHidden = (word: string) => /^secret/i.test(word);

/**
 * Splits a text by its secrets, which go between `:::secreto` and `:::`. One that nobody closes
 * goes on until the end, so that forgetting it never shows anything.
 */
export function sectionsOf(content: string): TextSection[] {
  const sections: TextSection[] = [];
  let lines: string[] = [];
  let open: { kind: "secret" | "revealed"; secret: number } | undefined;
  let count = 0;
  const finish = () => {
    if (open) sections.push({ ...open, text: lines.join("\n") });
    else if (lines.length) sections.push({ kind: "text", text: lines.join("\n") });
    lines = [];
    open = undefined;
  };
  for (const line of content.split(/\r?\n/)) {
    const word = open ? undefined : OPENING.exec(line)?.[1];
    if (word) {
      finish();
      open = { kind: isHidden(word) ? "secret" : "revealed", secret: count++ };
    } else if (open && CLOSING.test(line)) finish();
    else lines.push(line);
  }
  finish();
  return sections;
}

export const hasSecrets = (content: string): boolean =>
  sectionsOf(content).some(({ kind }) => kind === "secret");

/** A text without what is still a secret. */
export function publicText(content: string): string {
  if (!content.includes(":::")) return content;
  return sectionsOf(content)
    .filter(({ kind }) => kind !== "secret")
    .map(({ text }) => text)
    .join("\n");
}

/** Reveals a secret, or hides it again. */
export function toggleSecret(content: string, secret: number): string {
  let count = 0;
  let isOpen = false;
  return content
    .split(/\r?\n/)
    .map((line) => {
      const word = isOpen ? undefined : OPENING.exec(line)?.[1];
      if (!word) {
        if (isOpen && CLOSING.test(line)) isOpen = false;
        return line;
      }
      isOpen = true;
      if (count++ !== secret) return line;
      return line.replace(word, isHidden(word) ? "revelado" : "secreto");
    })
    .join("\n");
}

/** Rolls what a text has between double brackets, such as `[[2d4]]`. */
export const rollInText = (text: string, rng: Rng): string =>
  text.replace(/\[\[([^[\]]+)\]\]/g, (whole, formula: string) =>
    isFormula(formula.trim()) ? String(rollFormula(formula.trim(), rng).total) : whole,
  );

export const COIN_WORTH = { cp: 1, sp: 10, ep: 50, gp: 100, pp: 1000 } as const;
export type Coin = keyof typeof COIN_WORTH;
export type Coins = Record<Coin, number>;
export const COINS = Object.keys(COIN_WORTH) as Coin[];
export const NO_COINS: Coins = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };

/** In copper pieces. */
export const worthOf = (coins: Coins): number =>
  COINS.reduce((sum, coin) => sum + coins[coin] * COIN_WORTH[coin], 0);

/** An amount of copper in the coins that everybody uses. */
export function coinsOf(copper: number): Coins {
  const gp = Math.floor(copper / COIN_WORTH.gp);
  const sp = Math.floor((copper % COIN_WORTH.gp) / COIN_WORTH.sp);
  return { ...NO_COINS, gp, sp, cp: copper % COIN_WORTH.sp };
}

export const addCoins = (a: Coins, b: Coins): Coins => mapCoins((coin) => a[coin] + b[coin]);

const mapCoins = (count: (coin: Coin) => number): Coins =>
  Object.fromEntries(COINS.map((coin) => [coin, count(coin)])) as Coins;

/** What is left in a purse after paying some copper, or nothing when it does not reach. */
export function pay(purse: Coins, copper: number): Coins | undefined {
  if (worthOf(purse) < copper) return undefined;
  let missing = copper;
  const left = { ...purse };
  // The small coins go first, so that nobody ends up with a sack of copper.
  for (const coin of COINS) {
    const used = Math.min(left[coin], Math.floor(missing / COIN_WORTH[coin]));
    left[coin] -= used;
    missing -= used * COIN_WORTH[coin];
  }
  if (missing === 0) return left;
  const bigger = COINS.find((coin) => left[coin] > 0 && COIN_WORTH[coin] > missing);
  if (!bigger) return undefined;
  left[bigger] -= 1;
  return addCoins(left, coinsOf(COIN_WORTH[bigger] - missing));
}

/** The same for each one, and what cannot be shared without change. */
export function shareCoins(coins: Coins, people: number): { each: Coins; left: Coins } {
  return {
    each: mapCoins((coin) => Math.floor(coins[coin] / people)),
    left: mapCoins((coin) => coins[coin] % people),
  };
}

/** Experience points with which each level begins. */
export const LEVEL_EXPERIENCE = [
  0, 300, 900, 2700, 6500, 14_000, 23_000, 34_000, 48_000, 64_000, 85_000, 100_000, 120_000,
  140_000, 165_000, 195_000, 225_000, 265_000, 305_000, 355_000,
] as const;

export const levelForExperience = (experience: number): number =>
  LEVEL_EXPERIENCE.filter((needed) => experience >= needed).length;

const CHALLENGE_XP: Readonly<Record<number, number>> = {
  0: 10, 0.125: 25, 0.25: 50, 0.5: 100, 1: 200, 2: 450, 3: 700, 4: 1100, 5: 1800, 6: 2300,
  7: 2900, 8: 3900, 9: 5000, 10: 5900, 11: 7200, 12: 8400, 13: 10_000, 14: 11_500, 15: 13_000,
  16: 15_000, 17: 18_000, 18: 20_000, 19: 22_000, 20: 25_000, 21: 33_000, 22: 41_000,
  23: 50_000, 24: 62_000, 25: 75_000, 26: 90_000, 27: 105_000, 28: 120_000, 29: 135_000,
  30: 155_000,
};

export const xpForChallenge = (rating: number): number => CHALLENGE_XP[rating] ?? 0;

/** Experience that each character of a level can face: low, moderate and high difficulty. */
const BUDGETS: readonly (readonly [low: number, moderate: number, high: number])[] = [
  [50, 75, 100], [100, 150, 200], [150, 225, 400], [250, 375, 500], [500, 750, 1100],
  [600, 1000, 1400], [750, 1300, 1700], [1000, 1700, 2100], [1300, 2000, 2600],
  [1600, 2300, 3100], [1900, 2900, 4100], [2200, 3700, 4700], [2600, 4200, 5400],
  [2900, 4900, 6200], [3300, 5400, 7800], [3800, 6100, 9800], [4500, 7200, 11_700],
  [5000, 8700, 14_200], [5500, 10_700, 17_200], [6400, 13_200, 22_000],
];

export type Difficulty = "none" | "trivial" | "low" | "moderate" | "high" | "deadly";

/** How hard some creatures are for characters of these levels. */
export function encounterDifficulty(
  levels: readonly number[],
  xp: number,
): { level: Difficulty; budgets: [low: number, moderate: number, high: number] } {
  const budgets: [number, number, number] = [0, 0, 0];
  for (const level of levels) {
    const own = BUDGETS[Math.min(20, Math.max(1, level)) - 1] ?? [0, 0, 0];
    for (const place of [0, 1, 2] as const) budgets[place] += own[place];
  }
  const [low, moderate, high] = budgets;
  const level =
    xp <= 0 || levels.length === 0
      ? "none"
      : xp < low
        ? "trivial"
        : xp < moderate
          ? "low"
          : xp < high
            ? "moderate"
            : xp === high
              ? "high"
              : "deadly";
  return { level, budgets };
}

export interface Calendar {
  months: readonly { name: string; days: number }[];
  weekdays: readonly string[];
}

export const MINUTES_PER_DAY = 24 * 60;
/** A round lasts six seconds. */
export const ROUNDS_PER_MINUTE = 10;

const month = (name: string, days: number) => ({ name, days });
export const DEFAULT_CALENDAR: Calendar = {
  months: [
    month("Enero", 31), month("Febrero", 28), month("Marzo", 31), month("Abril", 30),
    month("Mayo", 31), month("Junio", 30), month("Julio", 31), month("Agosto", 31),
    month("Septiembre", 30), month("Octubre", 31), month("Noviembre", 30), month("Diciembre", 31),
  ],
  weekdays: ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"],
};

export interface CalendarDate {
  /** The first one is 1. */
  year: number;
  /** The place of the month, from 0. */
  month: number;
  day: number;
  weekday: number;
  hour: number;
  minute: number;
}

const daysIn = ({ months }: Calendar) => months.reduce((sum, { days }) => sum + days, 0);

/** The date some minutes after the first moment of the year 1. */
export function dateOf(calendar: Calendar, minutes: number): CalendarDate {
  const total = Math.max(0, Math.floor(minutes));
  const days = Math.floor(total / MINUTES_PER_DAY);
  const yearDays = daysIn(calendar);
  let day = days % yearDays;
  let place = 0;
  for (const { days: length } of calendar.months) {
    if (day < length) break;
    day -= length;
    place += 1;
  }
  return {
    year: Math.floor(days / yearDays) + 1,
    month: place,
    day: day + 1,
    weekday: calendar.weekdays.length ? days % calendar.weekdays.length : 0,
    hour: Math.floor((total % MINUTES_PER_DAY) / 60),
    minute: total % 60,
  };
}

/** The minutes from the first moment of the year 1 until a date. */
export function minutesAt(calendar: Calendar, date: Omit<CalendarDate, "weekday">): number {
  const before = calendar.months.slice(0, date.month).reduce((sum, { days }) => sum + days, 0);
  const days = (date.year - 1) * daysIn(calendar) + before + date.day - 1;
  return days * MINUTES_PER_DAY + date.hour * 60 + date.minute;
}
