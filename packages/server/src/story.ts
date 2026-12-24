import { IdSchema, ImageFileSchema, PdfFileSchema } from "@gvvtt/rules";
import { z } from "zod";

const name = z.string().min(1).max(120);
const text = z.string().max(100_000).default("");
const folder = z.string().trim().min(1).max(60).optional();
const counter = z.int().min(0).default(0);
const people = z.array(IdSchema).max(50).optional();

export const JournalSchema = z.strictObject({
  id: IdSchema,
  title: name,
  content: text.describe(
    "Markdown. [[Title]] links to something by its name, and what goes between a line with " +
      ":::secreto and a line with ::: is only for the GM, until it says :::revelado",
  ),
  visibility: z.enum(["gm", "players"]).default("gm"),
  readers: people.describe("Players who read it even when it is only for the GM"),
  writers: people.describe("Players who can change its text"),
  playerId: IdSchema.optional().describe("The player who wrote it"),
  attachments: z
    .array(
      z.strictObject({ assetId: z.union([ImageFileSchema, PdfFileSchema]), name }),
    )
    .max(30)
    .optional(),
  time: z.int().min(0).optional().describe("When it happens, in minutes of the campaign"),
  quest: z
    .strictObject({
      status: z.enum(["open", "done", "failed"]).default("open"),
      goals: z
        .array(
          z.strictObject({
            id: IdSchema,
            text: z.string().min(1).max(500),
            done: z.boolean().optional(),
            hidden: z.boolean().optional().describe("Players do not know about it yet"),
          }),
        )
        .max(50)
        .default([]),
    })
    .optional()
    .describe("For an entry that is a quest. Only the GM changes it"),
  folder,
  order: z.int().default(0),
});
export type JournalEntry = z.infer<typeof JournalSchema>;

export const RandomTableSchema = z.strictObject({
  id: IdSchema,
  name,
  folder,
  formula: z.string().max(100).default("1d20"),
  rows: z
    .array(
      z
        .strictObject({ from: z.int(), to: z.int(), text: z.string().max(4000) })
        .refine(({ from, to }) => from <= to, "A row goes from the lowest to the highest"),
    )
    .max(200)
    .default([])
    .describe("What each result means. Dice such as [[2d4]] are rolled too"),
  open: z.boolean().optional().describe("Players can roll on it, without reading it"),
});

export const ClockSchema = z
  .strictObject({
    id: IdSchema,
    name,
    folder,
    segments: z.int().min(2).max(24).default(6),
    filled: z.int().min(0).max(24).default(0),
    open: z.boolean().optional().describe("Players see it"),
  })
  .describe("Something that comes closer step by step, such as a ritual or the guards");

export const DeckSchema = z.strictObject({
  id: IdSchema,
  name,
  folder,
  cards: z
    .array(
      z.strictObject({
        id: IdSchema,
        name,
        text: z.string().max(4000).optional(),
        image: ImageFileSchema.optional(),
      }),
    )
    .max(300)
    .default([]),
  open: z.boolean().optional().describe("Players see it and draw from it"),
  /** The order of what is left, from the top. Without it, nobody has touched the deck. */
  pile: z.array(IdSchema).max(300).optional(),
  hands: z.record(z.string(), z.array(IdSchema)).default({}),
  discard: z.array(IdSchema).max(300).default([]),
});

const coins = { cp: counter, sp: counter, ep: counter, gp: counter, pp: counter };

export const ContainerSchema = z.strictObject({
  id: IdSchema,
  name,
  folder,
  use: z
    .enum(["loot", "shop", "stash"])
    .default("loot")
    .describe("Things to find, a shop that sells and buys, or what the group keeps together"),
  open: z.boolean().optional().describe("Players see what is inside and use it"),
  tokenId: IdSchema.optional().describe("The token that it is opened from, such as a chest"),
  description: z.string().max(4000).optional().describe("For players"),
  notes: z.string().max(20_000).optional().describe("Only for the GM"),
  items: z
    .array(
      z.strictObject({
        id: IdSchema,
        itemId: IdSchema,
        quantity: z.int().min(1).max(100_000).default(1),
        price: z.number().min(0).optional().describe("In gold; if missing, what the item costs"),
      }),
    )
    .max(300)
    .default([]),
  currency: z.strictObject(coins).prefault({}),
});

export const EncounterSchema = z.strictObject({
  id: IdSchema,
  name,
  folder,
  notes: text,
  groups: z
    .array(z.strictObject({ npcId: IdSchema, count: z.int().min(1).max(50).default(1) }))
    .max(50)
    .default([]),
});

export const CalendarSchema = z.strictObject({
  months: z
    .array(z.strictObject({ name, days: z.int().min(1).max(400) }))
    .min(1)
    .max(40),
  weekdays: z.array(name).max(20),
});

/** What a player may do with an entry of the journal. */
export function accessTo(
  { visibility, playerId, readers, writers }: JournalEntry,
  who: string,
): { reads: boolean; writes: boolean; owns: boolean } {
  const owns = playerId === who;
  const writes = owns || (writers?.includes(who) ?? false);
  return { owns, writes, reads: writes || visibility === "players" || (readers?.includes(who) ?? false) };
}
