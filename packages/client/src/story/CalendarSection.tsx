import { dateOf, minutesAt, MINUTES_PER_DAY } from "@gvvtt/rules";
import { ChevronLeft, ChevronRight, Pencil } from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import { Section } from "../sheet/parts";
import { type Campaign, type Journal, listOf } from "../table/model";
import { useTable } from "../table/session";
import { Button, IconButton } from "../ui/controls";
import { FormDialog } from "../ui/FormDialog";
import { dateText, hourText, useCalendar } from "./dates";
import { DayFields } from "./JournalEditor";
import { useVisit } from "./Prose";

const STEPS = [
  ["minutes", 10],
  ["hour", 60],
  ["rest", 8 * 60],
  ["day", MINUTES_PER_DAY],
] as const;

/** The day that it is in the campaign, and what the journal keeps for each one. */
export function CalendarSection() {
  const { entries, isGm, run } = useTable();
  const calendar = useCalendar();
  const time = (entries.get("campaign:main") as Campaign | undefined)?.time;
  const [setting, setSetting] = useState(false);
  if (time === undefined) {
    if (!isGm) return null;
    return (
      <Section title={t.story.calendar}>
        <p className="empty">{t.story.noCalendar}</p>
        <Button onClick={() => setSetting(true)}>{t.story.startCalendar}</Button>
        {setting ? <DateDialog time={0} onClose={() => setSetting(false)} /> : null}
      </Section>
    );
  }
  const { hour, minute } = dateOf(calendar, time);
  return (
    <Section title={t.story.calendar} extra={hourText(hour, minute)}>
      <div className="section-head">
        <p>
          <strong>{dateText(calendar, time)}</strong>
        </p>
        {isGm ? (
          <IconButton label={t.story.setDate} onClick={() => setSetting(true)}>
            <Pencil aria-hidden />
          </IconButton>
        ) : null}
      </div>
      {isGm ? (
        <div className="button-row">
          {STEPS.map(([step, minutes]) => (
            <Button key={step} onClick={() => run({ type: "time.advance", minutes })}>
              {t.story.steps[step]}
            </Button>
          ))}
        </div>
      ) : null}
      <MonthView time={time} />
      {setting ? <DateDialog time={time} onClose={() => setSetting(false)} /> : null}
    </Section>
  );
}

function DateDialog({ time, onClose }: { time: number; onClose(): void }) {
  const { run } = useTable();
  const calendar = useCalendar();
  const [chosen, setChosen] = useState(time);
  return (
    <FormDialog
      title={t.story.setDate}
      action={t.save}
      onSubmit={() =>
        run({ type: "entity.update", kind: "campaign", id: "main", patch: { time: chosen } })
      }
      onClose={onClose}
    >
      <DayFields calendar={calendar} value={chosen} onChange={setChosen} withHour />
      <p className="field-hint">{t.story.setDateHint}</p>
    </FormDialog>
  );
}

function MonthView({ time }: { time: number }) {
  const { entries } = useTable();
  const calendar = useCalendar();
  const visit = useVisit();
  const today = dateOf(calendar, time);
  const [shown, setShown] = useState<{ year: number; month: number }>();
  const { year, month } = shown ?? today;
  const days = calendar.months[month]?.days ?? 0;
  const at = (day: number) => minutesAt(calendar, { year, month, day, hour: 0, minute: 0 });
  const first = calendar.weekdays.length ? dateOf(calendar, at(1)).weekday : 0;
  const dated = listOf<Journal>(entries, "journal").flatMap((entry) => {
    if (entry.time === undefined) return [];
    const date = dateOf(calendar, entry.time);
    return date.year === year && date.month === month ? [{ entry, day: date.day }] : [];
  });
  const move = (by: number) => {
    const length = calendar.months.length;
    const place = (year - 1) * length + month + by;
    if (place >= 0) setShown({ year: Math.floor(place / length) + 1, month: place % length });
  };
  const columns = calendar.weekdays.length || 10;
  return (
    <div className="calendar">
      <div className="calendar-head">
        <IconButton label={t.story.previousMonth} onClick={() => move(-1)}>
          <ChevronLeft aria-hidden />
        </IconButton>
        <strong>
          {calendar.months[month]?.name} {year}
        </strong>
        <IconButton label={t.story.nextMonth} onClick={() => move(1)}>
          <ChevronRight aria-hidden />
        </IconButton>
      </div>
      <ol className="calendar-days" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {calendar.weekdays.map((name) => (
          <li key={name} className="calendar-name" title={name} aria-hidden>
            {name.slice(0, 2)}
          </li>
        ))}
        {Array.from({ length: days }, (_, index) => {
          const day = index + 1;
          const some = dated.filter((one) => one.day === day).map(({ entry }) => entry);
          const isToday = today.year === year && today.month === month && today.day === day;
          const [only] = some;
          const className = `calendar-day ${isToday ? "calendar-today" : ""}`;
          return (
            <li key={day} style={index === 0 ? { gridColumnStart: first + 1 } : undefined}>
              {only ? (
                <button
                  type="button"
                  className={`${className} calendar-full`}
                  title={some.map(({ title }) => title).join(", ")}
                  aria-label={`${day}: ${some.map(({ title }) => title).join(", ")}`}
                  onClick={() => visit({ kind: "journal", id: only.id })}
                >
                  {day}
                </button>
              ) : (
                <span className={className} {...(isToday ? { "aria-current": "date" as const } : {})}>
                  {day}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {dated.length ? (
        <ul className="calendar-events">
          {dated
            .sort((a, b) => a.day - b.day)
            .map(({ entry, day }) => (
              <li key={entry.id}>
                {day} ·{" "}
                <button
                  type="button"
                  className="text-link"
                  onClick={() => visit({ kind: "journal", id: entry.id })}
                >
                  {entry.title}
                </button>
              </li>
            ))}
        </ul>
      ) : null}
    </div>
  );
}
