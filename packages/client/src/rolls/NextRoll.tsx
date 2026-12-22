import { isFormula } from "@gvvtt/rules";
import { X } from "lucide-react";
import { useId } from "react";
import { t } from "../i18n";
import { useTable } from "../table/session";
import { IconButton } from "../ui/controls";
import type { RollOptions } from "./request";

const MODES: RollOptions["mode"][] = ["disadvantage", "normal", "advantage"];

/** What changes in the next roll, whichever box it comes from. */
export function NextRoll() {
  const { rollOptions, setRollOptions, target, aim, isGm } = useTable();
  const { mode, bonus, secret } = rollOptions;
  const bonusId = useId();
  const invalid = bonus.trim() !== "" && !isFormula(bonus.trim());

  return (
    <section className="next-roll" aria-label={t.options.label}>
      <div className="modes" role="group" aria-label={t.options.label}>
        {MODES.map((option) => (
          <button
            key={option}
            type="button"
            className={`mode mode-${option}`}
            aria-pressed={mode === option}
            onClick={() => setRollOptions({ mode: option })}
          >
            {t.options[option]}
          </button>
        ))}
      </div>
      <label className="next-bonus" htmlFor={bonusId}>
        {t.options.bonus}
        <input
          id={bonusId}
          value={bonus}
          placeholder={t.options.bonusHint}
          maxLength={100}
          aria-invalid={invalid}
          onChange={(event) => setRollOptions({ bonus: event.target.value })}
        />
      </label>
      {isGm ? (
        <button
          type="button"
          className="mode mode-secret"
          aria-pressed={secret}
          onClick={() => setRollOptions({ secret: !secret })}
        >
          {t.options.secret}
        </button>
      ) : null}
      <p className={target ? "next-target" : "next-target next-target-none"}>
        {t.options.target}: <strong>{target?.name ?? t.options.noTarget}</strong>
        {target ? (
          <IconButton label={t.options.clearTarget} onClick={() => aim(undefined)}>
            <X aria-hidden />
          </IconButton>
        ) : null}
      </p>
    </section>
  );
}
