import { distanceBetween, middleOf, muffled } from "@gvvtt/rules";
import type { SeenNoise } from "@gvvtt/server";
import type { SeenScene, SeenToken } from "../table/model";

interface Going {
  startedAt: number;
  loop: boolean;
  tracks: readonly { assetId: string; seconds: number }[];
}

/** What sounds of a list at a moment, and from which second. Every page gets the same answer. */
export function trackAt(
  { startedAt, loop, tracks }: Going,
  now: number,
): { index: number; offset: number } | undefined {
  const total = tracks.reduce((sum, { seconds }) => sum + seconds, 0);
  if (total <= 0) return undefined;
  let left = Math.max(0, now - startedAt) / 1000;
  if (left >= total) {
    if (!loop) return undefined;
    left %= total;
  }
  for (const [index, { seconds }] of tracks.entries()) {
    if (left < seconds) return { index, offset: left };
    left -= seconds;
  }
  return undefined;
}

/** Without a token to hear from, the GM hears everything in the scene at half its volume. */
const FROM_NOWHERE = 0.5;

/** What the GM hears in a scene. Players get it worked out, since they do not know from where. */
export function noisesAround(
  tokens: readonly SeenToken[],
  ear: SeenToken | undefined,
  { grid, walls = [], fog, autoVision }: Partial<SeenScene> = {},
): SeenNoise[] {
  return tokens.flatMap((token) => {
    const { id, sceneId, sound } = token;
    if (!sound) return [];
    const inTheWay = fog && autoVision ? walls : [];
    const near = ear
      ? (1 - distanceBetween(ear, token, grid) / sound.radius) *
        muffled(inTheWay, middleOf(ear, grid), middleOf(token, grid))
      : FROM_NOWHERE;
    const volume = Math.round(sound.volume * near * 100) / 100;
    return volume > 0 ? [{ id, sceneId, assetId: sound.assetId, volume }] : [];
  });
}
