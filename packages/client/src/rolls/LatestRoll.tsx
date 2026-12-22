import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { t } from "../i18n";
import { listOf, newestFirst, type SeenRoll } from "../table/model";
import { useTable } from "../table/session";
import { IconButton } from "../ui/controls";
import { summarize } from "./RollEntry";

const SHOWN_FOR = 12_000;

/** The last roll, big enough to be read from across the room. */
export function LatestRoll() {
  const { entries } = useTable();
  const latest = listOf<SeenRoll>(entries, "roll").sort(newestFirst)[0];
  // Rolls from before this person arrived are old news.
  const [seen, setSeen] = useState(latest?.id ?? 0);
  const id = latest?.id ?? 0;

  useEffect(() => {
    if (id <= seen) return;
    const timer = setTimeout(() => setSeen(id), SHOWN_FOR);
    return () => clearTimeout(timer);
  }, [id, seen]);

  return (
    <div className="latest" role="status">
      {latest && id > seen ? <Slip key={id} roll={latest} onClose={() => setSeen(id)} /> : null}
    </div>
  );
}

function Slip({ roll, onClose }: { roll: SeenRoll; onClose(): void }) {
  const { title, total, mark, warning } = summarize(roll);
  return (
    <div className={`slip paper ${mark ? `slip-${mark}` : ""}`}>
      <p className="slip-who">
        <strong>{roll.actorName}</strong>
        {roll.targetName ? ` ${t.rolls.against(roll.targetName)}` : null}
      </p>
      <p className="slip-title">{title}</p>
      <p className="slip-total">{total}</p>
      {mark ? <p className="slip-mark">{t.rolls[mark]}</p> : null}
      {warning ? <p className="slip-warning">{warning}</p> : null}
      <IconButton label={t.close} onClick={onClose}>
        <X aria-hidden />
      </IconButton>
    </div>
  );
}
