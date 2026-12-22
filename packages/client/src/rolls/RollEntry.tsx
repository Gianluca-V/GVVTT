import { useState } from "react";
import { t } from "../i18n";
import type { SeenRoll } from "../table/model";
import { Breakdown } from "../ui/Box";
import { type ExplainedRoll, explainRoll } from "./explain";

/** Players only receive the total of what the GM rolls for creatures. */
export function summarize(roll: SeenRoll): Pick<ExplainedRoll, "title" | "total" | "mark" | "warning"> {
  if (roll.result) return explainRoll(roll.result);
  const titles = {
    test: t.rolls.free,
    attack: t.rolls.attack(""),
    damage: t.rolls.damage(""),
    healing: t.rolls.healing(""),
    formula: t.rolls.free,
  };
  return { title: titles[roll.kind ?? "formula"], total: roll.total ?? 0 };
}

export function RollEntry({ roll }: { roll: SeenRoll }) {
  const [open, setOpen] = useState(false);
  const explained = roll.result ? explainRoll(roll.result) : undefined;
  const { title, total, mark, warning } = summarize(roll);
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
      {open && explained ? <Breakdown lines={explained.lines} notes={explained.notes} /> : null}
    </li>
  );
}
