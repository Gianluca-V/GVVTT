import { Copy, Crosshair, Dices, Eye, EyeOff, Footprints, HeartPulse, Swords, Trash2, X } from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import { AskDialog } from "../rolls/Requests";
import { combatOf } from "../table/model";
import { useRemoval } from "../table/removal";
import { useTable } from "../table/session";
import { Button, IconButton } from "../ui/controls";
import { CargoBar, useCargo } from "./CargoBar";
import { AlikeButton, ManyTokensButton } from "./ManyTokens";

/** What can be done with several tokens at once. */
export function SelectedGroup() {
  const { group, choose, isGm, run, scene, entries, duplicate, aimAt, targets, moves } = useTable();
  const [asking, setAsking] = useState(false);
  const { removeTokens } = useRemoval();
  const cargo = useCargo();
  if (group.length === 0 || !scene) return null;
  const isAllHidden = group.every(({ hidden }) => hidden);
  const fighters = group.filter(({ actor }) => actor).map(({ id }) => id);
  const creatures = group.flatMap(({ actor }) => (actor?.kind === "npc" ? [actor.id] : []));
  const [target] = targets.length === 1 ? targets : [];
  const ahead = target?.actor && target.sceneId === scene.id ? target : undefined;
  const isFighting = combatOf(entries, scene.id) !== undefined;
  return (
    <section className="selected plate" aria-label={t.group.count(group.length)}>
      {isGm && cargo.isOpen ? <CargoBar tokens={group} onClose={cargo.close} /> : null}
      <div className="selected-main">
        <div className="selected-who">
          <strong>{t.group.count(group.length)}</strong>
          <span className="selected-names">{group.map(({ name }) => name).join(", ")}</span>
        </div>
        <div className="selected-actions">
          <IconButton label={t.token.aim} onClick={() => aimAt(group.map(({ id }) => id))}>
            <Crosshair aria-hidden />
          </IconButton>
          {ahead && group.every(moves) ? (
            <IconButton
              label={t.token.follow(ahead.name)}
              onClick={() =>
                run({
                  type: "token.follow",
                  tokenIds: group.map(({ id }) => id).filter((id) => id !== ahead.id),
                  leaderId: ahead.id,
                })
              }
            >
              <Footprints aria-hidden />
            </IconButton>
          ) : null}
          {isGm ? (
            <>
              {fighters.length ? (
                <IconButton label={t.requests.title} kind="gm" onClick={() => setAsking(true)}>
                  <Dices aria-hidden />
                </IconButton>
              ) : null}
              {fighters.length ? (
                <IconButton
                  label={isFighting ? t.combat.join : t.group.fight}
                  kind="gm"
                  onClick={() =>
                    run({
                      type: isFighting ? "combat.join" : "combat.start",
                      sceneId: scene.id,
                      tokenIds: fighters,
                      together: true,
                    })
                  }
                >
                  <Swords aria-hidden />
                </IconButton>
              ) : null}
              {creatures.length ? (
                <IconButton
                  label={t.npc.rollHitPoints}
                  kind="gm"
                  onClick={() => run({ type: "creature.roll-hit-points", npcIds: creatures })}
                >
                  <HeartPulse aria-hidden />
                </IconButton>
              ) : null}
              <IconButton
                label={isAllHidden ? t.group.show : t.group.hide}
                kind="gm"
                aria-pressed={isAllHidden}
                onClick={() =>
                  run({
                    type: "entity.update-many",
                    updates: group.map(({ id }) => ({
                      kind: "token",
                      id,
                      patch: { hidden: !isAllHidden },
                    })),
                  })
                }
              >
                {isAllHidden ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
              </IconButton>
              <AlikeButton tokens={group} />
              <ManyTokensButton tokens={group} />
              {cargo.button}
              <IconButton label={`${t.group.copy} (Ctrl+D)`} kind="gm" onClick={duplicate}>
                <Copy aria-hidden />
              </IconButton>
              <IconButton
                label={`${t.delete} (${t.token.deleteKey})`}
                kind="gm"
                onClick={() => removeTokens(group)}
              >
                <Trash2 aria-hidden />
              </IconButton>
            </>
          ) : null}
          <Button onClick={() => choose([])}>
            <X aria-hidden />
            {t.group.clear}
          </Button>
        </div>
      </div>
      {asking ? <AskDialog tokenIds={fighters} onClose={() => setAsking(false)} /> : null}
    </section>
  );
}
