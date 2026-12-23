import { z } from "zod";
import { IdSchema } from "@gvvtt/rules";
import type { StoredEntry } from "./store";

/** Who hears a whisper: the id of a player, or `:gm`. */
const ListenerSchema = z.union([z.literal(":gm"), IdSchema]);

export const chatShape = {
  text: z.string().trim().min(1).max(4000),
  emote: z.boolean().optional().describe("Something that they do instead of saying it"),
  to: z.array(ListenerSchema).min(1).max(50).optional().describe("Only they hear it, and the GM"),
  as: z
    .union([
      z.strictObject({ tokenId: IdSchema }),
      z.strictObject({ characterId: IdSchema }),
      z.strictObject({ name: z.string().trim().min(1).max(120) }),
    ])
    .optional()
    .describe("Who says it. Players speak only as their own; a free name is only for the GM"),
};

export interface ChatRecord {
  /** The id of the player, or of the GM. */
  by: string;
  name: string;
  tokenId?: string;
  characterId?: string;
  kind: "say" | "emote";
  to?: string[];
  text: string;
  /** What somebody puts on the table from their hand. */
  card?: { deck: string; name: string; text?: string | undefined; image?: string | undefined };
}

export type SeenMessage = ChatRecord & { id: number; at: string };

/** How many messages everybody has at once. */
export const CHAT_SIZE = 150;

/** What a player reads of a message, or nothing when it is a whisper between others. */
export function publicMessage(
  { id, at, data }: StoredEntry,
  playerId: string,
  visible: ReadonlyMap<string, unknown>,
): SeenMessage | undefined {
  const { tokenId, ...message } = data as ChatRecord;
  if (message.to && message.by !== playerId && !message.to.includes(playerId)) return undefined;
  return {
    id,
    at,
    ...message,
    ...(tokenId !== undefined && visible.has(tokenId) ? { tokenId } : {}),
  };
}
