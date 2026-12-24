import { ArrowDownToLine, ArrowUpToLine, ChevronDown, ChevronUp } from "lucide-react";
import { t } from "../i18n";
import { useTable } from "../table/session";
import { IconButton } from "../ui/controls";
import { floorsOf } from "./places";

/** Goes up and down a building, whose floors are scenes. The GM also takes tokens along. */
export function Floors() {
  const { scene, scenes, openScene, isGm, group, selected, run, choose } = useTable();
  if (!scene?.floor) return null;
  const floors = floorsOf(scenes, scene);
  if (floors.length < 2) return null;
  const place = floors.findIndex(({ id }) => id === scene.id);
  const [above, below] = [floors[place - 1], floors[place + 1]];
  const chosen = (group.length ? group : selected ? [selected] : []).filter(({ fixed }) => !fixed);
  const take = async (sceneId: string) => {
    const moved = await run({
      type: "entity.update-many",
      updates: chosen.map(({ id }) => ({ kind: "token", id, patch: { sceneId } })),
    });
    if (!moved) return;
    openScene(sceneId);
    choose(chosen.map(({ id }) => id));
  };
  const step = (floor: typeof above, isUp: boolean) => {
    const Icon = isUp ? ChevronUp : ChevronDown;
    const Take = isUp ? ArrowUpToLine : ArrowDownToLine;
    return (
      <>
        <IconButton
          label={floor ? `${isUp ? t.floors.up : t.floors.down}: ${floor.name}` : isUp ? t.floors.up : t.floors.down}
          disabled={!floor}
          onClick={() => floor && openScene(floor.id)}
        >
          <Icon aria-hidden />
        </IconButton>
        {isGm && chosen.length && floor ? (
          <IconButton
            kind="gm"
            label={isUp ? t.floors.takeUp(chosen.length) : t.floors.takeDown(chosen.length)}
            onClick={() => take(floor.id)}
          >
            <Take aria-hidden />
          </IconButton>
        ) : null}
      </>
    );
  };
  return (
    <div className="floors" role="group" aria-label={t.floors.of(scene.floor.building)}>
      {step(above, true)}
      <strong title={scene.name}>{scene.floor.level}</strong>
      {step(below, false)}
    </div>
  );
}
