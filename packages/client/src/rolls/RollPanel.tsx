import { isFormula } from "@gvvtt/rules";
import { Zap } from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import { listOf, newestFirst, type SeenRoll } from "../table/model";
import { useTable } from "../table/session";
import { Button, TextField } from "../ui/controls";
import { MacroEditor } from "../table/QuickBar";
import { DiceLooks } from "./DiceLooks";
import { RollEntry } from "./RollEntry";

const DICE = [4, 6, 8, 10, 12, 20, 100];

export function RollPanel() {
  const { entries, run, rollOptions } = useTable();
  const [formula, setFormula] = useState("");
  const [arranging, setArranging] = useState(false);
  const rolls = listOf<SeenRoll>(entries, "roll").sort(newestFirst);
  const rollFree = (text: string) =>
    run({
      type: "roll.formula",
      formula: text,
      ...(rollOptions.secret ? { secret: true } : {}),
    });

  return (
    <>
      <section className="section">
        <div className="dice" role="group" aria-label={t.rolls.free}>
          {DICE.map((sides) => (
            <button key={sides} type="button" onClick={() => rollFree(`1d${sides}`)}>
              d{sides}
            </button>
          ))}
        </div>
        <form
          className="inline-form"
          onSubmit={(event) => {
            event.preventDefault();
            void rollFree(formula.trim());
          }}
        >
          <TextField
            label={t.rolls.formula}
            value={formula}
            onChange={(value) => setFormula(value ?? "")}
            placeholder={t.rolls.formulaHint}
            maxLength={100}
          />
          <Button type="submit" kind="primary" disabled={!isFormula(formula.trim())}>
            {t.rolls.roll}
          </Button>
        </form>
        <Button onClick={() => setArranging(true)}>
          <Zap aria-hidden />
          {t.macros.title}
        </Button>
        {arranging ? <MacroEditor onClose={() => setArranging(false)} /> : null}
        <DiceLooks />
      </section>
      <section className="section">
        <h2>{t.rolls.log}</h2>
        {rolls.length ? (
          <ol className="roll-log">
            {rolls.map((roll) => (
              <RollEntry key={roll.id} roll={roll} />
            ))}
          </ol>
        ) : (
          <p className="empty">{t.rolls.empty}</p>
        )}
      </section>
    </>
  );
}
