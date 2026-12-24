import { FORM_KINDS, isFloor, matchesSearch, squaresOf, tokenOfProp } from "@gvvtt/rules";
import { npcFromMonster, SPANISH_BESTIARY } from "@gvvtt/rules/bestiary";
import {
  CREATURE_VARIANTS,
  ORIGINAL_CREATURES,
  PREFABS,
  SHELVES,
  PROPS,
  prefabArea,
  prefabAt,
  variantOfCreature,
} from "@gvvtt/rules/workshop";
import {
  type Actor,
  Campaigns,
  type Command,
  hallOf,
  EDITABLE_KINDS,
  EDITABLE_SCHEMAS,
  type EditableKind,
  Table,
  TableError,
} from "@gvvtt/server";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

/** The agent has the permissions of the GM; its name marks its changes in the history. */
const AGENT: Actor = { role: "gm", name: "IA" };

const INSTRUCTIONS = `Edits one D&D 5e (2024 rules) campaign on a virtual tabletop.
Start with get_campaign_overview. Before creating a kind for the first time, call describe_kind.
Changes appear at the table immediately, and undo_change reverts them.
Create related content in one create_entities call, in dependency order: a scene and an NPC come
before the token that places the NPC in the scene. Hidden tokens, "gmNotes" and journal entries
with visibility "gm" are never shown to players. A scene with "fog" and "autoVision" shows each
player only what their own tokens see: give it "walls", doors included, and use tokens with "light"
for torches and braziers. The "fogStyle" of a scene sets the color of its clouds. Players read the
"description" of a token, item, spell or feat, never its "gmNotes"; "shows" of a token, or of the
campaign for all of them, lists what else they learn, such as "armor-class". The "rarity" of an
item only gives players the color of its name. An NPC with "legendary" acts between turns.
To furnish a scene, use search_props: add_prefab builds a whole place, such as a tavern, with its
walls and doors, and add_props puts single things, people and particles, all with a model in 2D
and 3D. The "model" of a character, an NPC or a token is how it looks: the id of a prop, or of a
creature of search_monsters after "creature-".
The "content" of a journal entry is Markdown: [[Title]] links to another entry or to something with
that name, [[/r 1d20+3]] is a roll, and what goes between a line ":::secreto" and a line ":::" is
only for the GM until they reveal it. A "container" holds loot, or sells it with "use" "shop"; an
"encounter" is a group of NPCs ready for the map. Players see containers, decks and random tables
only when "open", and so are a "clock", which fills from 0 to its "segments". The "quest" of an entry has
goals, and players never read the "hidden" ones. The "time" of the campaign and of an entry is in minutes since the first day.
Over the map of a scene, a "layer" is an image or a video, such as a roof with "above"; a "pin" opens
a journal entry; a "drawing" is a line, a shape or a text. A "region" is only seen by the GM and makes
things happen to whoever enters, leaves or begins their turn there: traps, stairs with "teleport" to
another scene, difficult ground. A scene with "daylight" takes its light from the hour of the campaign, and "start" is
the square that everybody looks at first. "recharge" in an action of an NPC is the least result of the
d6 that brings it back. An item has "charges". Scenes with the same "building" in their "floor" are its floors.
A "record" is a free sheet, for other games or for what the sheets of D&D do not have: its "fields"
can be rolls such as 1d20 + [Fuerza], which use the number of the field with that label.
"take_form" turns a character into a beast or another creature, and "summon_creatures" brings the ones
that somebody calls. "attachedTo", with the id of a token such as a ship, makes tokens, walls, layers,
drawings, pins and regions move and turn with it. An action of an NPC with the kind "reaction" should
begin its text with "Detonante: ... Respuesta: ...", which tells the GM when to use it. An NPC casts what its text says, or what its "spellcasting" lists.
Text for players should be in the language of the campaign.`;

const Kind = z
  .enum(EDITABLE_KINDS)
  .describe(
    "campaign has the single id main; journal holds story entries; combat is the initiative " +
      "of a scene; item, spell, species, class, subclass, background and feat are custom content",
  );
