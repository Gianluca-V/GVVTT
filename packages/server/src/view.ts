import {
  behind,
  hasSecrets,
  isWeather,
  passiveScore,
  publicText,
  type CharacterSheet,
  type FlatPart,
  type NpcSheet,
  publicItem,
  type Sheet,
  shownFacts,
  sidesOf,
  type TokenFact,
  withoutHiddenSources,
  squareAt,
} from "@gvvtt/rules";
import { type ChatRecord, publicMessage } from "./chat";
import type { Cue, StagedCue } from "./cues";
import { publicDeck } from "./decks";
import { type ActorRef, type EntityOf, KINDS, type Scene, type Token } from "./entities";
import { publicRecord } from "./records";
import { publicRequest } from "./requests";
import { noisesFor } from "./sound";
import type { StoredRoll } from "./store";
import { priceOf } from "./stash";
import { accessTo } from "./story";
import type { Actor, RollRecord, RollResult, Table } from "./table";
import { onSquares, seesAlone, wallsOf } from "./vision";

export type View = Map<string, unknown>;

/**
 * The only place that decides what leaves the server. Players get an explicit list of fields, so
 * a new private field stays private unless someone adds it here.
 */
export function buildView(table: Table, actor: Actor): View {
  return actor.role === "gm" ? gmView(table) : playerView(table, actor.playerId);
}

/** Takes the place of a sheet that cannot be computed. */
const UNAVAILABLE = { unavailable: true };

/** How many changes and deleted entities the GM sees at once. */
const RECENT_CHANGES = 50;

/** One broken entity must not leave everybody without a view. */
function attempt<T>(compute: () => T): T | undefined {
  try {
    return compute();
  } catch (error) {
    console.error("A sheet cannot be computed", error);
    return undefined;
  }
}

function gmView(table: Table): View {
  const view: View = new Map();
  for (const kind of KINDS) {
    for (const entity of table.store.list(kind)) {
      const carrier = "attachedTo" in entity ? entity.attachedTo : undefined;
      view.set(`${kind}:${entity.id}`, onItsWay(table, carrier, entity));
    }
  }
  for (const token of table.store.list("token")) view.set(`token:${token.id}`, table.walks.placed(token));
  for (const scene of table.store.list("scene")) {
    if (seesAlone(scene)) view.set(`vision:${scene.id}`, table.watch.vision(scene));
  }
  for (const { id } of table.store.list("character")) {
    view.set(
      `sheet:character:${id}`,
      attempt(() => table.characterSheet(id)) ?? UNAVAILABLE,
    );
  }
  for (const { id } of table.store.list("npc")) {
    view.set(`sheet:npc:${id}`, attempt(() => table.npcSheet(id)) ?? UNAVAILABLE);
  }
  for (const roll of table.rolls()) {
    const record = roll.data as RollRecord;
    const target = record.targetTokenId && table.store.get("token", record.targetTokenId)?.name;
    view.set(`roll:${roll.id}`, {
      id: roll.id,
      at: roll.at,
      ...record,
      ...(target ? { targetName: target } : {}),
      ...diceOf(table, record),
    });
  }
  for (const entry of table.store.historySummary(RECENT_CHANGES)) {
    view.set(`history:${entry.id}`, { ...entry });
  }
  for (const { kind, id, name, deletedAt } of table.store.trashSummary(RECENT_CHANGES)) {
    // A removed player comes back by undoing the change, not from the trash.
    if (kind !== "player") view.set(`trash:${kind}:${id}`, { kind, id, name, deletedAt });
  }
  for (const request of table.requests()) view.set(`request:${request.id}`, request);
  for (const notice of table.reactions.list()) view.set(`reaction:${notice.id}`, notice);
  for (const { id } of table.store.list("combat")) {
    const tokenIds = table.reactions.spentIn(id);
    if (tokenIds.length > 0) view.set(`reacted:${id}`, { id, tokenIds });
  }
  for (const { id, at, data } of table.messages()) {
    view.set(`chat:${id}`, { id, at, ...(data as ChatRecord) });
  }
  for (const { playlistId, music } of table.player.music()) {
    view.set(`music:${music.id}`, { ...music, playlistId });
  }
  return view;
}

