import {
  type Corner,
  DamageTypeSchema,
  FormulaSchema,
  IdSchema,
  isOver,
  PictureFileSchema,
  type Position,
  sidesOf,
} from "@gvvtt/rules";
import { z } from "zod";
import type { Token } from "./entities";
import { TestSchema } from "./trials";

/** What lies on the map of a scene and is not a token. */

export const MAX_SQUARES = 200;
const name = z.string().min(1).max(120);
const ColorSchema = z.string().regex(/^#[0-9a-f]{6}$/i, "Use a color such as #c9500f");
const distance = z.number().min(-1000).max(1000);
const PointSchema = z.strictObject({ x: distance, y: distance });

/** A corner of the grid: 0,0 is the top left corner of the first square. */
export const CornerSchema = z.strictObject({
  x: z.number().min(0).max(MAX_SQUARES),
  y: z.number().min(0).max(MAX_SQUARES),
});
export const StretchSchema = z.strictObject({ from: CornerSchema, to: CornerSchema });

export const LayerSchema = z
  .strictObject({
    id: IdSchema,
    sceneId: IdSchema,
    name: name.default("Capa").describe("Only for the GM"),
    assetId: PictureFileSchema,
    x: distance,
    y: distance,
    width: z.number().positive().max(1000).describe("In squares, like the rest"),
    height: z.number().positive().max(1000),
    rotation: z.number().min(0).max(360).optional().describe("Degrees clockwise"),
    opacity: z.number().min(0).max(1).optional(),
    above: z
      .boolean()
      .optional()
      .describe("Over the tokens, like a roof. It fades while somebody's own token is under it"),
    order: z.int().min(-1000).max(1000).optional().describe("The highest one is on top"),
    hidden: z.boolean().optional(),
    attachedTo: IdSchema.optional().describe("The token that takes it along when it moves or turns"),
  })
  .describe("An image or a video over the map of a scene");

export const DRAWING_SHAPES = ["line", "rectangle", "ellipse", "text"] as const;
export const DrawingSchema = z
  .strictObject({
    id: IdSchema,
    sceneId: IdSchema,
    shape: z.enum(DRAWING_SHAPES),
    points: z
      .array(PointSchema)
      .min(1)
      .max(500)
      .describe("In squares. A rectangle and an ellipse have two opposite corners; a text, one"),
    text: z.string().max(500).optional(),
    color: ColorSchema.default("#f2c14e"),
    fill: z.number().min(0).max(1).optional().describe("Opacity of the inside; without it, empty"),
    size: z.number().min(0.02).max(10).default(0.1).describe("Squares: how thick, or how tall a text"),
    arrow: z.boolean().optional().describe("A line that points at its end"),
    hidden: z.boolean().optional().describe("Only the GM sees it"),
    playerId: IdSchema.optional().describe("Who drew it, and can erase it"),
    attachedTo: IdSchema.optional().describe("The token that takes it along when it moves or turns"),
  })
  .describe("Something drawn or written on the map");

export const PIN_ICONS = ["note", "place", "danger", "quest", "person", "treasure"] as const;
export const PinSchema = z
  .strictObject({
    id: IdSchema,
    sceneId: IdSchema,
    x: distance,
    y: distance,
    name,
    icon: z.enum(PIN_ICONS).default("note"),
    color: ColorSchema.default("#f2c14e"),
    journalId: IdSchema.optional().describe("The entry that it opens. Only who reads it sees the pin"),
    hidden: z.boolean().optional(),
    attachedTo: IdSchema.optional().describe("The token that takes it along when it moves or turns"),
  })
  .describe("A mark on the map that opens an entry of the journal");

const DeedSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("message"),
    text: z.string().min(1).max(4000),
    to: z.enum(["table", "owner", "gm"]).default("table").describe("The owner plays the token"),
  }),
  z.strictObject({
    type: z.literal("teleport"),
    sceneId: IdSchema,
    x: z.int().min(0).max(MAX_SQUARES - 1),
    y: z.int().min(0).max(MAX_SQUARES - 1),
  }),
  z.strictObject({ type: z.literal("light"), light: z.enum(["bright", "dim", "dark"]) }),
  z.strictObject({
    type: z.literal("ask"),
    test: TestSchema,
    dc: z.int().min(1).max(40).optional(),
    label: z.string().max(120).default(""),
  }),
  z.strictObject({
    type: z.literal("damage"),
    formula: FormulaSchema,
    damageType: DamageTypeSchema,
    label: z.string().max(120).default("").describe("Players read it"),
  }),
  StretchSchema.extend({ type: z.literal("door"), open: z.boolean() }),
  z.strictObject({ type: z.literal("reveal"), tokenId: IdSchema }),
  z.strictObject({ type: z.literal("show"), journalId: IdSchema }),
  z.strictObject({ type: z.literal("sound"), playlistId: IdSchema, trackId: IdSchema }),
  z.strictObject({ type: z.literal("pause") }),
]);

