import type { Position } from "@gvvtt/rules";
import type { Token } from "./entities";

/** Milliseconds that a walk stays on each square, for a table that people look at. */
export const PACE = 100;
/** A longer walk takes several squares at a time, so that nobody waits for it. */
const MOST_STEPS = 24;

interface Walk {
  /** Where the token is already saved. If it is saved anywhere else, the walk is over. */
  sceneId: string;
  goal: Position;
  at: Position;
  ahead: Position[];
  timer: NodeJS.Timeout;
}

const isSame = (a: Position, b: Position) =>
  a.x === b.x && a.y === b.y && a.elevation === b.elevation;

/**
 * The tokens that are on their way. A move is saved at once where it ends; this only knows where
 * everybody sees it meanwhile, and nothing of it outlives the server.
 */
export class Walks {
  private readonly walks = new Map<string, Walk>();
  /** Changes with every step. */
  revision = 0;

  /** Without a pace, everybody arrives at once. */
  constructor(
    private readonly pace: number,
    private readonly find: (tokenId: string) => Token | undefined,
    private readonly onStep: () => void,
  ) {}

  /** The token where it is seen right now. */
  placed(token: Token): Token {
    const walk = this.walks.get(token.id);
    return walk && isGoing(walk, token) ? { ...token, position: walk.at } : token;
  }

  /** What a token takes along, where it is seen right now. */
  carried<T extends object>(carrier: Token | undefined, thing: T): T {
    const at = carrier && this.placed(carrier).position;
    if (!at || at === carrier.position) return thing;
    const by = { x: at.x - carrier.position.x, y: at.y - carrier.position.y };
    const moved = (point: { x: number; y: number }) => ({ ...point, x: point.x + by.x, y: point.y + by.y });
    if ("points" in thing) return { ...thing, points: (thing.points as Position[]).map(moved) };
    return "x" in thing && "y" in thing ? { ...thing, ...moved(thing as unknown as Position) } : thing;
  }

  /** Takes the first step at once and the others with time. The path ends where the token is saved. */
  begin({ id, sceneId, position: goal }: Token, path: readonly Position[]): void {
    this.stop(id);
    const stride = Math.ceil(path.length / MOST_STEPS);
    const [at, ...ahead] = path.filter((_, index) => (path.length - 1 - index) % stride === 0);
    if (this.pace <= 0 || !at || ahead.length === 0) return;
    const timer = setInterval(() => this.step(id), this.pace);
    this.walks.set(id, { sceneId, goal, at, ahead, timer });
    this.revision++;
  }

  /** Everybody arrives at once. */
  finish(): void {
    for (const id of [...this.walks.keys()]) this.stop(id);
  }

  private step(id: string): void {
    const walk = this.walks.get(id);
    if (!walk) return;
    const token = this.find(id);
    const next = walk.ahead.shift();
    if (next) walk.at = next;
    if (!token || !isGoing(walk, token) || walk.ahead.length === 0) this.stop(id);
    this.revision++;
    this.onStep();
  }

  private stop(id: string): void {
    const walk = this.walks.get(id);
    if (!walk) return;
    clearInterval(walk.timer);
    this.walks.delete(id);
    this.revision++;
  }
}

const isGoing = ({ sceneId, goal }: Walk, token: Token) =>
  token.sceneId === sceneId && isSame(token.position, goal);
