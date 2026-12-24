import { type Calendar, DEFAULT_CALENDAR } from "@gvvtt/rules";
import { useState } from "react";
import { t } from "../i18n";
import { AreaField, TextField } from "../ui/controls";
import { monthsFrom, monthsText } from "./dates";

interface Saved {
  months: { name: string; days: number }[];
  weekdays: string[];
}

/** The months and the days of another world. */
export function CalendarFields({
  value = DEFAULT_CALENDAR,
  onChange,
}: {
  value?: Calendar | undefined;
  onChange(calendar: Saved): void;
}) {
  const [months, setMonths] = useState(monthsText(value));
  const [days, setDays] = useState(value.weekdays.join(", "));
  const isValid = monthsFrom(months) !== undefined;
  const save = (nextMonths: string, nextDays: string) => {
    const parsed = monthsFrom(nextMonths);
    const weekdays = nextDays.split(",").map((name) => name.trim().slice(0, 120)).filter(Boolean);
    if (parsed) onChange({ months: parsed, weekdays: weekdays.slice(0, 20) });
  };
  return (
    <details className="help">
      <summary>{t.story.ownCalendar}</summary>
      <AreaField
        label={t.story.months}
        hint={t.story.monthsHint}
        rows={12}
        value={months}
        {...(isValid ? {} : { error: t.story.monthsWrong })}
        onChange={(next = "") => {
          setMonths(next);
          save(next, days);
        }}
      />
      <TextField
        label={t.story.weekdays}
        hint={t.story.weekdaysHint}
        value={days}
        onChange={(next = "") => {
          setDays(next);
          save(months, next);
        }}
      />
    </details>
  );
}
