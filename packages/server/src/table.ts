import { createHash, randomBytes, randomInt } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import {
  type ActingSheet,
  type ActiveEffect,
  ammunitionFor,
  type Attack,
  applyDamage,
  backOf,
  brighterOf,
  type Caster,
  type AttackRoll,
  BURNING,
  type Condition,
  isFloor,
  isReaction,
  isReactionFeature,
  type CharacterSheet,
  concentrationDc,
  conditionsOf,
  type Content,
  type Cover,
  coverBetween,
  createContent,
  createSrdPack,
  type DamageComponent,
  type DamageRoll,
  damageTaken,
  deriveCharacter,
  deriveNpc,
  distanceBetween,
  eraseWall,
  feetPerSquare,
  gather,
  hasSecrets,
  rollInText,
  ROUNDS_PER_MINUTE,
  type FormulaRoll,
  heal,
  joins,
  dawnsBetween,
  hitDiceOf,
  legendaryOf,
  type LightRadius,
  nextTurn,
  npcActionDamage,
  npcAttack,
  type NpcSheet,
  pathLength,
  piecesOf,
  type Position,
  placeWall,
  previousTurn,
  powerOf,
  prepareSpell,
  publicItem,
  type PreparedSpell,
  type Rng,
  type RollPart,
  rollAttack,
  rollAttackAgain,
  rollD20Again,
  rollDamage,
  rechargeInventory,
  rechargeOf,
  REST_MINUTES,
  restPatch,
  rollFormula,
  rollHealing,
  rollTest,
  publicText,
  type Sheet,
  type Sides,
  type Source,
  SPELL_BUFFS,
  shiftOf,
  shoot,
  SIDE_COLORS,
  sidesOf,
  shownFacts,
  strikeOf,
  SPANISH_SRD,
  withoutHiddenSources,
  tidyWalls,
  type TokenFact,
  type Test,
  type TestRoll,
  unarmedAttack,
  walks,
  wayCost,
  type Wall,
  wayThrough,
  weaponAttack,
} from "@gvvtt/rules";
import {
  type AttackSpec,
  type Command,
  type CommandOf,
  CommandSchema,
  isMacroStep,
  type ParsedCommand,
} from "./commands";
import { creatureOfManual, dressed, formOf, placesAround, wornBy } from "./bodies";
import type { Happening, StagedCue } from "./cues";
import {
  besideCopy,
  type Box,
  boxOf,
  CARGO_KINDS,
  type CargoKind,
  carriedBy,
  carry,
  holdOf,
  isCarriedBy,
  isWallWithin,
  isWithin,
  release,
  wallBesideCopy,
} from "./cargo";
import {
  type ActorRef,
  CONTENT_KINDS,
  EDITABLE_SCHEMAS,
  type EditableKind,
  type EntityOf,
  type Kind,
  MAX_WALLS,
  type Scene,
  type Token,
} from "./entities";
import { invalid, TableError, toTableError } from "./errors";
import { lineBehind, waysBehind } from "./follow";
import { discarded, drawn, shuffled } from "./decks";
import { put, split, taken, withCoins } from "./stash";
import { type Parcel, unpacked } from "./parcel";
import { isOwnRecord } from "./records";
import { accessTo } from "./story";
import { isSame, later, type Moment, passed, withoutThoseOf } from "./lasting";
import { Player } from "./sound";
import type { Author, Store, StoredEntry, StoredRoll, Transaction } from "./store";
import { buildView, doorsOf, isTokenVisible } from "./view";
import { numbered, numberless } from "./copies";
import type { RollRequest } from "./requests";
import { CHAT_SIZE, type ChatRecord } from "./chat";
import { GM_ID, idOfActor, type Signal } from "./signals";
import { RealDice } from "./real-dice";
import { Reactions } from "./reactions";
import { type DiceStatistics, statisticsOf } from "./statistics";
import { crossingOf, type Deed, type Region, roughFor, wakingOf } from "./places";
import { inOrder, withEntries, withPlace } from "./turns";
import { onSquares, seesAlone, Watch, wallsOf } from "./vision";
import { Walks } from "./walks";

export type Actor =
  /** An assistant is a player whom the GM trusts. */
  | { role: "gm"; name: string; assistant?: string }
  | { role: "player"; playerId: string };

/** Only the GM decides who comes in, and as what. */
const FOR_THE_GM: ReadonlySet<Command["type"]> = new Set([
  "player.invite",
  "player.new-key",
  "player.update",
  "player.remove",
]);

export type RollResult =
  | ({ kind: "test"; test: CommandOf<"roll.test">["test"] } & TestRoll)
  | { kind: "attack"; name: string; distance?: number; attack: AttackRoll }
  | { kind: "damage"; name: string; damage: DamageRoll }
  | { kind: "healing"; name: string; healing: { parts: RollPart[]; total: number } }
  | { kind: "formula"; name: string; roll: FormulaRoll }
  | { kind: "table"; name: string; roll: FormulaRoll; text: string };

export interface RollRecord {
  /** Who pressed the button. */
  playerId?: string;
  actor?: ActorRef;
  actorName: string;
  tokenId?: string;
  targetTokenId?: string;
  /** Players who had the target in sight at that moment. Older rolls do not tell. */
  targetSeenBy?: string[];
  secret: boolean;
  /** Whoever rolled it does not know the result. */
  blind?: true;
  /** The request whose results tell who takes this damage. */
  requestId?: string;
  /** Real dice, whose faces somebody typed. */
  byHand?: true;
  /** The roll that this one replaces, paid with heroic inspiration. */
  again?: number;
  result: RollResult;
}

const ROLL_LOG_SIZE = 100;
const MOST_REQUESTS = 20;
/** A creature as it is before anything happens to it. */
const UNHARMED = {
  damageTaken: 0,
  temporaryHp: 0,
  conditions: [],
  activeEffects: [],
  exhaustion: 0,
  statuses: [],
  legendarySpent: 0,
  resistancesSpent: 0,
  rechargeSpent: undefined,
  spellUses: undefined,
  spellSlotsSpent: undefined,
  concentration: undefined,
};
/** What players cannot do while the game is paused. Their sheets stay open to them. */
const STOPPED_BY_PAUSE: ReadonlySet<ParsedCommand["type"]> = new Set([
  "token.move",
  "token.move-many",
  "token.follow",
  "token.light",
  "door.set",
  "spell.cast",
  "ability.use",
  "form.take",
  "roll.attack",
  "combat.next",
]);
const SRD_PACK = createSrdPack(SPANISH_SRD);
const SRD_ITEM_IDS: ReadonlySet<string> = new Set(SRD_PACK.items?.map(({ id }) => id));
const SRD_SPELL_IDS: ReadonlySet<string> = new Set(SRD_PACK.spells?.map(({ id }) => id));
/** Features and feats. Those of a table have ids that may tell its secrets. */
const SRD_FEATURE_IDS: ReadonlySet<string> = new Set([
  ...[SRD_PACK.classes, SRD_PACK.subclasses, SRD_PACK.species].flatMap((list = []) =>
    list.flatMap(({ features = [] }) => features.map(({ id }) => id)),
  ),
  ...(SRD_PACK.feats ?? []).map(({ id }) => id),
]);
const DAWN: ReadonlySet<string> = new Set(["dawn"]);
/** After a month, everything has its charges back. */
const MOST_DAWNS = 30;
/** Milliseconds in which the damage of a spell still belongs to its casting. */
const SAME_CASTING = 60_000;
const secureRng: Rng = (sides) => randomInt(1, sides + 1);
/** The models that also exist open, with the same name and `-open` after it. */
const DOOR_MODEL = /^(door-[a-z]+|portcullis|bars)(-open)?$/;
type Dressed = Pick<EntityOf<"npc">, "id" | "name" | "portrait" | "model" | "figure">;
/** What a token wears, and where its character or creature keeps it. */
const LOOKS = [
  ["image", "portrait"],
  ["model", "model"],
  ["figure", "figure"],
] as const;
const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

/** Somebody on their way. */
interface Going {
  token: Token;
  goal: Position;
  /** Every square until there. Nothing when nobody sees how they get there. */
  way: Position[];
  /** Something on the way does not let them go on. */
  isStopped: boolean;
  triggered: Region[];
  /** Feet of its speed. */
  cost: number;
}

/** Every change to a campaign goes through `execute`, whoever asks for it. */
export class Table {
  readonly watch = new Watch(this);
  private arrivals: Signal[] = [];
  private readonly tableDice: Rng;
  /** The dice of whoever threw them by hand, while their command runs. */
  private realDice: RealDice | undefined;
  private readonly rng: Rng = (sides) => (this.realDice?.next ?? this.tableDice)(sides);
  /** Who is still on the way to where they are saved. */
  readonly walks: Walks;
  private readonly listeners = new Set<() => void>();
  private readonly sheets = new WeakMap<object, { content: Content; sheet: Sheet }>();
  private readonly watchers = new Set<(cue: StagedCue) => void>();
  private readonly signalled = new Set<(signal: Signal) => void>();
  /** What the command that is running shows on the map. */
  private staged: StagedCue[] = [];
  /** The last spell that each character cast. */
  private readonly castings = new Map<string, { spellId: string; at: number }>();
  private rollLog: StoredRoll[];
  private chatLog: StoredEntry[];
  /** What sounds now for everybody. */
  readonly player: Player;
  /** By id, from the oldest. */
  private readonly asked = new Map<string, RollRequest>();
  private lastRequest = 0;
  /** Only for the GM. */
  readonly reactions: Reactions = new Reactions({
    trySheet: (token) => this.trySheet(token),
    isOfParty: (ref) => this.isOfParty(ref),
    isInSight: (from, to) => this.coverOf({ role: "gm", name: "" }, from, to) !== "total",
    find: (kind, id) => this.store.get(kind, id),
    list: (kind) => this.store.list(kind),
  });
  private cachedContent: { revision: number; content: Content } | undefined;

  constructor(
    readonly store: Store,
    /** `pace` is how long a walk stays on each square; without it, everybody arrives at once. */
    options: { rng?: Rng; pace?: number } = {},
  ) {
    this.walks = new Walks(
      options.pace ?? 0,
      (id) => store.get("token", id),
      () => this.look(),
    );
    this.tableDice = options.rng ?? secureRng;
    this.rollLog = store.rolls(ROLL_LOG_SIZE);
    this.chatLog = store.messages(CHAT_SIZE);
    this.player = new Player(store);
    if (!store.get("campaign", "main")) {
      // Not part of the history: undoing it would leave the table without a campaign.
      store.initialize("campaign", {});
    }
  }

  /** Runs after each successful command. Returns a function that stops the notifications. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Tells what happens and is not saved. Returns a function that stops it. */
  onCue(watcher: (cue: StagedCue) => void): () => void {
    this.watchers.add(watcher);
    return () => this.watchers.delete(watcher);
  }

  /** Tells what somebody points at. Returns a function that stops it. */
  onSignal(watcher: (signal: Signal) => void): () => void {
    this.signalled.add(watcher);
    return () => this.signalled.delete(watcher);
  }

  authenticate(key: string): Actor | undefined {
    const playerId = this.store.playerByKey(hashKey(key));
    const player = playerId === undefined ? undefined : this.store.get("player", playerId);
    if (!player) return undefined;
    return player.role === "assistant"
      ? { role: "gm", name: player.name, assistant: player.id }
      : { role: "player", playerId: player.id };
  }

  /** Everything this person may see, by `kind:id`. */
  view(actor: Actor): Map<string, unknown> {
    return buildView(this, actor);
  }

  requests(): readonly RollRequest[] {
    return [...this.asked.values()];
  }

  messages(): readonly StoredEntry[] {
    return this.chatLog;
  }

  rolls(): readonly StoredRoll[] {
    return this.rollLog;
  }

  content(): Content {
    const revision = this.store.contentRevision;
    if (this.cachedContent?.revision !== revision) {
      this.cachedContent = { revision, content: contentOf(this.store) };
    }
    return this.cachedContent.content;
  }

  /** The characters that somebody plays. */
  party(): EntityOf<"character">[] {
    const played = new Set(this.store.list("player").flatMap(({ characterIds }) => characterIds));
    return this.store.list("character").filter(({ id }) => played.has(id));
  }

  characterSheet(id: string, activate: readonly string[] = []): CharacterSheet {
    const character = this.find("character", id);
    if (activate.length > 0) return deriveCharacter(character, this.content(), { activate });
    return this.cachedSheet(character, () => deriveCharacter(character, this.content()));
  }

  npcSheet(id: string): NpcSheet {
    const npc = this.find("npc", id);
    return this.cachedSheet(npc, () => deriveNpc(npc, this.content()));
  }

  sheet(ref: ActorRef): Sheet {
    return ref.kind === "npc" ? this.npcSheet(ref.id) : this.characterSheet(ref.id);
  }

  execute(actor: Actor, input: Command): unknown {
    try {
      const command = CommandSchema.parse(input);
      this.authorize(actor, command);
      // Reading changes nothing, so nobody needs a new view.
      if (command.type === "log.query") return this.readLog(command);
      if (command.type === "dice.statistics") return this.countDice(actor);
      if (command.type === "token.look") return this.lookFrom(command.tokenId);
      if (command.type === "signal.ping" || command.type === "signal.ruler") {
        return this.signal(actor, command);
      }
      if (command.type === "signal.stop") return this.emit({ kind: "stop" });
      if (command.type === "sound.effect") return this.playOnce(command);
      if (command.type === "signal.show") {
        const { type: _, title, text, assetId, to } = command;
        return this.emit({
          ...{ kind: "show", title },
          ...(text === undefined ? {} : { text }),
          ...(assetId === undefined ? {} : { assetId }),
          ...(to === undefined ? {} : { to }),
        });
      }
      this.staged = [];
      this.arrivals = [];
      const faces = "dice" in command && Array.isArray(command.dice) ? command.dice : undefined;
      this.realDice = faces && new RealDice(faces);
      const result = this.run(actor, command);
      this.look();
      this.showStaged();
      // Everybody goes to a scene once they have it.
      for (const arrival of this.arrivals.splice(0)) this.emit(arrival);
      return actor.role === "gm" ? result : withoutHiddenSources(result);
    } catch (error) {
      throw toTableError(error);
    } finally {
      this.realDice = undefined;
    }
  }

  /** Everybody looks at the table again: something changed, or somebody took a step. */
  private look(): void {
    this.tryToRemember(() => this.watch.remember());
    this.notify();
  }

  private signal(
    actor: Actor,
    { type: _, ...command }: CommandOf<"signal.ping"> | CommandOf<"signal.ruler">,
  ): object {
    const scene = this.find("scene", command.sceneId);
    // A scene that players do not see must look the same as one that does not exist.
    if (actor.role === "player" && !scene.visible) throw notFound("scene", scene.id);
    const { sceneId } = command;
    const base = { sceneId, by: { id: idOfActor(actor), name: this.nameOf(actor) } };
    const signal: Signal =
      "points" in command
        ? { ...base, kind: "ruler", points: command.points }
        : { ...base, kind: "ping", at: command.at, ...(command.pull ? { pull: true } : {}) };
    return this.emit(signal);
  }

  private playOnce({ playlistId, trackId }: CommandOf<"sound.effect">): object {
    const { volume, tracks } = this.find("playlist", playlistId);
    const track = tracks.find(({ id }) => id === trackId);
    if (!track) throw notFound("track", trackId);
    return this.emit({ kind: "sound", assetId: track.assetId, volume });
  }

  private emit(signal: Signal): object {
    for (const watcher of this.signalled) {
      try {
        watcher(signal);
      } catch (error) {
        console.error("A signal cannot be shown", error);
      }
    }
    return {};
  }

  /** What a player may do with an entry, which is as good as missing when they do not read it. */
  private entryFor(playerId: string, id: string) {
    const entry = this.store.get("journal", id);
    const access = entry && accessTo(entry, playerId);
    if (!access?.reads) throw notFound("journal", id);
    // Whoever does not see a secret would write over it.
    return { ...access, writes: access.writes && !hasSecrets(entry?.content ?? "") };
  }

  private canWrite(
    playerId: string,
    { id, patch, unset = [] }: CommandOf<"entity.update">,
  ): boolean {
    const { owns, writes } = this.entryFor(playerId, id);
    const touched = { ...patch, ...Object.fromEntries(unset.map((field) => [field, undefined])) };
    return writes && isOwnWriting(touched, owns ? "owner" : "writer");
  }

  private canSpeak(playerId: string, as: CommandOf<"chat.say">["as"]): boolean {
    if (!as) return true;
    if ("characterId" in as) return this.isOwner(playerId, as.characterId);
    if ("name" in as) return false;
    this.findVisibleToken({ role: "player", playerId }, as.tokenId);
    return this.ownsToken(playerId, as.tokenId);
  }

  private messageOf(id: number): ChatRecord {
    const message = this.chatLog.find((one) => one.id === id);
    if (!message) throw notFound("message", String(id));
    return message.data as ChatRecord;
  }

  private say(actor: Actor, { text, emote, to, as }: CommandOf<"chat.say">): object {
    for (const listener of to ?? []) if (listener !== GM_ID) this.find("player", listener);
    const speaker = !as
      ? { name: this.nameOf(actor) }
      : "tokenId" in as
        ? { name: this.find("token", as.tokenId).name, tokenId: as.tokenId }
        : "characterId" in as
          ? { name: this.find("character", as.characterId).name, characterId: as.characterId }
          : as;
    return this.post({
      by: idOfActor(actor),
      ...speaker,
      kind: emote ? "emote" : "say",
      ...(to ? { to } : {}),
      text,
    });
  }

  private post(record: ChatRecord): object {
    const stored = this.store.addMessage(record);
    this.chatLog = [...this.chatLog, stored].slice(-CHAT_SIZE);
    return { messageId: stored.id };
  }

  private changeDeck(
    actor: Actor,
    verb: string,
    deckId: string,
    next: (deck: EntityOf<"deck">) => EntityOf<"deck">,
  ): object {
    return this.change(actor, `${verb} deck ${deckId}`, (tx) => {
      tx.put("deck", next(this.find("deck", deckId)));
      return {};
    });
  }

  private playCard(actor: Actor, { deckId, cardId, quiet }: CommandOf<"deck.play">): object {
    const { name: deck, cards } = this.find("deck", deckId);
    const result = this.changeDeck(actor, "play", deckId, (before) =>
      discarded(before, idOfActor(actor), cardId),
    );
    const card = cards.find(({ id }) => id === cardId);
    if (card && !quiet) {
      const { name, text, image } = card;
      const shown = { deck, name, ...(text ? { text } : {}), ...(image ? { image } : {}) };
      this.post({
        ...{ by: idOfActor(actor), name: this.nameOf(actor), kind: "say", text: name, card: shown },
      });
    }
    return result;
  }

  private exchange(
    actor: Actor,
    verb: string,
    { containerId, characterId }: { containerId: string; characterId: string },
    move: (both: {
      container: EntityOf<"container">;
      character: EntityOf<"character">;
    }) => { container: EntityOf<"container">; character: EntityOf<"character"> },
  ): object {
    return this.change(actor, `${verb} ${containerId} ${characterId}`, (tx) => {
      const { container, character } = move({
        container: this.find("container", containerId),
        character: this.find("character", characterId),
      });
      tx.put("container", container);
      tx.put("character", character);
      return {};
    });
  }

