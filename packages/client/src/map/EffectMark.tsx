import { squaresOf } from "@gvvtt/rules";
import { Sparkles } from "lucide-react";
import { t } from "../i18n";
import type { SeenToken } from "../table/model";
import { useTable } from "../table/session";
import { EMBLEMS } from "../ui/emblems";
import { SQUARE } from "./camera";

/** Where the GM grabs something that is only particles. Players only see the particles. */
export function EffectMark({ token, moving }: { token: SeenToken; moving: boolean }) {
  const { selected, select } = useTable();
  const { id, name, position, size, color, hidden, emblem } = token;
  const Icon = EMBLEMS[emblem ?? ""] ?? Sparkles;
  const side = squaresOf(size) * SQUARE;
  const classes = [
    "effect-mark",
    hidden ? "effect-mark-hidden" : "",
    selected?.id === id ? "effect-mark-selected" : "",
    moving ? "token-moving" : "",
  ];
  return (
    <button
      type="button"
      data-token={id}
      className={classes.filter(Boolean).join(" ")}
      style={{
        transform: `translate(${position.x * SQUARE + side / 2}px, ${position.y * SQUARE + side / 2}px) translate(-50%, -50%)`,
        ["--token" as string]: color,
      }}
      aria-label={[name, ...(hidden ? [t.map.hidden] : [])].join(", ")}
      aria-pressed={selected?.id === id}
      onClick={(event) => {
        // The map handles the pointer; only the keyboard arrives here without a press.
        if (event.detail === 0) select(id);
      }}
    >
      <Icon aria-hidden />
      <span className="token-name">{name}</span>
    </button>
  );
}
