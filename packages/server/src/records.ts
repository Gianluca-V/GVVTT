import { IdSchema, ImageFileSchema } from "@gvvtt/rules";
import { z } from "zod";

const label = z.string().trim().min(1).max(60);
const base = { id: IdSchema, label };
const amount = z.number().min(-1_000_000).max(1_000_000);

/** One line of a free sheet. */
export const RecordFieldSchema = z.discriminatedUnion("type", [
  z.strictObject({ ...base, type: z.literal("heading") }),
  z.strictObject({ ...base, type: z.literal("text"), value: z.string().max(4000).default("") }),
  z.strictObject({ ...base, type: z.literal("number"), value: amount.default(0) }),
  z.strictObject({
    ...base,
    type: z.literal("counter"),
    value: amount.default(0),
    max: amount.default(10),
  }),
  z.strictObject({ ...base, type: z.literal("check"), value: z.boolean().default(false) }),
  z.strictObject({
    ...base,
    type: z.literal("roll"),
    formula: z.string().max(200).default("1d20").describe("[Strength] is the number of that field"),
  }),
]);
export type RecordField = z.infer<typeof RecordFieldSchema>;

/** A sheet of any other game: whoever writes it decides what it has. */
export const RecordSchema = z.strictObject({
  id: IdSchema,
  name: z.string().min(1).max(120),
  folder: z.string().trim().max(120).optional(),
  image: ImageFileSchema.optional(),
  description: z.string().max(20_000).default(""),
  gmNotes: z.string().max(20_000).default("").describe("Never shown to players"),
  players: z
    .array(IdSchema)
    .max(50)
    .default([])
    .describe("Who writes on it, and moves the tokens that have it"),
  open: z.boolean().optional().describe("Every player reads it"),
  fields: z.array(RecordFieldSchema).max(200).default([]),
});
export type GameRecord = z.infer<typeof RecordSchema>;

/** What its players write. The rest is for the GM. */
const WRITTEN: readonly string[] = ["name", "image", "description", "fields"];
export const isOwnRecord = (data: object): boolean =>
  Object.keys(data).every((field) => WRITTEN.includes(field));

export function publicRecord(record: GameRecord, playerId: string): object | undefined {
  const { gmNotes: _, folder: __, players, ...shown } = record;
  const mine = players.includes(playerId);
  return mine || record.open ? { ...shown, ...(mine ? { mine } : {}) } : undefined;
}