  /** What lasts for some rounds ends while the characters walk or rest. */
  private letTimePass(actor: Actor, minutes: number): object {
    return this.change(actor, `advance time ${minutes}`, (tx) => ({ time: this.passTime(tx, minutes) }));
  }

  /** What lasts wears off, and with each dawn some items recover their charges. */
  private passTime(tx: Transaction, minutes: number): number {
    const campaign = this.find("campaign", "main");
    const before = campaign.time ?? 0;
    const time = Math.max(0, before + minutes);
    tx.put("campaign", { ...campaign, time });
    for (let dawn = Math.min(MOST_DAWNS, dawnsBetween(before, time)); dawn > 0; dawn--) {
      for (const character of tx.list("character")) this.recharge(tx, character, DAWN);
    }
    for (const kind of ["character", "npc"] as const) {
      for (const bearer of minutes > 0 ? tx.list(kind) : []) {
        const activeEffects = later(bearer.activeEffects, minutes * ROUNDS_PER_MINUTE);
        if (activeEffects.length || bearer.activeEffects.length) {
          tx.put(kind, { ...bearer, activeEffects } as never);
        }
      }
    }
    return time;
  }

  private recharge(tx: Transaction, character: EntityOf<"character">, moments: ReadonlySet<string>) {
    const { inventory } = character;
    if (!inventory.some(({ chargesSpent }) => chargesSpent)) return character;
    const { items } = this.content();
    const next = { ...character, inventory: rechargeInventory(inventory, items, moments, this.rng) };
    return tx.put("character", next);
  }

  private takeRest(actor: Actor, { characterIds, rest, takesTime }: CommandOf<"party.rest">) {
    const counts = takesTime && this.find("campaign", "main").time !== undefined;
    // Where nobody counts the hours, the sun comes up with a long rest.
    const moments = new Set(["short-rest", ...(rest === "long" ? ["long-rest", ...(counts ? [] : DAWN)] : [])]);
    const ids = [...new Set(characterIds)];
    return this.change(actor, `${rest} rest of ${ids.join(", ")}`, (tx) => {
      for (const id of ids) {
        const character = this.find("character", id);
        this.recharge(tx, tx.put("character", { ...character, ...restPatch(character, rest) }), moments);
      }
      return counts ? { time: this.passTime(tx, REST_MINUTES[rest]) } : {};
    });
  }

  private openScene(actor: Actor, sceneId: string): object {
    const scene = this.find("scene", sceneId);
    const playlist = scene.playlistId && this.store.get("playlist", scene.playlistId);
    if (!scene.visible) {
      this.change(actor, `update scene ${sceneId}`, (tx) => tx.put("scene", { ...scene, visible: true }));
    }
    if (playlist) this.player.start(playlist);
    const middle = { x: Math.floor(scene.columns / 2), y: Math.floor(scene.rows / 2) };
    const { x, y } = scene.start ?? this.partyIn(sceneId) ?? middle;
    this.arrivals.push({
      ...{ kind: "ping", pull: true, sceneId, at: { x: x + 0.5, y: y + 0.5 } },
      by: { id: idOfActor(actor), name: this.nameOf(actor) },
    });
    return {};
  }

  /** Where the first character of a player stands in a scene. */
  private partyIn(sceneId: string): { x: number; y: number } | undefined {
    const players = this.store.list("player");
    return this.store
      .list("token")
      .find((token) => token.sceneId === sceneId && players.some(({ id }) => this.ownsToken(id, token.id)))
      ?.position;
  }

  private countDice(actor: Actor): { people: DiceStatistics[] } {
    const viewer = actor.role === "player" ? { playerId: actor.playerId } : {};
    return { people: statisticsOf(this.store.everyRoll() as Iterable<RollRecord>, viewer) };
  }

  private readLog({ type: _, ...filter }: CommandOf<"log.query">) {
    const player = filter.playerId ? this.store.get("player", filter.playerId) : undefined;
    return this.store.log({ ...filter, characterIds: player?.characterIds ?? [] });
  }

  /** The change is already saved, so a failing memory must not look like a failed command. */
  private tryToRemember(update: () => void): void {
    try {
      update();
    } catch (error) {
      console.error("What the party sees cannot be remembered", error);
    }
  }

