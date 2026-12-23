import type { SeenMessage } from "@gvvtt/server";
import { sidesOf } from "@gvvtt/rules";
import { useEffect, useState } from "react";
import type { Lens } from "../map/lens";
import { listOf, type SeenToken } from "../table/model";
import { useTable } from "../table/session";

/** Milliseconds that a bubble stays, and those that each letter adds. */
const LASTS = 3500;
const PER_LETTER = 45;
const MOST = 12_000;

const endOf = ({ at, text }: SeenMessage) =>
  Date.parse(at) + Math.min(MOST, LASTS + text.length * PER_LETTER);

/** What tokens have just said, over their heads. */
export function Bubbles({ lens, tokens }: { lens: Lens; tokens: readonly SeenToken[] }) {
  const { entries, serverNow } = useTable();
  const [, redraw] = useState(0);
  const now = serverNow();
  const messages = listOf<SeenMessage>(entries, "chat").filter((one) => endOf(one) > now);
  const next = messages.length ? Math.min(...messages.map(endOf)) - now : undefined;
  useEffect(() => {
    if (next === undefined) return;
    const timer = setTimeout(() => redraw((count) => count + 1), next + 20);
    return () => clearTimeout(timer);
  });

  // Only the last thing that each one said.
  const byToken = new Map<string, { token: SeenToken; message: SeenMessage }>();
  for (const message of messages) {
    const { tokenId, characterId } = message;
    const token = tokens.find(
      ({ id, actor }) => id === tokenId || (characterId !== undefined && actor?.id === characterId),
    );
    if (token) byToken.set(token.id, { token, message });
  }
  return [...byToken.values()].map(({ token, message }) => {
    const { columns } = sidesOf(token);
    const { x, y, elevation } = token.position;
    const at = lens.seen({ x: x + columns / 2, y, z: elevation / 5 });
    return (
      <p
        key={message.id}
        aria-hidden
        className={`bubble bubble-${message.kind} ${message.to ? "bubble-whisper" : ""}`}
        style={{ left: at.x, top: at.y }}
      >
        {message.text}
      </p>
    );
  });
}
