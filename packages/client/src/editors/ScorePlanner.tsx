import {
  ABILITIES,
  type Ability,
  dealt,
  exchanged,
  POINT_BUDGET,
  POINT_COSTS,
  pointsSpent,
  raised,
  SCORE_ROLL,
  type Scores,
  STANDARD_ARRAY,
} from "@gvvtt/rules";
import { Dices } from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import { useTable } from "../table/session";
import { Button, choicesOf, SelectField } from "../ui/controls";

type Way = "array" | "points" | "rolled";
type Raise = { way?: "two" | "three" | undefined; most?: Ability | undefined; least?: Ability | undefined };

const numbers = (scores: readonly number[]) =>
  [...new Set(scores)].sort((a, b) => b - a).map((score) => [String(score), String(score)] as const);
const FOR_POINTS = Object.entries(POINT_COSTS)
  .reverse()
  .map(([score, cost]) => [score, t.character.scoreCost(score, cost)] as const);

/** Works out the scores of somebody new, as the manual does, and leaves them in the form. */
export function ScorePlanner({
  raisable,
  onUse,
}: {
  /** The abilities that the background can raise. */
  raisable: readonly Ability[];
  onUse(scores: Scores): void;
}) {
  const { run } = useTable();
  const [way, setWay] = useState<Way>("array");
  const [rolled, setRolled] = useState<number[]>([]);
  const [isRolling, setRolling] = useState(false);
  const [scores, setScores] = useState<Scores>(() => dealt(STANDARD_ARRAY));
  const [raise, setRaise] = useState<Raise>({});

  const begin = (next: Way) => {
    setWay(next);
    setScores(next === "points" ? dealt([8, 8, 8, 8, 8, 8]) : dealt(next === "array" ? STANDARD_ARRAY : rolled));
  };
  const roll = async () => {
    setRolling(true);
    const totals: number[] = [];
    // One at a time, so that everybody sees them in the log in the same order.
    while (totals.length < ABILITIES.length) {
      const result = await run<{ roll?: { total: number } }>({
        type: "roll.formula",
        formula: SCORE_ROLL,
        label: t.character.scoreRoll(totals.length + 1),
      });
      if (!result?.roll) break;
      totals.push(result.roll.total);
    }
    setRolling(false);
    if (totals.length < ABILITIES.length) return;
    totals.sort((a, b) => b - a);
    setRolled(totals);
    setScores(dealt(totals));
  };

  const spent = way === "points" ? (pointsSpent(scores) ?? 0) : 0;
  const isWaiting = way === "rolled" && !rolled.length;
  const abilities = (raisable.length ? raisable : ABILITIES).map((one) => [one, t.abilities[one]] as const);
  const raises: Partial<Scores> =
    raise.way === "three"
      ? Object.fromEntries(raisable.map((one) => [one, 1]))
      : raise.way === "two"
        ? { ...(raise.least ? { [raise.least]: 1 } : {}), ...(raise.most ? { [raise.most]: 2 } : {}) }
        : {};
  const isRaised =
    raise.way !== "two" || (raise.most !== undefined && raise.least !== undefined && raise.most !== raise.least);
  const final = raised(scores, raises);

  return (
    <details className="planner">
      <summary>{t.character.plan}</summary>
      <SelectField
        label={t.character.planWay}
        value={way}
        choices={choicesOf(t.character.planWays)}
        onChange={(next) => next && begin(next)}
        required
      />
      {way === "rolled" ? (
        <Button onClick={roll} disabled={isRolling}>
          <Dices aria-hidden />
          {t.character.rollScores}
        </Button>
      ) : null}
      {way === "points" ? (
        <p className={spent > POINT_BUDGET ? "form-failure" : "facts"} role="status">
          {t.character.pointsLeft(POINT_BUDGET - spent)}
        </p>
      ) : null}
      {isWaiting ? null : (
        <>
          <div className="fields fields-scores">
            {ABILITIES.map((ability) => (
              <SelectField
                key={ability}
                label={t.abilities[ability]}
                value={String(scores[ability])}
                choices={way === "points" ? FOR_POINTS : numbers(way === "array" ? STANDARD_ARRAY : rolled)}
                onChange={(score) =>
                  setScores(
                    way === "points"
                      ? { ...scores, [ability]: Number(score) }
                      : exchanged(scores, ability, Number(score)),
                  )
                }
                required
              />
            ))}
          </div>
          <div className="fields">
            <SelectField
              label={t.character.raise}
              value={raise.way}
              empty={t.character.noRaise}
              choices={choicesOf(t.character.raises).filter(([one]) => one === "two" || raisable.length === 3)}
              onChange={(next) => setRaise({ ...raise, way: next })}
            />
            {raise.way === "two"
              ? (["most", "least"] as const).map((which) => (
                  <SelectField
                    key={which}
                    label={t.character.raiseBy[which]}
                    value={raise[which]}
                    empty="—"
                    choices={abilities}
                    onChange={(ability) => setRaise({ ...raise, [which]: ability })}
                  />
                ))
              : null}
          </div>
          <p className="facts">
            {ABILITIES.map((ability) => `${t.abilityCodes[ability]} ${final[ability]}`).join(" · ")}
          </p>
          <Button
            kind="primary"
            disabled={isRolling || !isRaised || spent > POINT_BUDGET}
            onClick={() => onUse(final)}
          >
            {t.character.useScores}
          </Button>
        </>
      )}
    </details>
  );
}
