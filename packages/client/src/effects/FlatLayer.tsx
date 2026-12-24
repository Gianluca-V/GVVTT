import type { FogStyle } from "@gvvtt/rules";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Camera } from "../map/camera";
import { useKept, useReady } from "../map/keep";
import { isParticles, type SeenToken } from "../table/model";
import { useTable } from "../table/session";
import { type FlatEffects, flatEffects, prepareAhead } from "./FlatEffects";
import { playedOf } from "./magic";
import { keptOf } from "./places";

/** Fire, rain and magic over the 2D map. It covers the window, whatever the zoom. */
export default function FlatLayer({
  scene,
  cover,
  lighting,
  fogStyle,
  tokens,
  camera,
  box,
  seeThrough,
}: {
  scene: { columns: number; rows: number };
  cover: Uint8Array | undefined;
  lighting: Uint8ClampedArray<ArrayBuffer> | undefined;
  fogStyle: FogStyle;
  tokens: readonly SeenToken[];
  camera: Camera;
  box: { width: number; height: number };
  seeThrough: boolean;
}) {
  const { onCue } = useTable();
  const host = useRef<HTMLDivElement>(null);
  /** Nothing is put on the page until there is something to see. */
  const [isNeeded, setNeeded] = useState(false);
  const isThere = tokens.some(({ model }) => isParticles(model));
  const latest = useRef(tokens);
  latest.current = tokens;
  const opened = useRef<FlatEffects>(undefined);
  const missed = useRef<Parameters<Parameters<typeof onCue>[0]>[0][]>([]);

  useEffect(
    () =>
      onCue((cue) => {
        const sheet = opened.current;
        if (!sheet) {
          missed.current.push(cue);
          setNeeded(true);
          return;
        }
        for (const played of playedOf(cue, latest.current)) {
          sheet.effects.play(played, performance.now());
        }
        sheet.reel.start();
      }),
    [onCue],
  );

  useEffect(prepareAhead, []);

  // The table is still a table without fireworks.
  const made = useKept(flatEffects, host, { isNeeded: isNeeded || isThere, onFail: () => undefined });
  // What happens meanwhile waits, and is seen from its beginning.
  const sheet = useReady(made) ? made : undefined;
  useLayoutEffect(() => {
    opened.current = sheet;
    return () => {
      opened.current = undefined;
      sheet?.close();
    };
  }, [sheet]);

  const { columns, rows } = scene;
  const strength = seeThrough ? fogStyle.gmOpacity / 100 : 1;
  useLayoutEffect(
    () => sheet?.setTable({ columns, rows }, cover, strength, lighting),
    [sheet, columns, rows, cover, strength, lighting],
  );
  useLayoutEffect(() => {
    if (!sheet) return;
    sheet.effects.keep(keptOf(tokens));
    for (const cue of missed.current.splice(0)) {
      for (const played of playedOf(cue, tokens)) sheet.effects.play(played, performance.now());
    }
    sheet.effects.tick(performance.now());
    sheet.reel.start();
  }, [sheet, tokens, columns, rows]);
  // Before the browser paints, so that the effects move together with the rest of the map.
  useLayoutEffect(() => sheet?.look(camera, box));

  return (
    <div
      ref={host}
      className="flat-props flat-effects"
      style={{
        width: box.width,
        height: box.height,
        // It lives inside the map, which is moved and scaled: this undoes both.
        transform: `scale(${1 / camera.zoom}) translate(${-camera.x}px, ${-camera.y}px)`,
      }}
      aria-hidden
    />
  );
}
