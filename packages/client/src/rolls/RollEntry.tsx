import { ChevronDown, Sparkle } from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import { listOf, type SeenCharacter, type SeenRoll } from "../table/model";
import { useTable } from "../table/session";
import { Breakdown } from "../ui/Box";
import { Button } from "../ui/controls";
import { ApplyButton } from "./ApplyDialog";
import { type ExplainedRoll, explainRoll, testName } from "./explain";

/** Players only receive the total of what the GM rolls for creatures, so it has no lines. */
export function summarize(roll: SeenRoll): ExplainedRoll {
  if (roll.result) return explainRoll(roll.result);
  const titles = {
    test: t.sheet.check,
    attack: t.rolls.attack(""),
    damage: t.rolls.damage(""),
    healing: t.rolls.healing(""),
    formula: t.rolls.free,
    table: t.rolls.free,
  };
  const title = roll.test ? testName(roll.test) : titles[roll.kind ?? "formula"];
  return { title, total: roll.total ?? 0, lines: [], notes: [] };
}

/** Whoever rolled blind sees that they did, and nothing else. */
export const totalText = (roll: SeenRoll, total: number): string =>
  roll.blind && !roll.result ? "?" : String(total);
export const markOf = ({ blind, secret }: SeenRoll): string | undefined =>
  blind ? t.rolls.blind : secret ? t.rolls.secret : undefined;
/** Where its dice come from, when it is not from the table. */
const originOf = ({ byHand, again }: SeenRoll): string =>
  [again === undefined ? "" : t.rolls.again, byHand ? t.realDice.mark : ""].filter(Boolean).join(" · ");

/** Spends the heroic inspiration of whoever made the roll. Nothing when it cannot be done. */
export function AgainButton({ roll }: { roll: SeenRoll }) {
  const { entries, controls, run, isWatching } = useTable();
  const { actor, result, id } = roll;
  const isD20 = result?.kind === "test" || result?.kind === "attack";
  if (!isD20 || actor?.kind !== "character" || isWatching || !controls(actor)) return null;
  const character = entries.get(`character:${actor.id}`) as SeenCharacter | undefined;
  const isDone = listOf<SeenRoll>(entries, "roll").some(({ again }) => again === id);
  if (!character?.heroicInspiration || isDone) return null;
  return (
    <Button onClick={() => run({ type: "roll.again", rollId: id })}>
      <Sparkle aria-hidden />
      {t.rolls.rollAgain}
    </Button>
  );
}

export function RollEntry({ roll }: { roll: SeenRoll }) {
  const [open, setOpen] = useState(false);
  const { title, total, mark, warning, lines, notes, text } = summarize(roll);
  const explained = lines.length > 0;
  const content = (
    <>
      <span className="roll-text">
        <span>
          <strong>{roll.actorName}</strong>
          {roll.targetName ? ` ${t.rolls.against(roll.targetName)}` : null}
        </span>
        <span>
          {title}
          {mark ? <b> · {t.rolls[mark]}</b> : null}
          {warning ? <b> · {warning}</b> : null}
          {markOf(roll) ? <em> · {markOf(roll)}</em> : null}
          {originOf(roll) ? <small> · {originOf(roll)}</small> : null}
        </span>
      </span>
      {explained ? <ChevronDown className="box-arrow" aria-hidden /> : null}
      <span className="roll-total">{totalText(roll, total)}</span>
    </>
  );
  return (
    <li className={`roll ${mark ? `roll-${mark}` : ""} ${markOf(roll) ? "roll-secret" : ""}`}>
      {explained ? (
        <button
          type="button"
          className="roll-main"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {content}
        </button>
      ) : (
        <div className="roll-main">{content}</div>
      )}
      {text ? <p className="roll-means prose">{text}</p> : null}
      {open && explained ? <Breakdown lines={lines} notes={notes} /> : null}
      {open ? <ApplyButton roll={roll} /> : null}
      {open ? <AgainButton roll={roll} /> : null}
    </li>
  );
}
