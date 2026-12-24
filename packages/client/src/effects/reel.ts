import type { Effects } from "./Effects";

/** Milliseconds between two drawings of what is part of the place. An action gets every frame. */
const EASY = 33;

/** Draws a map again and again, only while something on it moves. */
export class Reel {
  private frame = 0;
  private last = 0;
  private readonly isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(
    private readonly effects: Effects,
    private readonly draw: () => void,
  ) {
    effects.isCalm = this.isCalm;
  }

  /** To be called when something new may move. */
  start(): void {
    if (this.frame || !this.effects.isBusy) return;
    this.frame = requestAnimationFrame(this.next);
  }

  private readonly next = (now: number) => {
    this.frame = 0;
    const { isAction } = this.effects;
    if (isAction || now - this.last >= EASY) {
      this.last = now;
      this.effects.tick(now);
      this.draw();
    }
    // Without movement, what is part of the place needs one drawing.
    if (this.effects.isAction || (!this.isCalm && this.effects.isBusy)) {
      this.frame = requestAnimationFrame(this.next);
    }
  };

  stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }
}
