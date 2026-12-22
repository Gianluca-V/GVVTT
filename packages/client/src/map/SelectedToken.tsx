import { ChevronDown, ChevronUp, Crosshair, Eye, EyeOff, Flame, NotebookPen, Pencil } from "lucide-react";
import { t } from "../i18n";
import { useTable } from "../table/session";
import { Button, IconButton } from "../ui/controls";
import { HealthIcon } from "../ui/HealthIcon";

const CLIMB = 5;
const TORCH = { bright: 20, dim: 20 };

/** What can be done with the chosen token. */
export function SelectedToken() {
  const { scene, selected, target, aim, controls, isGm, run, openSheet, edit } = useTable();
  if (!selected) return null;
  const { id, name, position, actor, hidden, hp, health, light } = selected;
  const isTarget = target?.id === id;
  const climb = (feet: number) =>
    run({
      type: "token.move",
      tokenId: id,
      path: [{ ...position, elevation: position.elevation + feet }],
    });

  return (
    <section className="selected plate" aria-label={name}>
      <div className="selected-who">
        <strong>{name}</strong>
        <span>
          {health ? <HealthIcon health={health} /> : null}
          {hp ? `${hp.current}/${hp.max}` : health ? t.map.health[health] : null}
        </span>
      </div>
      <div className="selected-actions">
        {controls(actor) ? (
          <div className="stepper" role="group" aria-label={t.token.elevation}>
            <IconButton label={`${t.token.elevation} −${CLIMB}`} onClick={() => climb(-CLIMB)}>
              <ChevronDown aria-hidden />
            </IconButton>
            <output>{t.feet(position.elevation)}</output>
            <IconButton label={`${t.token.elevation} +${CLIMB}`} onClick={() => climb(CLIMB)}>
              <ChevronUp aria-hidden />
            </IconButton>
          </div>
        ) : null}
        {scene?.autoVision && controls(actor) ? (
          <IconButton
            label={t.token.torch}
            aria-pressed={light !== undefined}
            onClick={() =>
              run({ type: "token.light", tokenId: id, ...(light ? {} : { light: TORCH }) })
            }
          >
            <Flame aria-hidden />
          </IconButton>
        ) : null}
        <IconButton
          label={isTarget ? t.options.clearTarget : t.token.aim}
          aria-pressed={isTarget}
          onClick={() => aim(isTarget ? undefined : id)}
        >
          <Crosshair aria-hidden />
        </IconButton>
        {isGm ? (
          <>
            <IconButton
              label={t.token.hidden}
              kind="gm"
              aria-pressed={hidden}
              onClick={() =>
                run({ type: "entity.update", kind: "token", id, patch: { hidden: !hidden } })
              }
            >
              {hidden ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
            </IconButton>
            <IconButton label={t.edit} kind="gm" onClick={() => edit({ kind: "token", id })}>
              <Pencil aria-hidden />
            </IconButton>
          </>
        ) : null}
        {actor && controls(actor) ? (
          <Button onClick={() => openSheet(actor)}>
            <NotebookPen aria-hidden />
            {t.token.openSheet}
          </Button>
        ) : null}
      </div>
    </section>
  );
}
