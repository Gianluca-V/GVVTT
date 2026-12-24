import {
  AreaShapeSchema,
  BackgroundSchema,
  CharacterSchema,
  ClassSchema,
  FeatSchema,
  FogStyleSchema,
  IdSchema,
  ImageFileSchema,
  ItemSchema,
  LightRadiusSchema,
  GridSchema,
  lookShape,
  ModelFileSchema,
  NpcSchema,
  PictureFileSchema,
  SizeSchema,
  SoundFileSchema,
  SpeciesSchema,
  SpellSchema,
  SubclassSchema,
  TOKEN_FACTS,
  WALL_KINDS,
} from "@gvvtt/rules";
import { z } from "zod";
import {
  DrawingSchema,
  LayerSchema,
  MAX_SQUARES,
  PinSchema,
  RegionSchema,
  StretchSchema,
} from "./places";
import {
  CalendarSchema,
  ClockSchema,
  ContainerSchema,
  DeckSchema,
  EncounterSchema,
  JournalSchema,
  RandomTableSchema,
} from "./story";
import { RecordSchema } from "./records";

const name = z.string().min(1).max(120);
const ShowsSchema = z.array(z.enum(TOKEN_FACTS));
const longText = z.string().max(100_000).default("");

const distance = z.number().min(-10_000).max(10_000);

export const PositionSchema = z.strictObject({
  /** Whole numbers, except in scenes without squares. */
  x: z.number().min(0).max(MAX_SQUARES - 1),
  y: z.number().min(0).max(MAX_SQUARES - 1),
  /** Height of the base in feet. */
  elevation: z.int().min(-1000).max(1000).default(0),
});

export const ActorRefSchema = z.strictObject({
  kind: z.enum(["character", "npc"]),
  id: IdSchema,
});
export type ActorRef = z.infer<typeof ActorRefSchema>;

export const WallSchema = StretchSchema.extend({
  door: z.enum(["open", "closed"]).optional().describe("Only for doors; an open one blocks nothing"),
  kind: z
    .enum(WALL_KINDS)
    .optional()
    .describe(
      "Without it, it stops sight, steps and sound. Sight goes through a window; steps and sound " +
        "through a curtain; a barrier only stops steps",
    ),
  secret: z.literal(true).optional().describe("A door that players do not know about"),
  locked: z.literal(true).optional().describe("Only the GM opens it"),
  attachedTo: IdSchema.optional().describe("The token that takes it along when it moves or turns"),
}).refine(({ from, to }) => from.x !== to.x || from.y !== to.y, "A wall needs two different ends");

export const MAX_WALLS = 2000;

/** A name that several entities share, to list them together. */
export const FolderSchema = z.string().trim().min(1).max(60).optional();

