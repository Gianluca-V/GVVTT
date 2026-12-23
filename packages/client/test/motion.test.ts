import { describe, expect, it } from "vitest";
import { Fade, mixCovers, mixLights, Motion, STRIDE } from "../src/map/motion";
import type { SeenToken } from "../src/table/model";

const token = (id: string, x: number, more: Partial<SeenToken> = {}): SeenToken => ({
  id,
  sceneId: "cave",
  name: id,
  size: "medium",
  position: { x, y: 0, elevation: 0 },
  color: "#ffffff",
  hidden: false,
  conditions: [],
  ...more,
});
const xOf = (tokens: readonly SeenToken[]) => tokens.map(({ position }) => position.x);

describe("motion", () => {
  it("takes a token to its new place without ever jumping", () => {
    const motion = new Motion();
    const [before, after] = [[token("aria", 0)], [token("aria", 1)]];
    expect(motion.follow(before, 0)).toBe(before);
    expect(xOf(motion.follow(after, 1000))).toEqual([0]);
    expect(xOf(motion.follow(after, 1000 + STRIDE / 2))).toEqual([0.5]);
    // The very list of the table, so that nothing is drawn again.
    expect(motion.follow(after, 1000 + STRIDE)).toBe(after);
  });

  it("goes on from where it is seen when the next square comes before it arrives", () => {
    const motion = new Motion();
    motion.follow([token("aria", 0)], 0);
    motion.follow([token("aria", 1)], 0);
    const second = [token("aria", 2)];
    const [turning] = xOf(motion.follow(second, 110));
    expect(turning).toBeCloseTo(110 / STRIDE);
    expect(motion.follow(second, 110 + STRIDE)).toBe(second);
  });

  it("takes longer to go farther, up to a limit, and the light with it", () => {
    const motion = new Motion();
    motion.follow([token("aria", 0)], 0);
    motion.follow([token("aria", 4)], 10);
    expect(motion.paceAt(10)).toBe(4 * STRIDE);
    expect(motion.paceAt(20)).toBe(STRIDE);
    motion.follow([token("aria", 4)], 5000);
    motion.follow([token("aria", 100)], 5000);
    expect(motion.paceAt(5000)).toBe(1200);
  });

  it("puts at once what appears, what changes of map and what does not walk", () => {
    const motion = new Motion();
    motion.follow([token("elsewhere", 0), token("chest", 0, { model: "chest" }), token("gone", 0)], 0);
    motion.follow([token("elsewhere", 0), token("chest", 0, { model: "chest" })], 1);
    const after = [
      token("elsewhere", 5, { sceneId: "tower" }),
      token("chest", 5, { model: "chest" }),
      token("gone", 5),
    ];
    expect(motion.follow(after, 2)).toBe(after);
  });

  it("stays still for whoever asks for no motion", () => {
    const motion = new Motion(true);
    motion.follow([token("aria", 0)], 0);
    const after = [token("aria", 5)];
    expect(motion.follow(after, 1)).toBe(after);
    expect(motion.paceAt(1)).toBe(0);
  });
});

describe("the fog and the light that follow", () => {
  it("clears little by little, and starts again from what is seen", () => {
    const fade = new Fade(mixCovers);
    const [dark, clear] = [Uint8Array.of(200, 0), Uint8Array.of(0, 0)];
    expect(fade.follow(dark, 0, 100)).toBe(dark);
    expect(fade.isFading).toBe(false);
    expect([...(fade.follow(clear, 1000, 100) ?? [])]).toEqual([200, 0]);
    expect([...(fade.follow(clear, 1050, 100) ?? [])]).toEqual([100, 0]);
    expect([...(fade.follow(dark, 1050, 100) ?? [])]).toEqual([100, 0]);
    expect([...(fade.follow(dark, 1100, 100) ?? [])]).toEqual([150, 0]);
    expect(fade.follow(dark, 1150, 100)).toBe(dark);
    expect(fade.isFading).toBe(false);
  });

  it("shows at once a fog that was not there or has another size", () => {
    const fade = new Fade(mixCovers);
    fade.follow(undefined, 0, 100);
    const [small, big] = [Uint8Array.of(9), Uint8Array.of(9, 9)];
    expect(fade.follow(small, 1, 100)).toBe(small);
    expect(fade.follow(big, 2, 100)).toBe(big);
    expect(fade.follow(undefined, 3, 100)).toBeUndefined();
  });

  it("does not darken a lamp with the color of a point without light", () => {
    const [none, lamp] = [Uint8ClampedArray.of(0, 0, 0, 0), Uint8ClampedArray.of(250, 160, 70, 200)];
    expect([...mixLights(none, lamp, 0.5)]).toEqual([250, 160, 70, 100]);
  });
});