/** Without which creature caused what lasts on a character: its id can give away who it is. */
function publicEffectsOn({ activeEffects }: Pick<EntityOf<"character">, "activeEffects">) {
  const isKnown = (ref: ActorRef | undefined) => ref?.kind === "character";
  return activeEffects.map(({ source, clock, ...effect }) => ({
    ...effect,
    ...(isKnown(clock) ? { clock } : {}),
    ...(isKnown(source?.actor) ? { source } : {}),
  }));
}

/** Something that goes along with a token, while everybody sees that token walk. */
const onItsWay = <T extends object>(table: Table, carrierId: string | undefined, thing: T): T =>
  carrierId === undefined ? thing : table.walks.carried(table.store.get("token", carrierId), thing);

function playerView(table: Table, playerId: string): View {
  const { store } = table;
  const view: View = new Map();

  const campaign = store.get("campaign", "main");
  if (campaign) {
    const { id, name, synopsis, paused, bars, time, calendar, modules } = campaign;
    view.set("campaign:main", {
      ...{ id, name, synopsis },
      ...(paused ? { paused } : {}),
      ...(bars ? { bars } : {}),
      ...(time === undefined ? {} : { time }),
      ...(calendar ? { calendar } : {}),
      ...(modules ? { modules } : {}),
    });
  }
  for (const entry of store.list("journal")) {
    const shown = publicEntry(table, entry, playerId);
    if (shown) view.set(`journal:${entry.id}`, shown);
  }
  for (const record of store.list("record")) {
    const shown = publicRecord(record, playerId);
    if (shown) view.set(`record:${record.id}`, shown);
  }
  for (const { id, name, segments, filled, open } of store.list("clock")) {
    if (open) view.set(`clock:${id}`, { id, name, segments, filled });
  }
  for (const { id, name, open } of store.list("random-table")) {
    if (open) view.set(`random-table:${id}`, { id, name });
  }
  for (const deck of store.list("deck")) {
    const shown = publicDeck(deck, playerId);
    if (shown) view.set(`deck:${deck.id}`, shown);
  }
  for (const { id, name, characterIds, macros, dice } of store.list("player")) {
    const self = id === playerId;
    view.set(`player:${id}`, {
      ...{ id, name, characterIds, self },
      ...(self && macros ? { macros } : {}),
      ...(self && dice ? { dice } : {}),
    });
  }

  const carried = new Set<string>();
  for (const character of store.list("character")) {
    const { id, name, species, classes, portrait, appearance } = character;
    if (table.isOwner(playerId, id)) {
      const { gmNotes: _, ...own } = character;
      view.set(`character:${id}`, { ...own, activeEffects: publicEffectsOn(character) });
      view.set(
        `sheet:character:${id}`,
        attempt(() => publicSheet(table.characterSheet(id))) ?? UNAVAILABLE,
      );
      for (const { itemId } of character.inventory) carried.add(itemId);
    } else {
      view.set(`character:${id}`, { id, name, species, classes, portrait, appearance });
    }
  }

  for (const npc of store.list("npc")) {
    if (!table.controls(playerId, { kind: "npc", id: npc.id })) continue;
    // Whatever obeys their character is an open book, but for what the GM wrote about it.
    const { gmNotes: _, backstory: __, folder: ___, keptBy: ____, ...own } = npc;
    view.set(`npc:${npc.id}`, { ...own, activeEffects: publicEffectsOn(npc) });
    view.set(
      `sheet:npc:${npc.id}`,
      attempt(() => {
        const sheet = table.npcSheet(npc.id);
        return withoutHiddenSources({ ...sheet, spells: publicSpells(sheet) });
      }) ?? UNAVAILABLE,
    );
  }

  for (const { id, name, classes, languages } of table.party()) {
    const sheet = attempt(() => table.characterSheet(id));
    if (sheet) view.set(`member:${id}`, { id, name, classes, languages, ...publicMember(sheet) });
  }

  // Custom options for creating characters are public; items stay secret until someone has them.
  for (const kind of ["species", "class", "subclass", "background", "feat", "spell"] as const) {
    for (const { gmNotes: _, ...entity } of store.list(kind)) {
      view.set(`${kind}:${entity.id}`, entity);
    }
  }
  for (const { notes: _, folder: __, open, tokenId, ...container } of store.list("container")) {
    if (!open) continue;
    const isSeen = tokenId !== undefined && isTokenSeen(table, playerId, tokenId);
    // A shop tells its prices, even those that the text of an item keeps to itself.
    const items = container.items.map((entry) =>
      container.use === "shop" ? { ...entry, price: priceOf(entry, table.content()) } : entry,
    );
    view.set(`container:${container.id}`, { ...container, items, ...(isSeen ? { tokenId } : {}) });
    for (const { itemId } of container.items) carried.add(itemId);
  }
  for (const item of store.list("item")) {
    if (carried.has(item.id)) view.set(`item:${item.id}`, publicItem(item));
  }

  for (const scene of store.list("scene")) {
    if (!scene.visible) continue;
    const { id, name, description, columns, rows, map2d, map3d } = scene;
    const { fog, fogStyle, autoVision, revealed, grid, floor, transition, start } = scene;
    const doors = doorsOf(table, playerId, scene);
    view.set(`scene:${id}`, {
      id,
      name,
      description,
      columns,
      rows,
      map2d,
      map3d,
      fog,
      fogStyle,
      autoVision,
      revealed,
      ...(grid ? { grid } : {}),
      ...(floor ? { floor } : {}),
      ...(transition ? { transition } : {}),
      ...(start ? { start } : {}),
      ...(doors.length > 0 ? { doors } : {}),
    });
    if (seesAlone(scene)) view.set(`vision:${id}`, table.watch.vision(scene, playerId));
  }

  const visibleTokens = new Map<string, Token>();
  for (const saved of store.list("token")) {
    const token = table.walks.placed(saved);
    if (!isTokenVisible(table, playerId, token)) continue;
    visibleTokens.set(token.id, token);
    const { light, glow, ...seen } = publicToken(table, playerId, token);
    // A lamp that somebody only remembers could have gone out since.
    const shines = !token.fixed || isInSight(table, playerId, token);
    view.set(`token:${token.id}`, {
      ...seen,
      ...(light && shines ? { light } : {}),
      ...(glow && shines ? { glow } : {}),
    });
  }

  for (const combat of store.list("combat")) {
    if (store.get("scene", combat.id)?.visible) {
      view.set(`combat:${combat.id}`, publicCombat(table, playerId, combat, visibleTokens));
    }
  }

  for (const template of store.list("template")) {
    const { sceneId, tokenId, hidden, playerId: by } = template;
    if (hidden || !store.get("scene", sceneId)?.visible) continue;
    if (tokenId !== undefined && !visibleTokens.has(tokenId)) continue;
    view.set(`template:${template.id}`, { ...template, ...(by === playerId ? { own: true } : {}) });
  }

  const isOpen = (sceneId: string) => store.get("scene", sceneId)?.visible === true;
  for (const { name: _, hidden, attachedTo, ...layer } of store.list("layer")) {
    if (!hidden && isOpen(layer.sceneId)) view.set(`layer:${layer.id}`, onItsWay(table, attachedTo, layer));
  }
  for (const { hidden, playerId: by, attachedTo, ...drawing } of store.list("drawing")) {
    if (hidden || !isOpen(drawing.sceneId)) continue;
    const seen = { ...drawing, ...(by === playerId ? { own: true } : {}) };
    view.set(`drawing:${drawing.id}`, onItsWay(table, attachedTo, seen));
  }
  for (const { hidden, attachedTo, ...pin } of store.list("pin")) {
    if (hidden || !isPinSeen(table, playerId, pin)) continue;
    view.set(`pin:${pin.id}`, onItsWay(table, attachedTo, pin));
  }
  for (const { id, sceneId, areas, color, difficult, shown } of store.list("region")) {
    if (!shown || !isOpen(sceneId)) continue;
    view.set(`region:${id}`, { id, sceneId, areas, color, ...(difficult ? { difficult } : {}) });
  }

  for (const request of table.requests()) {
    const shown = publicRequest(request, playerId, visibleTokens);
    if (shown) view.set(`request:${request.id}`, shown);
  }

  for (const message of table.messages()) {
    const shown = publicMessage(message, playerId, visibleTokens);
    if (shown) view.set(`chat:${message.id}`, shown);
  }
  for (const { music } of table.player.music()) view.set(`music:${music.id}`, music);
  for (const noise of noisesFor(table, playerId)) view.set(`noise:${noise.id}`, noise);

  for (const roll of table.rolls()) {
    const shown = publicRoll(table, roll, playerId, visibleTokens);
    if (shown) view.set(`roll:${roll.id}`, shown);
  }
  return view;
}