  /** The change is already saved, so a failing listener must not look like a failed command. */
  private notify(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch (error) {
        console.error("A table listener failed", error);
      }
    }
  }

  /** After the change, so that whoever sees it has the table as it is now. */
  private showStaged(): void {
    const cues = this.staged;
    this.staged = [];
    for (const cue of cues) {
      for (const watcher of this.watchers) {
        try {
          watcher(cue);
        } catch (error) {
          console.error("A cue cannot be shown", error);
        }
      }
    }
  }

  private authorize(actor: Actor, command: ParsedCommand): void {
    if (actor.role === "gm") {
      if (actor.assistant !== undefined) this.authorizeAssistant(command);
      return;
    }
    // Tokens a player cannot see must look the same as tokens that do not exist.
    if ("tokenId" in command && command.tokenId !== undefined) {
      this.findVisibleToken(actor, command.tokenId);
    }
    const named =
      command.type === "token.move-many"
        ? command.moves
        : command.type === "hp.apply"
          ? command.targets
          : "tokenIds" in command
            ? command.tokenIds.map((tokenId) => ({ tokenId }))
            : [];
    for (const { tokenId } of named) this.findVisibleToken(actor, tokenId);
    const allowed = this.isAllowed(actor.playerId, command);
    if (!allowed) throw new TableError("forbidden", `Players cannot run ${command.type} here`);
    if (STOPPED_BY_PAUSE.has(command.type) && this.store.get("campaign", "main")?.paused) {
      throw new TableError("paused", "The game is paused");
    }
  }

  private authorizeAssistant(command: ParsedCommand): void {
    const undone = command.type === "history.undo" ? this.store.undoable(command.changeId) : undefined;
    if (FOR_THE_GM.has(command.type) || undone?.changes.some(({ kind }) => kind === "player")) {
      throw new TableError("forbidden", "Only the GM decides who plays");
    }
  }

  private isAllowed(playerId: string, command: ParsedCommand): boolean {
    const owns = (characterId: string) => this.isOwner(playerId, characterId);
    const controls = (ref: ActorRef) => this.controls(playerId, ref);
    switch (command.type) {
      case "entity.create":
        if (command.kind === "journal") {
          return !command.replaceDeleted && isOwnWriting(command.data, "owner");
        }
        if (command.kind === "record") {
          const { id: _, ...data } = command.data;
          return !command.replaceDeleted && isOwnRecord(data);
        }
        return command.kind === "character" && !command.replaceDeleted && !("gmNotes" in command.data);
      case "entity.update":
        if (command.kind === "journal") return this.canWrite(playerId, command);
        if (command.kind === "record") {
          const { players, open } = this.find("record", command.id);
          if (players.includes(playerId)) return !command.unset?.length && isOwnRecord(command.patch);
          if (!open) throw notFound("record", command.id);
          return false;
        }
        return (
          command.kind === "character" &&
          owns(command.id) &&
          !("gmNotes" in command.patch) &&
          !command.unset?.includes("gmNotes")
        );
      case "entity.delete":
        return command.kind === "journal" && this.entryFor(playerId, command.id).owns;
      case "table.roll":
        if (!this.find("random-table", command.tableId).open) {
          throw notFound("random-table", command.tableId);
        }
        return true;
      case "deck.draw":
        if (!this.find("deck", command.deckId).open) throw notFound("deck", command.deckId);
        return command.to === undefined || command.to === playerId;
      case "deck.play":
        if (!this.find("deck", command.deckId).hands[playerId]) {
          throw notFound("deck", command.deckId);
        }
        return true;
      case "container.take":
      case "container.put":
      case "container.coins": {
        const { open, use } = this.find("container", command.containerId);
        if (!open) throw notFound("container", command.containerId);
        return owns(command.characterId) && (command.type !== "container.coins" || use !== "shop");
      }
      case "token.move":
      case "token.light":
        return this.ownsToken(playerId, command.tokenId);
      case "spell.cast":
        return (
          controls(casterOf(command)) &&
          (command.tokenId === undefined || this.ownsToken(playerId, command.tokenId))
        );
      case "hp.adjust":
      case "condition.set":
        return controls(command.actor);
      case "form.take":
        // What the GM keeps for later would show up as a body.
        return owns(command.characterId) && command.npcId === undefined && !command.keptBy;
      case "form.leave":
      case "ammunition.recover":
        return owns(command.characterId);
      case "creature.dismiss":
        return command.npcIds.every((id) => controls({ kind: "npc", id }));
      case "roll.test":
      case "roll.healing":
      case "roll.attack":
      case "roll.damage":
      case "ability.use":
        return (
          controls(command.actor) &&
          (command.tokenId === undefined || this.ownsToken(playerId, command.tokenId))
        );
      case "roll.formula":
      case "profile.set":
      case "dice.statistics":
      case "signal.stop":
      case "signal.ruler":
        return true;
      case "chat.say":
        return this.canSpeak(playerId, command.as);
      case "chat.remove":
        return this.messageOf(command.messageId).by === playerId;
      case "signal.ping":
        return !command.pull;
      case "token.move-many":
        return command.moves.every(({ tokenId }) => this.ownsToken(playerId, tokenId));
      case "party.rest":
        return !command.takesTime && command.characterIds.every(owns);
      case "token.follow":
        return command.tokenIds.every((id) => this.ownsToken(playerId, id));
      case "hp.apply":
        return command.targets.every(({ tokenId }) => this.ownsToken(playerId, tokenId));
      case "concentration.set":
        return controls(command.actor);
      case "effect.apply":
        return this.canGive(playerId, command);
      case "effect.remove": {
        const { kind, id } = command.actor;
        if (kind !== "character" && !controls(command.actor)) return false;
        const effects = this.store.get(kind, id)?.activeEffects ?? [];
        const source = effects.find((one) => one.id === command.effectId)?.source?.actor;
        return controls(command.actor) || (source !== undefined && controls(source));
      }
      case "roll.again": {
        const record = this.rollOf(command.rollId);
        const isTheirs = record.playerId === playerId && !record.blind;
        if (record.secret && !isTheirs) throw notFound("roll", String(command.rollId));
        return isTheirs && record.actor !== undefined && controls(record.actor);
      }
      case "request.open":
        return (
          command.from !== undefined &&
          controls(command.from.actor) &&
          !command.blind &&
          command.test === undefined &&
          command.dc === undefined
        );
      case "request.roll":
        return command.tokenId !== undefined && this.ownsToken(playerId, command.tokenId);
      case "request.close":
        return this.asked.get(command.requestId)?.playerId === playerId;
      case "template.put": {
        const { id, tokenId, sceneId, hidden } = command.template;
        const actor = { role: "player", playerId } as const;
        if (!this.store.get("scene", sceneId)?.visible) throw notFound("scene", sceneId);
        if (tokenId !== undefined) this.findVisibleToken(actor, tokenId);
        const before = id === undefined ? undefined : this.store.get("template", id);
        return !hidden && (id === undefined || before?.playerId === playerId);
      }
      case "door.set":
        return this.canSwing(playerId, command);
      case "drawing.put": {
        const { id, sceneId, hidden } = command.drawing;
        if (!this.store.get("scene", sceneId)?.visible) throw notFound("scene", sceneId);
        const before = id === undefined ? undefined : this.store.get("drawing", id);
        return !hidden && (id === undefined || before?.playerId === playerId);
      }
      case "drawing.remove":
        return command.drawingIds.every(
          (id) => this.store.get("drawing", id)?.playerId === playerId,
        );
      case "template.remove":
        return this.store.get("template", command.templateId)?.playerId === playerId;
      case "combat.next": {
        const combat = this.store.get("combat", command.sceneId);
        const acting = combat?.entries[combat.turn]?.tokenId;
        return acting !== undefined && this.ownsToken(playerId, acting);
      }
      default:
        return false;
    }
  }

  /** Players open the doors that they know, when some character of theirs is next to one. */
  private canSwing(playerId: string, { sceneId, from, to }: CommandOf<"door.set">): boolean {
    const scene = this.store.get("scene", sceneId);
    if (!scene?.visible) throw notFound("scene", sceneId);
    const door = wallsOf(scene).find((wall) => joins(wall, from, to));
    if (!doorsOf(this, playerId, scene).some((wall) => joins(wall, from, to))) {
      throw notFound("door", `${from.x},${from.y}`);
    }
    const [x, y] = [(from.x + to.x) / 2, (from.y + to.y) / 2];
    const isNear = this.store.list("token").some((token) => {
      if (token.sceneId !== sceneId || !this.ownsToken(playerId, token.id)) return false;
      const { position } = this.walks.placed(token);
      const { columns, rows } = sidesOf(token);
      const apart = (start: number, side: number, at: number) =>
        Math.max(0, start - at, at - (start + side));
      const shift = shiftOf(scene.grid, position.y);
      return Math.hypot(apart(position.x + shift, columns, x), apart(position.y, rows, y)) <= 1.01;
    });
    if (!isNear) throw new TableError("far", "Nobody is close enough to that door");
    if (door?.locked && door.door === "closed") throw new TableError("locked", "The door is locked");
    return true;
  }

  /** Players change their own characters. On others they only cast what they know. */
  private canGive(playerId: string, command: CommandOf<"effect.apply">): boolean {
    const refs = [
      ...command.actors,
      ...command.tokenIds.flatMap((id) => this.store.get("token", id)?.actor ?? []),
    ];
    const isOwn = (ref: ActorRef) => this.controls(playerId, ref);
    if (!refs.every((ref) => ref.kind === "character" || isOwn(ref))) return false;
    const { source } = command.effect;
    if (source && !isOwn(source.actor)) return false;
    if (refs.every(isOwn)) return true;
    const { spellId } = command;
    if (!source || !spellId || !SPELL_BUFFS[spellId]) return false;
    return this.casterSheet({ actor: source.actor }).spells.some(({ spell }) => spell.id === spellId);
  }

  isOwner(playerId: string, characterId: string): boolean {
    return this.store.get("player", playerId)?.characterIds.includes(characterId) ?? false;
  }

  /** Players have their characters, and the creatures that obey them. */
  controls(playerId: string, { kind, id }: ActorRef): boolean {
    if (kind === "character") return this.isOwner(playerId, id);
    const master = this.store.get("npc", id)?.master;
    return master !== undefined && this.isOwner(playerId, master);
  }

  ownsToken(playerId: string, tokenId: string): boolean {
    const { actor, record } = this.store.get("token", tokenId) ?? {};
    if (record !== undefined && this.store.get("record", record)?.players.includes(playerId)) return true;
    return actor !== undefined && this.controls(playerId, actor);
  }

  private run(
    actor: Actor,
    command: Exclude<
      ParsedCommand,
      {
        type:
          | "log.query"
          | "dice.statistics"
          | "signal.ping"
          | "signal.ruler"
          | "signal.show"
          | "signal.stop"
          | "sound.effect";
      }
    >,
  ): unknown {
    switch (command.type) {
      case "entity.create":
        return this.createEntities(actor, [command])[0];
      case "entity.create-many":
        return this.createEntities(actor, command.entities, command.walls);
      case "entity.update":
        return this.updateEntity(actor, command);
      case "entity.delete":
        return this.change(actor, `delete ${command.kind} ${command.id}`, (tx) => {
          if (command.kind === "campaign") {
            throw new TableError("invalid", "The campaign itself cannot be deleted");
          }
          this.find(command.kind, command.id);
          if (command.related) {
            for (const { kind, id } of this.relatedTo(command.kind, command.id)) tx.delete(kind, id);
          }
          tx.delete(command.kind, command.id);
          return { id: command.id };
        });
      case "entity.update-many":
        return this.updateEntities(actor, command.updates);
      case "entity.delete-many":
        return this.deleteEntities(actor, command);
      case "entity.copy":
        return this.copyEntity(actor, command);
      case "entity.restore":
        return this.restoreEntity(actor, command.kind, command.id);
      case "history.undo":
        return this.store.undo(this.authorOf(actor), command.changeId);
      case "player.invite":
        return this.invitePlayer(actor, command.name);
      case "player.new-key":
        this.find("player", command.playerId);
        return { playerId: command.playerId, key: this.issueKey(command.playerId) };
      case "player.update":
        return this.updatePlayer(actor, command);
      case "profile.set":
        return this.setProfile(actor, command);
      case "player.remove":
        return this.change(actor, `remove player ${command.playerId}`, (tx) => {
          this.find("player", command.playerId);
          tx.delete("player", command.playerId);
          return { playerId: command.playerId };
        });
      case "token.move":
        return this.moveToken(actor, command);
      case "token.move-many":
        return this.moveTokens(actor, command.moves);
      case "token.copy":
        return this.copyTokens(actor, command);
      case "token.light":
        return this.lightToken(actor, command);
      case "token.follow":
        return this.follow(actor, command);
      case "reaction.spend": {
        const { sceneId, tokenId, spent } = command;
        this.placeIn(this.find("combat", sceneId), tokenId);
        this.reactions.setSpent(sceneId, tokenId, spent);
        return {};
      }
      case "reaction.dismiss":
        if (!this.reactions.dismiss(command.reactionId, command.tokenId)) {
          throw notFound("reaction", command.reactionId);
        }
        return {};
      case "token.attach":
        return this.attach(actor, command);
      case "token.detach":
        return this.detach(actor, command);
      case "creature.roll-hit-points":
        return this.rollHitPoints(actor, command.npcIds);
      case "fog.set":
        return this.setFog(actor, command);
      case "wall.place":
        return this.placeWalls(actor, command);
      case "wall.erase":
        return this.changeWalls(actor, command.sceneId, "erase wall", (walls) => {
          const left = eraseWall(walls, command);
          if (left.length === walls.length) throw new TableError("not-found", "There is no wall");
          return left;
        });
      case "wall.edit":
        return this.editWalls(actor, command);
      case "door.set":
        return this.setDoor(actor, command);
      case "hp.adjust":
        return this.adjustHp(actor, command);
      case "hp.apply":
        return this.applyHp(actor, command);
      case "effect.apply":
        return this.applyEffect(actor, command);
      case "effect.remove":
        return this.change(actor, `remove effect of ${command.actor.id}`, (tx) => {
          const { kind, id } = command.actor;
          const entity = this.find(kind, id);
          const activeEffects = entity.activeEffects.filter((one) => one.id !== command.effectId);
          tx.put(kind, { ...entity, activeEffects });
          return { left: activeEffects.length };
        });
      case "concentration.set":
        for (const { id, concentration, entries } of this.requests()) {
          const token = this.store.get("token", entries[0]?.tokenId ?? "");
          if (concentration && isSame(token?.actor, command.actor)) this.asked.delete(id);
        }
        return this.change(actor, `change concentration of ${command.actor.id}`, (tx) => {
          this.find(command.actor.kind, command.actor.id);
          this.concentrate(tx, command.actor, command.on);
          return {};
        });
      case "request.open":
        return this.openRequest(actor, command);
      case "request.roll":
        return this.answerRequest(actor, command);
      case "request.close":
        if (!this.asked.delete(command.requestId)) throw notFound("request", command.requestId);
        return {};
      case "table.roll": {
        const { name, formula, rows } = this.find("random-table", command.tableId);
        const roll = rollFormula(formula, this.rng);
        const row = rows.find(({ from, to }) => roll.total >= from && roll.total <= to);
        const text = rollInText(row?.text ?? "", this.rng);
        return this.record(actor, command, { kind: "table", name, roll, text });
      }
      case "deck.shuffle":
        return this.changeDeck(actor, "shuffle", command.deckId, (deck) => shuffled(deck, this.rng));
      case "deck.draw": {
        const { to = idOfActor(actor), count } = command;
        if (to !== GM_ID) this.find("player", to);
        return this.changeDeck(actor, "draw", command.deckId, (deck) =>
          drawn(deck, to, count, this.rng),
        );
      }
      case "deck.play":
        return this.playCard(actor, command);
      case "container.take":
      case "container.put": {
        const move = command.type === "container.take" ? taken : put;
        return this.exchange(actor, "exchange", command, (both) =>
          move(both, command, this.content()),
        );
      }
      case "container.coins": {
        const currency = Object.fromEntries(
          Object.entries(command.currency).filter(([, count]) => count !== undefined),
        );
        return this.exchange(actor, "exchange", command, (both) => withCoins(both, currency));
      }
      case "container.split":
        return this.change(actor, `share coins of ${command.containerId}`, (tx) => {
          const characters = [...new Set(command.characterIds)].map((id) => this.find("character", id));
          const shared = split(this.find("container", command.containerId), characters);
          tx.put("container", shared.container);
          for (const character of shared.characters) tx.put("character", character);
          return {};
        });
      case "party.experience":
        return this.change(actor, `give ${command.experience} experience`, (tx) => {
          for (const id of new Set(command.characterIds)) {
            const character = this.find("character", id);
            const experience = Math.max(0, character.experience + command.experience);
            tx.put("character", { ...character, experience });
          }
          return {};
        });
      case "party.rest":
        return this.takeRest(actor, command);
      case "scene.open":
        return this.openScene(actor, command.sceneId);
      case "time.advance":
        return this.letTimePass(actor, command.minutes);
      case "chat.say":
        return this.say(actor, command);
      case "chat.remove":
        this.messageOf(command.messageId);
        this.store.removeMessage(command.messageId);
        this.chatLog = this.chatLog.filter(({ id }) => id !== command.messageId);
        return {};
      case "sound.start": {
        const playlist = this.find("playlist", command.playlistId);
        const { trackId } = command;
        if (trackId !== undefined && !playlist.tracks.some(({ id }) => id === trackId)) {
          throw notFound("track", trackId);
        }
        this.player.start(playlist, trackId);
        return {};
      }
      case "sound.stop":
        this.player.stop(command.playlistId);
        return {};
      case "drawing.put":
        return this.putDrawing(actor, command);
      case "drawing.remove":
        return this.change(actor, `erase ${command.drawingIds.length} drawings`, (tx) => {
          for (const id of command.drawingIds) {
            this.find("drawing", id);
            if (tx.get("drawing", id)) tx.delete("drawing", id);
          }
          return {};
        });
      case "template.put":
        return this.putTemplate(actor, command);
      case "template.remove":
        return this.change(actor, "remove template", (tx) => {
          this.find("template", command.templateId);
          tx.delete("template", command.templateId);
          return { id: command.templateId };
        });
      case "combat.start":
        return this.startCombat(actor, command);
      case "combat.next":
        return this.passTurn(actor, command.sceneId);
      case "combat.previous":
        return this.change(actor, "previous turn", (tx) => {
          const combat = this.find("combat", command.sceneId);
          const turn = previousTurn(combat, combat.entries.length, this.skipsIn(combat));
          this.reactions.beginTurn(command.sceneId, undefined);
          return tx.put("combat", { ...combat, ...turn, acted: [] });
        });
      case "combat.turn":
        return this.change(actor, "give turn", (tx) => {
          const combat = this.find("combat", command.sceneId);
          const turn = this.placeIn(combat, command.tokenId);
          this.reactions.beginTurn(command.sceneId, command.tokenId);
          return this.beginTurn(tx, { ...combat, turn });
        });
      case "combat.join":
        return this.joinCombat(actor, command);
      case "combat.leave":
        return this.change(actor, "leave combat", (tx) => {
          const combat = this.find("combat", command.sceneId);
          this.placeIn(combat, command.tokenId);
          const left = combat.entries.filter(({ tokenId }) => tokenId !== command.tokenId);
          return tx.put("combat", withEntries(combat, left));
        });
      case "combat.place":
        return this.change(actor, "change initiative", (tx) => {
          const combat = this.find("combat", command.sceneId);
          this.placeIn(combat, command.tokenId);
          return tx.put("combat", withPlace(combat, command.tokenId, command));
        });
      case "condition.set":
        return this.setConditions(actor, command);
      case "form.take":
        return this.takeForm(actor, command);
      case "form.leave":
        return this.change(actor, `leave form ${command.characterId}`, (tx) => {
          if (!this.find("character", command.characterId).form) {
            throw new TableError("invalid", "It already has its own body");
          }
          this.leaveForm(tx, command.characterId);
          return {};
        });
      case "creature.summon":
        return this.summon(actor, command);
      case "creature.dismiss":
        return this.change(actor, `dismiss ${command.npcIds.join(", ")}`, (tx) => {
          for (const id of command.npcIds) this.find("npc", id);
          this.dismiss(tx, command.npcIds);
          return {};
        });
      case "ammunition.recover":
        return this.gatherAmmunition(actor, command.characterId);
      case "legendary.spend":
        return this.spendLegendary(actor, command);
      case "legendary.resist":
        return this.change(actor, `legendary resistance of ${command.npcId}`, (tx) => {
          const npc = this.find("npc", command.npcId);
          const { resistances = 0, resistancesSpent = 0 } = legendaryOf(npc) ?? {};
          if (resistancesSpent >= resistances) {
            throw new TableError("invalid", "There are no legendary resistances left");
          }
          tx.put("npc", { ...npc, resistancesSpent: resistancesSpent + 1 });
          const its = { actor: { kind: "npc", id: command.npcId }, secret: false } as const;
          this.stage(actor, its, { kind: "power", reach: "self", theme: "ward" });
          return { left: resistances - resistancesSpent - 1 };
        });
      case "combat.end":
        return this.change(actor, "end combat", (tx) => {
          this.find("combat", command.sceneId);
          tx.delete("combat", command.sceneId);
          this.reactions.end(command.sceneId);
          return { id: command.sceneId };
        });
      case "roll.test": {
        const sheet = this.rollSheet(command);
        const roll = rollTest(sheet, command.test, command.options ?? {}, this.rng);
        this.stageFeatures(actor, command);
        this.stage(actor, command, { kind: "test", test: command.test });
        return this.record(actor, command, { kind: "test", test: command.test, ...roll });
      }
      case "roll.attack":
        return this.rollAttack(actor, command);
      case "roll.damage": {
        if (command.targetTokenId) this.findVisibleToken(actor, command.targetTokenId);
        const { name, damage, attack } = this.attackFor(command);
        if (damage.length === 0) throw new TableError("invalid", "That does not deal damage");
        const options = { ...command.options, critical: command.critical };
        const roll = rollDamage(damage, options, this.rng);
        this.stageFeatures(actor, command);
        this.stageDamage(actor, command, damage);
        // What everybody saves against has no roll before its damage.
        if (command.attack.kind === "action" && !attack) {
          this.spendRecharge(actor, command.actor, command.attack.actionId, name);
        }
        const { requestId } = command;
        const about = requestId !== undefined && this.asked.has(requestId) ? { requestId } : {};
        return this.record(actor, command, { kind: "damage", name, damage: roll }, about);
      }
      case "roll.healing": {
        const spell = prepareSpell(
          this.casterSheet(command),
          command.spellId,
          slotOption(command.slotLevel),
        );
        if (!spell.healing) throw new TableError("invalid", "That spell does not heal");
        const healing = rollHealing(spell.healing, command.options ?? {}, this.rng);
        if (!this.isCasting(command.actor, command.spellId)) {
          this.stage(actor, command, spellCue(spell, "full"));
        }
        return this.record(actor, command, { kind: "healing", name: spell.spell.name, healing });
      }
      case "roll.formula": {
        const roll = rollFormula(command.formula, this.rng);
        return this.record(actor, command, { kind: "formula", name: command.label, roll });
      }
      case "roll.again":
        return this.rollAgain(actor, command.rollId);
      case "spell.cast":
        return this.castSpell(actor, command);
      case "ability.use":
        return this.useAbility(actor, command);
    }
  }

  // Content

  private createEntities(
    actor: Actor,
    entities: {
      kind: EditableKind;
      data: Record<string, unknown>;
      replaceDeleted?: boolean | undefined;
    }[],
    built?: CommandOf<"entity.create-many">["walls"],
  ): { kind: EditableKind; id: string; changeId?: number; warnings: string[] }[] {
    const [first] = entities;
    const label =
      entities.length === 1 && first
        ? `create ${first.kind} ${first.data.name ?? first.data.title ?? first.data.id ?? ""}`.trim()
        : `create ${entities.length} entities`;
    const { result, changeId, warnings } = this.transact(actor, label, (tx) => {
      if (built) tx.put("scene", this.withWalls(built));
      return entities.map(({ kind, data, replaceDeleted }) => {
        const id = data.id ?? this.freeId(tx, kind, String(data.name ?? data.title ?? kind));
        const isTaken = (one: string) =>
          replaceDeleted ? tx.get(kind, one) !== undefined : this.idExists(tx, kind, one);
        if (typeof id === "string" && isTaken(id)) {
          throw new TableError("already-exists", `${kind} "${id}" already exists or is in the trash`);
        }
        const own =
          actor.role !== "player"
            ? {}
            : kind === "journal"
              ? { playerId: actor.playerId }
              : kind === "record"
                ? { players: [actor.playerId] }
                : {};
        const signed = { ...data, id, ...own };
        const entity = this.putTidy(tx, kind, signed);
        this.checkReferences(tx, kind, entity);
        if (actor.role === "player" && kind === "character") {
          this.assertKnownItems(entity as EntityOf<"character">, []);
          const player = this.find("player", actor.playerId);
          tx.put("player", { ...player, characterIds: [...player.characterIds, entity.id] });
        }
        return { kind, id: entity.id };
      });
    });
    return result.map((created) => ({
      ...created,
      ...(changeId === undefined ? {} : { changeId }),
      warnings: warningsFor(warnings, created),
    }));
  }

  /** Brings what somebody took from another campaign, as one change. */
  receive(actor: Actor, parcel: Parcel): { name: string; count: number; root?: Parcel["root"] } {
    try {
      const { result } = this.transact(actor, `import ${parcel.name}`, (tx) => {
        const taken = new Set<string>();
        const freeId = (kind: Kind, id: string) => {
          for (let suffix = 1; ; suffix++) {
            const next = suffix === 1 ? id : `${id.slice(0, 50)}-${suffix}`;
            const key = `${kind}:${next}`;
            if (taken.has(key) || this.store.isTaken(kind, next)) continue;
            taken.add(key);
            return next;
          }
        };
        const { entities, root } = unpacked(parcel, this.store, freeId);
        for (const { kind, data } of entities) tx.put(kind, data);
        return { name: parcel.name, count: entities.length, ...(root ? { root } : {}) };
      });
      this.look();
      return result;
    } catch (error) {
      throw toTableError(error);
    }
  }

  /** A whole campaign, with its players, in the place of the empty one that this is. */
  fill(actor: Actor, { name, entities }: Parcel): void {
    try {
      this.transact(actor, `import ${name}`, (tx) => {
        for (const { kind, data } of entities) tx.put(kind, data);
      });
      this.look();
    } catch (error) {
      throw toTableError(error);
    }
  }

  private updateEntity(actor: Actor, command: CommandOf<"entity.update">) {
    const { kind, id } = command;
    const previous = this.find(kind, id);
    const { changeId, warnings } = this.transact(actor, `update ${kind} ${id}`, (tx) =>
      this.patchEntity(tx, actor, command),
    );
    if (kind === "character") this.stageChanges(actor, previous as EntityOf<"character">);
    return {
      kind,
      id,
      ...(changeId === undefined ? {} : { changeId }),
      warnings: warningsFor(warnings, { kind, id }),
    };
  }

  private patchEntity(
    tx: Transaction,
    actor: Actor,
    { kind, id, patch, unset }: Omit<CommandOf<"entity.update">, "type">,
  ): void {
    if (patch.id !== undefined && patch.id !== id) {
      throw new TableError("invalid", "The id of an entity cannot change");
    }
    const previous = tx.get(kind, id);
    if (!previous) throw notFound(kind, id);
    const next: Record<string, unknown> = { ...previous, ...patch };
    for (const field of unset ?? []) delete next[field];
    const entity = this.putTidy(tx, kind, { ...next, id });
    this.checkReferences(tx, kind, entity, previous);
    if (kind === "character" || kind === "npc") {
      this.dressTokens(tx, kind, previous as Dressed, entity as Dressed);
    }
    if (actor.role === "player" && kind === "character") {
      this.assertKnownItems(entity as EntityOf<"character">, this.find("character", id).inventory);
    }
  }

  private updateEntities(actor: Actor, updates: CommandOf<"entity.update-many">["updates"]) {
    return this.change(actor, `update ${updates.length} entities`, (tx) => {
      for (const update of updates) this.patchEntity(tx, actor, update);
      return { count: updates.length };
    });
  }

  private deleteEntities(
    actor: Actor,
    { entities, related }: CommandOf<"entity.delete-many">,
  ) {
    return this.change(actor, `delete ${entities.length} entities`, (tx) => {
      for (const { kind, id } of entities) {
        if (kind === "campaign") {
          throw new TableError("invalid", "The campaign itself cannot be deleted");
        }
        // Something related to a previous one may already be gone.
        this.find(kind, id);
        const others = related ? this.relatedTo(kind, id, tx) : [];
        if (tx.get(kind, id)) tx.delete(kind, id);
        for (const other of others) if (tx.get(other.kind, other.id)) tx.delete(other.kind, other.id);
      }
      return { count: entities.length };
    });
  }

  private copyEntity(actor: Actor, { kind, id, name }: CommandOf<"entity.copy">) {
    if (kind === "campaign" || kind === "combat" || kind === "token") {
      throw new TableError("invalid", `A ${kind} is not copied like this`);
    }
    const original = this.find(kind, id) as { id: string; name?: string; title?: string };
    const label = kind === "journal" ? "title" : "name";
    const named = name ?? original[label] ?? id;
    return this.change(actor, `copy ${kind} ${id}`, (tx) => {
      const copy = tx.put(kind, {
        ...original,
        id: this.freeId(tx, kind, named),
        [label]: named,
        ...(kind === "scene" ? { visible: false } : {}),
      });
      if (kind === "scene") {
        // Characters are one of a kind: they stay where they are.
        const there = this.store
          .list("token")
          .filter(({ sceneId, actor }) => sceneId === id && actor?.kind !== "character");
        const copies = new Map(there.map((token) => [token.id, this.copyToken(tx, token, { sceneId: copy.id }).id]));
        for (const { id: from, attachedTo } of there) {
          const own = tx.get("token", copies.get(from) ?? "");
          const carrier = attachedTo && copies.get(attachedTo);
          if (own && carrier) tx.put("token", { ...own, attachedTo: carrier });
        }
        const attached = <T extends { attachedTo?: string | undefined }>({ attachedTo, ...thing }: T) => {
          const carrier = attachedTo && copies.get(attachedTo);
          return carrier ? { ...thing, attachedTo: carrier } : thing;
        };
        const { walls } = copy as Scene;
        if (walls?.some((wall) => wall.attachedTo)) tx.put("scene", { ...copy, walls: walls.map(attached) });
        for (const other of ["layer", "drawing", "pin", "region"] as const) {
          for (const thing of this.store.list(other)) {
            if (thing.sceneId !== id) continue;
            const name = "name" in thing ? thing.name : thing.shape;
            tx.put(other, {
              ...JSON.parse(
                JSON.stringify(attached(thing)).replaceAll(`"sceneId":"${id}"`, `"sceneId":"${copy.id}"`),
              ),
              id: this.freeId(tx, other, name),
            });
          }
        }
      }
      return { kind, id: copy.id };
    });
  }

  /** The copy of a creature has hit points of its own, so it is a creature of its own. */
  private copyToken(tx: Transaction, token: Token, changes: Partial<Token>): Token {
    const npc = token.actor?.kind === "npc" ? this.store.get("npc", token.actor.id) : undefined;
    const names = npc ? tx.list("npc").map((other) => other.name) : [];
    const creature =
      npc &&
      tx.put("npc", { ...npc, ...UNHARMED, id: this.freeId(tx, "npc", npc.name), name: numbered(npc.name, names) });
    const name = changes.name ?? token.name;
    const { follows: _, attachedTo: __, ...alone } = token;
    return tx.put("token", {
      ...alone,
      ...changes,
      ...(creature ? { actor: { kind: "npc", id: creature.id } } : {}),
      id: this.freeId(tx, "token", name),
    });
  }

  private copyTokens(actor: Actor, { tokenIds, sceneId, at }: CommandOf<"token.copy">) {
    const scene = this.find("scene", sceneId);
    const tokens = [...new Set(tokenIds)].map((id) => this.find("token", id));
    const corner = (axis: "x" | "y") => Math.min(...tokens.map(({ position }) => position[axis]));
    const [left, top] = [corner("x"), corner("y")];
    return this.change(actor, `copy ${tokens.length} tokens`, (tx) => {
      const copies = tokens.map((token) => {
        const { columns, rows } = sidesOf(token);
        const inside = (value: number, most: number) => Math.max(0, Math.min(most, value));
        const { position } = token;
        const names = tx.list("token").filter((other) => other.sceneId === sceneId);
        return this.copyToken(tx, token, {
          sceneId,
          position: {
            ...position,
            x: inside(at.x + position.x - left, scene.columns - columns),
            y: inside(at.y + position.y - top, scene.rows - rows),
          },
          // Only creatures are told apart by their name. There is no second Aria.
          ...(token.actor?.kind === "npc"
            ? { name: numbered(token.name, names.map(({ name }) => name)) }
            : {}),
        });
      });
      this.copyCargo(tx, tokens.map((token, index) => [token, copies[index] as Token]));
      return { tokenIds: copies.map(({ id }) => id) };
    });
  }

  /** The second ship has sails and a crew of its own. There is no second Aria on board. */
  private copyCargo(tx: Transaction, carriers: [original: Token, copy: Token][]): void {
    const known = new Set(carriers.map(([{ id }]) => id));
    const line = [...carriers];
    for (const pair of line) {
      const [original, copy] = pair;
      const isItsOwn = (thing: { attachedTo?: string | undefined }) => thing.attachedTo === original.id;
      for (const token of this.store.list("token")) {
        if (!isItsOwn(token) || known.has(token.id)) continue;
        if (token.sceneId !== original.sceneId || token.actor?.kind === "character") continue;
        known.add(token.id);
        const { sceneId, position, rotation } = besideCopy(tx, pair, "token", token);
        const names = tx.list("token").filter((other) => other.sceneId === sceneId);
        const changes = {
          ...{ sceneId, position, attachedTo: copy.id },
          ...(rotation === undefined ? {} : { rotation }),
          ...(token.actor ? { name: numbered(token.name, names.map(({ name }) => name)) } : {}),
        };
        line.push([token, this.copyToken(tx, token, changes)]);
      }
      for (const kind of ["layer", "drawing", "pin", "region"] as const) {
        for (const thing of this.store.list(kind)) {
          if (!isItsOwn(thing) || thing.sceneId !== original.sceneId) continue;
          const next = besideCopy(tx, pair, kind, thing);
          const id = this.freeId(tx, kind, "name" in next ? next.name : next.shape);
          tx.put(kind, { ...next, id, attachedTo: copy.id });
        }
      }
      const walls = (this.store.get("scene", original.sceneId)?.walls ?? []).filter(isItsOwn);
      const here = tx.get("scene", copy.sceneId);
      if (walls.length === 0 || !here) continue;
      const added = walls.map((wall) => ({ ...wallBesideCopy(tx, pair, wall), attachedTo: copy.id }));
      tx.put("scene", { ...here, walls: [...(here.walls ?? []), ...added] });
    }
  }

  /** What a character starts using by hand on its sheet, such as Rage. */
  private stageChanges(actor: Actor, previous: EntityOf<"character">): void {
    const { id, activeFeatures, resources } = this.find("character", previous.id);
    const started = activeFeatures.filter((one) => !previous.activeFeatures.includes(one));
    const spent = resources.filter(({ id: one, used }) => {
      const before = previous.resources.find((other) => other.id === one);
      return before !== undefined && used > before.used;
    });
    for (const featureId of new Set([...started, ...spent.map((resource) => resource.id)])) {
      this.stage(actor, { actor: { kind: "character", id } }, featureCue(featureId));
    }
  }

  /**
   * A new look goes to the tokens that still wear the old one. Those that the GM dressed in another
   * way, or renamed to hide who they are, stay as they were.
   */
  private dressTokens(tx: Transaction, kind: ActorRef["kind"], old: Dressed, now: Dressed): void {
    for (const token of this.store.list("token")) {
      if (token.actor?.kind !== kind || token.actor.id !== now.id) continue;
      if (kind === "npc" && !token.name.toLowerCase().includes(old.name.toLowerCase())) continue;
      const next: Record<string, unknown> = { ...token };
      let isNew = false;
      for (const [worn, own] of LOOKS) {
        if (isDeepStrictEqual(old[own], now[own]) || !isDeepStrictEqual(token[worn], old[own])) continue;
        isNew = true;
        if (now[own] === undefined) delete next[worn];
        else next[worn] = now[own];
      }
      if (isNew) tx.put("token", next);
    }
  }

  /** Walls that come as data can overlap, and a door under a wall would open to nothing. */
  private putTidy(tx: Transaction, kind: EditableKind, data: Record<string, unknown>) {
    const entity = tx.put(kind, data);
    if (kind !== "scene" || !("walls" in data)) return entity;
    const scene = entity as Scene;
    return tx.put("scene", { ...scene, walls: tidyWalls(scene.walls) });
  }

  /** What makes no sense without it: the tokens of a creature, or the creature of its last token. */
  private relatedTo(
    kind: EditableKind,
    id: string,
    among: Pick<Transaction, "list"> = this.store,
  ): { kind: "token" | "npc"; id: string }[] {
    const tokens = among.list("token");
    if (kind === "character" || kind === "npc") {
      return tokens
        .filter(({ actor }) => actor?.kind === kind && actor.id === id)
        .map((token) => ({ kind: "token", id: token.id }));
    }
    const actor = kind === "token" ? this.find("token", id).actor : undefined;
    if (actor?.kind !== "npc" || !this.store.get("npc", actor.id)) return [];
    const isUsed = tokens.some(
      (token) => token.id !== id && token.actor?.kind === "npc" && token.actor.id === actor.id,
    );
    return isUsed ? [] : [{ kind: "npc", id: actor.id }];
  }

  private restoreEntity(actor: Actor, kind: EditableKind, id: string) {
    const trashed = this.store.trash().find((entry) => entry.kind === kind && entry.id === id);
    if (!trashed) throw new TableError("not-found", `${kind} "${id}" is not in the trash`);
    return this.change(actor, `restore ${kind} ${id}`, (tx) => {
      const entity = tx.put(kind, trashed.data);
      this.checkReferences(tx, kind, entity);
      return { kind, id };
    });
  }

  /** Only new references are checked, so that something can be edited after a deletion. */
  private checkReferences(
    tx: Transaction,
    kind: EditableKind,
    entity: { id: string },
    previous?: { id: string },
  ): void {
    const require = (target: "scene" | "character" | "npc" | "class", id: string) => {
      const exists = tx.get(target, id) ?? (target === "class" && this.content().classes.get(id));
      if (!exists) throw new TableError("invalid", `${kind} refers to unknown ${target} "${id}"`);
    };
    if (kind === "token") {
      const token = entity as Token;
      require("scene", token.sceneId);
      const before = previous as Token | undefined;
      const sameActor =
        token.actor?.kind === before?.actor?.kind && token.actor?.id === before?.actor?.id;
      if (token.actor && !sameActor) require(token.actor.kind, token.actor.id);
      // A smaller scene may leave tokens outside; they can still be edited without moving them.
      const moved =
        token.sceneId !== before?.sceneId ||
        JSON.stringify(token.position) !== JSON.stringify(before.position);
      if (moved) this.assertInside(tx.get("scene", token.sceneId) as Scene, token.position);
    }
    if (kind === "encounter") {
      for (const { npcId } of (entity as EntityOf<"encounter">).groups) require("npc", npcId);
    }
    if (kind === "combat") require("scene", entity.id);
    if (kind === "subclass") require("class", (entity as EntityOf<"subclass">).classId);
  }

  /**
   * Computes every sheet that the change affects before saving it. Something that cannot be
   * computed is rejected instead of breaking the table later. Returns the missing content.
   */
  private checkSheets(tx: Transaction): Map<string, string[]> {
    const kinds = new Set([...tx.pending.values()].map(({ kind }) => kind));
    const contentChanged = [...kinds].some((kind) => CONTENT_KINDS.has(kind));
    const content = contentChanged ? contentOf(tx) : this.content();
    const affected = <K extends "character" | "npc">(kind: K) =>
      contentChanged && kind === "character"
        ? tx.list(kind)
        : [...tx.pending.values()].flatMap((entry) => {
            const entity = entry.kind === kind ? tx.get(kind, entry.id) : undefined;
            return entity ? [entity] : [];
          });

    const missing = new Map<string, string[]>();
    for (const character of affected("character")) {
      const activate = character.features
        .filter(({ toggle }) => toggle)
        .map(({ id }) => id);
      try {
        missing.set(
          character.id,
          deriveCharacter(character, content, { activate }).missingContent,
        );
      } catch (error) {
        // A sheet that was already broken must not block unrelated edits.
        if (!tx.pending.has(`character:${character.id}`) && this.isBroken(character.id)) continue;
        throw cannotCompute("character", character.id, error);
      }
    }
    for (const npc of affected("npc")) {
      try {
        deriveNpc(npc, content);
      } catch (error) {
        throw cannotCompute("npc", npc.id, error);
      }
    }
    return missing;
  }

  private isBroken(characterId: string): boolean {
    try {
      this.characterSheet(characterId);
      return false;
    } catch {
      return true;
    }
  }

  /**
   * Players may only carry SRD items and those they already have. Otherwise, guessing the id of
   * a custom item would reveal it.
   */
  private assertKnownItems(
    character: EntityOf<"character">,
    previous: EntityOf<"character">["inventory"],
  ): void {
    const owned = new Set(previous.map(({ itemId }) => itemId));
    for (const { itemId } of character.inventory) {
      const isPublic = SRD_ITEM_IDS.has(itemId) && !this.store.get("item", itemId);
      if (!isPublic && !owned.has(itemId)) throw notFound("item", itemId);
    }
  }

  private idExists(tx: Transaction, kind: EditableKind, id: string): boolean {
    return tx.get(kind, id) !== undefined || this.store.isTaken(kind, id);
  }

  private freeId(tx: Transaction, kind: Kind, name: string): string {
    const base =
      name
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 50)
        .replace(/-$/, "") || kind;
    for (let suffix = 1; ; suffix++) {
      const id = suffix === 1 ? base : `${base}-${suffix}`;
      if (tx.get(kind, id) === undefined && !this.store.isTaken(kind, id)) return id;
    }
  }

  // Players

  private invitePlayer(actor: Actor, name: string) {
    const { playerId } = this.change(actor, `invite ${name}`, (tx) => {
      const player = tx.put("player", { id: this.freeId(tx, "player", name), name });
      return { playerId: player.id };
    });
    return { playerId, key: this.issueKey(playerId) };
  }

  private updatePlayer(actor: Actor, { playerId, patch }: CommandOf<"player.update">) {
    const player = this.find("player", playerId);
    for (const id of patch.characterIds ?? []) {
      if (!this.store.get("character", id)) {
        throw new TableError("invalid", `There is no character "${id}"`);
      }
    }
    return this.change(actor, `update player ${playerId}`, (tx) => {
      const { id, name, characterIds } = tx.put("player", {
        ...player,
        ...(patch.name === undefined ? {} : { name: patch.name }),
        ...(patch.role === undefined ? {} : { role: patch.role }),
        ...(patch.characterIds === undefined
          ? {}
          : { characterIds: [...new Set(patch.characterIds)] }),
      });
      return { id, name, characterIds };
    });
  }

  private setProfile(actor: Actor, { macros, dice }: CommandOf<"profile.set">) {
    for (const step of macros?.flatMap(({ steps }) => steps) ?? []) {
      if (!isMacroStep(step)) {
        throw new TableError("invalid", "A macro can only roll, cast or use something");
      }
      const parsed = CommandSchema.safeParse(step);
      if (!parsed.success) throw invalid(parsed.error);
    }
    return this.change(actor, "change profile", (tx) => {
      const playerId = actor.role === "gm" ? actor.assistant : actor.playerId;
      const { dice: before, ...own } =
        playerId === undefined ? this.find("campaign", "main") : this.find("player", playerId);
      const chosen = dice === undefined ? before : (dice ?? undefined);
      tx.put(playerId === undefined ? "campaign" : "player", {
        ...own,
        ...(macros ? { macros } : {}),
        ...(chosen ? { dice: chosen } : {}),
      });
      return {};
    });
  }

  private issueKey(playerId: string): string {
    const key = randomBytes(24).toString("base64url");
    this.store.setPlayerKey(playerId, hashKey(key));
    return key;
  }

  // Map

  private moveToken(actor: Actor, { tokenId, path }: CommandOf<"token.move">) {
    const token = this.find("token", tokenId);
    const scene = this.find("scene", token.sceneId);
    const going = this.wayOf(this.passesWalls(actor, scene), scene, token, path);
    const behind = this.goingBehind([going]);
    const result = this.change(actor, `move ${token.name}`, (tx) => {
      this.arrive(tx, going);
      for (const one of behind) this.arrive(tx, one);
      const { goal, isStopped, way } = going;
      const asked = [token.position, ...(isStopped ? [goal] : path)];
      // Going around a wall takes longer than what somebody pointed at.
      const walked = [token.position, ...way];
      return { distance: Math.max(...[asked, walked].map((steps) => pathLength(steps, scene.grid))) };
    });
    this.beginWalks([going, ...behind]);
    for (const one of [going, ...behind]) this.unleash(one);
    this.tellWalk(going);
    return result;
  }

  /** Nobody strikes whoever is taken somewhere else without a way. */
  private tellWalk({ token, way }: Going): void {
    if (way.length > 0) this.reactions.moved(token, [token.position, ...way]);
  }

  /** Everybody walks at once, and what they carry goes with them. */
  private beginWalks(going: readonly Going[]): void {
    const tokens = this.store.list("token");
    const known = new Set(going.map(({ token }) => token.id));
    for (const { token, way } of going) {
      const placed = this.find("token", token.id);
      this.walks.begin(placed, way);
      if (way.length < 2) continue;
      const { x, y, elevation } = placed.position;
      const grid = this.store.get("scene", placed.sceneId)?.grid;
      for (const rider of carriedBy(tokens, [token.id])) {
        if (known.has(rider.id)) continue;
        known.add(rider.id);
        const { position: its } = rider;
        const path = way.map((step) => {
          const row = its.y + step.y - y;
          const across = step.x + shiftOf(grid, step.y) - x - shiftOf(grid, y);
          const column = its.x + shiftOf(grid, its.y) + across - shiftOf(grid, row);
          return { x: column, y: row, elevation: its.elevation + step.elevation - elevation };
        });
        this.walks.begin(rider, path);
      }
    }
  }

  /** Those who follow somebody that moves. In a fight, each one moves in their own turn. */
  private goingBehind(leaders: readonly Going[]): Going[] {
    const moving = new Set(leaders.map(({ token }) => token.id));
    const tokens = this.store.list("token");
    return leaders.flatMap(({ token, goal, way }) => {
      if (this.store.get("combat", token.sceneId)) return [];
      const line = lineBehind(tokens, token, moving);
      if (line.length === 0) return [];
      for (const { id } of line) moving.add(id);
      const scene = this.find("scene", token.sceneId);
      const from = this.walks.placed(token).position;
      const places = line.map((one) => this.walks.placed(one).position);
      const steps = way.length > 0 ? way : [goal];
      return waysBehind(places, from, steps).flatMap((path, index): Going[] => {
        const one = line[index];
        if (!one || path.length === 0) return [];
        try {
          return [this.wayOf(false, scene, one, path)];
        } catch (error) {
          // Whoever cannot get there waits where they are.
          if (error instanceof TableError) return [];
          throw error;
        }
      });
    });
  }

  private follow(actor: Actor, { tokenIds, leaderId }: CommandOf<"token.follow">) {
    const tokens = [...new Set(tokenIds)].map((id) => this.find("token", id));
    const leader = leaderId === undefined ? undefined : this.findVisibleToken(actor, leaderId);
    if (leader && tokens.some(({ id, sceneId }) => id === leader.id || sceneId !== leader.sceneId)) {
      throw new TableError("invalid", "Whoever follows somebody is another token of the same scene");
    }
    const names = tokens.map(({ name }) => name).join(", ");
    return this.change(actor, leader ? `follow ${leader.name}: ${names}` : `stop following: ${names}`, (tx) => {
      let ahead: Pick<Token, "id"> | undefined = leader;
      for (const { follows: _, ...token } of tokens) {
        tx.put("token", ahead ? { ...token, follows: ahead.id } : token);
        if (ahead) ahead = token;
      }
      return {};
    });
  }

  private attach(actor: Actor, { carrierId, things, area }: CommandOf<"token.attach">) {
    const carrier = this.find("token", carrierId);
    const scene = this.find("scene", carrier.sceneId);
    const isLoop = (kind: CargoKind, id: string) =>
      kind === "token" && isCarriedBy(this.store, carrier, id);
    const named = things?.map(({ kind, id }) => {
      const thing = this.find(kind, id);
      if (thing.sceneId !== carrier.sceneId || isLoop(kind, id)) {
        throw new TableError("invalid", `${kind} "${id}" cannot go with "${carrierId}"`);
      }
      return { kind, thing };
    });
    const box: Box = area
      ? { x: area.x, y: area.y, columns: area.width, rows: area.height }
      : holdOf(this.store, carrier);
    const isLoose = (thing: { attachedTo?: string | undefined }) =>
      thing.attachedTo === undefined || this.store.get("token", thing.attachedTo) === undefined;
    const inside = CARGO_KINDS.flatMap((kind) =>
      this.store.list(kind).flatMap((thing) => {
        if (thing.sceneId !== scene.id || !isLoose(thing) || isLoop(kind, thing.id)) return [];
        // The ground under a cart is not on top of it.
        if (!area && "model" in thing && isFloor(thing.model)) return [];
        return isWithin(boxOf(kind, thing, scene.grid), box) ? [{ kind, thing }] : [];
      }),
    );
    const taken = named ?? inside;
    const isTaken = (wall: Wall) => !named && isLoose(wall) && isWallWithin(wall, box, area !== undefined);
    const walls = (scene.walls ?? []).filter(isTaken).length;
    return this.change(actor, `attach ${taken.length + walls} things to ${carrier.name}`, (tx) => {
      for (const { kind, thing } of taken) tx.put(kind, { ...thing, attachedTo: carrierId });
      if (walls > 0) {
        const next = scene.walls.map((wall) => (isTaken(wall) ? { ...wall, attachedTo: carrierId } : wall));
        tx.put("scene", { ...scene, walls: next });
      }
      return { count: taken.length + walls };
    });
  }

  private detach(actor: Actor, { carrierId, things = [] }: CommandOf<"token.detach">) {
    const named = things.map(({ kind, id }) => ({ kind, thing: this.find(kind, id) }));
    const from = carrierId === undefined ? undefined : this.find("token", carrierId);
    const who = from?.name ?? named.map(({ thing }) => ("name" in thing ? thing.name : thing.id)).join(", ");
    return this.change(actor, `detach ${from ? "from " : ""}${who}`, (tx) => {
      let count = from ? release(tx, new Set([from.id])) : 0;
      for (const { kind, thing } of named) {
        const { attachedTo, ...free } = tx.get(kind, thing.id) ?? thing;
        if (attachedTo === undefined) continue;
        tx.put(kind, free);
        count++;
      }
      return { count };
    });
  }

  private lookFrom(tokenId: string) {
    const token = this.find("token", tokenId);
    const scene = this.find("scene", token.sceneId);
    if (!seesAlone(scene)) throw new TableError("invalid", "That scene does not work out what they see");
    return this.watch.eyes(scene, tokenId);
  }

  /** Other hit points for each creature, as its dice say. */
  private rollHitPoints(actor: Actor, npcIds: readonly string[]) {
    const rolled = [...new Set(npcIds)].map((id) => {
      const npc = this.find("npc", id);
      const hitDice = hitDiceOf(npc);
      const roll = rollFormula(hitDice, this.rng);
      return { npc: { ...npc, hitDice, maxHp: Math.max(1, roll.total) }, roll };
    });
    const result = this.change(actor, `roll hit points of ${rolled.length} creatures`, (tx) => {
      for (const { npc } of rolled) tx.put("npc", npc);
      return { creatures: rolled.map(({ npc: { id, maxHp } }) => ({ npcId: id, maxHp })) };
    });
    return result;
  }

  private passesWalls({ role }: Actor, { passWalls }: Scene): boolean {
    return role !== "player" || passWalls === true;
  }

  /** How somebody gets to some places, and what they set off on the way. */
  private wayOf(passesWalls: boolean, scene: Scene, token: Token, path: readonly Position[]): Going {
    for (const position of path) this.assertInside(scene, position);
    const from = this.walks.placed(token).position;
    // Nobody runs into the hull of their own ship.
    const walls = wallsOf(scene).filter(
      ({ attachedTo }) =>
        attachedTo === undefined ||
        !isCarriedBy(this.store, this.store.get("token", attachedTo) ?? { id: attachedTo }, token.id),
    );
    const all = walks(token) ? wayThrough({ ...scene, walls }, sidesOf(token), [from, ...path]) : [];
    if (!passesWalls && walks(token) && all.length === 0) {
      throw new TableError("blocked", "There is a wall in the way");
    }
    const last = path.at(-1) ?? from;
    const steps = all.length > 0 ? all : [last];
    const { end, triggered } = crossingOf(this.store.list("region"), token, [from, ...steps]);
    const isStopped = end !== undefined && end < steps.length;
    const goal = (isStopped && steps[end - 1]) || last;
    const way = isStopped ? all.slice(0, end) : all;
    const places = [from, ...(way.length > 0 ? way : [goal])];
    const cost = wayCost(places, roughFor(this.store.list("region"), token), scene.grid);
    return { token, goal, way, isStopped, triggered, cost };
  }

  private arrive(tx: Transaction, { token, goal, triggered, cost }: Going): void {
    tx.put("token", { ...token, position: goal });
    const combat = tx.get("combat", token.sceneId);
    if (cost > 0 && combat?.entries.some(({ tokenId }) => tokenId === token.id)) {
      const walked = { ...combat.walked, [token.id]: (combat.walked?.[token.id] ?? 0) + cost };
      tx.put("combat", { ...combat, walked });
    }
    for (const region of triggered) this.applyDeeds(tx, region, token.id);
  }

  /** What a region changes, which is undone together with the step that set it off. */
  private applyDeeds(tx: Transaction, region: Region, tokenId: string): void {
    for (const deed of region.does) {
      const scene = tx.get("scene", region.sceneId);
      if (!scene) return;
      switch (deed.type) {
        case "teleport": {
          const token = tx.get("token", tokenId);
          const there = tx.get("scene", deed.sceneId);
          if (!token || !there) break;
          const { columns, rows } = sidesOf(token);
          const position = {
            ...token.position,
            x: Math.max(0, Math.min(deed.x, there.columns - columns)),
            y: Math.max(0, Math.min(deed.y, there.rows - rows)),
          };
          tx.put("token", { ...token, sceneId: there.id, position });
          break;
        }
        case "light":
          tx.put("scene", { ...scene, light: deed.light });
          break;
        case "door":
          if (scene.walls?.some((wall) => wall.door && joins(wall, deed.from, deed.to))) {
            this.swing(tx, scene, deed);
          }
          break;
        case "reveal": {
          const token = tx.get("token", deed.tokenId);
          if (token?.hidden) tx.put("token", { ...token, hidden: false });
          break;
        }
        case "pause":
          tx.put("campaign", { ...this.find("campaign", "main"), paused: true });
      }
    }
    if (region.once) tx.put("region", { ...region, off: true });
  }

  private unleash({ token, triggered }: Pick<Going, "token" | "triggered">): void {
    for (const region of triggered) for (const deed of region.does) this.doDeed(region, deed, token);
  }

  /** What a region does and is not saved as a change: it asks, it tells and it rolls. */
  private doDeed({ sceneId, does }: Region, deed: Deed, token: Token): void {
    const { actor } = token;
    if (!actor) return;
    switch (deed.type) {
      case "message": {
        const { name = "" } = this.store.get("campaign", "main") ?? {};
        const owners = this.store.list("player").filter(({ id }) => this.ownsToken(id, token.id));
        const to =
          deed.to === "table" ? undefined : deed.to === "gm" ? [GM_ID] : owners.map(({ id }) => id);
        const heard = to && (to.length > 0 ? to : [GM_ID]);
        this.post({ by: GM_ID, name, kind: "say", text: deed.text, ...(heard ? { to: heard } : {}) });
        return;
      }
      case "ask": {
        const { test, dc, label } = deed;
        if (!this.trySheet(token)) return;
        // Whoever went somewhere else rolls there, where people see them.
        const isAway = does.some(({ type }) => type === "teleport");
        const where = (isAway && this.store.get("token", token.id)?.sceneId) || sceneId;
        const entries = [{ tokenId: token.id }];
        this.ask({ sceneId: where, test, label, entries, ...(dc === undefined ? {} : { dc }) });
        return;
      }
      case "damage": {
        const { formula, damageType: type, label } = deed;
        const source: Source = { kind: "custom", name: label };
        const damage = rollDamage([{ source, type, formula, parts: [] }], {}, this.rng);
        this.log({
          ...{ actor, actorName: token.name, tokenId: token.id },
          ...this.targetOf(token.id),
          secret: token.hidden,
          result: { kind: "damage", name: label, damage },
        });
        return;
      }
      case "show": {
        const entry = this.store.get("journal", deed.journalId);
        if (!entry) return;
        const text = publicText(entry.content).slice(0, 20_000);
        this.emit({ kind: "show", title: entry.title, ...(text ? { text } : {}) });
        return;
      }
      case "sound": {
        const playlist = this.store.get("playlist", deed.playlistId);
        const track = playlist?.tracks.find(({ id }) => id === deed.trackId);
        if (playlist && track) {
          this.emit({ kind: "sound", assetId: track.assetId, volume: playlist.volume });
        }
      }
    }
  }

  /** Something that happens wherever a turn begins. */
  private wakeRegions(actor: Actor, tokenId: string | undefined): void {
    const token = tokenId === undefined ? undefined : this.store.get("token", tokenId);
    const triggered = token ? wakingOf(this.store.list("region"), token) : [];
    if (!token || triggered.length === 0) return;
    this.change(actor, `region under ${token.name}`, (tx) => {
      for (const region of triggered) this.applyDeeds(tx, region, token.id);
      return {};
    });
    this.unleash({ token, triggered });
  }

  private moveTokens(actor: Actor, moves: CommandOf<"token.move-many">["moves"]) {
    const going = moves.map(({ tokenId, path }) => {
      const token = this.find("token", tokenId);
      const scene = this.find("scene", token.sceneId);
      return this.wayOf(this.passesWalls(actor, scene), scene, token, path);
    });
    going.push(...this.goingBehind(going));
    const result = this.change(actor, `move ${moves.length} tokens`, (tx) => {
      for (const one of going) this.arrive(tx, one);
      return { count: moves.length };
    });
    this.beginWalks(going);
    for (const one of going) this.unleash(one);
    for (const one of going) this.tellWalk(one);
    return result;
  }

  private lightToken(actor: Actor, { tokenId, light }: CommandOf<"token.light">) {
    const { light: _, ...token } = this.find("token", tokenId);
    return this.change(actor, `${light ? "light" : "put out"} ${token.name}`, (tx) => {
      tx.put("token", light ? { ...token, light } : token);
      return { tokenId };
    });
  }

  private placeWalls(actor: Actor, { sceneId, walls }: CommandOf<"wall.place">) {
    const scene = this.withWalls({ sceneId, walls });
    return this.changeWalls(actor, sceneId, "place walls", () => scene.walls);
  }

  private withWalls({ sceneId, walls }: Pick<CommandOf<"wall.place">, "sceneId" | "walls">): Scene {
    const scene = this.find("scene", sceneId);
    const { columns, rows } = scene;
    for (const { x, y } of walls.flatMap(({ from, to }) => [from, to])) {
      if (x > columns + 0.5 || y > rows) {
        throw new TableError("invalid", `Corner ${x},${y} is outside scene "${sceneId}"`);
      }
    }
    // Scenes saved before walls existed have no list.
    const after = walls.reduce(placeWall, scene.walls ?? []);
    if (after.length > MAX_WALLS) {
      throw new TableError("invalid", `A scene can have ${MAX_WALLS} walls at most`);
    }
    return { ...scene, walls: after };
  }

  private editWalls(
    actor: Actor,
    { sceneId, area, kind, door, locked, secret, erase }: CommandOf<"wall.edit">,
  ) {
    const box = { x: area.x, y: area.y, columns: area.width, rows: area.height };
    const { walls = [] } = this.find("scene", sceneId);
    let count = 0;
    const next = walls.flatMap((wall) => {
      if (!isWallWithin(wall, box, true)) return [wall];
      const { kind: ownKind, locked: isLocked, secret: isSecret, ...rest } = wall;
      const after = kind === undefined || wall.door ? ownKind : kind === "wall" ? undefined : kind;
      const changed: Wall = {
        ...rest,
        ...(after ? { kind: after } : {}),
        ...(wall.door && (locked ?? isLocked) ? { locked: true as const } : {}),
        ...(wall.door && (secret ?? isSecret) ? { secret: true as const } : {}),
        ...(wall.door && door ? { door } : {}),
      };
      const isSame =
        changed.kind === ownKind &&
        changed.locked === isLocked &&
        changed.secret === isSecret &&
        changed.door === wall.door;
      if (isSame && !erase) return [wall];
      count++;
      return erase ? [] : [changed];
    });
    // Nothing to undo when nothing was there.
    if (count === 0) return { sceneId, count };
    return { ...this.changeWalls(actor, sceneId, "edit walls", () => next), count };
  }

  private setDoor(actor: Actor, { sceneId, from, to, open }: CommandOf<"door.set">) {
    const label = open ? "open door" : "close door";
    const scene = this.find("scene", sceneId);
    if (!scene.walls?.some((wall) => wall.door && joins(wall, from, to))) {
      throw new TableError("invalid", "There is no door there");
    }
    return this.change(actor, label, (tx) => {
      this.swing(tx, scene, { from, to, open });
      return { sceneId };
    });
  }

  private swing(
    tx: Transaction,
    scene: Scene,
    { from, to, open }: Pick<CommandOf<"door.set">, "from" | "to" | "open">,
  ): void {
    const walls = (scene.walls ?? []).map((wall) =>
      wall.door && joins(wall, from, to) ? { ...wall, door: open ? "open" : "closed" } : wall,
    );
    tx.put("scene", { ...scene, walls });
    // What everybody sees there swings with it.
    for (const token of tx.list("token")) {
      if (token.sceneId !== scene.id || !token.model || !DOOR_MODEL.test(token.model)) continue;
      const back = backOf(token);
      if (!joins(back, from, to)) continue;
      const shut = token.model.replace(/-open$/, "");
      tx.put("token", { ...token, model: open ? `${shut}-open` : shut });
    }
  }

  private changeWalls(
    actor: Actor,
    sceneId: string,
    label: string,
    next: (walls: Scene["walls"]) => Scene["walls"],
  ) {
    const scene = this.find("scene", sceneId);
    return this.change(actor, label, (tx) => {
      // Scenes saved before walls existed have no list.
      tx.put("scene", { ...scene, walls: next(scene.walls ?? []) });
      return { sceneId };
    });
  }

  private assertInside(scene: Scene, { x, y }: { x: number; y: number }): void {
    if (scene.grid?.shape !== "none" && !(Number.isInteger(x) && Number.isInteger(y))) {
      throw new TableError("invalid", `There is no square ${x},${y} in scene "${scene.id}"`);
    }
    if (x >= scene.columns || y >= scene.rows) {
      throw new TableError("invalid", `Square ${x},${y} is outside scene "${scene.id}"`);
    }
  }

  private setFog(actor: Actor, { sceneId, area, revealed }: CommandOf<"fog.set">) {
    const scene = this.find("scene", sceneId);
    const mark = revealed ? "1" : "0";
    const rows = Array.from({ length: scene.rows }, (_, y) => {
      const row = (scene.revealed[y] ?? "").slice(0, scene.columns).padEnd(scene.columns, "0");
      if (y < area.y || y >= area.y + area.height) return row;
      const end = Math.min(scene.columns, area.x + area.width);
      if (area.x >= end) return row;
      return row.slice(0, area.x) + mark.repeat(end - area.x) + row.slice(end);
    });
    const result = this.change(actor, revealed ? "reveal area" : "cover area", (tx) => {
      tx.put("scene", { ...scene, revealed: rows });
      return { sceneId };
    });
    if (!revealed) this.tryToRemember(() => this.watch.forget(scene, area));
    return result;
  }

  // Play

  private adjustHp(actor: Actor, command: CommandOf<"hp.adjust">) {
    const { kind, id } = command.actor;
    const maxHp = this.sheet(command.actor).maxHp.total;
    const result = this.change(actor, `adjust hit points of ${id}`, (tx) => {
      const entity = this.find(kind, id);
      let hp = { damageTaken: entity.damageTaken, temporaryHp: entity.temporaryHp };
      if (command.damage) hp = applyDamage(hp, command.damage, maxHp);
      if (command.healing) hp = heal(hp, command.healing);
      if (command.temporary !== undefined) hp = { ...hp, temporaryHp: command.temporary };
      tx.put(kind, { ...entity, ...hp });
      if (hp.damageTaken >= maxHp) this.fall(tx, command.actor);
      const change = healthChange(entity.damageTaken, hp.damageTaken, maxHp, command);
      if (change) this.stageState(actor, command.actor, { kind: "health", change }, "health");
      return { currentHp: Math.max(0, maxHp - hp.damageTaken), maxHp, ...hp };
    });
    this.askConcentration(command.actor, command.damage ?? 0);
    return result;
  }

  /** What a roll does to several at once. Each one takes it as its own defenses say. */
  private applyHp(actor: Actor, { targets, damage, healing }: CommandOf<"hp.apply">) {
    const hurt: { ref: ActorRef; amount: number }[] = [];
    const result = this.change(actor, `adjust hit points of ${targets.length} creatures`, (tx) => {
      const reached = new Set<string>();
      const changed = targets.flatMap(({ tokenId, part }) => {
        const token = this.find("token", tokenId);
        const sheet = this.tokenSheet(token);
        if (!token.actor || !sheet) {
          throw new TableError("invalid", `Token "${tokenId}" has no hit points`);
        }
        // Two tokens of the same creature share its hit points.
        const { kind, id } = token.actor;
        if (reached.has(`${kind}:${id}`)) return [];
        reached.add(`${kind}:${id}`);
        const entity = this.find(kind, id);
        const maxHp = sheet.maxHp.total;
        const { total } = damageTaken(damage, sheet.defenses, part, sheet.conditions);
        let hp = { damageTaken: entity.damageTaken, temporaryHp: entity.temporaryHp };
        if (total) hp = applyDamage(hp, total, maxHp);
        if (healing) hp = heal(hp, healing);
        tx.put(kind, { ...entity, ...hp });
        if (hp.damageTaken >= maxHp) this.fall(tx, token.actor);
        const change = healthChange(entity.damageTaken, hp.damageTaken, maxHp, { damage: total });
        if (change) this.stageState(actor, token.actor, { kind: "health", change }, "health");
        hurt.push({ ref: token.actor, amount: total });
        const currentHp = Math.max(0, maxHp - hp.damageTaken);
        return [{ tokenId, amount: healing ? healing : total, currentHp, maxHp }];
      });
      return { targets: changed };
    });
    for (const { ref, amount } of hurt) this.askConcentration(ref, amount);
    return result;
  }

  /** Whoever falls lets go of their spell and of the body that they had taken. */
  private fall(tx: Transaction, ref: ActorRef): void {
    this.concentrate(tx, ref, undefined);
    if (ref.kind === "character") this.leaveForm(tx, ref.id);
  }

  /** Keeps another spell going, or none. What depended on the one before ends with it. */
  private concentrate(
    tx: Transaction,
    ref: ActorRef,
    on: EntityOf<"character">["concentration"],
  ): void {
    const { concentration: before, ...entity } = tx.get(ref.kind, ref.id) ?? {};
    if (!("id" in entity) || (!before && !on)) return;
    tx.put(ref.kind, { ...entity, ...(on ? { concentration: on } : {}) });
    for (const kind of ["character", "npc"] as const) {
      for (const one of tx.list(kind)) {
        const activeEffects = withoutThoseOf(one, ref);
        if (activeEffects.length < one.activeEffects.length) tx.put(kind, { ...one, activeEffects });
      }
    }
    if (!before) return;
    for (const { id, form } of tx.list("character")) {
      if (isSame(form?.keptBy, ref)) this.leaveForm(tx, id);
    }
    const called = tx.list("npc").filter(({ keptBy }) => isSame(keptBy, ref));
    this.dismiss(tx, called.map(({ id }) => id));
  }

  private creatureFor({ creatureId, npcId }: { creatureId?: string | undefined; npcId?: string | undefined }) {
    if (npcId !== undefined) return this.find("npc", npcId);
    if (creatureId === undefined) throw new TableError("invalid", "It needs a creature");
    return creatureOfManual(creatureId);
  }

  private takeForm(actor: Actor, command: CommandOf<"form.take">): object {
    const { characterId, kind, keptBy } = command;
    this.find("character", characterId);
    const creature = this.creatureFor(command);
    return this.change(actor, `take form of ${creature.name} ${characterId}`, (tx) => {
      // From one body to the other, its own looks are still those of before.
      this.leaveForm(tx, characterId);
      const character = tx.get("character", characterId) ?? this.find("character", characterId);
      const form = formOf(creature, kind);
      const tokens = tx
        .list("token")
        .filter((token) => isSame(token.actor, { kind: "character", id: characterId }));
      const { portrait: image, ...body } = form;
      for (const token of tokens) {
        const looks = { ...body, ...(image ? { image } : {}) };
        tx.put("token", dressed(token, looks, tx.get("scene", token.sceneId)));
      }
      const { level: total } = this.characterSheet(characterId);
      const druid = character.classes.find(({ classId }) => classId === "druid")?.level;
      const temporaryHp =
        kind === "polymorph"
          ? creature.maxHp
          : Math.max(character.temporaryHp, druid ?? total);
      tx.put("character", {
        ...character,
        temporaryHp,
        form: { ...form, worn: tokens.map(wornBy), ...(keptBy ? { keptBy } : {}) },
      });
      for (const { id: tokenId } of tokens) {
        this.staged.push({ happening: { kind: "power", reach: "self", theme: "magic" }, tokenId });
      }
      return { name: form.name, temporaryHp };
    });
  }

  private leaveForm(tx: Transaction, characterId: string): void {
    const { form, ...character } = tx.get("character", characterId) ?? {};
    if (!form || !("id" in character)) return;
    // The hit points of a polymorph go away with it.
    const { temporaryHp = 0 } = character;
    tx.put("character", {
      ...character,
      temporaryHp: form.kind === "polymorph" ? 0 : temporaryHp,
    } as EntityOf<"character">);
    for (const { tokenId, ...looks } of form.worn) {
      const token = tx.get("token", tokenId);
      if (!isSame(token?.actor, { kind: "character", id: characterId }) || !token) continue;
      tx.put("token", dressed(token, looks, tx.get("scene", token.sceneId)));
    }
  }

  /** Creatures that somebody calls for a while: each one is a creature of its own. */
  private summon(actor: Actor, command: CommandOf<"creature.summon">): object {
    const { by, count, name, sceneId, at, concentration } = command;
    const scene = this.find("scene", sceneId);
    const base = this.creatureFor(command);
    const caller = by && this.find(by.kind, by.id);
    const master = by?.kind === "character" ? by.id : caller && "master" in caller ? caller.master : undefined;
    return this.change(actor, `summon ${count} ${name ?? base.name}`, (tx) => {
      if (by && concentration && !caller?.concentration) {
        this.concentrate(tx, by, { name: name ?? base.name });
      }
      const spots = placesAround(scene, tx.list("token"), sidesOf(base), at, count);
      const called = spots.map((position) => {
        const own = numbered(name ?? base.name, tx.list("npc").map((other) => other.name));
        const npc = tx.put("npc", {
          ...base,
          ...UNHARMED,
          id: this.freeId(tx, "npc", own),
          name: own,
          master,
          keptBy: by && concentration ? by : undefined,
        });
        const { portrait: image, model, figure, size } = npc;
        const token = tx.put("token", {
          ...{ id: this.freeId(tx, "token", own), sceneId, name: own, size, position },
          color: SIDE_COLORS[master === undefined ? "npc" : "character"],
          ...(image ? { image } : {}),
          ...(model ? { model } : {}),
          ...(figure ? { figure } : {}),
          actor: { kind: "npc", id: npc.id },
        });
        return { npcId: npc.id, tokenId: token.id };
      });
      const tokenIds = called.map(({ tokenId }) => tokenId);
      const combat = tx.get("combat", sceneId);
      const place = combat?.entries.findIndex(({ tokenId }) =>
        isSame(by, this.store.get("token", tokenId)?.actor),
      );
      const before = combat?.entries[place ?? -1];
      if (combat && before && place !== undefined) {
        // They act right after whoever called them.
        const entries = [...combat.entries];
        entries.splice(place + 1, 0, ...tokenIds.map((tokenId) => ({ ...before, tokenId })));
        tx.put("combat", withEntries(combat, entries));
      }
      return { npcIds: called.map(({ npcId }) => npcId), tokenIds };
    });
  }

  private dismiss(tx: Transaction, npcIds: readonly string[]): void {
    for (const id of new Set(npcIds)) {
      for (const token of tx.list("token")) {
        if (!isSame(token.actor, { kind: "npc", id })) continue;
        const combat = tx.get("combat", token.sceneId);
        const entries = combat?.entries.filter(({ tokenId }) => tokenId !== token.id) ?? [];
        if (combat && entries.length < combat.entries.length) {
          tx.put("combat", withEntries(combat, entries));
        }
        tx.delete("token", token.id);
      }
      if (tx.get("npc", id)) tx.delete("npc", id);
    }
  }

  /** One piece less of what a weapon shoots. Whoever carries none is not counting them. */
  private spendAmmunition(
    actor: Actor,
    { actor: ref, attack }: CommandOf<"roll.attack">,
  ): (() => { name: string; left: number }) | undefined {
    if (attack.kind !== "weapon" || attack.thrown || ref.kind !== "character") return undefined;
    const character = this.find("character", ref.id);
    const { items } = this.content();
    const weapon = items.get(character.inventory.find(({ id }) => id === attack.entryId)?.itemId ?? "");
    const entry = weapon && ammunitionFor(weapon, character.inventory, items);
    const item = entry && items.get(entry.itemId);
    if (!entry || !item) return undefined;
    if (piecesOf(entry, item) === 0) {
      throw new TableError("no-ammunition", `There is nothing left to shoot of "${entry.itemId}"`);
    }
    return () => {
      const after = shoot(entry, item);
      const inventory = character.inventory.map((one) => (one === entry ? after : one));
      this.change(actor, `shoot ${ref.id}`, (tx) => tx.put("character", { ...character, inventory }));
      return { name: publicItem(item).name, left: piecesOf(after, item) };
    };
  }

  private gatherAmmunition(actor: Actor, characterId: string): object {
    const character = this.find("character", characterId);
    const { items } = this.content();
    let count = 0;
    const inventory = character.inventory.map((entry) => {
      const item = items.get(entry.itemId);
      if (!item || !entry.fired) return entry;
      count += Math.floor(entry.fired / 2);
      return gather(entry, item);
    });
    return this.change(actor, `gather ammunition ${characterId}`, (tx) => {
      tx.put("character", { ...character, inventory });
      return { count };
    });
  }

  /** Whoever takes damage while they concentrate owes a saving throw. */
  private askConcentration(ref: ActorRef, damage: number): void {
    const entity = this.store.get(ref.kind, ref.id);
    const [token] = this.tokensOf(ref);
    if (damage <= 0 || !entity?.concentration || !token) return;
    this.ask({
      sceneId: token.sceneId,
      label: entity.concentration.name,
      test: { kind: "save", ability: "con" },
      dc: concentrationDc(damage),
      ...(ref.kind === "character" ? { showsDc: true } : {}),
      concentration: true,
      entries: [{ tokenId: token.id }],
    });
  }

  private applyEffect(
    actor: Actor,
    { tokenIds, actors, effect: given, spellId }: CommandOf<"effect.apply">,
  ) {
    const refs = [...actors];
    for (const tokenId of tokenIds) {
      const ref = this.find("token", tokenId).actor;
      if (!ref) throw new TableError("invalid", `Token "${tokenId}" has no character or NPC`);
      if (!refs.some((one) => isSame(one, ref))) refs.push(ref);
    }
    if (refs.length === 0) throw new TableError("invalid", "An effect needs somebody to have it");
    const spell = spellId === undefined ? undefined : this.content().spells.get(spellId);
    const isOwn = (ref: ActorRef) =>
      actor.role === "gm" || this.controls(actor.playerId, ref);
    // Players bring to others only what the manual says of the spell.
    const effect =
      spell && !refs.every(isOwn)
        ? {
            ...{ name: spell.name, source: given.source, clock: given.source?.actor },
            ...{ effects: [], ...SPELL_BUFFS[spell.id] },
          }
        : given;
    const names = refs.map(({ id }) => id).join(", ");
    return this.change(actor, `give ${effect.name} to ${names}`, (tx) => {
      for (const { kind, id } of refs) {
        const entity = this.find(kind, id);
        // The same thing twice does not count twice: the new one takes its place.
        const others = entity.activeEffects.filter(({ name }) => name !== effect.name);
        const taken = new Set(others.map((one) => one.id));
        let own = 1;
        while (taken.has(`effect-${own}`)) own++;
        tx.put(kind, { ...entity, activeEffects: [...others, { ...effect, id: `effect-${own}` }] });
        const [condition] = effect.conditions ?? [];
        const happening = { kind: "condition", ...(condition ? { condition } : {}) } as const;
        this.stageState(actor, { kind, id }, happening, "conditions");
      }
      return { actors: refs };
    });
  }

  private ask(request: Omit<RollRequest, "id">): RollRequest {
    const asked = { ...request, id: `r${++this.lastRequest}` };
    this.asked.set(asked.id, asked);
    // Nobody waits for the oldest ones any longer.
    const [oldest] = this.asked.keys();
    if (this.asked.size > MOST_REQUESTS && oldest !== undefined) this.asked.delete(oldest);
    return asked;
  }

  private openRequest(actor: Actor, command: CommandOf<"request.open">) {
    const { sceneId, from } = command;
    this.find("scene", sceneId);
    const entries = [...new Set(command.tokenIds)].map((tokenId) => {
      const token = this.find("token", tokenId);
      if (token.sceneId !== sceneId || !this.tokenSheet(token)) {
        throw new TableError("invalid", `Token "${tokenId}" cannot roll in scene "${sceneId}"`);
      }
      return { tokenId };
    });
    const told = from ? this.saveOf(from) : undefined;
    const test: Test | undefined = command.test ?? told?.test;
    if (!test) throw new TableError("invalid", "A request needs something to roll");
    const dc = command.dc ?? told?.dc;
    return this.ask({
      ...{ sceneId, test, entries },
      label: command.label || told?.label || "",
      ...(dc === undefined ? {} : { dc }),
      ...(command.showsDc ? { showsDc: true } : {}),
      ...(command.blind ? { blind: true } : {}),
      ...(told ? { onSuccess: told.onSuccess } : {}),
      ...(from && told?.isHarmful ? { attack: from } : {}),
      ...(from && told?.spellId ? { effect: { actor: from.actor, spellId: told.spellId } } : {}),
      ...(actor.role === "player" ? { playerId: actor.playerId } : {}),
    });
  }

  /** The saving throw that a spell or an action asks for. */
  private saveOf(from: { actor: ActorRef; attack: AttackSpec }) {
    const { name, damage, spell } = this.attackFor(from);
    const { attack } = from;
    const action =
      attack.kind === "action"
        ? this.actingSheet(from.actor).actions.find(({ id }) => id === attack.actionId)
        : undefined;
    const save = spell?.save ?? action?.save;
    if (!save) throw new TableError("invalid", "That does not ask for a saving throw");
    return {
      label: name,
      test: { kind: "save", ability: save.ability } as const,
      dc: typeof save.dc === "number" ? save.dc : save.dc.total,
      onSuccess: save.onSuccess,
      isHarmful: damage.length > 0,
      ...(spell && SPELL_BUFFS[spell.spell.id] ? { spellId: spell.spell.id } : {}),
    };
  }

  private rollOf(id: number): RollRecord {
    const stored = this.rollLog.find((one) => one.id === id);
    if (!stored) throw notFound("roll", String(id));
    return stored.data as RollRecord;
  }

  /** A character spends its heroic inspiration on another throw of the die that counted. */
  private rollAgain(actor: Actor, rollId: number): object {
    const { again: _, byHand: __, ...record } = this.rollOf(rollId);
    const { actor: ref, result } = record;
    if (ref?.kind !== "character" || (result.kind !== "test" && result.kind !== "attack")) {
      throw new TableError("invalid", "Only the d20 of a character is rolled again");
    }
    if (this.rollLog.some(({ data }) => (data as RollRecord).again === rollId)) {
      throw new TableError("invalid", "That was already rolled again");
    }
    if (!this.find("character", ref.id).heroicInspiration) {
      throw new TableError("no-inspiration", `Character "${ref.id}" has no heroic inspiration`);
    }
    const next: RollResult =
      result.kind === "test"
        ? { ...result, d20: rollD20Again(result.d20, this.rng) }
        : { ...result, attack: rollAttackAgain(result.attack, this.rng) };
    this.change(actor, `heroic inspiration of ${ref.id}`, (tx) =>
      tx.put("character", { ...this.find("character", ref.id), heroicInspiration: false }),
    );
    if (result.kind === "test" && next.kind === "test") this.correctRequest(record, result, next);
    const { rollId: id } = this.log({ ...record, again: rollId, result: next });
    return { rollId: id, ...next };
  }

  /** Whoever answered a request with the first roll answers it with the second one. */
  private correctRequest(
    { tokenId }: RollRecord,
    before: Extract<RollResult, { kind: "test" }>,
    after: Extract<RollResult, { kind: "test" }>,
  ): void {
    const { total } = after.d20;
    for (const request of this.asked.values()) {
      if (!isDeepStrictEqual(request.test, before.test)) continue;
      const entries = request.entries.map((one) => {
        if (one.tokenId !== tokenId || one.total !== before.d20.total) return one;
        const { dc } = request;
        const success = after.automaticFailure.length === 0 && dc !== undefined && total >= dc;
        return { ...one, total, ...(dc === undefined ? {} : { success }) };
      });
      if (request.concentration && entries.every(({ success }) => success)) this.asked.delete(request.id);
      else this.asked.set(request.id, { ...request, entries });
    }
  }

  private answerRequest(actor: Actor, { requestId, tokenId, options }: CommandOf<"request.roll">) {
    const request = this.asked.get(requestId);
    if (!request) throw notFound("request", requestId);
    if (this.realDice && tokenId === undefined) {
      throw new TableError("invalid", "Real dice are for one token at a time");
    }
    const entry = request.entries.find((one) => one.tokenId === tokenId);
    if (tokenId !== undefined && !entry) throw notFound("token", tokenId);
    if (entry?.total !== undefined) throw new TableError("invalid", "They have already rolled");
    const entries = request.entries.map((one) => {
      if (one.total !== undefined || (tokenId !== undefined && one !== entry)) return one;
      const token = this.store.get("token", one.tokenId);
      const sheet = token && this.trySheet(token);
      if (!token?.actor || !sheet) return one;
      const roll = rollTest(sheet, request.test, options ?? {}, this.rng);
      const result = { kind: "test", test: request.test, ...roll } as const;
      const { blind } = request;
      this.record(actor, { actor: token.actor, tokenId: token.id, secret: token.hidden, blind }, result);
      const { total } = roll.d20;
      const fails = roll.automaticFailure.length > 0;
      const { dc } = request;
      return { ...one, total, ...(dc === undefined ? {} : { success: !fails && total >= dc }) };
    });
    // Whoever keeps their concentration has nothing left to do.
    if (request.concentration && entries.every(({ success }) => success)) {
      this.asked.delete(requestId);
    } else this.asked.set(requestId, { ...request, entries });
    return {};
  }

  private putTemplate(actor: Actor, { template }: CommandOf<"template.put">) {
    const { id, sceneId, tokenId } = template;
    this.find("scene", sceneId);
    if (tokenId !== undefined && this.find("token", tokenId).sceneId !== sceneId) {
      throw new TableError("invalid", `Token "${tokenId}" is not in scene "${sceneId}"`);
    }
    const before = id === undefined ? undefined : this.find("template", id);
    return this.change(actor, before ? "move template" : "place template", (tx) => {
      const owner = before ? before.playerId : actor.role === "player" ? actor.playerId : undefined;
      return tx.put("template", {
        ...template,
        id: id ?? this.freeId(tx, "template", template.shape),
        ...(owner === undefined ? {} : { playerId: owner }),
      });
    });
  }

  private putDrawing(actor: Actor, { drawing }: CommandOf<"drawing.put">) {
    const { id, sceneId, shape } = drawing;
    this.find("scene", sceneId);
    const before = id === undefined ? undefined : this.find("drawing", id);
    return this.change(actor, before ? "change drawing" : "draw", (tx) => {
      const owner = before ? before.playerId : actor.role === "player" ? actor.playerId : undefined;
      const { id: put } = tx.put("drawing", {
        ...drawing,
        ...(before?.attachedTo ? { attachedTo: before.attachedTo } : {}),
        id: id ?? this.freeId(tx, "drawing", shape),
        ...(owner === undefined ? {} : { playerId: owner }),
      });
      return { id: put };
    });
  }

  private setConditions(actor: Actor, command: CommandOf<"condition.set">) {
    const { kind, id } = command.actor;
    return this.change(actor, `change conditions of ${id}`, (tx) => {
      const entity = this.find(kind, id);
      const change = <T extends string>(
        before: readonly T[],
        add: readonly T[],
        remove: readonly string[],
      ) => [...new Set([...before.filter((one) => !remove.includes(one)), ...add])];
      const own = change(entity.statuses ?? [], command.addStatuses, command.removeStatuses);
      const { conditions, statuses = [], exhaustion } = tx.put(kind, {
        ...entity,
        conditions: change(entity.conditions, command.add, command.remove),
        ...(entity.statuses || own.length > 0 ? { statuses: own } : {}),
        exhaustion: command.exhaustion ?? entity.exhaustion,
      }) as Pick<EntityOf<"character">, "conditions" | "statuses" | "exhaustion">;
      const isNew = <T>(before: readonly T[] = [], now: readonly T[]) =>
        now.filter((one) => !before.includes(one));
      const begun: (Condition | "exhaustion" | undefined)[] = [
        ...isNew(entity.conditions, conditions),
        ...(exhaustion > entity.exhaustion ? (["exhaustion"] as const) : []),
        // The words of the table stay in the table.
        ...isNew(entity.statuses, statuses).slice(0, 1).map(() => undefined),
      ];
      for (const condition of begun) {
        const happening = { kind: "condition", ...(condition ? { condition } : {}) } as const;
        this.stageState(actor, command.actor, happening, "conditions");
      }
      return { conditions, statuses, exhaustion };
    });
  }

  /** One at a time, at the end of the turn of another creature. */
  private spendLegendary(actor: Actor, command: CommandOf<"legendary.spend">) {
    const { npcId, actionId, sceneId, targetTokenId } = command;
    if (targetTokenId) this.findVisibleToken(actor, targetTokenId);
    const npc = this.find("npc", npcId);
    const action = npc.actions.find(({ id }) => id === actionId);
    if (actionId !== undefined && action?.kind !== "legendary") {
      throw new TableError("invalid", `"${actionId}" is not a legendary action`);
    }
    const { uses = 0, spent = 0 } = legendaryOf(npc) ?? {};
    const cost = action?.cost ?? 1;
    if (spent + cost > uses) {
      throw new TableError("invalid", "There are not enough legendary uses left");
    }
    const isIts = (tokenId: string | undefined) => {
      const ref = tokenId === undefined ? undefined : this.store.get("token", tokenId)?.actor;
      return ref?.kind === "npc" && ref.id === npcId;
    };
    const combats = this.store
      .list("combat")
      .filter(({ id }) => sceneId === undefined || id === sceneId)
      .filter(({ entries }) => entries.some(({ tokenId }) => isIts(tokenId)));
    if (sceneId !== undefined && combats.length === 0) {
      throw new TableError("invalid", `"${npcId}" is not fighting in scene "${sceneId}"`);
    }
    for (const { id, turn, entries, acted } of combats) {
      const where = `in the fight of "${this.store.get("scene", id)?.name ?? id}"`;
      if (isIts(entries[turn]?.tokenId)) {
        throw new TableError("invalid", `Legendary actions are not for its own turn ${where}`);
      }
      if (acted?.some(isIts)) {
        throw new TableError("invalid", `It already used a legendary action in this turn ${where}`);
      }
    }
    const label = `legendary action of ${npcId}${action ? `: ${action.name}` : ""}`;
    return this.change(actor, label, (tx) => {
      tx.put("npc", { ...npc, legendarySpent: spent + cost });
      for (const combat of combats) {
        const its = combat.entries.map(({ tokenId }) => tokenId).filter(isIts);
        tx.put("combat", { ...combat, acted: [...(combat.acted ?? []), ...its] });
      }
      const its = { actor: { kind: "npc", id: npcId }, targetTokenId, secret: false } as const;
      this.stage(
        actor,
        its,
        action
          ? { kind: "power", ...powerOf(action) }
          : { kind: "power", reach: "self", theme: "magic" },
      );
      return { left: uses - spent - cost };
    });
  }

  /** The uses of legendary actions come back at the start of the turn of their creature. */
  private recoverLegendary(tx: Transaction, tokenIds: readonly string[]): void {
    for (const tokenId of tokenIds) {
      const ref = this.store.get("token", tokenId)?.actor;
      const npc = ref?.kind === "npc" ? tx.get("npc", ref.id) : undefined;
      if (npc?.legendarySpent) tx.put("npc", { ...npc, legendarySpent: 0 });
    }
  }

  /** Creatures that fell, and tokens that are no longer there. Characters still roll against death. */
  private skipsIn({ entries, skipsFallen }: EntityOf<"combat">): (turn: number) => boolean {
    return (turn) => {
      const token = this.store.get("token", entries[turn]?.tokenId ?? "");
      if (!token) return true;
      if (!skipsFallen || token.actor?.kind !== "npc") return false;
      const sheet = this.trySheet(token);
      return sheet !== undefined && sheet.currentHp <= 0;
    };
  }

  /** The next turn, with what happens at the end of one and at the start of the other. */
  private passTurn(actor: Actor, sceneId: string) {
    const combat = this.find("combat", sceneId);
    const count = combat.entries.length;
    const next = nextTurn(combat, count, this.skipsIn(combat));
    const actorOf = (turn: number) =>
      this.store.get("token", combat.entries[turn % count]?.tokenId ?? "")?.actor;
    const [leaving, entering] = [actorOf(combat.turn), actorOf(next.turn)];
    const steps = (next.round - combat.round) * count + next.turn - combat.turn;
    const recharging = this.rollRecharge(entering);
    const result = this.change(actor, "next turn", (tx) => {
      recharging?.apply(tx);
      if (leaving) this.letPass(tx, (clock) => isSame(clock, leaving), "end");
      // Those who lose their turn, whose time goes by all the same.
      for (let step = 1; step < steps; step++) {
        const skipped = actorOf(combat.turn + step);
        if (skipped) this.letPass(tx, (clock) => isSame(clock, skipped), "both");
      }
      if (next.round > combat.round) {
        const here = new Set(
          combat.entries.map((_, turn) => {
            const ref = actorOf(turn);
            return `${ref?.kind}:${ref?.id}`;
          }),
        );
        const isAway = ({ kind, id }: ActorRef) => !here.has(`${kind}:${id}`);
        this.letPass(tx, isAway, "both", sceneId);
      }
      if (entering) this.letPass(tx, (clock) => isSame(clock, entering), "start");
      return this.beginTurn(tx, { ...combat, ...next });
    });
    this.reactions.beginTurn(sceneId, combat.entries[next.turn % count]?.tokenId);
    recharging?.tell(combat.entries[next.turn % count]?.tokenId);
    // Whoever burns at the end of their turn does it before the next one begins.
    if (count > 0) {
      this.rollTurnDamage(combat.entries[combat.turn]?.tokenId, "end");
      this.rollTurnDamage(combat.entries[next.turn]?.tokenId, "start");
      this.wakeRegions(actor, combat.entries[next.turn]?.tokenId);
    }
    return result;
  }

  /** A d6 for each action that a creature has to wait for, at the start of its turn. */
  private rollRecharge(ref: ActorRef | undefined) {
    const npc = ref?.kind === "npc" ? this.store.get("npc", ref.id) : undefined;
    if (!ref || !npc?.rechargeSpent?.length) return undefined;
    const rolls = npc.actions.flatMap((action) => {
      const least = rechargeOf(action);
      if (least === undefined || !npc.rechargeSpent?.includes(action.id)) return [];
      return [{ action, least, roll: rollFormula("1d6", this.rng) }];
    });
    const still = rolls.filter(({ least, roll }) => roll.total < least).map(({ action }) => action.id);
    return {
      apply: (tx: Transaction): void => {
        const now = tx.get("npc", npc.id);
        if (now) tx.put("npc", { ...now, rechargeSpent: still });
      },
      tell: (tokenId: string | undefined): void => {
        for (const { action, roll } of rolls) {
          this.log({
            ...{ actor: ref, actorName: npc.name, secret: true },
            ...(tokenId === undefined ? {} : { tokenId }),
            result: { kind: "formula", name: action.name, roll },
          });
        }
      },
    };
  }

  /** Whether that action of a creature has to wait for a d6 after this. */
  private spendsRecharge({ kind, id }: ActorRef, actionId: string): boolean {
    const npc = kind === "npc" ? this.store.get("npc", id) : undefined;
    const action = npc?.actions.find((one) => one.id === actionId);
    const isSpent = npc?.rechargeSpent?.includes(actionId) ?? false;
    return action !== undefined && !isSpent && rechargeOf(action) !== undefined;
  }

  private spendRecharge(actor: Actor, ref: ActorRef, actionId: string, name: string): boolean {
    if (!this.spendsRecharge(ref, actionId)) return false;
    this.change(actor, `use ${name}`, (tx) => {
      const npc = this.find("npc", ref.id);
      tx.put("npc", { ...npc, rechargeSpent: [...(npc.rechargeSpent ?? []), actionId] });
      return {};
    });
    return true;
  }

  /** One round less for what counts with those turns, on everybody or only in a scene. */
  private letPass(
    tx: Transaction,
    counts: (clock: ActorRef) => boolean,
    moment: Moment | "both",
    sceneId?: string,
  ): void {
    for (const kind of ["character", "npc"] as const) {
      for (const entity of tx.list(kind)) {
        if (entity.activeEffects.length === 0) continue;
        const ref = { kind, id: entity.id };
        if (sceneId && !this.tokensOf(ref).some((token) => token.sceneId === sceneId)) continue;
        const activeEffects = passed(entity, ref, counts, moment);
        const isAsBefore = activeEffects.every((one, index) => one === entity.activeEffects[index]);
        if (activeEffects.length === entity.activeEffects.length && isAsBefore) continue;
        tx.put(kind, { ...entity, activeEffects });
      }
    }
  }

  /** Damage that somebody takes each turn, such as when they burn. The GM applies it. */
  private rollTurnDamage(tokenId: string | undefined, moment: Moment): void {
    const token = tokenId === undefined ? undefined : this.store.get("token", tokenId);
    if (!token?.actor) return;
    const { kind, id } = token.actor;
    const entity = this.store.get(kind, id);
    const each: (Pick<ActiveEffect, "name" | "turnDamage"> & { source: Source })[] = (
      entity?.activeEffects ?? []
    ).map(({ name, turnDamage }) => ({ name, turnDamage, source: { kind: "custom", name } }));
    // Whoever somebody set on fire by hand burns as the manual says.
    const isBurning = entity && conditionsOf(entity).includes("burning");
    if (isBurning && !each.some(({ turnDamage }) => turnDamage?.type === "fire")) {
      const source = { kind: "condition", id: "burning" } as const;
      each.push({ name: "", turnDamage: BURNING.turnDamage, source });
    }
    for (const { name, turnDamage, source } of each) {
      if (turnDamage?.at !== moment) continue;
      const { formula, type } = turnDamage;
      const damage = rollDamage([{ source, type, formula, parts: [] }], {}, this.rng);
      this.log({
        ...{ actor: token.actor, actorName: token.name, tokenId: token.id },
        ...this.targetOf(token.id),
        secret: token.hidden,
        result: { kind: "damage", name, damage },
      });
    }
  }

  private placeIn({ entries, id }: EntityOf<"combat">, tokenId: string): number {
    const place = entries.findIndex((entry) => entry.tokenId === tokenId);
    if (place < 0) throw new TableError("invalid", `Token "${tokenId}" does not fight in "${id}"`);
    return place;
  }

  private beginTurn(tx: Transaction, combat: EntityOf<"combat">): EntityOf<"combat"> {
    const acting = combat.entries[combat.turn]?.tokenId;
    if (acting !== undefined) this.recoverLegendary(tx, [acting]);
    const { walked = {}, ...rest } = combat;
    const others = Object.fromEntries(Object.entries(walked).filter(([id]) => id !== acting));
    const isLeft = Object.keys(others).length > 0;
    return tx.put("combat", { ...rest, ...(isLeft ? { walked: others } : {}), acted: [] });
  }

  private joinCombat(actor: Actor, { sceneId, tokenIds, together }: CommandOf<"combat.join">) {
    const combat = this.find("combat", sceneId);
    const isIn = (id: string) => combat.entries.some(({ tokenId }) => tokenId === id);
    const joining = tokenIds.filter((id) => !isIn(id));
    const rolled = this.rollInitiative(sceneId, joining, together);
    const result = this.change(actor, "join combat", (tx) => {
      this.recoverLegendary(tx, joining);
      const entries = inOrder([...combat.entries, ...rolled.map(({ entry }) => entry)]);
      return tx.put("combat", withEntries(combat, entries));
    });
    this.logInitiative(rolled);
    return result;
  }

  private rollInitiative(sceneId: string, tokenIds: readonly string[], together = false) {
    const shared = new Map<string, ReturnType<typeof rollTest>>();
    return [...new Set(tokenIds)].map((tokenId) => {
      const token = this.find("token", tokenId);
      if (token.sceneId !== sceneId) {
        throw new TableError("invalid", `Token "${tokenId}" is not in scene "${sceneId}"`);
      }
      if (!token.actor) {
        throw new TableError("invalid", `Token "${tokenId}" has no character or NPC`);
      }
      const sheet = this.sheet(token.actor);
      const test = { kind: "initiative" } as const;
      // Equal creatures have the same name but for its number, and add the same.
      const kind = `${numberless(sheet.name)} ${sheet.abilities.dex.modifier} ${token.hidden}`;
      const known = together && token.actor.kind === "npc" ? shared.get(kind) : undefined;
      const roll = known ?? rollTest(sheet, test, {}, this.rng);
      if (together && token.actor.kind === "npc") shared.set(kind, roll);
      const entry = {
        tokenId,
        total: roll.d20.total,
        dexterity: sheet.abilities.dex.modifier,
      };
      return { entry, token, isShared: known !== undefined, result: { kind: "test", test, ...roll } as const };
    });
  }

  private startCombat(
    actor: Actor,
    { sceneId, tokenIds, skipsFallen, together }: CommandOf<"combat.start">,
  ) {
    this.find("scene", sceneId);
    const rolled = this.rollInitiative(sceneId, tokenIds, together);
    const entries = inOrder(rolled.map(({ entry }) => entry));
    const combat = this.change(actor, "start combat", (tx) => {
      this.recoverLegendary(tx, tokenIds);
      return tx.put("combat", { id: sceneId, entries, ...(skipsFallen ? { skipsFallen } : {}) });
    });
    this.reactions.end(sceneId);
    this.logInitiative(rolled);
    return combat;
  }

  private logInitiative(rolled: ReturnType<Table["rollInitiative"]>): void {
    for (const { token, result, isShared } of rolled) {
      if (isShared) continue;
      this.log({
        ...(token.actor ? { actor: token.actor } : {}),
        actorName: token.name,
        tokenId: token.id,
        secret: false,
        result,
      });
    }
  }

  private rollAttack(actor: Actor, command: CommandOf<"roll.attack">) {
    const target = command.targetTokenId
      ? this.findVisibleToken(actor, command.targetTokenId)
      : undefined;
    const { attack, name, strike } = this.attackFor(command);
    if (!attack) throw new TableError("invalid", "That does not use an attack roll");
    const spend = this.spendAmmunition(actor, command);
    const token = this.rollToken(command);
    const together = token && target && token.sceneId === target.sceneId;
    const { grid } = (together && this.store.get("scene", token.sceneId)) || {};
    const distance = together ? distanceBetween(token, target, grid) : undefined;
    const roll = rollAttack(
      attack,
      {
        distance,
        // Players must not learn from their roll about conditions that the GM does not show.
        targetConditions:
          (target && this.knows(actor, target, "conditions") && this.tokenSheet(target)?.conditions) ||
          [],
        enemyAdjacent: token ? this.hasAdjacentEnemy(actor, token) : false,
        cover: together ? this.coverOf(actor, token, target) : undefined,
      },
      command.options ?? {},
      this.rng,
    );
    this.stage(actor, command, strike);
    const ammunition = spend?.();
    if (command.attack.kind === "action") {
      this.spendRecharge(actor, command.actor, command.attack.actionId, name);
    }
    const result = this.record(actor, command, {
      kind: "attack",
      name,
      ...(distance === undefined ? {} : { distance }),
      attack: roll,
    });
    const isReacting = command.attack.kind === "action" && this.isReactionOf(command.actor, command.attack.actionId);
    if (isReacting) this.reactions.used(command.actor, command.tokenId);
    const from =
      token ?? this.tokensOf(command.actor).find(({ sceneId }) => sceneId === target?.sceneId);
    if (from && target) {
      const { delivery } = attack;
      this.reactions.struck(from, target, { name, roll, delivery, damage: typesOf(attack.damage) });
    }
    return { ...result, ...(ammunition ? { ammunition } : {}) };
  }

  private isReactionOf(ref: ActorRef, abilityId: string): boolean {
    const body = ref.kind === "npc" ? this.trySheet({ actor: ref } as Token) : this.characterSheet(ref.id).form;
    const actions = body && "actions" in body ? body.actions : [];
    return isReactionFeature(abilityId) || actions.some(({ id, kind }) => id === abilityId && kind === "reaction");
  }

  /** What the walls and whoever stands between them leave in sight of a target. */
  private coverOf(actor: Actor, from: Token, target: Token): Cover {
    const scene = this.store.get("scene", from.sceneId);
    if (!scene) return "none";
    const others = this.store.list("token").filter((other) => {
      if (other.sceneId !== scene.id || !other.actor) return false;
      if (other.id === from.id || other.id === target.id) return false;
      // Nobody hides behind whoever lies on the ground, and a player does not learn who is hidden.
      const { currentHp = 0 } = this.trySheet(other) ?? {};
      return currentHp > 0 && this.canSee(actor, other);
    });
    return coverBetween(from, target, wallsOf(scene), others, scene.grid);
  }

  /** Characters and NPCs count as enemies of each other, but not those that obey a character. */
  private hasAdjacentEnemy(actor: Actor, token: Token): boolean {
    const { grid } = this.store.get("scene", token.sceneId) ?? {};
    const beside = Math.max(5, feetPerSquare(grid));
    return this.store.list("token").some((other) => {
      if (other.sceneId !== token.sceneId || !other.actor || !token.actor) return false;
      if (this.isOfParty(other.actor) === this.isOfParty(token.actor)) return false;
      if (distanceBetween(token, other, grid) > beside) return false;
      // Players must not learn about hidden enemies from their own disadvantage.
      if (!this.canSee(actor, other)) return false;
      const sheet = this.tokenSheet(other);
      if (!sheet) return false;
      const { currentHp } = sheet;
      const conditions = this.knows(actor, other, "conditions") ? sheet.conditions : [];
      return (
        (currentHp > 0 || !this.knows(actor, other, "health")) &&
        !conditions.includes("incapacitated") && !conditions.includes("blinded")
      );
    });
  }

  private isOfParty({ kind, id }: ActorRef): boolean {
    return kind === "character" || this.store.get("npc", id)?.master !== undefined;
  }

  /** True when this person sees that part of the details of a token. */
  private knows(actor: Actor, token: Token, fact: TokenFact): boolean {
    return (
      actor.role === "gm" ||
      this.ownsToken(actor.playerId, token.id) ||
      shownFacts(token, this.store.get("campaign", "main")).includes(fact)
    );
  }

  private canSee(actor: Actor, token: Token): boolean {
    return actor.role === "gm" || isTokenVisible(this, actor.playerId, token);
  }

  /** The sheet behind a token, unless it is only a marker or its actor was deleted. */
  tokenSheet({ actor }: Token): Sheet | undefined {
    return actor && this.store.get(actor.kind, actor.id) ? this.sheet(actor) : undefined;
  }

  /** Like `tokenSheet`, for uses that go on without a sheet that cannot be computed. */
  trySheet(token: Token): Sheet | undefined {
    try {
      return this.tokenSheet(token);
    } catch (error) {
      console.error("A sheet cannot be computed", error);
      return undefined;
    }
  }

  /** The light that a token gives off: its own, or that of what its character has equipped. */
  lightOf(token: Token): LightRadius | undefined {
    return brighterOf(token.light, this.trySheet(token)?.light);
  }

  private findVisibleToken(actor: Actor, tokenId: string): Token {
    const token = this.store.get("token", tokenId);
    if (!token || !this.canSee(actor, token)) throw notFound("token", tokenId);
    return token;
  }

  private rollToken(command: { actor: ActorRef; tokenId?: string | undefined }) {
    if (command.tokenId === undefined) return undefined;
    const token = this.find("token", command.tokenId);
    if (token.actor?.kind !== command.actor.kind || token.actor.id !== command.actor.id) {
      throw new TableError("invalid", `Token "${token.id}" does not belong to that actor`);
    }
    return token;
  }

  private rollSheet(command: { actor: ActorRef; activate?: string[] | undefined }): Sheet {
    return command.actor.kind === "npc"
      ? this.npcSheet(command.actor.id)
      : this.characterSheet(command.actor.id, command.activate);
  }

  private characterRollSheet(command: {
    actor: ActorRef;
    activate?: string[] | undefined;
  }): CharacterSheet {
    if (command.actor.kind === "npc") {
      throw new TableError("invalid", "NPCs roll with their own actions");
    }
    return this.characterSheet(command.actor.id, command.activate);
  }

  /** Whoever knows spells, of either kind. */
  private casterSheet(command: { actor: ActorRef; activate?: string[] | undefined }): Caster {
    return command.actor.kind === "npc"
      ? this.npcSheet(command.actor.id)
      : this.characterSheet(command.actor.id, command.activate);
  }

  /** A creature, or a character with the body of one. */
  private actingSheet(ref: ActorRef): ActingSheet {
    if (ref.kind === "npc") return this.npcSheet(ref.id);
    const sheet = this.characterSheet(ref.id);
    if (!sheet.form) throw new TableError("invalid", "Only creatures attack with actions");
    return { ...sheet, actions: sheet.form.actions };
  }

  private attackFor(command: {
    actor: ActorRef;
    activate?: string[] | undefined;
    attack: AttackSpec;
  }): {
    name: string;
    damage: DamageComponent[];
    attack?: Attack;
    /** How the attack looks. */
    strike: Happening;
    spell?: PreparedSpell;
  } {
    const { attack: spec } = command;
    if (spec.kind === "action") {
      const sheet = this.actingSheet(command.actor);
      const damage = npcActionDamage(sheet, spec.actionId);
      const action = sheet.actions.find(({ id }) => id === spec.actionId);
      const name = action?.name ?? spec.actionId;
      const types = typesOf(damage);
      const strike = strikeOf({ name, delivery: action?.attack?.type ?? "melee", damage: types });
      return {
        name,
        damage,
        strike:
          action && !action.attack
            ? { kind: "power", ...powerOf(action) }
            : { kind: "strike", strike, damage: types },
        ...(action?.attack ? { attack: npcAttack(sheet, spec.actionId) } : {}),
      };
    }
    if (spec.kind === "spell") {
      const prepared = prepareSpell(this.casterSheet(command), spec.spellId, slotOption(spec.slotLevel));
      const { spell, damage, attack } = prepared;
      return {
        ...{ name: spell.name, damage, spell: prepared, strike: spellCue(prepared, "full") },
        ...(attack ? { attack } : {}),
      };
    }
    const sheet = this.characterRollSheet(command);
    const attack =
      spec.kind === "unarmed"
        ? unarmedAttack(sheet)
        : weaponAttack(sheet, spec.entryId, {
            ...(spec.twoHanded === undefined ? {} : { twoHanded: spec.twoHanded }),
            ...(spec.offHand === undefined ? {} : { offHand: spec.offHand }),
            ...(spec.thrown === undefined ? {} : { thrown: spec.thrown }),
            ...(spec.ability === undefined ? {} : { ability: spec.ability }),
          });
    const types = typesOf(attack.damage);
    const { delivery } = attack;
    // The hand of an unarmed blow has nothing to tell by its name.
    const name = spec.kind === "unarmed" ? "" : attack.name;
    const thrown = spec.kind === "weapon" && spec.thrown === true;
    return {
      name: attack.name,
      damage: attack.damage,
      attack,
      strike: {
        kind: "strike",
        strike: strikeOf({ name, delivery, thrown, damage: types }),
        damage: types,
      },
    };
  }

  private castSpell(actor: Actor, command: CommandOf<"spell.cast">) {
    const ref = casterOf(command);
    if (command.targetTokenId) this.findVisibleToken(actor, command.targetTokenId);
    if (command.tokenId) this.rollToken({ actor: ref, tokenId: command.tokenId });
    if (ref.kind === "npc") return this.castOfCreature(actor, command, ref);
    const character = this.find("character", ref.id);
    const sheet = this.characterSheet(ref.id);
    const pactLevel = sheet.pactMagic?.level;
    if (command.pact && command.slotLevel !== undefined && command.slotLevel !== pactLevel) {
      throw new TableError("invalid", `Pact slots are level ${pactLevel ?? "none"}`);
    }
    const slotLevel = command.pact ? pactLevel : command.slotLevel;
    const prepared = prepareSpell(sheet, command.spellId, slotOption(slotLevel));
    const { name, concentration } = prepared.spell;
    const kept = concentration ? { name, spellId: command.spellId } : undefined;

    if (prepared.slotLevel > 0 && !command.free) {
      const spent = [...character.spellSlotsSpent];
      const index = prepared.slotLevel - 1;
      const available = command.pact
        ? (sheet.pactMagic?.slots ?? 0) - character.pactSlotsSpent
        : (sheet.spellSlots[index] ?? 0) - (spent[index] ?? 0);
      if (available <= 0) {
        throw new TableError("no-spell-slots", `No level ${prepared.slotLevel} slots left`);
      }
      this.change(actor, `cast ${prepared.spell.name}`, (tx) => {
        if (command.pact) {
          tx.put("character", { ...character, pactSlotsSpent: character.pactSlotsSpent + 1 });
        } else {
          spent[index] = (spent[index] ?? 0) + 1;
          tx.put("character", { ...character, spellSlotsSpent: spent });
        }
        if (kept) this.concentrate(tx, ref, kept);
        return {};
      });
    } else if (kept) {
      this.change(actor, `cast ${prepared.spell.name}`, (tx) => {
        this.concentrate(tx, ref, kept);
        return {};
      });
    } else {
      const { id, name } = character;
      const label = `cast ${prepared.spell.name}`;
      this.store.note(this.authorOf(actor), label, { kind: "character", id, name });
    }
    return this.shownCasting(actor, command, ref, prepared);
  }

  /** Creatures cast some spells at will, others a few times a day, and a few of them with slots. */
  private castOfCreature(actor: Actor, command: CommandOf<"spell.cast">, ref: ActorRef) {
    const npc = this.find("npc", ref.id);
    const sheet = this.npcSheet(ref.id);
    const prepared = prepareSpell(sheet, command.spellId, slotOption(command.slotLevel));
    const { uses, left = 0 } = sheet.spells.find(({ spell }) => spell.id === command.spellId) ?? {};
    const { name, concentration } = prepared.spell;
    const index = prepared.slotLevel - 1;
    const usesSlots = uses === undefined && index >= 0 && sheet.spellSlots.some((count) => count > 0);
    const spent = Array.from(sheet.spellSlots, (_, level) => npc.spellSlotsSpent?.[level] ?? 0);
    if (!command.free) {
      if (uses !== undefined && left <= 0) {
        throw new TableError("no-uses", `It already cast "${command.spellId}" today`);
      }
      if (usesSlots && (sheet.spellSlots[index] ?? 0) <= (spent[index] ?? 0)) {
        throw new TableError("no-spell-slots", `No level ${prepared.slotLevel} slots left`);
      }
    }
    const pays = !command.free && (uses !== undefined || usesSlots);
    if (!pays && !concentration) {
      this.store.note(this.authorOf(actor), `cast ${name}`, { kind: "npc", id: npc.id, name: npc.name });
    } else {
      this.change(actor, `cast ${name}`, (tx) => {
        if (pays && uses !== undefined) {
          const before = npc.spellUses?.[command.spellId] ?? 0;
          tx.put("npc", { ...npc, spellUses: { ...npc.spellUses, [command.spellId]: before + 1 } });
        } else if (pays) {
          spent[index] = (spent[index] ?? 0) + 1;
          tx.put("npc", { ...npc, spellSlotsSpent: spent });
        }
        if (concentration) this.concentrate(tx, ref, { name, spellId: command.spellId });
        return {};
      });
    }
    return this.shownCasting(actor, command, ref, prepared);
  }

  private shownCasting(
    actor: Actor,
    command: CommandOf<"spell.cast">,
    ref: ActorRef,
    prepared: PreparedSpell,
  ) {
    this.stage(
      actor,
      { ...command, actor: ref },
      spellCue(prepared, prepared.attack ? "circle" : "full"),
    );
    this.castings.set(`${ref.kind}:${ref.id}`, { spellId: command.spellId, at: Date.now() });
    if (isReaction(prepared.spell.castingTime)) this.reactions.used(ref, command.tokenId);
    this.reactions.cast(ref, command.tokenId, prepared.spell.name);
    return {
      name: prepared.spell.name,
      slotLevel: prepared.slotLevel,
      projectiles: prepared.projectiles,
      ...(prepared.save ? { save: prepared.save } : {}),
    };
  }

  /** Whatever has no roll of its own: it is written in the log and shown on the map. */
  private useAbility(actor: Actor, command: CommandOf<"ability.use">) {
    const { kind, id } = command.actor;
    if (command.targetTokenId) this.findVisibleToken(actor, command.targetTokenId);
    this.rollToken(command);
    const { name } = this.find(kind, id);
    const { ability, happening } = this.abilityOf(command.actor, command.abilityId);
    if (!this.spendRecharge(actor, command.actor, command.abilityId, ability)) {
      this.store.note(this.authorOf(actor), `use ${ability}`, { kind, id, name });
    }
    this.stage(actor, command, happening);
    if (this.isReactionOf(command.actor, command.abilityId)) {
      this.reactions.used(command.actor, command.tokenId);
    }
    return { name: ability };
  }

  private abilityOf(
    { kind, id }: ActorRef,
    abilityId: string,
  ): { ability: string; happening: Happening } {
    const body = kind === "npc" ? this.npcSheet(id) : this.characterSheet(id).form;
    const { actions = [], traits = [] } = body ?? {};
    const power = [...actions, ...traits].find((one) => one.id === abilityId);
    if (power || kind === "npc") {
      if (!power) throw notFound("ability", abilityId);
      const known = power;
      return { ability: known.name, happening: { kind: "power", ...powerOf(known) } };
    }
    const { feats, background } = this.find("character", id);
    const content = this.content();
    const given = background && content.backgrounds.get(background)?.feat;
    const known =
      this.characterSheet(id).features.find((one) => one.id === abilityId) ??
      ([...feats, given].includes(abilityId) ? content.feats.get(abilityId) : undefined);
    if (!known) throw notFound("ability", abilityId);
    return { ability: known.name, happening: featureCue(abilityId) };
  }

  // What is shown on the map

  /** An action happens where its actor is: on the token that was told, or on one in each scene. */
  private stage(
    actor: Actor,
    command: {
      actor?: ActorRef;
      tokenId?: string | undefined;
      targetTokenId?: string | undefined;
      secret?: boolean | undefined;
    },
    happening: Happening,
  ): void {
    if (!command.actor) return;
    const { tokenId, targetTokenId } = command;
    const secret = isSecret(command);
    const scenes = new Set<string>();
    for (const token of this.tokensOf(command.actor)) {
      if (tokenId !== undefined ? token.id !== tokenId : scenes.has(token.sceneId)) continue;
      scenes.add(token.sceneId);
      const target = targetTokenId ? this.store.get("token", targetTokenId) : undefined;
      this.staged.push({
        happening,
        tokenId: token.id,
        ...(target?.sceneId === token.sceneId ? { targetTokenId: target.id } : {}),
        ...(secret ? { secret } : {}),
        ...(actor.role === "player" ? { playerId: actor.playerId } : {}),
      });
    }
  }

  /** A state belongs to every token of its creature. */
  private stageState(actor: Actor, ref: ActorRef, happening: Happening, needs: TokenFact): void {
    for (const { id: tokenId } of this.tokensOf(ref)) {
      const own = actor.role === "player" ? { playerId: actor.playerId } : {};
      this.staged.push({ happening, tokenId, needs, ...own });
    }
  }

  /** The features that were chosen for a roll, such as Sneak Attack. */
  private stageFeatures(
    actor: Actor,
    command: { actor: ActorRef; activate?: string[] | undefined },
  ): void {
    for (const id of command.activate ?? []) this.stage(actor, command, featureCue(id));
  }

  /** The attack was already shown: its damage is only what arrives. */
  private stageDamage(
    actor: Actor,
    command: CommandOf<"roll.damage">,
    damage: readonly DamageComponent[],
  ): void {
    const { attack, strike, spell } = this.attackFor(command);
    const isShown = attack || (spell && this.isCasting(command.actor, spell.spell.id));
    if (!isShown) {
      this.stage(actor, command, strike);
      return;
    }
    // Without a target there is nowhere for it to arrive.
    if (command.targetTokenId === undefined) return;
    this.stage(
      actor,
      command,
      spell
        ? spellCue(spell, "hit")
        : { kind: "hit", damage: typesOf(damage), ...(command.critical ? { critical: true } : {}) },
    );
  }

  private isCasting({ kind, id }: ActorRef, spellId: string): boolean {
    const last = this.castings.get(`${kind}:${id}`);
    return last?.spellId === spellId && Date.now() - last.at < SAME_CASTING;
  }

  private tokensOf(ref: ActorRef): Token[] {
    return this.store
      .list("token")
      .filter(({ actor }) => actor?.kind === ref.kind && actor.id === ref.id);
  }

  private record(
    actor: Actor,
    command: {
      actor?: ActorRef;
      tokenId?: string | undefined;
      targetTokenId?: string | undefined;
      secret?: boolean | undefined;
      blind?: boolean | undefined;
    },
    result: RollResult,
    about: Pick<RollRecord, "requestId"> = {},
  ) {
    const isBlind = command.blind === true;
    const token = command.actor
      ? this.rollToken({ actor: command.actor, tokenId: command.tokenId })
      : undefined;
    const { rollId } = this.log({
      ...(actor.role === "player" ? { playerId: actor.playerId } : {}),
      ...(command.actor ? { actor: command.actor } : {}),
      actorName:
        token?.name ??
        (command.actor
          ? this.find(command.actor.kind, command.actor.id).name
          : this.nameOf(actor)),
      ...(token ? { tokenId: token.id } : {}),
      ...(command.targetTokenId === undefined ? {} : this.targetOf(command.targetTokenId)),
      secret: isBlind || isSecret(command),
      ...(isBlind ? { blind: true } : {}),
      ...about,
      result,
    });
    if (isBlind && actor.role === "player") return { rollId, blind: true };
    return { rollId, ...result };
  }

  private targetOf(tokenId: string): Pick<RollRecord, "targetTokenId" | "targetSeenBy"> {
    const token = this.find("token", tokenId);
    const seers = this.store
      .list("player")
      .filter(({ id }) => this.canSee({ role: "player", playerId: id }, token));
    return { targetTokenId: tokenId, targetSeenBy: seers.map(({ id }) => id) };
  }

  private log(record: RollRecord): { rollId: number } {
    this.realDice?.check();
    if (this.realDice?.wereUsed) record = { ...record, byHand: true };
    const stored = this.store.addRoll(record);
    this.rollLog = [...this.rollLog, stored].slice(-ROLL_LOG_SIZE);
    return { rollId: stored.id };
  }

  // Helpers

  private find<K extends EditableKind | "player">(kind: K, id: string): EntityOf<K> {
    const entity = this.store.get(kind, id);
    if (!entity) throw notFound(kind, id);
    return entity;
  }

  private cachedSheet<S extends Sheet>(entity: object, derive: () => S): S {
    const content = this.content();
    const cached = this.sheets.get(entity);
    if (cached?.content === content) return cached.sheet as S;
    const sheet = derive();
    this.sheets.set(entity, { content, sheet });
    return sheet;
  }

  private authorOf(actor: Actor): Author {
    const name = this.nameOf(actor);
    return { name, playerId: actor.role === "gm" ? actor.assistant : actor.playerId };
  }

  nameOf(actor: Actor): string {
    if (actor.role === "gm") return actor.name;
    return this.store.get("player", actor.playerId)?.name ?? actor.playerId;
  }

  private transact<T>(actor: Actor, label: string, run: (tx: Transaction) => T) {
    this.realDice?.check();
    let warnings: ReadonlyMap<string, string[]> = new Map();
    const outcome = this.store.transact(this.authorOf(actor), label, (tx) => {
      const result = run(tx);
      carry(tx, this.store);
      this.sweep(tx);
      warnings = this.checkSheets(tx);
      return result;
    });
    return { ...outcome, warnings };
  }

  /** What belongs to a scene or a token leaves with it, and every token stands on a square. */
  private sweep(tx: Transaction): void {
    for (const { kind, id } of [...tx.pending.values()]) {
      const character = kind === "character" ? tx.get("character", id) : undefined;
      // The body of a polymorph lasts as long as its hit points.
      if (character?.form?.kind === "polymorph" && character.temporaryHp === 0) this.leaveForm(tx, id);
    }
    const kinds = new Set([...tx.pending.values()].map(({ kind }) => kind));
    if (!kinds.has("scene") && !kinds.has("token")) return;
    if (kinds.has("scene")) {
      for (const token of tx.list("token")) {
        const settled = onSquares(token);
        const isLoose = tx.get("scene", token.sceneId)?.grid?.shape === "none";
        if (settled !== token && !isLoose) tx.put("token", settled);
      }
      for (const kind of ["layer", "drawing", "pin", "region"] as const) {
        for (const { id, sceneId } of tx.list(kind)) {
          if (!tx.get("scene", sceneId)) tx.delete(kind, id);
        }
      }
    }
    for (const { id, sceneId, tokenId } of tx.list("template")) {
      const token = tokenId === undefined ? undefined : tx.get("token", tokenId);
      const isLost = tokenId !== undefined && token?.sceneId !== sceneId;
      if (!tx.get("scene", sceneId) || isLost) tx.delete("template", id);
    }
  }

  private change<T extends object>(
    actor: Actor,
    label: string,
    run: (tx: Transaction) => T,
  ): T & { changeId?: number } {
    const { result, changeId } = this.transact(actor, label, run);
    return changeId === undefined ? result : { ...result, changeId };
  }
}

