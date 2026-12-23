import type { LightLevel } from "@gvvtt/rules";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { SeenToken } from "../table/model";
import type { Camera } from "./camera";
import { FlatStage } from "./FlatStage";
import type { Standing } from "./furnish";

/** Draws the models over the image of the 2D map. It covers the window, whatever the zoom. */
export default function FlatProps({
  scene: { columns, rows },
  sky,
  tokens,
  standings,
  camera,
  box,
  onFail,
}: {
  scene: { columns: number; rows: number };
  sky: LightLevel;
  tokens: readonly SeenToken[];
  standings: readonly Standing[];
  camera: Camera;
  box: { width: number; height: number };
  onFail(): void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<FlatStage>();
  const fail = useRef(onFail);
  useEffect(() => {
    fail.current = onFail;
  });

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let created: FlatStage | undefined;
    try {
      created = new FlatStage(element);
    } catch {
      fail.current();
      return;
    }
    setStage(created);
    const lost = () => fail.current();
    element.addEventListener("webglcontextlost", lost);
    return () => {
      element.removeEventListener("webglcontextlost", lost);
      setStage(undefined);
      created.dispose();
    };
  }, []);

  useLayoutEffect(() => stage?.setFloor(columns, rows, sky), [stage, columns, rows, sky]);
  useLayoutEffect(() => stage?.setTokens(tokens, standings), [stage, tokens, standings]);
  // Before the browser paints, so that the models move together with the rest of the map.
  useLayoutEffect(() => stage?.render(camera, box));

  return (
    <canvas
      ref={canvas}
      className="flat-props"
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