/** The doors that a player knows. Whether one is locked is only known by trying it. */
export function doorsOf(table: Table, playerId: string, scene: Scene): Scene["walls"] {
  return wallsOf(scene).flatMap(({ secret, locked: _, attachedTo: __, ...wall }) => {
    if (!wall.door || secret) return [];
    const { from, to } = wall;
    const [x, y] = [(from.x + to.x) / 2, (from.y + to.y) / 2];
    // A little to each side of its middle.
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const [across, down] = [((to.y - from.y) / length) * 0.3, ((from.x - to.x) / length) * 0.3];
    const isKnown = [1, -1].some((side) => {
      const square = squareAt(scene.grid, { x: x + across * side, y: y + down * side });
      return table.watch.isKnown(scene, playerId, square);
    });
    return isKnown ? [wall] : [];
  });
}

function isPinSeen(
  { store, watch }: Table,
  playerId: string,
  { sceneId, journalId, x, y }: Omit<EntityOf<"pin">, "hidden">,
): boolean {
  const scene = store.get("scene", sceneId);
  if (!scene?.visible) return false;
  if (journalId !== undefined) {
    const entry = store.get("journal", journalId);
    if (!entry || !accessTo(entry, playerId).reads) return false;
  }
  if (!scene.fog) return true;
  const square = squareAt(scene.grid, { x, y });
  return seesAlone(scene)
    ? watch.isKnown(scene, playerId, square)
    : scene.revealed[square.y]?.[square.x] === "1";
}