/** What each one may write of an entry of the journal. Whoever wrote it decides who else does. */
const WRITTEN_BY = {
  writer: ["title", "content", "attachments"],
  owner: ["id", "title", "content", "attachments", "folder", "visibility", "readers", "writers", "time"],
};

function isOwnWriting(data: Record<string, unknown>, who: keyof typeof WRITTEN_BY): boolean {
  return Object.keys(data).every((field) => WRITTEN_BY[who].includes(field));
}

function warningsFor(
  missing: ReadonlyMap<string, string[]>,
  { kind, id }: { kind: EditableKind; id: string },
): string[] {
  return kind === "character" ? (missing.get(id) ?? []) : [];
}

/**
 * SRD content plus the custom content of the campaign. Entries saved by a version with looser
 * rules are left out, so characters report them as missing and everything else keeps working.
 */
function contentOf(source: Pick<Transaction, "list">): Content {
  const valid = <K extends EditableKind>(kind: K): EntityOf<K>[] =>
    source.list(kind).filter((entity) => {
      const { success } = EDITABLE_SCHEMAS[kind].safeParse(entity);
      if (!success) console.error(`Ignoring ${kind} "${entity.id}": its data is not valid`);
      return success;
    });
  return createContent(SRD_PACK, {
    species: valid("species"),
    classes: valid("class"),
    subclasses: valid("subclass"),
    backgrounds: valid("background"),
    feats: valid("feat"),
    items: valid("item"),
    spells: valid("spell"),
  });
}