export const RegionSchema = z
  .strictObject({
    id: IdSchema,
    sceneId: IdSchema,
    name,
    areas: z
      .array(
        z.strictObject({
          x: z.int().min(0).max(MAX_SQUARES - 1),
          y: z.int().min(0).max(MAX_SQUARES - 1),
          columns: z.int().min(1).max(MAX_SQUARES),
          rows: z.int().min(1).max(MAX_SQUARES),
        }),
      )
      .min(1)
      .max(50),
    color: ColorSchema.default("#c9500f"),
    difficult: z.boolean().optional().describe("Each foot there costs another one"),
    shown: z.boolean().optional().describe("Players see where it is, and never what it does"),
    on: z.enum(["enter", "leave", "turn"]).default("enter").describe("With turn, when theirs begins"),
    who: z.enum(["characters", "creatures", "all"]).default("characters"),
    stops: z.boolean().optional().describe("Whoever walks into it stays on its first square"),
    once: z.boolean().optional(),
    off: z.boolean().optional().describe("Nothing happens there for now"),
    attachedTo: IdSchema.optional().describe("The token that takes it along when it moves or turns"),
    does: z
      .array(DeedSchema)
      .max(10)
      .default([])
      .describe("Damage is only rolled: the GM decides who takes it"),
  })
  .describe("Part of a scene where something happens, such as a trap, a stair or a swamp");
export type Region = z.infer<typeof RegionSchema>;
export type Deed = z.infer<typeof DeedSchema>;

const covers = ({ areas }: Region, token: Token, at: Corner): boolean =>
  isOver(areas, sidesOf(token), at);

/** Where each foot costs another one for that token. Whoever flies passes over it. */
export function roughFor(regions: readonly Region[], token: Token): (at: Position) => boolean {
  const rough = regions.filter(
    ({ sceneId, difficult, off }) => difficult && !off && sceneId === token.sceneId,
  );
  return (at) => at.elevation <= 0 && rough.some((region) => covers(region, token, at));
}

/** Whether that part of a scene has something to do with a token. */
function minds({ sceneId, who, off, does }: Region, { sceneId: here, actor }: Token): boolean {
  if (off || does.length === 0 || sceneId !== here || !actor) return false;
  return who === "all" || actor.kind === (who === "characters" ? "character" : "npc");
}

export interface Crossing {
  /** The step of the way where the token has to stay. */
  end?: number;
  triggered: Region[];
}

/** What a token sets off on its way. The first place of the way is where it was. */
export function crossingOf(
  regions: readonly Region[],
  token: Token,
  way: readonly Corner[],
): Crossing {
  const near = regions.filter((region) => minds(region, token));
  const isIn = near.map((region) => way[0] !== undefined && covers(region, token, way[0]));
  const triggered = new Set<Region>();
  for (const [step, at] of way.entries()) {
    if (step === 0) continue;
    let isOver = false;
    for (const [index, region] of near.entries()) {
      const was = isIn[index];
      const is = covers(region, token, at);
      isIn[index] = is;
      if (was === is) continue;
      if (region.on === (is ? "enter" : "leave")) {
        triggered.add(region);
        if (region.stops) isOver = true;
      }
    }
    if (isOver) return { end: step, triggered: [...triggered] };
  }
  return { triggered: [...triggered] };
}

/** What happens to whoever begins their turn there. */
export const wakingOf = (regions: readonly Region[], token: Token): Region[] =>
  regions.filter(
    (region) => region.on === "turn" && minds(region, token) && covers(region, token, token.position),
  );
