import { squaresOf } from "@gvvtt/rules";
import { t } from "../i18n";
import { combatOf, type SeenToken } from "../table/model";
import { useTable } from "../table/session";
import { assetUrl } from "../ui/controls";
import { SQUARE } from "./camera";

export function TokenMark({ token, moving }: { token: SeenToken; moving: boolean }) {
  const { entries, selected, select, target, aim } = useTable();
  const { id, name, position, size, image, color, health, hidden, conditions } = token;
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
        color: inkOn(color),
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
      <span className="token-face">
        {image ? <img src={assetUrl(image)} alt="" draggable={false} /> : initials(name)}
      </span>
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

function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const letters = words.length > 1 ? words.slice(0, 2).map(([first]) => first) : [name.slice(0, 2)];
  return letters.join("");
}

/** Dark or light, whichever reads better on the color of the token. */
function inkOn(color: string): string {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(color.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? "#14211f" : "#f7fbf8";
}