/** Players know who among them is invisible. */
const isInvisible = (table: Table, token: Token): boolean =>
  token.actor?.kind === "npc" && (table.trySheet(token)?.conditions.includes("invisible") ?? false);

/**
 * Own tokens on a visible scene always show. Others need to be unhidden, and out of the fog or in
 * sight of an own token when the scene has automatic vision.
 */
export function isTokenVisible(table: Table, playerId: string, token: Token): boolean {
  const scene = table.store.get("scene", token.sceneId);
  if (!scene?.visible) return false;
  if (table.ownsToken(playerId, token.id)) return true;
  if (token.hidden) return false;
  const here = table.walks.placed(token);
  if (seesAlone(scene) && table.watch.feels(scene, playerId, here)) return true;
  if (isInvisible(table, token) && !table.watch.spots(scene, playerId, here)) return false;
  // It rains over the whole scene, also where nobody looks at the middle of the rain.
  if (!scene.fog || isWeather(token.model)) return true;
  // The place itself does not go away when nobody looks at it.
  if (token.fixed && !token.actor && seesAlone(scene)) {
    const isKnown = (x: number, y: number) => table.watch.isKnown(scene, playerId, { x, y });
    // A house shows its walls to whoever goes around it.
    return occupiesAny(token, isKnown) || behind(token).some(({ x, y }) => isKnown(x, y));
  }
  return isInSight(table, playerId, table.walks.placed(token));
}

/** Whether the fog of its scene leaves some square of a token in sight. */
function isInSight(table: Table, playerId: string, token: Token): boolean {
  const scene = table.store.get("scene", token.sceneId);
  if (!scene?.fog) return true;
  return occupiesAny(token, (x, y) =>
    seesAlone(scene)
      ? table.watch.isInSight(scene, playerId, { x, y })
      : scene.revealed[y]?.[x] === "1",
  );
}

function occupiesAny(
  token: Token,
  matches: (x: number, y: number) => boolean,
): boolean {
  const { position } = onSquares(token);
  const { columns, rows } = sidesOf(token);
  for (let y = position.y; y < position.y + rows; y++) {
    for (let x = position.x; x < position.x + columns; x++) {
      if (matches(x, y)) return true;
    }
  }
  return false;
}

/**
 * The attacks need the hidden effects too, but the other weapons that one applies to could tell
 * which item it comes from.
 */
