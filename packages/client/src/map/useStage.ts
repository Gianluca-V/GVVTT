import { type RefObject, useLayoutEffect } from "react";
import { useKept } from "./keep";
import { type Stage, stages } from "./Stage";

/** The drawing of the models, for the view that is open. */
export function useStage(
  host: RefObject<HTMLElement | null>,
  { sceneId, isSolid, onFail }: { sceneId: string; isSolid: boolean; onFail(): void },
): Stage | undefined {
  const stage = useKept(stages, host, { onFail });
  useLayoutEffect(() => {
    if (!stage) return;
    stage.open(sceneId, isSolid);
    return () => stage.close();
  }, [stage, sceneId, isSolid]);
  return stage;
}
