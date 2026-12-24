import { Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { t } from "../i18n";
import type { Journal } from "../table/model";
import { useTable } from "../table/session";
import { Button, choicesOf, IconButton, SelectField } from "../ui/controls";
import { newId } from "../ui/ids";

type Quest = NonNullable<Journal["quest"]>;
type Goal = Quest["goals"][number];

/** How a quest is going, in a few words. */
export const questText = ({ status, goals }: Quest): string =>
  status === "open" && goals.length
    ? t.story.goalsDone(goals.filter(({ done }) => done).length, goals.length)
    : t.story.questStatus[status];

/** The goals of a quest. The GM ticks them without opening the form. */
export function QuestGoals({ id, quest }: { id: string; quest: Quest }) {
  const { isGm, run } = useTable();
  if (!quest.goals.length) return null;
  const tick = (goal: Goal, done: boolean) => {
    const goals = quest.goals.map((one) => (one.id === goal.id ? { ...one, done } : one));
    return run({ type: "entity.update", kind: "journal", id, patch: { quest: { ...quest, goals } } });
  };
  return (
    <ul className="goals">
      {quest.goals.map((goal) => (
        <li key={goal.id}>
          <label className="check">
            <input
              type="checkbox"
              checked={goal.done ?? false}
              disabled={!isGm}
              onChange={({ target }) => tick(goal, target.checked)}
            />
            <span>{goal.text}</span>
          </label>
          {goal.hidden ? <small>{t.journal.onlyGm}</small> : null}
        </li>
      ))}
    </ul>
  );
}

/** Makes an entry a quest, and writes its goals. */
export function QuestFields({
  value,
  onChange,
}: {
  value: Quest | undefined;
  onChange(value: Quest | undefined): void;
}) {
  const goals = value?.goals ?? [];
  const write = (next: Goal[]) => value && onChange({ ...value, goals: next });
  const change = (goal: Goal, next: Partial<Goal>) =>
    write(goals.map((one) => (one === goal ? { ...one, ...next } : one)));
  return (
    <>
      <SelectField
        label={t.story.quest}
        value={value?.status}
        empty={t.story.notAQuest}
        choices={choicesOf(t.story.questStatus)}
        onChange={(status) => onChange(status && { status, goals })}
      />
      {value ? (
        <div className="field">
          <span className="field-label">{t.story.goals}</span>
          <ul className="tracks tracks-goals">
            {goals.map((goal, index) => (
              <li key={goal.id}>
                <input
                  aria-label={`${t.story.goal} ${index + 1}`}
                  value={goal.text}
                  maxLength={500}
                  required
                  onChange={({ target }) => change(goal, { text: target.value })}
                />
                <IconButton
                  kind="gm"
                  label={`${goal.hidden ? t.story.showGoal : t.story.hideGoal}: ${goal.text}`}
                  aria-pressed={goal.hidden ?? false}
                  onClick={() => change(goal, { hidden: !goal.hidden })}
                >
                  {goal.hidden ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                </IconButton>
                <IconButton
                  label={`${t.remove}: ${goal.text}`}
                  onClick={() => write(goals.filter((one) => one !== goal))}
                >
                  <Trash2 aria-hidden />
                </IconButton>
              </li>
            ))}
          </ul>
          <div className="button-row">
            <Button
              disabled={goals.length >= 50}
              onClick={() => write([...goals, { id: newId("goal"), text: "" }])}
            >
              <Plus aria-hidden />
              {t.story.addGoal}
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}
