import { z } from "zod";

const percent = z.int().min(0).max(100);

/**
 * How the fog of a scene looks. There is only one kind of cloud: dark smoke, white mist or plain
 * darkness are the same thing with other numbers.
 */
export const FogStyleSchema = z.strictObject({
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .default("#0e0b0a"),
  clouds: percent.default(55).describe("How much the billows stand out; 0 is a plain color"),
  scale: z.number().min(1).max(20).default(5).describe("Size of the billows in squares"),
  speed: percent.default(25).describe("How fast the clouds drift; 0 keeps them still"),
  softness: percent.default(40).describe("How far the edge fades over what can be seen"),
  glow: percent.default(25).describe("Ember light along the edge"),
  height: z.number().min(0).max(6).default(1).describe("Height of the clouds in 3D, in squares"),
  memory: percent
    .default(62)
    .describe("How dark a place looks when it was seen before but is out of sight now"),
  gmOpacity: z.int().min(10).max(90).default(50).describe("How much of it the GM sees"),
});
export type FogStyle = z.infer<typeof FogStyleSchema>;

export const FOG_PRESETS = {
  dark: FogStyleSchema.parse({}),
  white: FogStyleSchema.parse({ color: "#c6cdd3", clouds: 60, glow: 0, height: 1.5, memory: 50 }),
  /** For automatic vision: shadows with a sharp edge instead of clouds. */
  light: FogStyleSchema.parse({ clouds: 0, speed: 0, softness: 15, glow: 0, height: 0 }),
} as const satisfies Record<string, FogStyle>;

/** Scenes saved before the fog could be chosen look as their kind of fog does by default. */
export function fogStyleOf(scene: {
  fogStyle?: FogStyle | undefined;
  autoVision?: boolean | undefined;
}): FogStyle {
  return scene.fogStyle ?? FOG_PRESETS[scene.autoVision ? "light" : "dark"];
}