function publicEffects({ effects, weapons }: CharacterSheet): CharacterSheet["effects"] {
  const inHand = new Set(weapons.map(({ item }) => item.base ?? item.id));
  return effects.flatMap((effect) => {
    if (!("hidden" in effect.source) || !effect.when?.weapons) return [effect];
    const known = effect.when.weapons.filter((id) => inHand.has(id));
    return known.length > 0 ? [{ ...effect, when: { ...effect.when, weapons: known } }] : [];
  });
}

/** The weapons and the spells of a sheet carry their whole definitions. */
function publicSheet({ light: _, ...sheet }: CharacterSheet) {
  // The light goes in the token, where anybody can see it. Here it would tell what an item does.
  return withoutHiddenSources({
    ...sheet,
    effects: publicEffects(sheet),
    weapons: sheet.weapons.map((equipped) => {
      const item = publicItem(equipped.item);
      return { ...equipped, item, weapon: item.weapon ?? equipped.weapon };
    }),
    spells: publicSpells(sheet),
  });
}

const publicSpells = ({ spells }: Pick<CharacterSheet, "spells">) =>
  spells.map(({ spell: { gmNotes: _, ...spell }, ...known }) => ({ ...known, spell }));

/** What players find out about a token by looking at it, as far as the GM shows it. */
export interface TokenDetails {
  description?: string;
  type?: string;
  hitPoints?: { current: number; max: number; temporary: number };
  armorClass?: number;
  speed?: string;
  abilities?: Record<string, number>;
  defenses?: Pick<
    EntityOf<"npc">,
    "resistances" | "immunities" | "vulnerabilities" | "conditionImmunities"
  >;
  traits?: { name: string; description: string }[];
  actions?: { name: string; description: string }[];
}

const texts = (list: readonly { name: string; description: string }[]) =>
  list.map(({ name, description }) => ({ name, description }));

/** Without what its states take away, which would tell that it has them. */
function usualSpeed({ speedParts }: Sheet): number {
  const isState = ({ source }: FlatPart) =>
    source.kind === "condition" ||
    source.kind === "exhaustion" ||
    (source.kind === "situation" && source.id === "minimum");
  const parts = speedParts.filter((part) => !isState(part));
  return Math.max(0, parts.reduce((sum, { value }) => sum + value, 0));
}

function detailsOf(table: Table, token: Token, shows: ReadonlySet<TokenFact>): TokenDetails {
  const { actor } = token;
  const npc = actor?.kind === "npc" ? table.store.get("npc", actor.id) : undefined;
  const details: TokenDetails = {};
  // A token under another name is in disguise, and the text of its creature would give it away.
  const isNamed = npc && token.name.toLowerCase().includes(npc.name.toLowerCase());
  const description = token.description || (isNamed ? npc.description : "");
  if (shows.has("description") && description) details.description = description;
  const sheet = table.trySheet(token);
  if (!sheet) return details;

  if (shows.has("hit-points")) {
    const { currentHp: current, maxHp, temporaryHp: temporary } = sheet;
    details.hitPoints = { current, max: maxHp.total, temporary };
  }
  if (shows.has("armor-class")) details.armorClass = sheet.ac.total;
  if (shows.has("speed")) {
    const speed = shows.has("conditions") ? sheet.speed : usualSpeed(sheet);
    details.speed = [`${speed}`, npc?.movement].filter(Boolean).join(", ");
  }
  if (shows.has("abilities")) {
    details.abilities = Object.fromEntries(
      Object.entries(sheet.abilities).map(([ability, { score }]) => [ability, score]),
    );
  }
  if (!npc) return details;
  if (shows.has("type") && npc.creatureType) details.type = npc.creatureType;
  if (shows.has("defenses")) {
    const { resistances, immunities, vulnerabilities, conditionImmunities } = npc;
    details.defenses = { resistances, immunities, vulnerabilities, conditionImmunities };
  }
  if (shows.has("traits")) details.traits = texts((sheet as NpcSheet).traits);
  if (shows.has("actions")) details.actions = texts((sheet as NpcSheet).actions);
  return details;
}

