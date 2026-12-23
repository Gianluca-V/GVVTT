import { useEffect, useReducer, useState } from "react";
import { type Position, type SeenToken, walks } from "../table/model";

/**
 * Milliseconds to reach the next square of a walk. A little more than what the server takes to
 * send the one after it, so that nobody stops at every square.
 */
export const STRIDE = 150;
/** The longest that somebody takes to arrive when the server does not tell the way. */
const LONGEST = 1200;
const FEET_PER_SQUARE = 5;

interface Trip {
  from: Position;
  to: Position;
  start: number;
  lasts: number;
}

const mix = (from: number, to: number, part: number) => from + (to - from) * part;
const isSame = (a: Position, b: Position) =>
  a.x === b.x && a.y === b.y && a.elevation === b.elevation;
const farBetween = (a: Position, b: Position) =>
  Math.hypot(b.x - a.x, b.y - a.y, (b.elevation - a.elevation) / FEET_PER_SQUARE);

/** Takes creatures from where they were to where the table says that they are. */
export class Motion {
  private readonly trips = new Map<string, Trip>();
  private tokens: readonly SeenToken[] = [];
  private started = { at: Number.NEGATIVE_INFINITY, lasts: 0 };

  constructor(private readonly isStill = false) {}

  /** The tokens where they are drawn at that moment. The same list when nobody is moving. */
  follow(tokens: readonly SeenToken[], now: number): readonly SeenToken[] {
    if (tokens !== this.tokens) this.aim(tokens, now);
    if (!this.isMoving(now)) return tokens;
    return tokens.map((token) => {
      const trip = this.trips.get(token.id);
      return trip ? { ...token, position: placeIn(trip, now) } : token;
    });
  }

  /** Forgets the trips that are over. */
  isMoving(now: number): boolean {
    for (const [id, { start, lasts }] of this.trips) {
      if (now >= start + lasts) this.trips.delete(id);
    }
    return this.trips.size > 0;
  }

  /** How long the light takes to follow whoever started to move at that moment. */
  paceAt(now: number): number {
    if (this.isStill) return 0;
    return this.started.at === now ? Math.max(STRIDE, this.started.lasts) : STRIDE;
  }

  private aim(tokens: readonly SeenToken[], now: number): void {
    const before = new Map(this.tokens.map((token) => [token.id, token]));
    this.tokens = tokens;
    const there = new Set(tokens.map(({ id }) => id));
    for (const id of this.trips.keys()) if (!there.has(id)) this.trips.delete(id);
    if (this.isStill) return;
    for (const token of tokens) {
      const last = before.get(token.id);
      const to = token.position;
      // Somebody who was out of sight, or on another map, appears where they are.
      if (!last || last.sceneId !== token.sceneId || !walks(token)) {
        this.trips.delete(token.id);
        continue;
      }
      if (isSame(last.position, to)) continue;
      const trip = this.trips.get(token.id);
      const isGoing = trip !== undefined && now < trip.start + trip.lasts;
      const from = isGoing ? placeIn(trip, now) : last.position;
      const far = farBetween(from, to);
      // On the way, being late never adds up: whatever is left has to fit in one stride.
      const lasts = isGoing || far < 1.5 ? STRIDE : Math.min(LONGEST, far * STRIDE);
      this.trips.set(token.id, { from, to, start: now, lasts });
      if (this.started.at !== now) this.started = { at: now, lasts: 0 };
      this.started.lasts = Math.max(this.started.lasts, lasts);
    }
  }
}

function placeIn({ from, to, start, lasts }: Trip, now: number): Position {
  const part = Math.min(1, Math.max(0, (now - start) / lasts));
  return {
    x: mix(from.x, to.x, part),
    y: mix(from.y, to.y, part),
    elevation: mix(from.elevation, to.elevation, part),
  };
}

type Mix<T> = (from: T, to: T, part: number) => T;

/** Goes from one picture to the next one little by little. */
export class Fade<T extends { length: number }> {
  private from: T | undefined;
  private to: T | undefined;
  private shown: T | undefined;
  private start = 0;
  private lasts = 0;

  constructor(private readonly mix: Mix<T>) {}

  /** What is seen at that moment. A picture of another size, or the first one, shows at once. */
  follow(picture: T | undefined, now: number, lasts: number): T | undefined {
    if (picture !== this.to) {
      this.from = this.shown?.length === picture?.length ? this.shown : undefined;
      this.to = picture;
      this.start = now;
      this.lasts = lasts;
    }
    if (!this.from || !this.to || now >= this.start + this.lasts) {
      this.from = undefined;
      this.shown = this.to;
    } else {
      this.shown = this.mix(this.from, this.to, (now - this.start) / this.lasts);
    }
    return this.shown;
  }

  get isFading(): boolean {
    return this.from !== undefined;
  }
}

export const mixCovers: Mix<Uint8Array> = (from, to, part) => {
  const mixed = new Uint8Array(to.length);
  for (let at = 0; at < to.length; at++) {
    mixed[at] = mix(from[at] as number, to[at] as number, part);
  }
  return mixed;
};

/** Each point weighs what its opacity does, so that what is not lit has no color to give. */
export const mixLights: Mix<Uint8ClampedArray<ArrayBuffer>> = (from, to, part) => {
  const mixed = new Uint8ClampedArray(to.length);
  for (let at = 0; at < to.length; at += 4) {
    const before = (from[at + 3] as number) * (1 - part);
    const after = (to[at + 3] as number) * part;
    const opacity = before + after;
    if (opacity === 0) continue;
    for (let color = at; color < at + 3; color++) {
      mixed[color] =
        ((from[color] as number) * before + (to[color] as number) * after) / opacity;
    }
    mixed[at + 3] = opacity;
  }
  return mixed;
};

/** What moves on a map, with its fog and its light, drawn again on every frame until it arrives. */
export function useMotion(
  tokens: readonly SeenToken[],
  cover: Uint8Array | undefined,
  lighting: Uint8ClampedArray<ArrayBuffer> | undefined,
) {
  const [{ motion, covers, lights }] = useState(() => ({
    motion: new Motion(matchMedia("(prefers-reduced-motion: reduce)").matches),
    covers: new Fade(mixCovers),
    lights: new Fade(mixLights),
  }));
  const [, draw] = useReducer((count: number) => count + 1, 0);
  const now = performance.now();
  // While it renders, so that nobody is seen where they are going before they leave.
  const placed = motion.follow(tokens, now);
  const pace = motion.paceAt(now);
  const seen = {
    tokens: placed,
    cover: covers.follow(cover, now, pace),
    lighting: lights.follow(lighting, now, pace),
  };
  const isMoving = placed !== tokens || covers.isFading || lights.isFading;
  useEffect(() => {
    if (!isMoving) return;
    const frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  });
  return seen;
}
