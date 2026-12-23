import type { FogStyle, LightLevel } from "@gvvtt/rules";
import { useEffect, useRef, useState } from "react";
import { t } from "../i18n";
import type { SeenScene, SeenToken } from "../table/model";
import { assetUrl } from "../ui/controls";
import { drift } from "./clouds";
import type { Standing } from "./furnish";
import type { Orbit } from "./orbit";
import { playedOf } from "../effects/magic";
import { useTable } from "../table/session";
import { disposeOf, loadModel, Stage } from "./Stage";

/** Draws the scene in three dimensions. It loads apart, so the 2D map does not wait for it. */
export default function Stage3D({
  scene,
  cover,
  lighting,
  fogStyle,
  sky,
  tokens,
  standings,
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
  orbit: Orbit;
  box: { width: number; height: number };
  seeThrough: boolean;
  onFail(reason: "stage" | "model"): void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<Stage>();
  const [loading, setLoading] = useState(false);
  // Counts what finished loading, to draw again.
  const [loaded, setLoaded] = useState(0);
  const fail = useRef(onFail);
  useEffect(() => {
    fail.current = onFail;
  });

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let created: Stage | undefined;
    try {
      created = new Stage(element);
    } catch {
      fail.current("stage");
      return;
    }
    setStage(created);
    const lost = () => fail.current("stage");
    element.addEventListener("webglcontextlost", lost);
    return () => {
      element.removeEventListener("webglcontextlost", lost);
      setStage(undefined);
      created.dispose();
    };
  }, []);

  const { columns, rows, map2d, map3d } = scene;
  const image = map2d?.assetId;
  const model = map3d?.assetId;

  useEffect(() => {
    if (!stage) return;
    const drawn = () => setLoaded((count) => count + 1);
    // Without its image, the floor is still a grid to play on.
    stage
      .setFloor(scene, image && assetUrl(image))
      .catch(() => stage.setFloor(scene, undefined))
      .then(drawn, drawn);
  }, [stage, columns, rows, image]);

  useEffect(() => {
    if (!stage) return;
    if (!model) {
      stage.setModel(undefined);
      setLoaded((count) => count + 1);
      return;
    }
    let current = true;
    setLoading(true);
    loadModel(assetUrl(model))
      .then((object) => {
        if (!current) return disposeOf(object);
        stage.setModel(object);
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

  useEffect(
    () => stage?.setFog(scene, cover, fogStyle, seeThrough),
    [stage, columns, rows, cover, fogStyle, seeThrough],
  );
  useEffect(
    () => stage?.setLighting(scene, lighting, model ? "bright" : sky),
    [stage, columns, rows, lighting, model, sky],
  );
  useEffect(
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
  useEffect(() => stage?.placeModel(scene), [stage, map3d, loaded]);
  useEffect(() => stage?.render(orbit, box));
  const isCovered = cover !== undefined;
  useEffect(() => {
    if (stage && isCovered) return drift(fogStyle, (time) => stage.moveClouds(time));
  }, [stage, isCovered, fogStyle]);

  return (
    <>
      <canvas ref={canvas} className="stage-3d" aria-hidden />
      {loading ? (
        <p className="stage-wait" role="status">
          {t.map.loadingModel}
        </p>
      ) : null}
    </>
  );
}
