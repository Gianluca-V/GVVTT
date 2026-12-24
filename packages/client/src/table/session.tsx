import type { Content } from "@gvvtt/rules";
import type { Monster } from "@gvvtt/rules/bestiary";
import type { Prop } from "@gvvtt/rules/workshop";
import type { ActorRef, Command, EditableKind, Person, RollResult } from "@gvvtt/server";
import type { LucideIcon } from "lucide-react";
import {
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { failureText, t } from "../i18n";
import { Call } from "../voice/Call";
import { CommandFailure, type LiveConnection, type Snapshot } from "../live/connection";
import { explainRoll } from "../rolls/explain";
import { whenDiceLand } from "../rolls/falling";
import { canUseRealDice, realDice, rollByHand } from "../rolls/real";
import { buildRoll, isBonus, PLAIN_OPTIONS, type RollOptions, type RollRequest } from "../rolls/request";
import type { Draft } from "../map/areas";
import { type Api, createApi } from "../platform/api";
import type { Workbench } from "../platform/workbench";
import { useWorkbench } from "../platform/useWorkbench";
import { saveOwnerKey, saveTable } from "../home/saved";
import { linkAs, linkOnly, linkTo } from "./link";
import { type Step, stepOf } from "./profile";
import {
  byName,
  createContentReader,
  type Entries,
  listOf,
  type SeenPlayer,
  type SeenScene,
  type SeenToken,
  tokensOf,
} from "./model";

export type Tab = "sheet" | "rolls" | "journal" | "group" | "catalog" | "prepare" | "log";

/** The form that is open. Without an id it creates something new. */
export interface Editing {
  kind: Extract<
    EditableKind,
    | "campaign"
    | "character"
    | "clock"
    | "container"
    | "deck"
    | "encounter"
    | "feat"
    | "item"
    | "journal"
    | "layer"
    | "npc"
    | "pin"
    | "playlist"
    | "random-table"
    | "record"
    | "region"
    | "scene"
    | "spell"
    | "token"
  >;
  id?: string | undefined;
  /** What something new starts from, such as an entry of the manual. */
  template?: object | undefined;
}

/** Whatever is inside goes along with a token. */
export type Boxing = { for: "cargo"; carrierId: string } | { for: "walls" };

/** What somebody is looking at closely. */
export type Subject =
  | { kind: "token" | "item" | "spell" | "feat"; id: string }
  | { kind: "text"; title: string; facts: string; text: string; icon: LucideIcon }
  | { kind: "creature"; creature: Monster };

/** Something to be sure about before it happens. */
export interface Question {
  title: string;
  text?: string;
  /** The button that goes on. */
  action: string;
  /** Something more to do at the same time, chosen from the start. */
  also?: string;
}
/** Nothing when the person did not go on. */
export type Answer = { also: boolean } | undefined;

export interface TableSession {
  status: Snapshot["status"];
  isGm: boolean;
  /** Has the page of the GM, without who plays, the campaigns or their copies. */
  isAssistant: boolean;
  /** Whether the players can come in. Only the GM knows. */
  isHosted: boolean | undefined;
  /** What this person comes in with. */
  accessKey: string;
  /** The id of this campaign. */
  campaign: string;
  /** For the GM: another campaign, in this same window. */
  goTo(campaign: string): void;
  api: Api;
  workbench: Workbench;
  entries: Entries;
  content: Content;

  scenes: SeenScene[];
  scene: SeenScene | undefined;
  openScene(id: string): void;
  /** Chooses a token, wherever it is, and looks at it. */
  goToToken(id: string, sceneId: string): void;
  tokens: SeenToken[];
  selected: SeenToken | undefined;
  select(id: string | undefined): void;
  /** The first of those that somebody aims at. */
  target: SeenToken | undefined;
  targets: SeenToken[];
  aim(id: string | undefined): void;
  aimAt(ids: readonly string[]): void;
  /** The area that somebody is about to place on the map. */
  placing: Draft | undefined;
  place(draft: Draft | undefined): void;
  /** What the next box that the GM draws on the map is for. */
  boxing: Boxing | undefined;
  setBoxing(boxing: Boxing | undefined): void;
  /** The roll whose damage or healing is about to reach somebody. */
  applying: number | undefined;
  apply(rollId: number | undefined): void;
  /** Several tokens at once. While there is a group, no token is chosen alone. */
  group: SeenToken[];
  /** One is a token chosen alone, and none forgets what was chosen. */
  choose(ids: readonly string[]): void;
  /** Whatever is chosen, alone or in a group. */
  chosenIds: ReadonlySet<string>;
  /** For the GM: remembers what is chosen, to put copies of it here or in another scene. */
  copy(): void;
  /** Whether there was something to put. */
  paste(): boolean;
  duplicate(): void;
  /** The GM is seeing the table as a player. */
  isWatching: boolean;
  /** Opens only the map, or only one tab, in a window for another screen. */
  detach(part: Tab | "map"): void;
  /** The last thing that a button of the quick bar could repeat. */
  lastAction: { step: Step; name: string } | undefined;
  /** For the GM: opens the table as that player sees it. */
  watchLink(playerId: string): string;
  /** Characters that this person controls. The GM controls everything. */
  controls(actor: ActorRef | undefined): boolean;
  /** Who this person moves, also when it only has a free sheet. */
  moves(token: Pick<SeenToken, "actor" | "record">): boolean;
  ownCharacters: string[];

  actor: ActorRef | undefined;
  openSheet(actor: ActorRef): void;
  tab: Tab;
  /** Also opens the panel. */
  setTab(tab: Tab): void;
  panelOpen: boolean;
  setPanelOpen(open: boolean): void;
  editing: Editing | undefined;
  edit(editing: Editing | undefined): void;
  /** The entry of the journal that somebody asked for, until it is open. */
  reading: string | undefined;
  read(journalId: string | undefined): void;
  inspected: Subject | undefined;
  inspect(subject: Subject | undefined): void;

  question: Question | undefined;
  /** Waits until the person goes on or changes their mind. */
  ask(question: Question): Promise<Answer>;
  answer(answer: Answer): void;

  rollOptions: RollOptions;
  setRollOptions(change: Partial<RollOptions>): void;
  roll(request: RollRequest): Promise<boolean>;
  /** Who does something and on whom, for commands that show it on the map. */
  onMap(actor: ActorRef): { tokenId?: string; targetTokenId?: string; secret?: true };

  /** Resolves to undefined after telling the person what went wrong. */
  run<Result = unknown>(command: Command): Promise<Result | undefined>;
  /** Resolves to undefined after telling the person what went wrong. */
  upload(file: File, tell?: (failure: string) => void): Promise<string | undefined>;
  failure: string | undefined;
  clearFailure(): void;
  /** Tells this person that something of their own page went wrong. */
  warn(message: string): void;
  /** Listens to what happens on the table, to show it. What some dice decide waits for them. */
  onCue: LiveConnection["onCue"];
  /** The GM stopped the game for a moment. */
  isPaused: boolean;
  /** Points at something for the others. It is not worth a warning when it does not arrive. */
  point(command: Extract<Command, { type: `signal.${string}` }>): void;
  /** What the others point at. */
  onSignal: LiveConnection["onSignal"];
  /** Where the GM brought everybody. The number changes each time. */
  called: { sceneId: string; at: { x: number; y: number }; time: number } | undefined;
  /** The token through which the GM looks at the map. */
  eyesOf: string | undefined;
  lookThrough(tokenId: string | undefined): void;
  /** Who has their page open, and first those with their hand up. */
  people: readonly Person[];
  raiseHand(up: boolean, of?: string): void;
  /** Asks everybody to stop. Nobody learns who asks. */
  stopGame(): void;
  /** The sides of the real dice whose faces are missing. */
  wantedDice: { sides: number[]; time: number } | undefined;
  /** Nothing when the person does not roll after all. */
  giveDice(faces: number[] | undefined): void;
  /** The clock of the server, in milliseconds. */
  serverNow(): number;
  /** The voices of the table. */
  call: Call;
  /** The floor that the GM is drawing on the map, until they finish. */
  floor: Prop | undefined;
  drawFloor(floor: Prop | undefined): void;
  /** The square in the middle of the map, where new tokens appear. */
  center: RefObject<{ x: number; y: number }>;
}

/** How to call what somebody has just done, for a button that repeats it. */
function nameOfAction(command: Command, result: unknown, content: Content): string {
  if (command.type === "roll.formula") return command.label || command.formula;
  if (command.type === "spell.cast") return content.spells.get(command.spellId)?.name ?? command.spellId;
  const { name, result: rolled } = (result ?? {}) as { name?: string; result?: RollResult };
  if (rolled) return explainRoll(rolled).title;
  return name ?? t.macros.title;
}

const NOBODY: readonly Person[] = [];

const SessionContext = createContext<TableSession | undefined>(undefined);

export function useTable(): TableSession {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useTable needs a TableProvider");
  return session;
}

export function TableProvider({
  connection,
  accessKey,
  viewer,
  children,
}: {
  connection: LiveConnection;
  accessKey: string;
  /** The player whose view the GM is looking at. */
  viewer?: string | undefined;
  children: ReactNode;
}) {
  const {
    status,
    role,
    entries,
    isWatching = false,
    isAssistant = false,
    isHosted,
    campaign = "main",
    people = NOBODY,
  } = useSyncExternalStore(
    connection.subscribe,
    connection.getSnapshot,
  );
  const isGm = role === "gm";
  const [readContent] = useState(createContentReader);
  const content = readContent(entries, isGm);

  const [call] = useState(() => new Call(connection));
  useEffect(() => () => call.leave(), [call]);
  useEffect(() => {
    if (status === "online") call.rejoin();
  }, [call, status]);

  const [sceneId, setSceneId] = useState<string>();
  const [selectedId, setSelectedId] = useState<string>();
  const [groupIds, setGroupIds] = useState<readonly string[]>([]);
  const [called, setCalled] = useState<TableSession["called"]>();
  const copied = useRef<{ tokenIds: string[]; sceneId: string } | undefined>(undefined);
  const [targetIds, setTargetIds] = useState<readonly string[]>([]);
  const [placing, setPlacing] = useState<Draft>();
  const [boxing, setBoxing] = useState<Boxing>();
  const [applying, setApplying] = useState<number>();
  const [openActor, setOpenActor] = useState<ActorRef>();
  const [tab, setTab] = useState<Tab>("sheet");
  const [panelOpen, setPanelOpen] = useState(true);
  const [editing, setEditing] = useState<Editing>();
  const [reading, setReading] = useState<string>();
  const [inspected, setInspected] = useState<Subject>();
  const [rollOptions, setOptions] = useState(PLAIN_OPTIONS);
  const [failure, setFailure] = useState<string>();
  const [floor, setFloor] = useState<Prop>();
  const [question, setQuestion] = useState<Question>();
  const [lastAction, setLastAction] = useState<{ step: Step; command: Command; result: unknown }>();
  const answering = useRef<(answer: Answer) => void>(undefined);
  const [eyesOf, lookThrough] = useState<string>();
  const [wantedDice, setWantedDice] = useState<TableSession["wantedDice"]>();
  const throwing = useRef<(faces: number[] | undefined) => void>(undefined);
  const center = useRef({ x: 0, y: 0 });

  const scenes = useMemo(() => listOf<SeenScene>(entries, "scene").sort(byName), [entries]);
  const ownCharacters = useMemo(
    () => listOf<SeenPlayer>(entries, "player").find(({ self }) => self)?.characterIds ?? [],
    [entries],
  );
  const scene =
    scenes.find(({ id }) => id === sceneId) ??
    // Players land where their character is; the GM, where the players are looking.
    scenes.find(({ id }) =>
      tokensOf(entries, id).some(({ actor }) => actor && ownCharacters.includes(actor.id)),
    ) ??
    scenes.find(({ visible }) => visible) ??
    scenes[0];
  // Whoever goes up a stair or through a portal keeps looking at their own character.
  const places = useRef<ReadonlyMap<string, string>>(new Map());
  useEffect(() => {
    const own = listOf<SeenToken>(entries, "token").filter(
      ({ actor }) => actor?.kind === "character" && ownCharacters.includes(actor.id),
    );
    const before = places.current;
    places.current = new Map(own.map(({ id, sceneId: at }) => [id, at]));
    const gone = own.find(({ id, sceneId: at }) => before.has(id) && before.get(id) !== at);
    if (gone && before.get(gone.id) === scene?.id) setSceneId(gone.sceneId);
  }, [entries, ownCharacters, scene?.id]);
  const tokens = useMemo(() => (scene ? tokensOf(entries, scene.id) : []), [entries, scene]);
  const selected = tokens.find(({ id }) => id === selectedId);
  const targets = useMemo(
    () => targetIds.flatMap((id) => tokens.find((token) => token.id === id) ?? []),
    [tokens, targetIds],
  );
  const [target] = targets;
  const group = useMemo(
    () => (groupIds.length ? tokens.filter(({ id }) => groupIds.includes(id)) : []),
    [tokens, groupIds],
  );
  const chosenIds = useMemo(
    () => new Set([...(selectedId ? [selectedId] : []), ...groupIds]),
    [selectedId, groupIds],
  );

  const controls = (ref: ActorRef | undefined) =>
    isGm ||
    (ref?.kind === "character" && ownCharacters.includes(ref.id)) ||
    // Players only receive the creatures that obey them.
    (ref?.kind === "npc" && entries.has(`npc:${ref.id}`));
  const wanted = openActor && entries.has(`${openActor.kind}:${openActor.id}`) ? openActor : undefined;
  const firstOwn = ownCharacters.find((id) => entries.has(`character:${id}`));
  const moves = ({ actor: ref, record }: Pick<SeenToken, "actor" | "record">) =>
    // Players only read which sheet a token has when it is theirs.
    controls(ref) || record !== undefined;
  const actor = wanted ?? (firstOwn ? { kind: "character" as const, id: firstOwn } : undefined);

  const giveDice = useCallback((faces: number[] | undefined) => {
    setWantedDice(undefined);
    throwing.current?.(faces);
    throwing.current = undefined;
  }, []);
  const askDice = useCallback(
    (sides: number[]) => {
      giveDice(undefined);
      setWantedDice({ sides, time: Date.now() });
      return new Promise<number[] | undefined>((resolve) => {
        throwing.current = resolve;
      });
    },
    [giveDice],
  );

  const run = useCallback(
    async <Result,>(command: Command): Promise<Result | undefined> => {
      try {
        const isByHand = realDice.get() && canUseRealDice(command);
        const result = isByHand
          ? await rollByHand(command, (next) => connection.execute(next), askDice)
          : await connection.execute(command);
        if (isByHand && result === undefined) return undefined;
        // The log asks on its own, so it must not clear what the person has not read yet.
        if (command.type !== "log.query") setFailure(undefined);
        const step = stepOf(command);
        if (step) setLastAction({ step, command, result });
        return (result ?? {}) as Result;
      } catch (error) {
        const { code, message } =
          error instanceof CommandFailure ? error : { code: "internal", message: String(error) };
        setFailure(failureText(code, message));
        return undefined;
      }
    },
    [connection, askDice],
  );

  const api = useMemo(() => createApi(accessKey, setFailure), [accessKey]);
  const workbench = useWorkbench({ connection, api, isGm, isWatching, entries, status });

  const point = useCallback(
    (command: Command) => {
      if (!isWatching) connection.execute(command).catch(() => undefined);
    },
    [connection, isWatching],
  );

  const upload = useCallback(
    async (file: File, tell: (failure: string) => void = setFailure): Promise<string | undefined> => {
      const model = /\.glb$/i.test(file.name);
      const sound = /\.(mp3|ogg|wav|m4a)$/i.test(file.name);
      try {
        const response = await fetch("/assets", {
          method: "POST",
          body: file,
          headers: { authorization: `Bearer ${accessKey}` },
        });
        if (response.ok) return ((await response.json()) as { assetId: string }).assetId;
        const reason =
          {
            413: "upload-size",
            403: "upload-sound-player",
            415: model ? "upload-model" : sound ? "upload-sound" : "upload-type",
            422: "upload-unsupported",
            429: "upload-quota",
          }[response.status] ?? "upload";
        tell(failureText(reason, ""));
      } catch {
        tell(failureText("upload", ""));
      }
      return undefined;
    },
    [accessKey],
  );

  const tokenOf = (ref: ActorRef) => {
    const isIts = ({ actor: other }: SeenToken) => other?.kind === ref.kind && other.id === ref.id;
    return selected && isIts(selected) ? selected : tokens.find(isIts);
  };
  const onMap = (ref: ActorRef) => {
    const token = tokenOf(ref);
    return {
      ...(token ? { tokenId: token.id } : {}),
      ...(target ? { targetTokenId: target.id } : {}),
      ...(rollOptions.secret ? { secret: true as const } : {}),
    };
  };

  const roll = async (request: RollRequest): Promise<boolean> => {
    if (!isBonus(rollOptions.bonus)) {
      setFailure(`${t.options.bonus}: ${t.options.bonusInvalid}`);
      return false;
    }
    // An attack is rolled once for each target, and the damage once for all of them.
    const isAttack = request.type === "roll.attack";
    const reached = targets.length > 1 && !isAttack ? [undefined] : targets.map(({ id }) => id);
    for (const targetTokenId of reached.length ? reached : [undefined]) {
      const result = await run(
        buildRoll(request, {
          options: rollOptions,
          tokenId: tokenOf(request.actor)?.id,
          targetTokenId,
        }),
      );
      if (!result) return false;
    }
    // Features such as Sneak Attack stay chosen from the attack until its damage.
    const keepFeatures = isAttack;
    setOptions(({ secret, blind, activate }) => ({
      ...PLAIN_OPTIONS,
      secret,
      blind,
      activate: keepFeatures ? activate : [],
    }));
    return true;
  };

  useEffect(() => {
    const name = (entries.get("campaign:main") as { name?: string } | undefined)?.name;
    document.title = name ?? "GVVTT";
    if (!name || !role || isWatching) return;
    if (role === "player" || isAssistant) {
      saveTable({ origin: location.origin, key: accessKey, name, role: isAssistant ? "assistant" : "player" });
    } else saveOwnerKey(accessKey);
  }, [entries, role, isAssistant, isWatching, accessKey]);

  const openTab = (next: Tab) => {
    setTab(next);
    setPanelOpen(true);
  };

  const onCue = useCallback<TableSession["onCue"]>(
    (watcher) => {
      const waiting = new Set<() => void>();
      const forget = connection.onCue((cue) => {
        const cancel = whenDiceLand(() => {
          waiting.delete(cancel);
          watcher(cue);
        });
        waiting.add(cancel);
      });
      return () => {
        forget();
        for (const cancel of waiting) cancel();
      };
    },
    [connection],
  );

  useEffect(
    () =>
      connection.onSignal((signal) => {
        if (signal.kind !== "ping" || !signal.pull) return;
        setSceneId(signal.sceneId);
        setCalled({ sceneId: signal.sceneId, at: signal.at, time: Date.now() });
      }),
    [connection],
  );

  const select = (id: string | undefined) => {
    setGroupIds([]);
    setSelectedId(id);
    const chosen = tokens.find((token) => token.id === id)?.actor;
    if (chosen && controls(chosen)) setOpenActor(chosen);
  };
  const choose = (ids: readonly string[]) => {
    if (ids.length < 2) return select(ids[0]);
    setSelectedId(undefined);
    setGroupIds(ids);
  };
  const chosenTokens = group.length ? group : selected ? [selected] : [];
  const cornerOf = (some: readonly SeenToken[]) => ({
    x: Math.min(...some.map(({ position }) => position.x)),
    y: Math.min(...some.map(({ position }) => position.y)),
  });
  const putCopies = async (tokenIds: string[], at: { x: number; y: number }) => {
    if (!scene) return;
    const sceneId = scene.id;
    const result = await run<{ tokenIds: string[] }>({ type: "token.copy", tokenIds, sceneId, at });
    if (result) choose(result.tokenIds);
  };

  const session: TableSession = {
    status,
    isGm,
    isAssistant,
    isHosted,
    accessKey,
    campaign,
    goTo: (id) => {
      location.href = linkTo(accessKey, id);
    },
    api,
    workbench,
    entries,
    content,
    scenes,
    scene,
    openScene: (id) => {
      setGroupIds([]);
      setSceneId(id);
    },
    goToToken: (id, where) => {
      const token = entries.get(`token:${id}`) as SeenToken | undefined;
      if (!token) return;
      const { x, y } = token.position;
      setGroupIds([]);
      setSceneId(where);
      setSelectedId(id);
      setCalled({ sceneId: where, at: { x: x + 0.5, y: y + 0.5 }, time: Date.now() });
    },
    tokens,
    selected,
    select,
    group,
    choose,
    chosenIds,
    copy: () => {
      if (scene) copied.current = { tokenIds: chosenTokens.map(({ id }) => id), sceneId: scene.id };
    },
    paste: () => {
      // What was deleted since then cannot be copied any longer.
      const tokenIds = copied.current?.tokenIds.filter((id) => entries.has(`token:${id}`)) ?? [];
      if (tokenIds.length === 0) return false;
      const { x, y } = center.current;
      void putCopies(tokenIds, { x: Math.max(0, x), y: Math.max(0, y) });
      return true;
    },
    duplicate: () => {
      if (chosenTokens.length === 0) return;
      const { x, y } = cornerOf(chosenTokens);
      void putCopies(chosenTokens.map(({ id }) => id), { x: x + 1, y: y + 1 });
    },
    isWatching,
    isPaused: (entries.get("campaign:main") as { paused?: boolean } | undefined)?.paused === true,
    point,
    detach: (part) => {
      const link = linkOnly(accessKey, part, viewer, isGm || isWatching ? campaign : undefined);
      window.open(link, "_blank", part === "map" ? "popup" : "popup,width=460,height=900");
    },
    lastAction: lastAction && {
      step: lastAction.step,
      name: nameOfAction(lastAction.command, lastAction.result, content),
    },
    watchLink: (playerId) => linkAs(accessKey, playerId, campaign),
    target,
    targets,
    aim: (id) => setTargetIds(id === undefined ? [] : [id]),
    aimAt: setTargetIds,
    placing,
    place: (draft) => {
      setPlacing(draft);
      if (draft) setFloor(undefined);
    },
    boxing,
    setBoxing,
    applying,
    apply: setApplying,
    controls,
    moves,
    ownCharacters,
    actor,
    openSheet: (ref) => {
      setOpenActor(ref);
      openTab("sheet");
    },
    tab,
    setTab: openTab,
    panelOpen,
    setPanelOpen,
    editing,
    edit: (next) => {
      setEditing(next);
      setInspected(undefined);
    },
    reading,
    read: (journalId) => {
      setReading(journalId);
      if (journalId) openTab("journal");
    },
    inspected,
    inspect: setInspected,
    question,
    ask: (next) => {
      answering.current?.(undefined);
      setQuestion(next);
      return new Promise((resolve) => {
        answering.current = resolve;
      });
    },
    answer: (answer) => {
      setQuestion(undefined);
      answering.current?.(answer);
      answering.current = undefined;
    },
    rollOptions,
    setRollOptions: (change) => setOptions((current) => ({ ...current, ...change })),
    roll,
    onMap,
    run,
    upload,
    failure,
    clearFailure: () => setFailure(undefined),
    warn: setFailure,
    onCue,
    onSignal: connection.onSignal,
    called,
    eyesOf,
    lookThrough,
    people,
    raiseHand: (up, of) => connection.raiseHand(up, of),
    stopGame: () => point({ type: "signal.stop" }),
    wantedDice,
    giveDice,
    serverNow: connection.now,
    call,
    floor,
    drawFloor: (next) => {
      setFloor(next);
      setPlacing(undefined);
      // What is chosen would cover the map with its own buttons and handles.
      if (next) choose([]);
    },
    center,
  };
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}
