import { COVERS } from "@gvvtt/rules";
import { X } from "lucide-react";
import { useId } from "react";
import { t } from "../i18n";
import { useTable } from "../table/session";
import { IconButton, SelectField } from "../ui/controls";
import { isBonus, type RollOptions } from "./request";

const MODES: RollOptions["mode"][] = ["disadvantage", "normal", "advantage"];

/** Whether the next roll has advantage. */
export function RollModes() {
  const { rollOptions, setRollOptions } = useTable();
  return (
    <div className="modes" role="group" aria-label={t.options.label}>
      {MODES.map((option) => (
        <button
          key={option}
          type="button"
          className={`mode mode-${option}`}
          aria-pressed={rollOptions.mode === option}
          onClick={() => setRollOptions({ mode: option })}
        >
          {t.options[option]}
        </button>
      ))}
    </div>
  );
}

/** What changes in the next roll, whichever box it comes from. */
export function NextRoll() {
  const { rollOptions, setRollOptions, targets, aim, isGm } = useTable();
  const { bonus, secret, blind, cover } = rollOptions;
  const bonusId = useId();
  const invalid = !isBonus(bonus);

  return (
    <section className="next-roll" aria-label={t.options.label}>
      <RollModes />
      <label className="next-bonus" htmlFor={bonusId}>
        {t.options.bonus}
        <input
          id={bonusId}
          value={bonus}
          placeholder={t.options.bonusHint}
          maxLength={100}
          aria-invalid={invalid}
          aria-describedby={invalid ? `${bonusId}-error` : undefined}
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
      ) : (
        <button
          type="button"
          className="mode mode-secret"
          aria-pressed={blind}
          title={t.options.blindHint}
          onClick={() => setRollOptions({ blind: !blind })}
        >
          {t.options.blind}
        </button>
      )}
      {invalid ? (
        <p id={`${bonusId}-error`} className="next-error">
          {t.options.bonusInvalid}
        </p>
      ) : null}
      <p className={targets.length ? "next-target" : "next-target next-target-none"}>
        {t.options.target}: <strong>{targets.map(({ name }) => name).join(", ") || t.options.noTarget}</strong>
        {targets.length ? (
          <IconButton label={t.options.clearTarget} onClick={() => aim(undefined)}>
            <X aria-hidden />
          </IconButton>
        ) : null}
      </p>
      {targets.length ? (
        <div className="next-cover">
          <SelectField
            label={t.covers.label}
            value={cover}
            empty={t.covers.fromMap}
            choices={COVERS.map((one) => [one, t.covers.names[one]] as const)}
            onChange={(next) => setRollOptions({ cover: next })}
          />
        </div>
      ) : null}
    </section>
  );
}
