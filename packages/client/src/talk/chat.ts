import { isFormula } from "@gvvtt/rules";
import type { Command, SeenMessage } from "@gvvtt/server";
import type { SeenRoll } from "../table/model";

/** The id of the GM, which no player can have. */
export const GM_ID = ":gm";

/** Somebody who can hear a whisper. */
export interface Listener {
  id: string;
  name: string;
}

type Said = Extract<Command, { type: "chat.say" | "roll.formula" }>;
export type Problem = "empty" | "nobody" | "formula" | "command";

const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

const ROLLS = new Set(["r", "roll", "tirar", "rs", "secreta", "rc", "ciega"]);
const EMOTES = new Set(["me", "em", "yo"]);
const WHISPERS = new Set(["w", "susurrar", "whisper"]);

/** Turns what somebody writes into what it does. What is not understood is never said aloud. */
export function parseMessage(
  written: string,
  listeners: readonly Listener[],
): Said | { problem: Problem } {
  const text = written.trim();
  if (!text) return { problem: "empty" };
  if (!text.startsWith("/")) return { type: "chat.say", text };
  const [, word = "", rest = ""] = /^\/(\S*)\s*([^]*)$/.exec(text) ?? [];
  const order = word.toLowerCase();
  if (ROLLS.has(order)) {
    if (!isFormula(rest)) return { problem: "formula" };
    const secret = order === "rs" || order === "secreta";
    const blind = order === "rc" || order === "ciega";
    return {
      ...{ type: "roll.formula", formula: rest },
      ...(secret ? { secret } : {}),
      ...(blind ? { blind } : {}),
    };
  }
  if (EMOTES.has(order)) {
    return rest ? { type: "chat.say", text: rest, emote: true } : { problem: "empty" };
  }
  if (order === "gm") {
    return rest ? { type: "chat.say", text: rest, to: [GM_ID] } : { problem: "empty" };
  }
  if (WHISPERS.has(order)) return whisper(rest, listeners);
  return { problem: "command" };
}

function whisper(rest: string, listeners: readonly Listener[]): Said | { problem: Problem } {
  const written = plain(rest);
  const [listener] = listeners
    .filter(({ name }) => written === plain(name) || written.startsWith(`${plain(name)} `))
    .sort((a, b) => b.name.length - a.name.length);
  if (!listener) return { problem: "nobody" };
  // Words and not letters, since an accent can take one letter or two.
  const words = listener.name.trim().split(/\s+/).length;
  const text = rest.replace(new RegExp(`^(\\S+\\s*){${words}}`), "").trim();
  return text ? { type: "chat.say", text, to: [listener.id] } : { problem: "empty" };
}

export type Happened =
  | { key: string; at: string; message: SeenMessage }
  | { key: string; at: string; roll: SeenRoll };

/** Messages and rolls in one list, the newest first. */
export function mingle(messages: readonly SeenMessage[], rolls: readonly SeenRoll[]): Happened[] {
  return [
    ...messages.map((message) => ({ key: `chat:${message.id}`, at: message.at, message })),
    ...rolls.map((roll) => ({ key: `roll:${roll.id}`, at: roll.at, roll })),
  ].sort((a, b) => b.at.localeCompare(a.at));
}
