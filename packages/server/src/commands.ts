import {
  AbilitySchema,
  ActiveEffectSchema,
  CoverSchema,
  ConditionSchema,
  DAMAGE_PARTS,
  FORM_KINDS,
  FormulaSchema,
  IdSchema,
  ImageFileSchema,
  LightRadiusSchema,
  RolledDamageTypeSchema,
  SkillSchema,
  WALL_KINDS,
} from "@gvvtt/rules";
import { z } from "zod";
import { chatShape } from "./chat";
import {
  ActorRefSchema,
  DiceLookSchema,
  EDITABLE_KINDS,
  PositionSchema,
  PLAYER_ROLES,
  profileShape,
  TemplateSchema,
  WallSchema,
} from "./entities";
import { LOG_CATEGORIES } from "./log";
import { CARGO_KINDS } from "./cargo";
import { DrawingSchema, MAX_SQUARES, StretchSchema } from "./places";
import { RealDiceSchema } from "./real-dice";
import { TestSchema } from "./trials";

const CargoSchema = z.strictObject({ kind: z.enum(CARGO_KINDS), id: IdSchema });
/** Some squares of a scene. */
const AreaSchema = z.strictObject({
  x: z.int().min(0),
  y: z.int().min(0),
  width: z.int().min(1).max(MAX_SQUARES),
  height: z.int().min(1).max(MAX_SQUARES),
});
const EditableKindSchema = z.enum(EDITABLE_KINDS);
const DataSchema = z.record(z.string(), z.unknown());
const HolderSchema = z.union([z.literal(":gm"), IdSchema]);
const change = z.int().min(-1_000_000).max(1_000_000).optional();
const exchangeShape = {
  containerId: IdSchema,
  /** What goes from one side to the other. */
  entryId: IdSchema,
  characterId: IdSchema,
  quantity: z.int().min(1).max(100_000).default(1),
};
const amount = z.int().min(0).max(10_000);

const RollOptionsSchema = z.strictObject({
  advantage: z.boolean().optional(),
  disadvantage: z.boolean().optional(),
  bonus: FormulaSchema.optional(),
  ignoreConditions: z.array(ConditionSchema).optional(),
  /** Of the target of an attack instead of what the map says, or of whoever saves with Dexterity. */
  cover: CoverSchema.optional(),
});

export const AttackSpecSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("weapon"),
    entryId: IdSchema,
    twoHanded: z.boolean().optional(),
    offHand: z.boolean().optional(),
    thrown: z.boolean().optional(),
    ability: AbilitySchema.optional(),
  }),
  z.strictObject({ kind: z.literal("unarmed") }),
  z.strictObject({ kind: z.literal("action"), actionId: IdSchema }),
  z.strictObject({
    kind: z.literal("spell"),
    spellId: IdSchema,
    slotLevel: z.int().min(1).max(9).optional(),
  }),
]);
export type AttackSpec = z.infer<typeof AttackSpecSchema>;

const rollShape = {
  actor: ActorRefSchema,
  /** Toggled features to use for this roll, such as sneak-attack. */
  activate: z.array(IdSchema).optional(),
  options: RollOptionsSchema.optional(),
  /** Only the GM sees the roll. */
  secret: z.boolean().optional(),
  tokenId: IdSchema.optional(),
  dice: RealDiceSchema,
};

const attackShape = {
  ...rollShape,
  attack: AttackSpecSchema,
  targetTokenId: IdSchema.optional(),
};

/** The GM sees the result, and whoever rolled it does not. */
const blind = z.boolean().optional();

/** One of the two: a creature of the program, or one of the table. */
const creatureShape = { creatureId: IdSchema.optional(), npcId: IdSchema.optional() };

/** Damage and healing have no d20, so only a bonus makes sense. */
const BonusOnlySchema = z.strictObject({ bonus: FormulaSchema.optional() });

const NewEntitySchema = z.strictObject({ kind: EditableKindSchema, data: DataSchema });