const Id = z.string().describe("Lowercase id, such as goblin-boss");
const Data = z.record(z.string(), z.unknown());

/** Kinds that also have built-in definitions, with their place in the rules content. */
const BUILT_IN = {
  item: "items",
  spell: "spells",
  species: "species",
  class: "classes",
  subclass: "subclasses",
  background: "backgrounds",
  feat: "feats",
} as const satisfies Partial<Record<EditableKind, string>>;

/** Those of the manual and our own. */
const CREATURES = [...SPANISH_BESTIARY, ...ORIGINAL_CREATURES];

const isBuiltIn = (kind: EditableKind): kind is keyof typeof BUILT_IN => kind in BUILT_IN;

const labelOf = (entity: { id: string; name?: string; title?: string }) => ({
  id: entity.id,
  name: entity.name ?? entity.title ?? entity.id,
});

const withoutDescriptions = (sheet: object): unknown =>
  JSON.parse(JSON.stringify(sheet, (key, value) => (key === "description" ? undefined : value)));

/** Every request finds the campaign that the agent opened last, or the first one. */
export function createCampaignMcpHandler(where: Table | Campaigns) {
  const hall = where instanceof Table ? hallOf(where) : where;
  let opened = "";
  const choice = {
    current: () => (hall.get(opened) ? opened : (hall.ids()[0] ?? "")),
    open: (id: string) => {
      opened = id;
    },
  };
  return createMcpHandler(() =>
    createCampaignMcpServer(
      hall.get(choice.current()) as Table,
      where instanceof Campaigns ? { campaigns: where, ...choice } : undefined,
    ),
  );
}

interface Desk {
  campaigns: Campaigns;
  current(): string;
  open(id: string): void;
}

