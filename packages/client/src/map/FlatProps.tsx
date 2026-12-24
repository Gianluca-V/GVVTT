import type { Grid, LightLevel } from "@gvvtt/rules";
import { useLayoutEffect, useRef } from "react";
import type { SeenToken } from "../table/model";
import type { Camera } from "./camera";
import type { Standing } from "./furnish";
import { useReady } from "./keep";
import { useStage } from "./useStage";

/** Draws the models over the image of the 2D map. It covers the window, whatever the zoom. */
export default function FlatProps({
  scene,
  sky,
  tokens,
  standings,
  camera,
  box,
  onFail,
}: {
  scene: { id: string; columns: number; rows: number; grid?: Grid | undefined };
  sky: LightLevel;
  tokens: readonly SeenToken[];
  standings: readonly Standing[];
  camera: Camera;
  box: { width: number; height: number };
  onFail(): void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useStage(host, { sceneId: scene.id, isSolid: false, onFail });
  const { columns, rows, grid } = scene;

  useLayoutEffect(() => {
    if (!stage) return;
    stage.measure(columns, rows);
    // The fog and the night are other layers of the page.
    stage.setFog({ columns, rows }, undefined);
    stage.setLighting({ columns, rows }, undefined, sky);
  }, [stage, columns, rows, sky]);
  useLayoutEffect(() => stage?.setGrid(grid), [stage, grid]);
  useLayoutEffect(() => stage?.setTokens(tokens, standings), [stage, tokens, standings]);
  const isReady = useReady(stage);
  // Before the browser paints, so that the models move together with the rest of the map.
  useLayoutEffect(() => stage?.render({ camera }, box));

  return (
    <div
      ref={host}
      className="flat-props"
      style={{
        width: box.width,
        height: box.height,
        visibility: isReady ? undefined : "hidden",
        // It lives inside the map, which is moved and scaled: this undoes both.
        transform: `scale(${1 / camera.zoom}) translate(${-camera.x}px, ${-camera.y}px)`,
      }}
      aria-hidden
    />
  );
}
