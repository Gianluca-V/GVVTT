import { squaresOf } from "@gvvtt/rules";
import { memo } from "react";
import { t } from "../i18n";
import { type Campaign, combatOf, type Entries, type SeenToken } from "../table/model";
import { useTable } from "../table/session";
import { CONDITION_ICONS } from "../ui/emblems";
import { HealthIcon } from "../ui/HealthIcon";
import { SQUARE } from "./camera";
import { TokenFace } from "./TokenFace";

/** More than these would hide the token. The plate of the chosen one lists them all. */
const STATES_SHOWN = 4;

/** The hit points to draw, for those who may know them and when the GM wants them drawn. */
export function barOf(
  { bar, hp, details }: Pick<SeenToken, "bar" | "hp" | "details">,
  entries: Entries,
  isChosen: boolean,
): { current: number; max: number; share: number } | undefined {
  const known = hp ?? details?.hitPoints;
  if (!known) return undefined;
  const when = bar ?? (entries.get("campaign:main") as Campaign | undefined)?.bars ?? "hurt";
  const { current, max } = known;
  if (when === "never" || (when === "chosen" && !isChosen)) return undefined;
  if (when === "hurt" && current >= max) return undefined;
  return { current, max, share: Math.min(1, Math.max(0, current / Math.max(1, max))) };
}

/** Drawn again only when its own token changes, and not whenever another one moves. */
export const TokenMark = memo(function TokenMark({
  token,
  moving = false,
  isStanding = false,
  isGhost = false,
}: {
  token: SeenToken;
  /** It follows the pointer. */
  moving?: boolean;
  /** It only shows where the token will go, and nobody can press it. */
  isGhost?: boolean;
  /** Its model is already there: this is only its name, its states and where to press. */
  isStanding?: boolean;
}) {
  const { entries, chosenIds, select, targets, aim } = useTable();
  const { id, name, position, size, color, health, hidden, conditions } = token;
  const statuses = token.statuses ?? [];
  const more = conditions.length + statuses.length - STATES_SHOWN;
  const side = squaresOf(size) * SQUARE;
  const isTarget = targets.some((one) => one.id === id);
  const isActing = combatOf(entries, token.sceneId)?.currentTokenId === id;

  const bar = isGhost ? undefined : barOf(token, entries, chosenIds.has(id));

  const facts = [
    ...(health && health !== "healthy" ? [t.map.health[health]] : []),
    ...conditions.map((condition) => t.conditions[condition].toLowerCase()),
    ...statuses,
    ...(position.elevation ? [t.map.elevation(Math.round(position.elevation))] : []),
    ...(hidden ? [t.map.hidden] : []),
    ...(isTarget ? [t.map.target] : []),
  ];
  const classes = [
    "token",
    `token-${health ?? "healthy"}`,
    hidden ? "token-hidden" : "",
    chosenIds.has(id) ? "token-selected" : "",
    isTarget ? "token-target" : "",
    isActing ? "token-acting" : "",
    moving ? "token-moving" : "",
    isStanding ? "token-standing" : "",
    isGhost ? "token-ghost" : "",
  ];

  return (
    <button
      type="button"
      data-token={isGhost ? undefined : id}
      aria-hidden={isGhost || undefined}
      tabIndex={isGhost ? -1 : undefined}
      className={classes.join(" ")}
      style={{
        width: side,
        height: side,
        transform: `translate(${position.x * SQUARE}px, ${position.y * SQUARE}px)`,
        ["--token" as string]: color,
      }}
      aria-label={[name, ...facts].join(", ")}
      aria-pressed={chosenIds.has(id)}
      // The map handles the pointer; only the keyboard arrives here without a press.
      onClick={(event) => {
        if (event.detail !== 0) return;
        if (event.shiftKey) aim(isTarget ? undefined : id);
        else select(id);
      }}
    >
      {isStanding ? <span className="token-face" /> : <TokenFace token={token} />}
      {health === "bloodied" ? <HealthIcon health={health} /> : null}
      {health === "down" && !isStanding ? (
        <svg className="token-cross" viewBox="0 0 10 10" aria-hidden>
          <path d="M2 2.2 8 7.9M7.8 2 2.1 8" />
        </svg>
      ) : null}
      {bar ? (
        <span
          className={`token-bar token-bar-${bar.share > 0.5 ? "well" : bar.share > 0.25 ? "hurt" : "dying"}`}
          aria-hidden
        >
          <i style={{ width: `${bar.share * 100}%` }} />
          <b>
            {bar.current}/{bar.max}
          </b>
        </span>
      ) : null}
      {conditions.length || statuses.length ? (
        <span className="token-states" aria-hidden>
          {conditions.slice(0, STATES_SHOWN).map((condition) => {
            const Icon = CONDITION_ICONS[condition];
            return <Icon key={condition} />;
          })}
          {more > 0 || (statuses.length > 0 && conditions.length < STATES_SHOWN) ? (
            <b>+{Math.max(more, statuses.length)}</b>
          ) : null}
        </span>
      ) : null}
      {isTarget ? <span className="token-corners" /> : null}
      <span className="token-name">
        {name}
        {position.elevation ? <b>{t.map.elevation(Math.round(position.elevation))}</b> : null}
      </span>
    </button>
  );
});
