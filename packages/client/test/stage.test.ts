import { describe, expect, it, vi } from "vitest";
import { DETAIL } from "../src/map/fog";
import { Keeper } from "../src/map/keep";
import { changeOf } from "../src/map/Stage";
import { blank, paintFog } from "../src/map/textures";

describe("a drawing that outlives its view", () => {
  const drawing = () => ({
    canvas: new EventTarget() as HTMLCanvasElement,
    dispose: vi.fn(),
  });

  it("is made once, however many views show it", () => {
    const make = vi.fn(drawing);
    const keeper = new Keeper(make, true);
    expect(keeper.hasToWait).toBe(true);
    expect(keeper.take()).toBe(keeper.take());
    expect(make).toHaveBeenCalledTimes(1);
    expect(keeper.hasToWait).toBe(false);
  });

  it("is made again after the graphics card loses it, and tells whoever shows it", () => {
    const keeper = new Keeper(drawing);
    const first = keeper.take();
    keeper.onLost = vi.fn();
    first.canvas.dispatchEvent(new Event("webglcontextlost"));
    expect(first.dispose).toHaveBeenCalledTimes(1);
    expect(keeper.onLost).toHaveBeenCalledTimes(1);
    expect(keeper.take()).not.toBe(first);
  });
});

describe("the shadows under the fog", () => {
  const [columns, rows] = [6, 4];
  const width = columns * DETAIL;
  const covered = () => new Uint8Array(width * rows * DETAIL).fill(255);

  it("do not change when the fog only fades where nothing is cut away", () => {
    const [before, now] = [covered(), covered()];
    [before[0], now[0]] = [200, 100];
    expect(changeOf(before, now, width)).toBeUndefined();
  });

  it("change around what the fog uncovers", () => {
    const now = covered();
    // The square of the third column and the second row.
    for (let y = 0; y < DETAIL; y++) {
      for (let x = 0; x < DETAIL; x++) now[(DETAIL + y) * width + 2 * DETAIL + x] = 0;
    }
    const change = changeOf(covered(), now, width);
    expect([change?.x, change?.y]).toEqual([2.5, 1.5]);
    expect(change?.reach).toBeGreaterThanOrEqual(Math.SQRT1_2);
  });
});

describe("the picture of the fog", () => {
  it("keeps its place in the graphics card while it has the same size", () => {
    const target = { value: blank() };
    paintFog(target, new Uint8Array(4 * DETAIL * DETAIL), 2, 2);
    const first = target.value;
    const next = new Uint8Array(4 * DETAIL * DETAIL).fill(9);
    paintFog(target, next, 2, 2);
    expect(target.value).toBe(first);
    expect(first.image.data).toBe(next);
    paintFog(target, new Uint8Array(6 * DETAIL * DETAIL), 3, 2);
    expect(target.value).not.toBe(first);
  });
});
