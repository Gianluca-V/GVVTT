import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t } from "../i18n";
import { listOf, newestFirst, type SeenRoll } from "../table/model";
import { useTable } from "../table/session";
import { IconButton } from "../ui/controls";
import { Embers } from "../ui/Embers";
import { ApplyButton } from "./ApplyDialog";
import { DiceThrow, type Throw } from "./DiceThrow";
import { diceOf, MOST_DICE } from "./dice";
import { shortSum } from "./explain";
import { AgainButton, markOf, summarize, totalText } from "./RollEntry";

const SHOWN_FOR = 12_000;

/** The last roll: its dice fall over the page, and then it can be read from across the room. */
export function LatestRoll() {
  const { entries } = useTable();
  const rolls = listOf<SeenRoll>(entries, "roll").sort(newestFirst);
  const latest = rolls[0];
  const id = latest?.id ?? 0;
  // Rolls from before this person arrived are old news.
  const [seen, setSeen] = useState(id);
  const [landed, setLanded] = useState(id);
  const [thrown, setThrown] = useState<Throw>();
  const known = useRef(id);

  useEffect(() => {
    if (id <= known.current) return;
    // Several at once, such as the initiative of a whole group, fall together.
    const fresh = rolls.filter((roll) => roll.id > known.current);
    known.current = id;
    setThrown({ id, dice: fresh.flatMap(diceOf).slice(0, MOST_DICE) });
  }, [id, rolls]);

  useEffect(() => {
    if (landed <= seen) return;
    const timer = setTimeout(() => setSeen(landed), SHOWN_FOR);
    return () => clearTimeout(timer);
  }, [landed, seen]);

  return (
    <>
      <DiceThrow thrown={thrown} onLand={setLanded} />
      <div className="latest" role="status">
        {latest && id > seen && landed >= id ? (
          <Slip key={id} roll={latest} onClose={() => setSeen(id)} />
        ) : null}
      </div>
    </>
  );
}

function Slip({ roll, onClose }: { roll: SeenRoll; onClose(): void }) {
  const { title, total, mark, warning, lines, notes, text } = summarize(roll);
  return (
    <div className={`slip plate ${mark ? `slip-${mark}` : ""} ${markOf(roll) ? "slip-secret" : ""}`}>
      {mark === "critical" ? <Embers count={14} /> : null}
      <p className="slip-who">
        <strong>{roll.actorName}</strong>
        {roll.targetName ? ` ${t.rolls.against(roll.targetName)}` : null}
      </p>
      <p className="slip-title">
        {title}
        {markOf(roll) ? <em> · {markOf(roll)}</em> : null}
      </p>
      <p className="slip-total">{totalText(roll, total)}</p>
      {text ? <p className="slip-means">{text}</p> : null}
      {mark ? <p className="slip-mark">{t.rolls[mark]}</p> : null}
      {warning ? <p className="slip-warning">{warning}</p> : null}
      {lines.length ? <p className="slip-sum">{shortSum(lines)}</p> : null}
      {notes.map((note) => (
        <p key={note} className="slip-note">
          {note}
        </p>
      ))}
      <ApplyButton roll={roll} />
      <AgainButton roll={roll} />
      <IconButton label={t.close} onClick={onClose}>
        <X aria-hidden />
      </IconButton>
    </div>
  );
}