const BarSchema = z.enum(["always", "hurt", "chosen", "never"]);
const volume = (usual: number) => z.number().min(0).max(1).default(usual);
const ColorSchema = z.string().regex(/^#[0-9a-f]{6}$/i, "Use a color such as #c9500f");

export const MAX_STEPS = 5;
/** One button of the quick bar. Its steps are commands, checked when they are saved. */
export const MacroSchema = z.strictObject({
  id: IdSchema,
  name: z.string().trim().min(1).max(40),
  steps: z.array(z.record(z.string(), z.unknown())).min(1).max(MAX_STEPS),
});
export type Macro = z.infer<typeof MacroSchema>;

export const DiceLookSchema = z.strictObject({ body: ColorSchema, ink: ColorSchema });

/** What each person arranges for themselves. */
export const profileShape = {
  macros: z.array(MacroSchema).max(20).optional().describe("Their quick bar"),
  dice: DiceLookSchema.optional().describe("The colors of their dice"),
};

export const CampaignSchema = z.strictObject({
  id: z.literal("main").default("main"),
  name: name.default("Campaña"),
  /** Shown to players. */
  synopsis: longText,
  /** Only for the GM. */
  story: longText,
  gmNotes: longText,
  shows: ShowsSchema.optional().describe("What players see of the tokens that do not say it"),
  paused: z.boolean().optional().describe("Players cannot move or act on the map meanwhile"),
  bars: BarSchema.optional().describe(
    "When tokens draw their hit points, for those who may know them. Without it, when hurt",
  ),
  time: z
    .int()
    .min(0)
    .optional()
    .describe("Minutes since the first moment of the year 1. Without it, nobody counts the days"),
  calendar: CalendarSchema.optional().describe("Without it, the one that everybody knows"),
  sharesSight: z
    .boolean()
    .optional()
    .describe("Where the scene works out what they see, each player sees what the whole party does"),
  reactions: z
    .boolean()
    .optional()
    .describe("In a fight, the GM is told who could use their reaction. Players never are. On if missing"),
  modules: z.array(IdSchema).max(50).optional().describe("Those that are in use, by their folder"),
  /** The macros and the dice of the GM. */
  ...profileShape,
});

export const SceneSchema = z
  .strictObject({
    id: IdSchema,
    name,
    description: longText,
    gmNotes: longText,
    folder: FolderSchema,
    visible: z.boolean().default(false),
    columns: z.int().min(1).max(MAX_SQUARES).default(30),
    rows: z.int().min(1).max(MAX_SQUARES).default(20),
    grid: GridSchema.optional(),
    floor: z
      .strictObject({
        building: z.string().trim().min(1).max(60),
        level: z.int().min(-50).max(200),
      })
      .optional()
      .describe("Scenes of the same building are its floors, from the lowest level to the highest"),
    transition: z
      .enum(["fade", "iris", "slide", "none"])
      .optional()
      .describe("How the scene appears when somebody goes to it; without it, it fades in"),
    passWalls: z
      .boolean()
      .optional()
      .describe("Players can walk through walls, which otherwise stop them"),
    /** Image or video that covers the whole grid. */
    map2d: z.strictObject({ assetId: PictureFileSchema }).optional(),
    /**
     * GLB model. The scale is the squares that one unit of the model measures, and the rotation is
     * in degrees. The offset is where the origin of the model stands, in squares: x is the column,
     * y the row and z the height.
     */
    map3d: z
      .strictObject({
        assetId: ModelFileSchema,
        scale: z.number().positive().max(10_000).default(1),
        rotation: z.number().min(-360).max(360).default(0),
        offset: z.strictObject({ x: distance, y: distance, z: distance }).default({
          x: 0,
          y: 0,
          z: 0,
        }),
      })
      .optional(),
    fog: z.boolean().default(false),
    autoVision: z
      .boolean()
      .default(false)
      .describe(
        "With fog on, each player sees only what their own tokens see. Without it, the fog is " +
          "manual and only `revealed` counts",
      ),
    fogStyle: FogStyleSchema.optional().describe(
      "Look of the fog: any color of cloud, from black smoke to white mist, or plain darkness. " +
        "It hides the same whatever it looks like",
    ),
    light: z
      .enum(["bright", "dim", "dark"])
      .default("bright")
      .describe("Light of the whole scene for automatic vision; tokens can carry more"),
    daylight: z
      .boolean()
      .optional()
      .describe("Outdoors: its light follows the hour of the campaign instead of `light`"),
    playlistId: IdSchema.optional().describe("What sounds when the GM takes everybody there"),
    start: z
      .strictObject({
        x: z.int().min(0).max(MAX_SQUARES),
        y: z.int().min(0).max(MAX_SQUARES),
      })
      .optional()
      .describe("The square that everybody looks at when they arrive"),
    walls: z
      .array(WallSchema)
      .max(MAX_WALLS)
      .default([])
      .describe(
        "What blocks sight and light in automatic vision, between corners of the grid: 0,0 is " +
          "the top left corner of the first square. Never shown to players",
      ),
    /** One string per row; "1" marks a revealed square. Missing squares are covered. */
    revealed: z.array(z.string().regex(/^[01]*$/).max(MAX_SQUARES)).max(MAX_SQUARES).default([]),
  });
export type Scene = z.infer<typeof SceneSchema>;

export const TokenSchema = z.strictObject({
  id: IdSchema,
  sceneId: IdSchema,
  actor: ActorRefSchema.optional(),
  /** Public name; it can differ from the name of the NPC. */
  name,
  description: z
    .string()
    .max(20_000)
    .optional()
    .describe("Text for players; if missing, the description of its NPC"),
  gmNotes: z.string().max(20_000).optional().describe("Secrets that only the GM reads"),
  shows: ShowsSchema.optional().describe(
    "What players see when they look at it; if missing, what the campaign says",
  ),
  bar: BarSchema.optional().describe("When it draws its hit points, unlike the others"),
  /** Drawing for a token without an image, such as a chest. */
  emblem: z.string().regex(/^[a-z-]{1,40}$/).optional(),
  ...lookShape,
  rotation: z
    .int()
    .min(0)
    .max(359)
    .optional()
    .describe("Degrees that its model is turned clockwise. At 0, its front looks south"),
  fixed: z
    .boolean()
    .optional()
    .describe(
      "Part of the place, like a floor or a wall: it is not dragged, and players still see it " +
        "where they have already been",
    ),
  size: SizeSchema.default("medium"),
  area: z
    .strictObject({
      columns: z.int().min(1).max(MAX_SQUARES),
      rows: z.int().min(1).max(MAX_SQUARES),
    })
    .optional()
    .describe(
      "Only for floors, whose model begins with floor-: the squares that it covers from its " +
        "position, whatever its size and its rotation. Without it, a square by its size",
    ),
  record: IdSchema.optional().describe("Its free sheet, whose players move it"),
  follows: IdSchema.optional().describe("The token that it walks behind"),
  attachedTo: IdSchema.optional().describe("The token that takes it along when it moves or turns"),
  position: PositionSchema,
  hidden: z.boolean().default(false),
  /** Light that it gives off. A hidden marker with light works as a brazier. */
  light: LightRadiusSchema.optional(),
  sound: z
    .strictObject({
      assetId: SoundFileSchema,
      radius: z.int().min(5).max(1000).default(60).describe("Feet from where nobody hears it"),
      volume: volume(0.8),
    })
    .optional()
    .describe("It sounds around it, also when it is hidden, louder the nearer a character is"),
  image: ImageFileSchema.optional(),
  color: z.string().regex(/^#[0-9a-f]{6}$/i).default("#888888"),
});
export type Token = z.infer<typeof TokenSchema>;

export const TemplateSchema = z
  .strictObject({
    id: IdSchema,
    sceneId: IdSchema,
    name: z.string().max(60).default(""),
    shape: AreaShapeSchema,
    origin: z
      .strictObject({ x: distance, y: distance })
      .describe("Where it begins, in squares: 2.5 is the middle of the third one"),
    size: z.int().min(5).max(1000).describe("Feet: the radius, or how far it reaches"),
    width: z.int().min(5).max(200).optional().describe("Feet across, only for lines"),
    angle: z.number().min(0).max(360).optional().describe("Degrees clockwise; 0 points right"),
    tokenId: IdSchema.optional().describe("It goes wherever this token goes"),
    color: ColorSchema.default("#ff8a3c"),
    hidden: z.boolean().optional().describe("Only the GM sees it"),
    playerId: IdSchema.optional().describe("The player who placed it, and can move it"),
  })
  .describe("The area of a spell, drawn on the map");
export type Template = z.infer<typeof TemplateSchema>;

export const PlaylistSchema = z
  .strictObject({
    id: IdSchema,
    name,
    folder: FolderSchema,
    use: z
      .enum(["music", "ambience", "effects"])
      .default("music")
      .describe("Only one music sounds at a time; ambience goes on under it; effects sound once"),
    volume: volume(0.6),
    loop: z.boolean().default(true),
    shuffle: z.boolean().optional(),
    tracks: z
      .array(
        z.strictObject({
          id: IdSchema,
          name,
          assetId: SoundFileSchema,
          seconds: z.number().positive().max(36_000).describe("How long it is"),
        }),
      )
      .max(200)
      .default([]),
  })
  .describe("Sounds for the table. Players hear them, but never see their names");

/** Initiative of a scene; it shares the id of the scene. */
export const CombatSchema = z.strictObject({
  id: IdSchema,
  round: z.int().min(1).default(1),
  turn: z.int().min(0).default(0),
  /** Tokens that used a legendary action since the last change of turn. */
  acted: z.array(IdSchema).optional(),
  skipsFallen: z
    .boolean()
    .optional()
    .describe("Creatures without hit points lose their turn. Characters never do"),
  walked: z
    .record(IdSchema, z.int().min(0))
    .optional()
    .describe("Feet of its speed that each token spent since its turn began"),
  entries: z
    .array(z.strictObject({ tokenId: IdSchema, total: z.int(), dexterity: z.int().default(0) }))
    .default([]),
});

/** An assistant does what the GM does, except deciding who comes in. */
export const PLAYER_ROLES = ["player", "assistant"] as const;

export const PlayerSchema = z.strictObject({
  id: IdSchema,
  name,
  role: z.enum(PLAYER_ROLES).optional(),
  characterIds: z.array(IdSchema).default([]),
  ...profileShape,
});

/** Kinds that the GM and the AI agent edit directly. */
export const EDITABLE_SCHEMAS = {
  campaign: CampaignSchema,
  journal: JournalSchema,
  character: CharacterSchema,
  npc: NpcSchema,
  scene: SceneSchema,
  token: TokenSchema,
  combat: CombatSchema,
  template: TemplateSchema,
  region: RegionSchema,
  layer: LayerSchema,
  drawing: DrawingSchema,
  pin: PinSchema,
  playlist: PlaylistSchema,
  "random-table": RandomTableSchema,
  deck: DeckSchema,
  clock: ClockSchema,
  container: ContainerSchema,
  encounter: EncounterSchema,
  record: RecordSchema,
  item: ItemSchema,
  spell: SpellSchema,
  species: SpeciesSchema,
  class: ClassSchema,
  subclass: SubclassSchema,
  background: BackgroundSchema,
  feat: FeatSchema,
} as const;

export const ENTITY_SCHEMAS = { ...EDITABLE_SCHEMAS, player: PlayerSchema } as const;

/** Kinds that sheets are computed from. */
export const CONTENT_KINDS: ReadonlySet<Kind> = new Set([
  "item",
  "spell",
  "species",
  "class",
  "subclass",
  "background",
  "feat",
]);

export type EditableKind = keyof typeof EDITABLE_SCHEMAS;
export type Kind = keyof typeof ENTITY_SCHEMAS;
export type EntityOf<K extends Kind> = z.infer<(typeof ENTITY_SCHEMAS)[K]>;

export const EDITABLE_KINDS = Object.keys(EDITABLE_SCHEMAS) as [EditableKind, ...EditableKind[]];
export const KINDS = Object.keys(ENTITY_SCHEMAS) as [Kind, ...Kind[]];
