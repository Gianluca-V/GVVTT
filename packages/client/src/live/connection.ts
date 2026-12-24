import type { Command, Cue, Person, ServerMessage, Signal, VoiceMessage } from "@gvvtt/server";

/** What a page says about its voice. */
export type VoiceRequest =
  | { type: "voice.join" | "voice.leave" }
  | { type: "voice.signal"; to: string; data: unknown };

/** While it is `offline`, the key is good and the GM does not host the campaign. */
export type ConnectionStatus = "connecting" | "online" | "reconnecting" | "unauthorized" | "offline";

/** What this person can see. Every change produces a new object. */
export interface Snapshot {
  status: ConnectionStatus;
  role: "gm" | "player" | undefined;
  entries: ReadonlyMap<string, unknown>;
  /** The GM looks at the table as a player, and nothing can be changed. */
  isWatching?: boolean;
  /** Helps the GM, without deciding who plays. */
  isAssistant?: boolean;
  /** The one of this table, among those of the server. */
  campaign?: string;
  /** For the GM: whether the players can come in. */
  isHosted?: boolean;
  /** Who has their page open, and who has their hand up first. */
  people?: readonly Person[];
}

/**
 * Why a command did not succeed. Besides the codes of the server: `offline` was never sent, and
 * `interrupted` may or may not have been applied, so it must not be repeated blindly.
 */
export class CommandFailure extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "CommandFailure";
  }
}

export interface ConnectionOptions {
  url: string;
  key: string;
  /** For the GM: the player whose view this is. */
  as?: string | undefined;
  /** For the GM: where to go. The key of a player already says it. */
  campaign?: string | undefined;
  /** Milliseconds before each retry; the last one repeats. */
  retryDelays?: readonly number[];
}

/** Same value as CLOSE_UNAUTHORIZED in the server, which cannot be loaded in a browser. */
const CLOSE_UNAUTHORIZED = 4001;
/** Same value as CLOSE_OFFLINE in the server. */
const CLOSE_OFFLINE = 4002;
const RETRY_DELAYS = [500, 1000, 2000, 5000];

interface Pending {
  resolve(result: unknown): void;
  reject(failure: CommandFailure): void;
}

/** Keeps a copy of the view of the table, for `useSyncExternalStore`. */
export class LiveConnection {
  private snapshot: Snapshot = { status: "connecting", role: undefined, entries: new Map() };
  private readonly listeners = new Set<() => void>();
  private readonly watchers = new Set<(cue: Cue) => void>();
  private readonly pointers = new Set<(signal: Signal) => void>();
  private readonly hearers = new Set<(message: VoiceMessage) => void>();
  private readonly pending = new Map<number, Pending>();
  private socket: WebSocket | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private attempts = 0;
  private lastCommand = 0;
  private closed = false;
  /** Milliseconds that the clock of the server is ahead of this one. */
  private ahead = 0;
  /** Servers that tell a page its public address. */
  stun: readonly string[] = [];
  /** The first patch of each connection replaces everything. */
  private expectsFullView = true;

  constructor(private readonly options: ConnectionOptions) {
    this.open();
  }

  getSnapshot = (): Snapshot => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Tells about what happens and leaves nothing behind, such as a spell that is cast. */
  onCue = (watcher: (cue: Cue) => void): (() => void) => {
    this.watchers.add(watcher);
    return () => this.watchers.delete(watcher);
  };

  /** Tells what the others point at. */
  onSignal = (watcher: (signal: Signal) => void): (() => void) => {
    this.pointers.add(watcher);
    return () => this.pointers.delete(watcher);
  };

  /** Tells who is talking, and how to connect to them. */
  onVoice = (hearer: (message: VoiceMessage) => void): (() => void) => {
    this.hearers.add(hearer);
    return () => this.hearers.delete(hearer);
  };

  /** The time of the server. */
  now = (): number => Date.now() + this.ahead;

  talk(message: VoiceRequest): void {
    const { socket } = this;
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  }

  /** Asks for the word, or lets it go. The GM can also lower the hand of somebody else. */
  raiseHand(up: boolean, of?: string): void {
    const { socket } = this;
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: "hand", up, of }));
  }

  execute(command: Command): Promise<unknown> {
    const { socket } = this;
    if (this.snapshot.status !== "online" || socket?.readyState !== WebSocket.OPEN) {
      return Promise.reject(new CommandFailure("offline", "There is no connection"));
    }
    const id = ++this.lastCommand;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ type: "command", id, command }));
    });
  }

  close(): void {
    this.closed = true;
    clearTimeout(this.retryTimer);
    this.socket?.close();
    this.interruptPending();
  }

  private open(): void {
    const socket = new WebSocket(this.options.url);
    this.socket = socket;
    this.expectsFullView = true;
    socket.addEventListener("open", () => {
      const { key, as, campaign } = this.options;
      socket.send(JSON.stringify({ type: "hello", key, as, campaign }));
    });
    socket.addEventListener("message", ({ data }) => {
      if (!this.closed) this.receive(JSON.parse(String(data)) as ServerMessage);
    });
    // A failed attempt also ends in "close", which is where retries are decided.
    socket.addEventListener("close", ({ code }) => this.lost(code));
  }

  private receive(message: ServerMessage): void {
    switch (message.type) {
      case "welcome":
        this.ahead = message.now - Date.now();
        this.stun = message.stun ?? [];
        this.publish({
          role: message.role,
          isWatching: message.isWatching ?? false,
          isAssistant: message.isAssistant ?? false,
          campaign: message.campaign,
        });
        return;
      case "patch": {
        const entries = new Map(this.expectsFullView ? [] : this.snapshot.entries);
        for (const [key, value] of Object.entries(message.set)) entries.set(key, value);
        for (const key of message.remove) entries.delete(key);
        this.expectsFullView = false;
        this.attempts = 0;
        this.publish({ status: "online", entries });
        return;
      }
      case "cue":
        for (const watcher of this.watchers) watcher(message.cue);
        return;
      case "signal":
        for (const watcher of this.pointers) watcher(message.signal);
        return;
      case "people":
        this.publish({ people: message.people });
        return;
      case "hosting":
        this.publish({ isHosted: message.isHosted });
        return;
      case "voice":
      case "voice.signal":
        for (const hearer of this.hearers) hearer(message);
        return;
      case "result": {
        const pending = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.ok) pending?.resolve(message.result);
        else pending?.reject(new CommandFailure(message.error.code, message.error.message));
      }
    }
  }

  private lost(code: number): void {
    if (this.closed) return;
    this.interruptPending();
    if (code === CLOSE_UNAUTHORIZED) {
      this.publish({ status: "unauthorized", role: undefined, entries: new Map() });
      return;
    }
    if (code === CLOSE_OFFLINE) this.publish({ status: "offline", role: undefined, entries: new Map() });
    else if (this.snapshot.status === "online") this.publish({ status: "reconnecting" });
    const delays = this.options.retryDelays ?? RETRY_DELAYS;
    const delay = delays[Math.min(this.attempts, delays.length - 1)] ?? 1000;
    this.attempts += 1;
    this.retryTimer = setTimeout(() => this.open(), delay);
  }

  private interruptPending(): void {
    const failure = new CommandFailure("interrupted", "The connection was lost");
    for (const { reject } of this.pending.values()) reject(failure);
    this.pending.clear();
  }

  private publish(change: Partial<Snapshot>): void {
    this.snapshot = { ...this.snapshot, ...change };
    for (const listener of this.listeners) listener();
  }
}