function publicToken(table: Table, playerId: string, token: Token) {
  const { id, sceneId, name, size, position, image, emblem, color, light, actor } = token;
  const { model, figure, rotation, fixed, area, bar, follows } = token;
  const glow = table.lightOf(token);
  const shows = new Set(shownFacts(token, table.store.get("campaign", "main")));
  // Nobody hides from players the state of their own characters.
  if (table.ownsToken(playerId, id)) shows.add("conditions").add("health").add("hit-points");
  const details = detailsOf(table, token, shows);
  const isTheirs = token.record && table.store.get("record", token.record)?.players.includes(playerId);
  const isFollowing =
    follows !== undefined && table.ownsToken(playerId, id) && isTokenSeen(table, playerId, follows);
  const base = {
    ...{ id, sceneId, name, size, position, image, color },
    ...(isTheirs ? { record: token.record } : {}),
    ...(isFollowing ? { follows } : {}),
    ...(emblem ? { emblem } : {}),
    ...(bar ? { bar } : {}),
    ...(model ? { model } : {}),
    ...(figure ? { figure } : {}),
    ...(rotation ? { rotation } : {}),
    ...(fixed ? { fixed } : {}),
    ...(area ? { area } : {}),
    ...(light ? { light } : {}),
    ...(glow && glow !== light ? { glow } : {}),
    ...(Object.keys(details).length > 0 ? { details } : {}),
  };
  const sheet = table.trySheet(token);
  if (!actor || !sheet) return base;

  const { currentHp, maxHp, conditions } = sheet;
  const health =
    currentHp <= 0 ? "down" : currentHp * 2 <= maxHp.total ? "bloodied" : "healthy";
  const { statuses: own = [], activeEffects = [] } = table.store.get(actor.kind, actor.id) ?? {};
  const statuses = [...own, ...activeEffects.map(({ name }) => name)];
  return {
    ...base,
    ...(shows.has("conditions") ? { conditions } : {}),
    ...(shows.has("conditions") && statuses.length > 0 ? { statuses } : {}),
    ...(shows.has("health") ? { health } : {}),
    // The id of an NPC can give away who it is, so only characters are linked.
    ...(actor.kind === "character" ? { characterId: actor.id } : {}),
    ...(actor.kind === "npc" && table.controls(playerId, actor) ? { npcId: actor.id } : {}),
  };
}

function isTokenSeen(table: Table, playerId: string, tokenId: string): boolean {
  const token = table.store.get("token", tokenId);
  return token !== undefined && isTokenVisible(table, playerId, table.walks.placed(token));
}

/** What this player reads of an entry, or nothing. */
function publicEntry(
  { store }: Table,
  entry: EntityOf<"journal">,
  playerId: string,
): object | undefined {
  const { reads, writes, owns } = accessTo(entry, playerId);
  if (!reads) return undefined;
  const { id, title, content, order, folder, attachments, time, visibility, readers, writers, quest } = entry;
  const author = entry.playerId === undefined ? undefined : store.get("player", entry.playerId);
  return {
    ...{ id, title, content: publicText(content), order },
    ...(folder ? { folder } : {}),
    ...(quest ? { quest: { ...quest, goals: quest.goals.filter(({ hidden }) => !hidden) } } : {}),
    ...(attachments ? { attachments } : {}),
    ...(time === undefined ? {} : { time }),
    ...(author ? { by: author.name } : {}),
    ...(writes && !hasSecrets(content) ? { canWrite: true } : {}),
    // Whoever wrote it decides who reads it.
    ...(owns ? { own: true, visibility } : {}),
    ...(owns && readers ? { readers } : {}),
    ...(owns && writers ? { writers } : {}),
  };
}

/** What the group knows of each one, who tells the others what they notice. */
function publicMember(sheet: CharacterSheet): object {
  const passive = (skill: "perception" | "insight" | "investigation") =>
    passiveScore(sheet.skills[skill]).total;
  return {
    level: sheet.level,
    passives: {
      perception: passive("perception"),
      insight: passive("insight"),
      investigation: passive("investigation"),
    },
  };
}

function publicCombat(
  table: Table,
  playerId: string,
  combat: EntityOf<"combat">,
  visible: ReadonlyMap<string, Token>,
) {
  const current = combat.entries[combat.turn]?.tokenId;
  const own = Object.entries(combat.walked ?? {}).filter(([id]) => table.ownsToken(playerId, id));
  return {
    id: combat.id,
    round: combat.round,
    currentTokenId: current !== undefined && visible.has(current) ? current : null,
    entries: combat.entries
      .filter(({ tokenId }) => visible.has(tokenId))
      .map(({ tokenId, total }) => ({ tokenId, total })),
    ...(own.length > 0 ? { walked: Object.fromEntries(own) } : {}),
  };
}

