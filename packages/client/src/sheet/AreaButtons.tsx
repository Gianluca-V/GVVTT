import { areaIn } from "@gvvtt/rules";
import type { ActorRef, AttackSpec } from "@gvvtt/server";
import { Cone, Hourglass, ShieldQuestion } from "lucide-react";
import { t } from "../i18n";
import { useTable } from "../table/session";
import { Button } from "../ui/controls";
import { useBuff } from "./buffs";

/** What a spell or an action does to others: its area, the saving throw and what it leaves. */
export function AreaButtons({
  actor,
  name,
  text,
  attack,
  spellId,
}: {
  actor: ActorRef;
  name: string;
  /** Where its area is told. */
  text: string;
  /** Missing when it asks for no saving throw. */
  attack?: AttackSpec;
  /** Missing when it leaves nothing on anybody. */
  spellId?: string;
}) {
  const { targets, place, run, scene } = useTable();
  const give = useBuff();
  const area = scene && areaIn(text);
  const tokenIds = targets.map(({ id }) => id);
  if (!area && !attack && !spellId) return null;
  return (
    <div className="attack-actions">
      {area ? (
        <Button onClick={() => place({ ...area, name })}>
          <Cone aria-hidden />
          {t.areas.place}
        </Button>
      ) : null}
      {attack && scene ? (
        <Button
          disabled={targets.length === 0}
          title={targets.length ? undefined : t.requests.needsTargets}
          onClick={() =>
            run({ type: "request.open", sceneId: scene.id, tokenIds, from: { actor, attack } })
          }
        >
          <ShieldQuestion aria-hidden />
          {t.requests.askSave(targets.length)}
        </Button>
      ) : null}
      {spellId ? (
        <Button onClick={() => give({ actor, spellId, tokenIds })}>
          <Hourglass aria-hidden />
          {targets.length ? t.effects.give(targets.length) : t.effects.giveSelf}
        </Button>
      ) : null}
    </div>
  );
}
