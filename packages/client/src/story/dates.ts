import { type Calendar, dateOf, DEFAULT_CALENDAR } from "@gvvtt/rules";
import { t } from "../i18n";
import type { Campaign } from "../table/model";
import { useTable } from "../table/session";

export function useCalendar(): Calendar {
  const { entries } = useTable();
  return (entries.get("campaign:main") as Campaign | undefined)?.calendar ?? DEFAULT_CALENDAR;
}

export const hourText = (hour: number, minute: number): string =>
  `${hour}:${String(minute).padStart(2, "0")}`;

/** A day of the campaign in words. */
export function dateText(calendar: Calendar, minutes: number): string {
  const { year, month, day, weekday } = dateOf(calendar, minutes);
  const name = calendar.weekdays[weekday];
  return t.story.date(name, day, calendar.months[month]?.name ?? "", year);
}

/** Months as somebody writes them, one in each line: "Enero 31". */
export const monthsText = ({ months }: Calendar): string =>
  months.map(({ name, days }) => `${name} ${days}`).join("\n");

/** Nothing when some line does not tell how many days it has. */
export function monthsFrom(text: string): { name: string; days: number }[] | undefined {
  const months: { name: string; days: number }[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    const [, name, count] = /^\s*(.+?)[\s:,]+(\d{1,3})\s*$/.exec(line) ?? [];
    const days = Number(count);
    if (!name || !days || days > 400) return undefined;
    months.push({ name: name.slice(0, 120), days });
  }
  return months.length && months.length <= 40 ? months : undefined;
}
