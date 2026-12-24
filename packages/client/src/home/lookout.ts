import type { Door, ServerMessage } from "@gvvtt/server";

/** What is known of the campaigns that a key opens. */
export type Sight =
  /** Nobody has answered yet. */
  | { state: "looking" }
  | { state: "seen"; doors: readonly Door[] }
  /** The key is of nobody any more. */
  | { state: "refused" }
  /** There is no server where it was. Its campaigns are those of the last time that it answered. */
  | { state: "away"; doors?: readonly Door[] }
  /** A safe page cannot ask a server without a certificate. */
  | { state: "unknown" };

/** What is known after something new: a server that goes away still had its campaigns. */
export function followed(known: Sight | undefined, sight: Sight): Sight {
  if (sight.state !== "away" || !known || !("doors" in known) || !known.doors) return sight;
  return { state: "away", doors: known.doors };
}

/** Same value as CLOSE_UNAUTHORIZED in the server, which cannot be loaded in a browser. */
const CLOSE_UNAUTHORIZED = 4001;

export interface LookoutOptions {
  /** Milliseconds between two questions. */
  every?: number;
}

/** Looks at the campaigns of a key from outside, without coming in, until it is stopped. */
export class Lookout {
  private socket: WebSocket | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private isStopped = false;
  private readonly every: number;

  constructor(
    private readonly origin: string,
    private readonly key: string,
    private readonly tell: (sight: Sight) => void,
    { every = 4000 }: LookoutOptions = {},
  ) {
    this.every = every;
    this.open();
  }

  /** Without waiting for the next time, after something changed. */
  ask = (): void => {
    if (this.isStopped) return;
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({ type: "look", key: this.key }));
      this.wait(this.ask);
    }
  };

  stop(): void {
    this.isStopped = true;
    clearTimeout(this.timer);
    this.socket?.close();
  }

  private open = (): void => {
    let socket: WebSocket;
    try {
      socket = new WebSocket(`${this.origin.replace(/^http/, "ws")}/live`);
    } catch {
      this.say({ state: "unknown" });
      return;
    }
    this.socket = socket;
    socket.addEventListener("open", this.ask);
    socket.addEventListener("message", ({ data }) => {
      const message = JSON.parse(String(data)) as ServerMessage;
      if (message.type === "doors") this.say({ state: "seen", doors: message.doors });
    });
    // A failed attempt also ends in "close".
    socket.addEventListener("close", ({ code }) => {
      if (this.isStopped) return;
      this.say({ state: code === CLOSE_UNAUTHORIZED ? "refused" : "away" });
      if (code !== CLOSE_UNAUTHORIZED) this.wait(this.open);
    });
  };

  private wait(act: () => void): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(act, this.every);
  }

  private say(sight: Sight): void {
    if (!this.isStopped) this.tell(sight);
  }
}
