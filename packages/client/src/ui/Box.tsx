import { ChevronDown } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { t } from "../i18n";
import type { RollLine } from "../rolls/explain";

export interface Sum {
  lines: RollLine[];
  notes?: string[];
}

/** Every number that adds up to a value, and where it comes from. */
export function Breakdown({ lines, notes = [] }: Sum) {
  return (
    <div className="breakdown">
      {lines.length ? (
        <dl>
          {lines.map(({ label, value, detail }, index) => (
            <div key={`${index}-${label}`}>
              <dt>{label}</dt>
              <dd>
                {detail ? <small>{detail}</small> : null}
                {value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {notes.map((note) => (
        <p key={note}>{note}</p>
      ))}
    </div>
  );
}

/**
 * A printed box with a value written in it. Pressing it rolls when it can be rolled; the arrow
 * always opens the sum behind the value.
 */
export function Box({
  label,
  value,
  sum,
  onRoll,
  children,
  className = "",
}: {
  label: string;
  value: ReactNode;
  sum?: Sum | undefined;
  onRoll?: (() => void) | undefined;
  children?: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const toggle = () => setOpen(!open);
  const press = onRoll ?? (sum ? toggle : undefined);
  const content = (
    <>
      <span className="box-label">{label}</span>
      <span className="box-value">{value}</span>
      {sum && !onRoll ? <ChevronDown className="box-arrow" aria-hidden /> : null}
    </>
  );
  return (
    <div className={`box ${open ? "box-open" : ""} ${className}`}>
      <div className="box-row">
        {press ? (
          <button
            type="button"
            className={onRoll ? "box-main box-rolls" : "box-main"}
            onClick={press}
            {...(onRoll ? {} : { "aria-expanded": open, "aria-controls": id })}
          >
            {content}
          </button>
        ) : (
          <div className="box-main">{content}</div>
        )}
        {onRoll && sum ? (
          <button
            type="button"
            className="box-more"
            aria-label={`${t.rolls.explain}: ${label}`}
            aria-expanded={open}
            aria-controls={id}
            onClick={toggle}
          >
            <ChevronDown aria-hidden />
          </button>
        ) : null}
      </div>
      {children}
      {sum ? <div id={id}>{open ? <Breakdown {...sum} /> : null}</div> : null}
    </div>
  );
}
