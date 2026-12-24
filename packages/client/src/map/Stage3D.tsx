import type { FogStyle, LightLevel } from "@gvvtt/rules";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { t } from "../i18n";
import type { SeenScene, SeenToken } from "../table/model";
import { assetUrl } from "../ui/controls";
import { drift } from "./clouds";
import type { Standing } from "./furnish";
import type { Orbit } from "./orbit";
import { isVideo } from "./places";
import { playedOf } from "../effects/magic";
import { useTable } from "../table/session";
import { disposeOf, type LaidLayer, loadModel } from "./Stage";
import { useReady } from "./keep";
import { useStage } from "./useStage";

/** Draws the scene in three dimensions. It loads apart, so the 2D map does not wait for it. */
export default function Stage3D({
  scene,
  cover,
  lighting,
  fogStyle,
  sky,
  tokens,
  standings,
  layers,
  orbit,
  box,
  seeThrough,
  onFail,
}: {
  scene: SeenScene;
  /** How much of each point is hidden, or nothing in a scene without fog. */
  cover: Uint8Array | undefined;
  /** The night and the lamps, as a picture over the scene. */
  lighting: Uint8ClampedArray<ArrayBuffer> | undefined;
  fogStyle: FogStyle;
  /** The light of the scene, for the models of the tokens. */
  sky: LightLevel;
  tokens: readonly SeenToken[];
  standings: readonly Standing[];
  layers: readonly LaidLayer[];
  orbit: Orbit;
  box: { width: number; height: number };
  seeThrough: boolean;
  onFail(reason: "stage" | "model"): void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useStage(host, { sceneId: scene.id, isSolid: true, onFail: () => onFail("stage") });
  const [loading, setLoading] = useState(false);
  // Counts what finished loading, to draw again.
  const [loaded, setLoaded] = useState(0);
  const fail = useRef(onFail);
  useEffect(() => {
    fail.current = onFail;
  });

  const { columns, rows, map2d, map3d, grid } = scene;
  const image = map2d?.assetId;
  const model = map3d?.assetId;

  // All of it before the browser paints: until then, the drawing shows how the last view left it.
  useLayoutEffect(() => {
    if (!stage) return;
    const drawn = () => setLoaded((count) => count + 1);
    // Without its image, the floor is still a grid to play on.
    stage
      .setFloor(scene, image && assetUrl(image))
      .catch(() => stage.setFloor(scene, undefined))
      .then(drawn, drawn);
  }, [stage, columns, rows, image]);

  useLayoutEffect(() => stage?.setGrid(grid), [stage, grid]);
  useLayoutEffect(() => stage?.setLayers(layers), [stage, layers]);
  const hasVideo = [image, ...layers.map(({ assetId }) => assetId)].some(isVideo);
  useEffect(() => {
    if (!stage || !hasVideo) return;
    let frame = requestAnimationFrame(function play() {
      if (stage.isPlaying) stage.redraw();
      frame = requestAnimationFrame(play);
    });
    return () => cancelAnimationFrame(frame);
  }, [stage, hasVideo]);

  useLayoutEffect(() => {
    if (!stage) return;
    const isMissing = model !== undefined && !stage.hasModel(model);
    setLoading(isMissing);
    if (!model) stage.setModel(undefined, undefined);
    if (!isMissing) return;
    let current = true;
    loadModel(assetUrl(model))
      .then(async (object) => {
        await stage.dress(object);
        if (!current) return disposeOf(object);
        stage.setModel(model, object);
        setLoaded((count) => count + 1);
      })
      .catch(() => {
        if (current) fail.current("model");
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [stage, model]);

  useLayoutEffect(
    () => stage?.setFog(scene, cover, fogStyle, seeThrough),
    [stage, columns, rows, cover, fogStyle, seeThrough],
  );
  useLayoutEffect(
    () => stage?.setLighting(scene, lighting, model ? "bright" : sky),
    [stage, columns, rows, lighting, model, sky],
  );
  useLayoutEffect(
    () => stage?.setTokens(tokens, standings),
    [stage, tokens, standings, columns, rows],
  );
  const { onCue } = useTable();
  const latest = useRef(tokens);
  latest.current = tokens;
  useEffect(() => {
    if (!stage) return;
    return onCue((cue) => {
      for (const played of playedOf(cue, latest.current, (token) => stage.spotOf(token))) {
        stage.effects.play(played, performance.now());
      }
      stage.reel.start();
    });
  }, [stage, onCue]);
  useLayoutEffect(() => stage?.placeModel(scene), [stage, map3d, loaded]);
  const isReady = useReady(stage);
  useLayoutEffect(() => stage?.render({ orbit }, box));
  const isCovered = cover !== undefined;
  useEffect(() => {
    if (stage && isCovered) return drift(fogStyle, (time) => stage.moveClouds(time));
  }, [stage, isCovered, fogStyle]);

  return (
    <>
      <div
        ref={host}
        className="stage-3d"
        style={{ visibility: isReady ? undefined : "hidden" }}
        aria-hidden
      />
      {loading || !isReady ? (
        <p className="stage-wait" role="status">
          {isReady ? t.map.loadingModel : t.map.loadingStage}
        </p>
      ) : null}
    </>
  );
}