/** The colors that whoever rolled chose for their dice. */
function diceOf({ store }: Table, { playerId }: RollRecord): object {
  const owner = playerId === undefined ? store.get("campaign", "main") : store.get("player", playerId);
  return owner?.dice ? { dice: owner.dice } : {};
}

function publicRoll(
  table: Table,
  roll: StoredRoll,
  playerId: string,
  visible: ReadonlyMap<string, Token>,
): object | undefined {
  const record = roll.data as RollRecord;
  const own = record.playerId === playerId;
  if (record.secret && !own) return undefined;

  // A roll made by a player stays in the log when the token is gone, but under the public name
  // of the character: the token may have been renamed or hidden since.
  const tokenIsGone = record.tokenId !== undefined && !visible.has(record.tokenId);
  if (tokenIsGone && record.playerId === undefined) return undefined;
  const character =
    record.actor?.kind === "character" ? table.store.get("character", record.actor.id) : undefined;
  const player = record.playerId ? table.store.get("player", record.playerId) : undefined;
  const actorName = tokenIsGone ? (character ?? player)?.name ?? "" : record.actorName;

  const target = record.targetTokenId ? visible.get(record.targetTokenId)?.name : undefined;
  // The distance and the conditions behind a roll describe its target. Once the target is gone,
  // what counts is who saw it at that moment.
  const targetIsUnseen =
    record.targetTokenId !== undefined &&
    !visible.has(record.targetTokenId) &&
    (table.store.get("token", record.targetTokenId) !== undefined ||
      record.targetSeenBy?.includes(playerId) === false);
  const base = {
    id: roll.id,
    at: roll.at,
    actorName,
    ...(target === undefined ? {} : { targetName: target, targetTokenId: record.targetTokenId }),
    ...(own && record.requestId ? { requestId: record.requestId } : {}),
    ...(own && record.actor?.kind === "character" ? { actor: record.actor } : {}),
    ...(record.byHand ? { byHand: true } : {}),
    ...(record.again === undefined ? {} : { again: record.again }),
    ...diceOf(table, record),
  };
  if (record.blind) {
    // Whoever made it knows what for.
    const asked = own && record.result.kind === "test" ? { test: record.result.test } : {};
    return { ...base, kind: record.result.kind, ...asked, blind: true };
  }
  // The GM rolls with what only the GM knows, such as hidden enemies nearby or a hidden target.
  const complete =
    record.actor === undefined ||
    (record.playerId !== undefined &&
      (record.actor.kind === "character" || own) &&
      (own || !targetIsUnseen));
  if (complete) return { ...base, result: withoutHiddenSources(record.result) };
  return { ...base, kind: record.result.kind, total: totalOf(record.result) };
}

/** What this person sees of something that happens, or nothing. */
export function cueFor(table: Table, actor: Actor, staged: StagedCue): Cue | undefined {
  const { happening, tokenId, targetTokenId, secret, playerId, needs } = staged;
  const target = targetTokenId === undefined ? undefined : table.store.get("token", targetTokenId);
  const token = table.store.get("token", tokenId);
  if (!token) return undefined;
  if (actor.role === "gm") return { happening, tokenId, ...(target ? { targetTokenId } : {}) };

  const own = playerId === actor.playerId;
  if (secret && !own) return undefined;
  if (!isTokenVisible(table, actor.playerId, token)) return undefined;
  const isKnown =
    needs === undefined ||
    table.ownsToken(actor.playerId, tokenId) ||
    shownFacts(token, table.store.get("campaign", "main")).includes(needs);
  if (!isKnown) return undefined;
  const isSeen = target && isTokenVisible(table, actor.playerId, target);
  return {
    // As in the log: players know that a creature rolled, but not what for.
    happening:
      happening.kind === "test" && token.actor?.kind === "npc" ? { kind: "test" } : happening,
    tokenId,
    ...(isSeen ? { targetTokenId } : {}),
  };
}

function totalOf(result: RollResult): number {
  switch (result.kind) {
    case "test":
      return result.d20.total;
    case "attack":
      return result.attack.d20.total;
    case "damage":
      return result.damage.total;
    case "healing":
      return result.healing.total;
    case "formula":
    case "table":
      return result.roll.total;
  }
}