export function createCampaignMcpServer(table: Table, desk?: Desk): McpServer {
  const server = new McpServer(
    { name: "gvvtt", version: "0.1.0" },
    { capabilities: { tools: {} }, instructions: INSTRUCTIONS },
  );

  const reply = (run: () => unknown) => {
    try {
      const text = JSON.stringify(run());
      return { content: [{ type: "text" as const, text }] };
    } catch (error) {
      if (!(error instanceof TableError)) throw error;
      const text = `${error.code}: ${error.message}`;
      return { content: [{ type: "text" as const, text }], isError: true };
    }
  };
  const execute = (command: Command) => reply(() => table.execute(AGENT, command));

  const readOnly = { readOnlyHint: true, openWorldHint: false };
  const reversible = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };

  server.registerTool(
    "get_campaign_overview",
    {
      description:
        "Returns the campaign texts and the id and name of everything created for it, by kind.",
      inputSchema: z.object({}),
      annotations: readOnly,
    },
    async () =>
      reply(() => ({
        campaign: table.store.get("campaign", "main"),
        entities: Object.fromEntries(
          EDITABLE_KINDS.filter((kind) => kind !== "campaign").map((kind) => [
            kind,
            table.store.list(kind).map(labelOf),
          ]),
        ),
        players: table.store
          .list("player")
          .map(({ id, name, characterIds }) => ({ id, name, characterIds })),
      })),
  );

  if (desk) {
    const { campaigns, current, open } = desk;
    server.registerTool(
      "list_campaigns",
      {
        description: "Lists the campaigns of this server. The other tools work on the open one.",
        inputSchema: z.object({}),
        annotations: readOnly,
      },
      async () =>
        reply(() => campaigns.list().map((one) => ({ ...one, open: one.id === current() }))),
    );
    server.registerTool(
      "open_campaign",
      {
        description:
          "Chooses the campaign that the other tools read and change from now on. People at the " +
          "table stay where they are.",
        inputSchema: z.object({ id: Id }),
        annotations: reversible,
      },
      async ({ id }) =>
        reply(() => {
          if (!campaigns.get(id)) throw new TableError("not-found", `There is no campaign "${id}"`);
          open(id);
          return { id };
        }),
    );
    server.registerTool(
      "back_up_campaign",
      {
        description: "Keeps a copy of the open campaign, which the GM can go back to from the page.",
        inputSchema: z.object({}),
        annotations: reversible,
      },
      async () => reply(() => campaigns.backUp(current())),
    );
  }

  server.registerTool(
    "describe_kind",
    {
      description: "Returns the JSON Schema of the data that a kind of entity accepts.",
      inputSchema: z.object({ kind: Kind }),
      annotations: readOnly,
    },
    async ({ kind }) =>
      reply(() => z.toJSONSchema(EDITABLE_SCHEMAS[kind], { io: "input", unrepresentable: "any" })),
  );

  server.registerTool(
    "list_entities",
    {
      description:
        "Lists the id and name of entities of a kind, including the built-in SRD content that " +
        "characters can reference. The query is words of the name or id; give one for items and " +
        "spells, which are more than a thousand. The creatures of the manual are not here: use " +
        "search_monsters.",
      inputSchema: z.object({ kind: Kind, query: z.string().optional() }),
      annotations: readOnly,
    },
    async ({ kind, query }) =>
      reply(() => {
        const custom = table.store.list(kind).map((entity) => ({
          ...labelOf(entity),
          source: "campaign",
        }));
        const customIds = new Set(custom.map(({ id }) => id));
        const builtIn = isBuiltIn(kind)
          ? [...table.content()[BUILT_IN[kind]].values()]
              .filter(({ id }) => !customIds.has(id))
              .map((entity) => ({ ...labelOf(entity), source: "srd" }))
          : [];
        return [...custom, ...builtIn].filter(({ id, name }) =>
          matchesSearch(`${id} ${name}`, query ?? ""),
        );
      }),
  );

  server.registerTool(
    "get_entity",
    {
      description:
        "Returns one entity with all its fields. Characters and NPCs also include the derived " +
        "sheet, with the origin of every number. The sheet omits the descriptions of features, " +
        "spells and items, which are long; ask for them with withDescriptions.",
      inputSchema: z.object({ kind: Kind, id: Id, withDescriptions: z.boolean().optional() }),
      annotations: readOnly,
    },
    async ({ kind, id, withDescriptions }) =>
      reply(() => {
        const entity =
          table.store.get(kind, id) ??
          (isBuiltIn(kind) ? table.content()[BUILT_IN[kind]].get(id) : undefined);
        if (!entity) throw new TableError("not-found", `There is no ${kind} "${id}"`);
        const isActor = kind === "character" || kind === "npc";
        if (!isActor) return { entity };
        const sheet = table.sheet({ kind, id });
        return { entity, sheet: withDescriptions ? sheet : withoutDescriptions(sheet) };
      }),
  );

  server.registerTool(
    "create_entities",
    {
      description:
        "Creates up to 200 entities as one change: either all are created or none. The id is " +
        "optional and comes from the name. Warnings list references to content that is missing.",
      inputSchema: z.object({
        entities: z.array(z.object({ kind: Kind, data: Data })).min(1).max(200),
      }),
      annotations: reversible,
    },
    async ({ entities }) => execute({ type: "entity.create-many", entities }),
  );

  server.registerTool(
    "search_monsters",
    {
      description:
        "Finds creatures of the SRD, and some original ones, by words of their Spanish name, " +
        "English id or type, such as " +
        '"dragon rojo", "goblin" or "bestia". add_monsters puts them in the campaign.',
      inputSchema: z.object({
        query: z.string().default(""),
        minChallenge: z.number().min(0).max(30).default(0),
        maxChallenge: z.number().min(0).max(30).default(30),
      }),
      annotations: readOnly,
    },
    async ({ query, minChallenge, maxChallenge }) =>
      reply(() =>
        CREATURES.filter(
          ({ id, name, creatureType, challengeRating }) =>
            challengeRating >= minChallenge &&
            challengeRating <= maxChallenge &&
            matchesSearch(`${id} ${name} ${creatureType}`, query),
        ).map(({ id, name, creatureType, challengeRating }) => ({
          monsterId: id,
          name,
          creatureType,
          challengeRating,
        })),
      ),
  );

  server.registerTool(
    "add_monsters",
    {
      description:
        "Creates an NPC from each creature of search_monsters, with its whole stat block, as one change. " +
        "Repeat a monster to have several, each with its own hit points. Returns the ids of the " +
        "new NPCs, which tokens and update_entity use.",
      inputSchema: z.object({
        monsters: z
          .array(
            z.object({
              monsterId: Id,
              name: z.string().min(1).max(120).optional().describe("Replaces the manual's name"),
              variants: z
                .array(z.enum(CREATURE_VARIANTS.map(({ id }) => id) as [string, ...string[]]))
                .default([])
                .describe("Templates to apply on top, which can be combined"),
            }),
          )
          .min(1)
          .max(50),
      }),
      annotations: reversible,
    },
    async ({ monsters }) =>
      reply(() => {
        const entities = monsters.map(({ monsterId, name, variants }) => {
          const monster = CREATURES.find(({ id }) => id === monsterId);
          if (!monster) throw new TableError("not-found", `There is no monster "${monsterId}"`);
          const npc = variants.length
            ? variantOfCreature(monster, variants)
            : npcFromMonster(monster);
          return { kind: "npc" as const, data: { ...npc, ...(name ? { name } : {}) } };
        });
        return table.execute(AGENT, { type: "entity.create-many", entities });
      }),
  );

  server.registerTool(
    "search_props",
    {
      description:
        "Finds furniture, lights, plants, traps, floors, walls, doors, figures of people and " +
        "moving particles with a 2D and 3D model, and prefabs, which are whole places such as a " +
        "tavern, by words of their Spanish name, id or category. Without a query, lists the " +
        "categories and every prefab. A size of large takes 2 by 2 squares, huge 3 by 3 and " +
        "gargantuan 4 by 4. The ids that begin with fx- are particles, such as a flare or a " +
        "portal, and those with fx-sky- are weather that covers the whole scene from any square.",
      inputSchema: z.object({ query: z.string().default("") }),
      annotations: readOnly,
    },
    async ({ query }) =>
      reply(() => {
        const prefabs = PREFABS.filter(({ id, name, description }) =>
          matchesSearch(`${id} ${name} ${description}`, query),
        ).map(({ id, name, description, columns, rows }) => ({
          prefabId: id,
          ...{ name, description, columns, rows },
        }));
        if (!query.trim()) {
          const categories = SHELVES.map(({ id, name, props }) => ({
            ...{ id, name },
            props: props.length,
          }));
          return { categories, prefabs };
        }
        const props = SHELVES.flatMap((category) =>
          category.props
            .filter(({ id, name }) =>
              matchesSearch(`${id} ${name} ${category.id} ${category.name}`, query),
            )
            .map(({ id, name, size, fixed, light, hidden }) => ({
              propId: id,
              ...{ name, size, fixed, light, hidden },
            })),
        );
        return { props, prefabs };
      }),
  );

  const Square = z.int().min(0);
  const Side = z.int().min(1).max(200);
  const sceneOf = (id: string) => {
    const scene = table.view(AGENT).get(`scene:${id}`) as { columns: number; rows: number } | undefined;
    if (!scene) throw new TableError("not-found", `There is no scene "${id}"`);
    return scene;
  };

  server.registerTool(
    "add_props",
    {
      description:
        "Puts props of search_props on a scene as one change. Each one becomes a token of its own " +
        "that update_entity can change. x and y are the top left square, from 0. At rotation 0 " +
        "the front looks south, and walls, doors and shelves have their back against the north " +
        "side of their squares; 90 is against the east, 180 the south and 270 the west. Small " +
        "things on the squares of a table stand on top of it. A floor covers any " +
        "rectangle: give it columns and rows, and use one for each room instead of many small " +
        "ones. The drawing of a wall does not block sight: add it to the \"walls\" of the scene too.",
      inputSchema: z.object({
        sceneId: Id,
        props: z
          .array(
            z.object({
              propId: Id,
              x: Square,
              y: Square,
              rotation: z.int().min(0).max(359).default(0),
              columns: Side.optional().describe("Only for floors: squares to the east. Goes with rows"),
              rows: Side.optional().describe("Only for floors: squares to the south"),
              name: z.string().min(1).max(120).optional(),
              hidden: z.boolean().optional().describe("If missing, only traps are hidden"),
            }),
          )
          .min(1)
          .max(200),
      }),
      annotations: reversible,
    },
    async ({ sceneId, props }) =>
      reply(() => {
        const entities = props.map(({ propId, x, y, rotation, columns, rows, name, hidden }) => {
          const prop = PROPS.find(({ id }) => id === propId);
          if (!prop) throw new TableError("not-found", `There is no prop "${propId}"`);
          const isSized = columns !== undefined || rows !== undefined;
          if (isSized && !isFloor(propId)) {
            throw new TableError("invalid", `Only floors have columns and rows, and "${propId}" is not one`);
          }
          const usual = squaresOf(prop.size);
          const area = { columns: columns ?? usual, rows: rows ?? usual };
          const data = {
            sceneId,
            ...tokenOfProp(prop),
            ...(isSized ? { area } : {}),
            position: { x, y, elevation: 0 },
            ...(rotation ? { rotation } : {}),
            ...(name ? { name } : {}),
            ...(hidden === undefined ? {} : { hidden }),
          };
          return { kind: "token" as const, data };
        });
        return table.execute(AGENT, { type: "entity.create-many", entities });
      }),
  );

  server.registerTool(
    "add_prefab",
    {
      description:
        "Builds a prefab of search_props on a scene as one change: its floor, its furniture and " +
        "its lights, each a token of its own, and the walls and doors that block sight. x and y " +
        "are its top left square. Returns the ids of the new tokens.",
      inputSchema: z.object({
        sceneId: Id,
        prefabId: Id,
        x: Square.default(0),
        y: Square.default(0),
        turns: z.int().min(0).max(3).default(0).describe("Quarter turns clockwise"),
        floors: z.boolean().default(true).describe("Without them, it stands on the map image"),
      }),
      annotations: reversible,
    },
    async ({ sceneId, prefabId, x, y, turns, floors }) =>
      reply(() => {
        const prefab = PREFABS.find(({ id }) => id === prefabId);
        if (!prefab) throw new TableError("not-found", `There is no prefab "${prefabId}"`);
        const scene = sceneOf(sceneId);
        const { columns, rows } = prefabArea(prefab, { turns });
        if (x + columns > scene.columns || y + rows > scene.rows) {
          const text = `It takes ${columns} by ${rows} squares and the scene has ${scene.columns} by ${scene.rows}`;
          throw new TableError("invalid", text);
        }
        const { tokens, walls } = prefabAt(prefab, sceneId, { x, y }, { turns, floors });
        return table.execute(AGENT, {
          type: "entity.create-many",
          entities: tokens.map((data) => ({ kind: "token" as const, data })),
          ...(walls.length ? { walls: { sceneId, walls } } : {}),
        });
      }),
  );

  const ActorId = z.object({ kind: z.enum(["character", "npc"]), id: Id });
  const Creature = {
    creatureId: Id.optional().describe("From search_monsters. Give this or npcId"),
    npcId: Id.optional().describe("An NPC of the campaign, which is copied"),
  };

  server.registerTool(
    "take_form",
    {
      description:
        "Turns a character into a creature with a wild shape or a polymorph, or back into their " +
        "own shape when neither creatureId nor npcId is given.",
      inputSchema: z.object({
        characterId: Id,
        ...Creature,
        kind: z.enum(FORM_KINDS).default("polymorph"),
        keptBy: ActorId.optional().describe("Whose concentration keeps it going"),
      }),
      annotations: reversible,
    },
    async ({ characterId, creatureId, npcId, kind, keptBy }) =>
      execute(
        creatureId || npcId
          ? {
              ...{ type: "form.take", characterId, kind },
              ...(creatureId ? { creatureId } : {}),
              ...(npcId ? { npcId } : {}),
              ...(keptBy ? { keptBy } : {}),
            }
          : { type: "form.leave", characterId },
      ),
  );

  server.registerTool(
    "summon_creatures",
    {
      description:
        "Puts creatures on a scene that obey whoever calls them: the player of a character also " +
        "moves and rolls for them. During a fight they act right after who called them.",
      inputSchema: z.object({
        sceneId: Id,
        ...Creature,
        by: ActorId.optional().describe("Who calls them"),
        count: z.int().min(1).max(20).default(1),
        name: z.string().min(1).max(120).optional(),
        x: Square,
        y: Square,
        concentration: z.boolean().default(false).describe("They leave when who called them loses it"),
      }),
      annotations: reversible,
    },
    async ({ sceneId, creatureId, npcId, by, count, name, x, y, concentration }) =>
      execute({
        ...{ type: "creature.summon", sceneId, count, at: { x, y } },
        ...(creatureId ? { creatureId } : {}),
        ...(npcId ? { npcId } : {}),
        ...(by ? { by } : {}),
        ...(name ? { name } : {}),
        ...(concentration ? { concentration } : {}),
      }),
  );

  server.registerTool(
    "update_entity",
    {
      description:
        "Changes the given top-level fields of an entity and keeps the rest. Lists and nested " +
        "objects are replaced whole, so read the entity first to extend one.",
      inputSchema: z.object({
        kind: Kind,
        id: Id,
        patch: Data.default({}),
        unset: z.array(z.string()).optional().describe("Optional fields to clear"),
      }),
      annotations: reversible,
    },
    async ({ kind, id, patch, unset }) =>
      execute({ type: "entity.update", kind, id, patch, ...(unset ? { unset } : {}) }),
  );

  server.registerTool(
    "delete_entity",
    {
      description: "Moves an entity to the trash, from where restore_entity can bring it back.",
      inputSchema: z.object({
        kind: Kind,
        id: Id,
        related: z
          .boolean()
          .optional()
          .describe(
            "With a token, also delete its NPC when no other token uses it. With a character or " +
              "an NPC, also delete its tokens",
          ),
      }),
      annotations: reversible,
    },
    async ({ kind, id, related }) =>
      execute({ type: "entity.delete", kind, id, ...(related ? { related } : {}) }),
  );

  server.registerTool(
    "restore_entity",
    {
      description: "Brings an entity back from the trash as it was when it was deleted.",
      inputSchema: z.object({ kind: Kind, id: Id }),
      annotations: reversible,
    },
    async ({ kind, id }) => execute({ type: "entity.restore", kind, id }),
  );

  server.registerTool(
    "assign_characters",
    {
      description:
        "Sets every character that a player controls, replacing the previous list. The ids of " +
        "the players are in get_campaign_overview.",
      inputSchema: z.object({ playerId: Id, characterIds: z.array(Id).max(50) }),
      annotations: reversible,
    },
    async ({ playerId, characterIds }) =>
      execute({ type: "player.update", playerId, patch: { characterIds } }),
  );

  server.registerTool(
    "list_trash",
    {
      description: "Lists deleted entities, the most recent first.",
      inputSchema: z.object({}),
      annotations: readOnly,
    },
    async () =>
      reply(() =>
        table.store
          .trash()
          .filter(({ kind }) => kind !== "player")
          .map(({ kind, id, deletedAt }) => ({ kind, id, deletedAt })),
      ),
  );

  server.registerTool(
    "list_history",
    {
      description:
        "Lists the latest changes with their id, author and the entities they touched. It " +
        "includes changes made by people at the table.",
      inputSchema: z.object({ limit: z.int().min(1).max(100).default(20) }),
      annotations: readOnly,
    },
    async ({ limit }) =>
      reply(() =>
        table.store.history(limit).map(({ changes, ...entry }) => ({
          ...entry,
          entities: changes.map(({ kind, id }) => `${kind}:${id}`),
        })),
      ),
  );

  server.registerTool(
    "undo_change",
    {
      description:
        "Reverts one change by id, or the latest change of anyone when no id is given. It fails " +
        "if a later change touched the same entities. Undoing an undo applies the change again.",
      inputSchema: z.object({ changeId: z.int().positive().optional() }),
      annotations: reversible,
    },
    async ({ changeId }) =>
      execute({ type: "history.undo", ...(changeId === undefined ? {} : { changeId }) }),
  );

  return server;
}
