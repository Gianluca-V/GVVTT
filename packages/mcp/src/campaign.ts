import { matchesSearch } from "@gvvtt/rules";
import { npcFromMonster, SPANISH_BESTIARY } from "@gvvtt/rules/bestiary";
import { CREATURE_VARIANTS, ORIGINAL_CREATURES, variantOfCreature } from "@gvvtt/rules/workshop";
import {
  type Actor,
  type Command,
  EDITABLE_KINDS,
  EDITABLE_SCHEMAS,
  type EditableKind,
  type Table,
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

export function createCampaignMcpHandler(table: Table) {
  return createMcpHandler(() => createCampaignMcpServer(table));
}

export function createCampaignMcpServer(table: Table): McpServer {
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
