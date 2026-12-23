import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import type { SeenRoll } from "../table/model";
import { Breakdown } from "../ui/Box";
import { ApplyButton } from "./ApplyDialog";
import { type ExplainedRoll, explainRoll } from "./explain";

/** Players only receive the total of what the GM rolls for creatures, so it has no lines. */
export function summarize(roll: SeenRoll): ExplainedRoll {
  if (roll.result) return explainRoll(roll.result);
  const titles = {
    test: t.rolls.free,
    attack: t.rolls.attack(""),
    damage: t.rolls.damage(""),
    healing: t.rolls.healing(""),
    formula: t.rolls.free,
    table: t.rolls.free,
  };
  return { title: titles[roll.kind ?? "formula"], total: roll.total ?? 0, lines: [], notes: [] };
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
          {roll.secret ? <em> · {t.rolls.secret}</em> : null}
        </span>
      </span>
      {explained ? <ChevronDown className="box-arrow" aria-hidden /> : null}
      <span className="roll-total">{total}</span>
    </>
  );
  return (
    <li className={`roll ${mark ? `roll-${mark}` : ""} ${roll.secret ? "roll-secret" : ""}`}>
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
    </li>
  );
}
