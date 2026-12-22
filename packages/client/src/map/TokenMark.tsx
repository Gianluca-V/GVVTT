import { squaresOf } from "@gvvtt/rules";
import { t } from "../i18n";
import { combatOf, type SeenToken } from "../table/model";
import { useTable } from "../table/session";
import { HealthIcon } from "../ui/HealthIcon";
import { SQUARE } from "./camera";
import { TokenFace } from "./TokenFace";

export function TokenMark({ token, moving }: { token: SeenToken; moving: boolean }) {
  const { entries, selected, select, target, aim } = useTable();
  const { id, name, position, size, color, health, hidden, conditions } = token;
  const side = squaresOf(size) * SQUARE;
  const isTarget = target?.id === id;
  const isActing = combatOf(entries, token.sceneId)?.currentTokenId === id;

  const facts = [
    ...(health && health !== "healthy" ? [t.map.health[health]] : []),
    ...conditions.map((condition) => t.conditions[condition].toLowerCase()),
    ...(position.elevation ? [t.map.elevation(position.elevation)] : []),
    ...(hidden ? [t.map.hidden] : []),
    ...(isTarget ? [t.map.target] : []),
  ];
  const classes = [
    "token",
    `token-${health ?? "healthy"}`,
    hidden ? "token-hidden" : "",
    selected?.id === id ? "token-selected" : "",
    isTarget ? "token-target" : "",
    isActing ? "token-acting" : "",
    moving ? "token-moving" : "",
  ];

  return (
    <button
      type="button"
      data-token={id}
      className={classes.join(" ")}
      style={{
        width: side,
        height: side,
        transform: `translate(${position.x * SQUARE}px, ${position.y * SQUARE}px)`,
        ["--token" as string]: color,
      }}
      aria-label={[name, ...facts].join(", ")}
      aria-pressed={selected?.id === id}
      // The map handles the pointer; only the keyboard arrives here without a press.
      onClick={(event) => {
        if (event.detail !== 0) return;
        if (event.shiftKey) aim(isTarget ? undefined : id);
        else select(id);
      }}
    >
      <TokenFace token={token} />
      {health === "bloodied" ? <HealthIcon health={health} /> : null}
      {health === "down" ? (
        <svg className="token-cross" viewBox="0 0 10 10" aria-hidden>
          <path d="M2 2.2 8 7.9M7.8 2 2.1 8" />
        </svg>
      ) : null}
      {isTarget ? <span className="token-corners" /> : null}
      <span className="token-name">
        {name}
        {position.elevation ? <b>{t.map.elevation(position.elevation)}</b> : null}
      </span>
    </button>
  );
}
