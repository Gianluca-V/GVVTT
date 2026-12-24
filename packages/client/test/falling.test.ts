import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FALL, throwDice, whenDiceLand } from "../src/rolls/falling";

describe("what the dice decide", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.advanceTimersByTime(10_000);
    vi.useRealTimers();
  });

  it("happens at once when nothing was rolled", () => {
    const act = vi.fn();
    whenDiceLand(act);
    vi.advanceTimersByTime(100);
    expect(act).toHaveBeenCalledOnce();
  });

  it("waits for the dice, even if they are thrown a moment later", () => {
    const act = vi.fn();
    whenDiceLand(act);
    vi.advanceTimersByTime(20);
    throwDice();
    vi.advanceTimersByTime(FALL);
    expect(act).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(act).toHaveBeenCalledOnce();
  });

  it("can be forgotten at any moment", () => {
    const act = vi.fn();
    whenDiceLand(act)();
    throwDice();
    const cancel = whenDiceLand(act);
    vi.advanceTimersByTime(200);
    cancel();
    vi.advanceTimersByTime(5000);
    expect(act).not.toHaveBeenCalled();
  });
});
