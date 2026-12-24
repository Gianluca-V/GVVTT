import { isFormula } from "@gvvtt/rules";
import type { SeenMessage } from "@gvvtt/server";
import { ChartColumn, Zap } from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import { listOf, type SeenRoll } from "../table/model";
import { useTable } from "../table/session";
import { mingle } from "../talk/chat";
import { ChatBox } from "../talk/ChatBox";
import { MessageEntry } from "../talk/MessageEntry";
import { Button, CheckField, TextField } from "../ui/controls";
import { Section } from "../sheet/parts";
import { MacroEditor } from "../table/QuickBar";
import { LanguageField } from "../platform/LanguageField";
import { DiceLooks } from "./DiceLooks";
import { realDice } from "./real";
import { RollEntry } from "./RollEntry";
import { StatisticsDialog } from "./Statistics";

const DICE = [4, 6, 8, 10, 12, 20, 100];

export function RollPanel() {
  const { entries, run, rollOptions } = useTable();
  const [formula, setFormula] = useState("");
  const [arranging, setArranging] = useState(false);
  const [counting, setCounting] = useState(false);
  const isByHand = realDice.use();
  const happened = mingle(listOf<SeenMessage>(entries, "chat"), listOf<SeenRoll>(entries, "roll"));
  const rollFree = (text: string) =>
    run({
      type: "roll.formula",
      formula: text,
      ...(rollOptions.secret ? { secret: true } : {}),
      ...(rollOptions.blind ? { blind: true } : {}),
    });

  return (
    <>
      <ChatBox />
      <section className="section">
        <div className="dice" role="group" aria-label={t.rolls.free}>
          {DICE.map((sides) => (
            <button key={sides} type="button" onClick={() => rollFree(`1d${sides}`)}>
              d{sides}
            </button>
          ))}
        </div>
      </section>
      <Section title={t.rolls.more} closed>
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
            hint={t.rolls.formulaHelp}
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
        <CheckField label={t.realDice.use} checked={isByHand} onChange={realDice.set} />
        <Button onClick={() => setCounting(true)}>
          <ChartColumn aria-hidden />
          {t.statistics.title}
        </Button>
        {counting ? <StatisticsDialog onClose={() => setCounting(false)} /> : null}
        <LanguageField />
      </Section>
      <section className="section">
        <h2>{t.rolls.log}</h2>
        {happened.length ? (
          <ol className="roll-log">
            {happened.map((one) =>
              "roll" in one ? (
                <RollEntry key={one.key} roll={one.roll} />
              ) : (
                <MessageEntry key={one.key} message={one.message} />
              ),
            )}
          </ol>
        ) : (
          <p className="empty">{t.rolls.empty}</p>
        )}
      </section>
    </>
  );
}