function cannotCompute(kind: ActorRef["kind"], id: string, error: unknown): TableError {
  const reason = error instanceof Error ? error.message : String(error);
  return new TableError("invalid", `The sheet of ${kind} "${id}" cannot be computed: ${reason}`);
}

function notFound(kind: string, id: string): TableError {
  return new TableError("not-found", `There is no ${kind} "${id}"`);
}

/** An NPC that is not on the map would reveal itself, so what it does is secret by default. */
const isSecret = (command: {
  actor?: ActorRef;
  tokenId?: string | undefined;
  secret?: boolean | undefined;
}): boolean =>
  command.secret ?? (command.actor?.kind === "npc" && command.tokenId === undefined);

/** Who casts, told as a character or as a creature. */
function casterOf({ characterId, npcId }: CommandOf<"spell.cast">): ActorRef {
  if (characterId !== undefined && npcId === undefined) return { kind: "character", id: characterId };
  if (npcId !== undefined && characterId === undefined) return { kind: "npc", id: npcId };
  throw new TableError("invalid", "A spell needs a character or a creature to cast it");
}

const typesOf = (damage: readonly DamageComponent[]) => [
  ...new Set(damage.map(({ type }) => type)),
];

function spellCue(
  { spell, damage, healing, projectiles }: PreparedSpell,
  moment: "circle" | "full" | "hit",
): Happening {
  const [type] = typesOf(damage);
  return {
    kind: "spell",
    ...(SRD_SPELL_IDS.has(spell.id) ? { spellId: spell.id } : {}),
    school: spell.school,
    level: spell.level,
    ...(type ? { damage: type } : {}),
    ...(healing ? { heals: true } : {}),
    ...(projectiles > 1 ? { projectiles } : {}),
    moment,
  };
}

const featureCue = (featureId: string): Happening => ({
  kind: "feature",
  ...(SRD_FEATURE_IDS.has(featureId) ? { featureId } : {}),
});

function healthChange(
  before: number,
  after: number,
  maxHp: number,
  { damage = 0, temporary = 0 }: { damage?: number | undefined; temporary?: number | undefined },
): Extract<Happening, { kind: "health" }>["change"] | undefined {
  if (after > before) return after >= maxHp && before < maxHp ? "fall" : "damage";
  if (after < before) return "healing";
  // The temporary hit points may have taken it all.
  if (damage > 0) return "damage";
  return temporary > 0 ? "temporary" : undefined;
}

function slotOption(slotLevel: number | undefined): { slotLevel?: number } {
  return slotLevel === undefined ? {} : { slotLevel };
}