const updateShape = {
  kind: EditableKindSchema,
  id: IdSchema,
  /** Replaces each given top-level field. */
  patch: DataSchema.default({}),
  /** Optional fields to clear. */
  unset: z.array(z.string()).optional(),
};

/** Whether equal creatures share one roll of initiative, as the manual says. */
const together = z.boolean().optional();

const moveShape = { tokenId: IdSchema, path: z.array(PositionSchema).min(1).max(500) };

/** A place of the map, in squares. It can be anywhere inside one. */
const PointSchema = z.strictObject({
  x: z.number().min(0).max(MAX_SQUARES),
  y: z.number().min(0).max(MAX_SQUARES),
});

export const CommandSchema = z.discriminatedUnion("type", [
  NewEntitySchema.extend({
    type: z.literal("entity.create"),
    /** Takes the place of the one in the trash with the same id. Only for the GM. */
    replaceDeleted: z.boolean().optional(),
  }),
  z.strictObject({
    type: z.literal("entity.create-many"),
    entities: z.array(NewEntitySchema).min(1).max(200),
    /** Walls for a scene that already exists, as part of the same change. */
    walls: z
      .strictObject({ sceneId: IdSchema, walls: z.array(WallSchema).min(1).max(100) })
      .optional(),
  }),
  z.strictObject({
    type: z.literal("entity.update"),
    ...updateShape,
  }),
  z.strictObject({
    type: z.literal("entity.delete"),
    kind: EditableKindSchema,
    id: IdSchema,
    /**
     * With a token, also its creature when no other token uses it. With a character or a creature,
     * also its tokens.
     */
    related: z.boolean().optional(),
  }),
  z.strictObject({
    type: z.literal("entity.update-many"),
    updates: z.array(z.strictObject(updateShape)).min(1).max(200),
  }),
  z.strictObject({
    type: z.literal("entity.delete-many"),
    entities: z
      .array(z.strictObject({ kind: EditableKindSchema, id: IdSchema }))
      .min(1)
      .max(200),
    related: z.boolean().optional(),
  }),
  z.strictObject({
    type: z.literal("entity.copy"),
    kind: EditableKindSchema,
    id: IdSchema,
    /** Without it, the same name with a number. */
    name: z.string().min(1).max(120).optional(),
  }),
  z.strictObject({ type: z.literal("entity.restore"), kind: EditableKindSchema, id: IdSchema }),
  z.strictObject({ type: z.literal("history.undo"), changeId: z.int().positive().optional() }),

  z.strictObject({ type: z.literal("player.invite"), name: z.string().min(1).max(120) }),
  z.strictObject({ type: z.literal("player.new-key"), playerId: IdSchema }),
  z.strictObject({
    type: z.literal("player.update"),
    playerId: IdSchema,
    patch: z.strictObject({
      name: z.string().min(1).max(120).optional(),
      role: z.enum(PLAYER_ROLES).optional(),
      /** Every character this player controls. */
      characterIds: z.array(IdSchema).max(50).optional(),
    }),
  }),
  z.strictObject({ type: z.literal("player.remove"), playerId: IdSchema }),
  z.strictObject({
    type: z.literal("profile.set"),
    macros: profileShape.macros,
    /** `null` goes back to the dice of the table. */
    dice: DiceLookSchema.nullable().optional(),
  }),

  z.strictObject({ type: z.literal("token.move"), ...moveShape }),
  z.strictObject({
    type: z.literal("token.move-many"),
    moves: z.array(z.strictObject(moveShape)).min(1).max(200),
  }),
  z.strictObject({
    type: z.literal("token.copy"),
    tokenIds: z.array(IdSchema).min(1).max(200),
    /** Where the copies go; it can be another scene. */
    sceneId: IdSchema,
    /** The top left corner of the whole group. */
    at: z.strictObject({ x: z.int().min(0), y: z.int().min(0) }),
  }),
  z.strictObject({
    type: z.literal("signal.ping"),
    sceneId: IdSchema,
    at: PointSchema,
    /** Everybody looks there. Only for the GM. */
    pull: z.boolean().optional(),
  }),
  z.strictObject({
    type: z.literal("signal.ruler"),
    sceneId: IdSchema,
    /** None when the measuring is over. */
    points: z.array(PointSchema).max(50),
  }),
  /** Asks everybody to stop for a moment, without saying who asks. */
  z.strictObject({ type: z.literal("signal.stop") }),
  z.strictObject({
    type: z.literal("signal.show"),
    title: z.string().min(1).max(200),
    text: z.string().max(20_000).optional(),
    assetId: ImageFileSchema.optional(),
    /** Without it, every player. */
    to: z.array(IdSchema).min(1).max(50).optional(),
  }),
  z.strictObject({
    type: z.literal("table.roll"),
    tableId: IdSchema,
    secret: z.boolean().optional(),
  }),
  /** Every card back in the deck, in another order. */
  z.strictObject({ type: z.literal("deck.shuffle"), deckId: IdSchema }),
  z.strictObject({
    type: z.literal("deck.draw"),
    deckId: IdSchema,
    count: z.int().min(1).max(20).default(1),
    /** Only for the GM, who can deal to somebody else. */
    to: HolderSchema.optional(),
  }),
  z.strictObject({
    type: z.literal("deck.play"),
    deckId: IdSchema,
    cardId: IdSchema,
    /** Goes away without anybody seeing it. */
    quiet: z.boolean().optional(),
  }),
  z.strictObject({ type: z.literal("container.take"), ...exchangeShape }),
  z.strictObject({ type: z.literal("container.put"), ...exchangeShape }),
  z.strictObject({
    type: z.literal("container.coins"),
    containerId: IdSchema,
    characterId: IdSchema,
    /** Negative to put them inside. */
    currency: z.strictObject({ cp: change, sp: change, ep: change, gp: change, pp: change }),
  }),
  z.strictObject({
    type: z.literal("container.split"),
    containerId: IdSchema,
    characterIds: z.array(IdSchema).min(1).max(50),
  }),
  z.strictObject({
    type: z.literal("party.experience"),
    characterIds: z.array(IdSchema).min(1).max(50),
    /** For each one. */
    experience: z.int().min(-1_000_000).max(1_000_000),
  }),
  z.strictObject({
    type: z.literal("party.rest"),
    characterIds: z.array(IdSchema).min(1).max(50),
    rest: z.enum(["short", "long"]),
    /** Whether the hours of the rest go by, for the GM. */
    takesTime: z.boolean().default(false),
  }),
  /** Takes everybody to a scene, with its music. */
  z.strictObject({ type: z.literal("scene.open"), sceneId: IdSchema }),
  z.strictObject({
    type: z.literal("time.advance"),
    minutes: z.int().min(-5_256_000).max(5_256_000),
  }),
  z.strictObject({ type: z.literal("chat.say"), ...chatShape }),
  z.strictObject({ type: z.literal("chat.remove"), messageId: z.int().positive() }),
  z.strictObject({
    type: z.literal("sound.start"),
    playlistId: IdSchema,
    /** The first one that sounds. */
    trackId: IdSchema.optional(),
  }),
  z.strictObject({
    type: z.literal("sound.stop"),
    /** Without it, everything. */
    playlistId: IdSchema.optional(),
  }),
  /** Once, for whoever is there. */
  z.strictObject({ type: z.literal("sound.effect"), playlistId: IdSchema, trackId: IdSchema }),
  z.strictObject({
    type: z.literal("fog.set"),
    sceneId: IdSchema,
    area: AreaSchema,
    revealed: z.boolean(),
  }),
  z.strictObject({
    type: z.literal("token.light"),
    tokenId: IdSchema,
    /** Without it, the token gives off no light. */
    light: LightRadiusSchema.optional(),
  }),
  /** Whether somebody already used their reaction, which they have back when their turn begins. */
  z.strictObject({
    type: z.literal("reaction.spend"),
    sceneId: IdSchema,
    tokenId: IdSchema,
    spent: z.boolean().default(true),
  }),
  z.strictObject({
    type: z.literal("reaction.dismiss"),
    reactionId: z.string().min(1).max(80),
    /** Without it, for everybody. */
    tokenId: IdSchema.optional(),
  }),
  z.strictObject({
    type: z.literal("token.follow"),
    /** They walk in a line, in this order. */
    tokenIds: z.array(IdSchema).min(1).max(50),
    /** Without it, they stop following. */
    leaderId: IdSchema.optional(),
  }),
  /** What goes along with a token when it moves or turns, such as the crew and the sails of a ship. */
  z.strictObject({
    type: z.literal("token.attach"),
    carrierId: IdSchema,
    /** Without them, whatever is inside the box. */
    things: z.array(CargoSchema).min(1).max(200).optional(),
    /** Without it either, whatever is on top of the token. The squares are those of the scene. */
    area: AreaSchema.optional(),
  }),
  z.strictObject({
    type: z.literal("token.detach"),
    /** All that this token carries. */
    carrierId: IdSchema.optional(),
    things: z.array(CargoSchema).min(1).max(200).optional(),
  }),
  /** What the scene looks like from a token, for the GM. */
  z.strictObject({ type: z.literal("token.look"), tokenId: IdSchema }),
  z.strictObject({
    type: z.literal("creature.roll-hit-points"),
    npcIds: z.array(IdSchema).min(1).max(100),
  }),
  z.strictObject({
    type: z.literal("wall.place"),
    sceneId: IdSchema,
    /** Each one takes the place of what was drawn along the same stretch. */
    walls: z.array(WallSchema).min(1).max(100),
  }),
  StretchSchema.extend({ type: z.literal("wall.erase"), sceneId: IdSchema }),
  /** Changes at once every wall and door that is wholly inside, also along the edge. */
  z
    .strictObject({
      type: z.literal("wall.edit"),
      sceneId: IdSchema,
      area: AreaSchema,
      kind: z.enum(["wall", ...WALL_KINDS]).optional().describe("Of those that are not doors"),
      door: z.enum(["open", "closed"]).optional().describe("How the doors are left"),
      locked: z.boolean().optional().describe("Only for doors"),
      secret: z.boolean().optional().describe("Only for doors"),
      erase: z.literal(true).optional().describe("Removes them all, whatever else it says"),
    })
    .refine(
      ({ type, sceneId, area, ...changes }) => Object.values(changes).some((one) => one !== undefined),
      "Nothing to change",
    ),
  StretchSchema.extend({
    type: z.literal("door.set"),
    sceneId: IdSchema,
    open: z.boolean(),
  }),
  z.strictObject({
    type: z.literal("hp.adjust"),
    actor: ActorRefSchema,
    damage: amount.optional(),
    healing: amount.optional(),
    temporary: amount.optional(),
  }),
  z.strictObject({
    type: z.literal("hp.apply"),
    targets: z
      .array(z.strictObject({ tokenId: IdSchema, part: z.enum(DAMAGE_PARTS).default("full") }))
      .min(1)
      .max(100),
    /** Each target takes it as its resistances say. */
    damage: z
      .array(z.strictObject({ amount, type: RolledDamageTypeSchema.optional() }))
      .max(20)
      .default([]),
    healing: amount.optional(),
  }),
  z.strictObject({
    type: z.literal("effect.apply"),
    tokenIds: z.array(IdSchema).max(100).default([]),
    /** Those who are not on the map. */
    actors: z.array(ActorRefSchema).max(100).default([]),
    effect: ActiveEffectSchema.omit({ id: true }),
    /** The spell that causes it. A player who reaches others takes the effect from the manual. */
    spellId: IdSchema.optional(),
  }),
  z.strictObject({
    type: z.literal("effect.remove"),
    actor: ActorRefSchema,
    effectId: IdSchema,
  }),
  z.strictObject({
    type: z.literal("concentration.set"),
    actor: ActorRefSchema,
    /** Without it, the concentration ends, and what depends on it too. */
    on: z
      .strictObject({ name: z.string().trim().min(1).max(120), spellId: IdSchema.optional() })
      .optional(),
  }),
  z.strictObject({
    type: z.literal("request.open"),
    sceneId: IdSchema,
    tokenIds: z.array(IdSchema).min(1).max(100),
    /** A spell or an action with a saving throw, which tells the rest. */
    from: z.strictObject({ actor: ActorRefSchema, attack: AttackSpecSchema }).optional(),
    test: TestSchema.optional(),
    dc: z.int().min(1).max(40).optional(),
    label: z.string().max(120).default(""),
    showsDc: z.boolean().default(false),
    blind,
  }),
  z.strictObject({
    type: z.literal("request.roll"),
    requestId: IdSchema,
    /** Without one, everybody who has not rolled yet. */
    tokenId: IdSchema.optional(),
    options: RollOptionsSchema.optional(),
    /** Only when one token rolls. */
    dice: RealDiceSchema,
  }),
  z.strictObject({ type: z.literal("request.close"), requestId: IdSchema }),
  z.strictObject({
    type: z.literal("template.put"),
    template: TemplateSchema.omit({ id: true, playerId: true }).extend({ id: IdSchema.optional() }),
  }),
  z.strictObject({ type: z.literal("template.remove"), templateId: IdSchema }),
  z.strictObject({
    type: z.literal("drawing.put"),
    drawing: DrawingSchema.omit({ id: true, playerId: true, attachedTo: true }).extend({ id: IdSchema.optional() }),
  }),
  z.strictObject({
    type: z.literal("drawing.remove"),
    drawingIds: z.array(IdSchema).min(1).max(1000),
  }),
  z.strictObject({
    type: z.literal("condition.set"),
    actor: ActorRefSchema,
    add: z.array(ConditionSchema).default([]),
    remove: z.array(ConditionSchema).default([]),
    /** States that are not in the manual. */
    addStatuses: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
    removeStatuses: z.array(z.string()).default([]),
    exhaustion: z.int().min(0).max(6).optional(),
  }),
  z.strictObject({
    type: z.literal("form.take"),
    characterId: IdSchema,
    kind: z.enum(FORM_KINDS),
    ...creatureShape,
    /** Whose concentration keeps it. */
    keptBy: ActorRefSchema.optional(),
  }),
  z.strictObject({ type: z.literal("form.leave"), characterId: IdSchema }),
  z.strictObject({
    type: z.literal("creature.summon"),
    ...creatureShape,
    /** Who calls them. If it is a character, its player controls them too. */
    by: ActorRefSchema.optional(),
    count: z.int().min(1).max(20).default(1),
    name: z.string().trim().min(1).max(120).optional(),
    sceneId: IdSchema,
    at: PointSchema,
    /** They leave when whoever called them loses their concentration. */
    concentration: z.boolean().optional(),
  }),
  z.strictObject({
    type: z.literal("creature.dismiss"),
    npcIds: z.array(IdSchema).min(1).max(50),
  }),
  /** Gathers half of what was shot. */
  z.strictObject({ type: z.literal("ammunition.recover"), characterId: IdSchema }),
  z.strictObject({
    type: z.literal("legendary.spend"),
    npcId: IdSchema,
    actionId: IdSchema.optional(),
    /** The fight it acts in, for a creature that fights in several scenes at once. */
    sceneId: IdSchema.optional(),
    /** On whom it is shown on the map. */
    targetTokenId: IdSchema.optional(),
  }),
  z.strictObject({ type: z.literal("legendary.resist"), npcId: IdSchema }),
  z.strictObject({
    type: z.literal("log.query"),
    categories: z.array(z.enum(LOG_CATEGORIES)).optional(),
    by: z.enum(["gm", "players"]).optional(),
    /** What a player did, and what happened to their characters. */
    playerId: IdSchema.optional(),
    text: z.string().max(200).optional(),
    /** From where to go on: the `next` of the previous page. */
    cursor: z.string().max(100).optional(),
    limit: z.int().min(1).max(100).default(50),
  }),

  z.strictObject({
    type: z.literal("combat.start"),
    sceneId: IdSchema,
    tokenIds: z.array(IdSchema).min(1).max(100),
    skipsFallen: z.boolean().optional(),
    together,
  }),
  z.strictObject({ type: z.literal("combat.next"), sceneId: IdSchema }),
  z.strictObject({ type: z.literal("combat.previous"), sceneId: IdSchema }),
  z.strictObject({
    type: z.literal("combat.join"),
    sceneId: IdSchema,
    /** Whoever is already fighting keeps their place. */
    tokenIds: z.array(IdSchema).min(1).max(100),
    together,
  }),
  z.strictObject({ type: z.literal("combat.leave"), sceneId: IdSchema, tokenId: IdSchema }),
  z.strictObject({ type: z.literal("combat.turn"), sceneId: IdSchema, tokenId: IdSchema }),
  z.strictObject({
    type: z.literal("combat.place"),
    sceneId: IdSchema,
    tokenId: IdSchema,
    /** Another result, which puts everybody in order again. */
    total: z.int().min(-100).max(1000).optional(),
    /** A place chosen by hand, from 0, whatever the results say. */
    index: z.int().min(0).max(200).optional(),
  }),
  z.strictObject({ type: z.literal("combat.end"), sceneId: IdSchema }),

  z.strictObject({ type: z.literal("roll.test"), ...rollShape, blind, test: TestSchema }),
  z.strictObject({ type: z.literal("roll.attack"), ...attackShape }),
  z.strictObject({
    type: z.literal("roll.damage"),
    ...attackShape,
    options: BonusOnlySchema.optional(),
    critical: z.boolean().default(false),
    /** The request whose results tell who takes it. */
    requestId: IdSchema.optional(),
  }),
  z.strictObject({
    type: z.literal("roll.healing"),
    ...rollShape,
    options: BonusOnlySchema.optional(),
    spellId: IdSchema,
    slotLevel: z.int().min(1).max(9).optional(),
  }),
  z.strictObject({
    type: z.literal("roll.formula"),
    formula: FormulaSchema,
    label: z.string().max(120).default(""),
    secret: z.boolean().optional(),
    blind,
    dice: RealDiceSchema,
  }),
  z.strictObject({
    type: z.literal("roll.again"),
    /** A test or an attack of a character, whose heroic inspiration pays for it. */
    rollId: z.int().min(1),
    dice: RealDiceSchema,
  }),
  /** How the d20s of each one have fallen. */
  z.strictObject({ type: z.literal("dice.statistics") }),
  z.strictObject({
    type: z.literal("ability.use"),
    actor: ActorRefSchema,
    /** A feature or feat of a character, or an action or trait of a creature. */
    abilityId: IdSchema,
    tokenId: IdSchema.optional(),
    targetTokenId: IdSchema.optional(),
    /** Only the GM and whoever uses it see it on the map. */
    secret: z.boolean().optional(),
  }),
  z.strictObject({
    type: z.literal("spell.cast"),
    /** Who casts it: a character, or a creature. */
    characterId: IdSchema.optional(),
    npcId: IdSchema.optional(),
    spellId: IdSchema,
    slotLevel: z.int().min(1).max(9).optional(),
    /** Uses a pact magic slot. */
    pact: z.boolean().default(false),
    /** Rituals and free castings spend nothing. */
    free: z.boolean().default(false),
    /** Who casts it on the map, and on whom: only to show it. */
    tokenId: IdSchema.optional(),
    targetTokenId: IdSchema.optional(),
    /** Only the GM and whoever casts it see it on the map. */
    secret: z.boolean().optional(),
  }),
]);

/** What a button of the quick bar can do. */
const MACRO_STEPS: ReadonlySet<string> = new Set([
  "roll.test",
  "roll.attack",
  "roll.damage",
  "roll.healing",
  "roll.formula",
  "ability.use",
  "spell.cast",
]);
export const isMacroStep = ({ type }: { type?: unknown }): boolean =>
  typeof type === "string" && MACRO_STEPS.has(type);

/** What callers send; missing optional fields get their defaults. */
export type Command = z.input<typeof CommandSchema>;
export type ParsedCommand = z.infer<typeof CommandSchema>;
export type CommandOf<Type extends ParsedCommand["type"]> = Extract<ParsedCommand, { type: Type }>;
