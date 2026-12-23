import { AbilitySchema, SkillSchema } from "@gvvtt/rules";
import { z } from "zod";

/** What somebody rolls a d20 for. */
export const TestSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("ability"), ability: AbilitySchema }),
  z.strictObject({ kind: z.literal("save"), ability: AbilitySchema }),
  z.strictObject({ kind: z.literal("skill"), skill: SkillSchema }),
  z.strictObject({ kind: z.literal("initiative") }),
  z.strictObject({ kind: z.literal("death-save") }),
]);
