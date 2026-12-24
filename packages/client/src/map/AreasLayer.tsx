import { AREA_SHAPES, feetPerSquare } from "@gvvtt/rules";
import { Crosshair, Eye, EyeOff, Link2, Link2Off, Trash2, X } from "lucide-react";
import { t } from "../i18n";
import { useTable } from "../table/session";
import { Button, choicesOf, IconButton, NumberField, SelectField } from "../ui/controls";
import { cornersOf, type Draft, insideOf, isDirected, placed, type SeenTemplate } from "./areas";
import type { Point } from "./camera";
import type { Place, Seen } from "./orbit";

/** The areas of a scene, over any of the two views. */
export function Areas({
  templates,
  chosenId,
  canMove,
  outline,
  place,
}: {
  templates: readonly SeenTemplate[];
  chosenId: string | undefined;
  canMove(template: SeenTemplate): boolean;
  /** Where some corners show, without what is behind the camera. */
  outline(corners: readonly Point[]): readonly Point[];
  place(place: Place): Seen;
}) {
  const { tokens, scene } = useTable();
  const grid = scene?.grid;
  if (templates.length === 0) return null;
  return (
    <div className="areas">
      <svg aria-hidden>
        {templates.map((template) => {
          const { id, color, hidden } = template;
          const points = outline(cornersOf(template, tokens, grid)).map(({ x, y }) => `${x},${y}`);
          const look = [id === chosenId ? "area-chosen" : "", hidden ? "area-hidden" : ""];
          return (
            <polygon key={id} points={points.join(" ")} fill={color} stroke={color} className={look.join(" ")} />
          );
        })}
      </svg>
      {templates.map((template) => {
        const { origin, angle = 0, size, shape } = placed(template, tokens, grid);
        const { x, y } = place({ ...origin, z: 0 });
        const label = template.name || t.areas.shapes[shape];
        if (!canMove(template)) {
          return (
            <span key={template.id} className="area-name" style={{ left: x, top: y }}>
              {template.name}
            </span>
          );
        }
        const turn = (angle * Math.PI) / 180;
        const tip = place({
          x: origin.x + (Math.cos(turn) * size) / feetPerSquare(grid),
          y: origin.y + (Math.sin(turn) * size) / feetPerSquare(grid),
          z: 0,
        });
        return (
          <span key={template.id}>
            <span
              className="area-handle"
              data-template={template.id}
              title={label}
              style={{ left: x, top: y, background: template.color }}
            />
            {isDirected(shape) && template.id === chosenId ? (
              <span
                className="area-handle area-turn"
                data-template={template.id}
                data-turns
                title={t.areas.turn}
                style={{ left: tip.x, top: tip.y, borderColor: template.color }}
              />
            ) : null}
          </span>
        );
      })}
    </div>
  );
}

/** What to place, before a press on the map says where. */
export function DraftBar({ draft }: { draft: Draft }) {
  const { place, isGm } = useTable();
  const { shape, size, width = 5, name, hidden = false } = draft;
  return (
    <section className="selected selected-drawing plate" aria-label={t.areas.title}>
      <p className="selected-about" role="status">
        {t.areas.hints[shape]}
      </p>
      <div className="selected-main">
        <div className="selected-who">
          <strong>{name || t.areas.title}</strong>
        </div>
        <div className="area-fields">
          <SelectField
            label={t.areas.shape}
            value={shape}
            choices={choicesOf(t.areas.shapes)}
            required
            onChange={(next) => place({ ...draft, shape: next ?? AREA_SHAPES[0] })}
          />
          <NumberField
            label={t.areas.size}
            value={size}
            min={5}
            max={1000}
            step={5}
            onChange={(next) => next && place({ ...draft, size: next })}
          />
          {shape === "line" ? (
            <NumberField
              label={t.areas.width}
              value={width}
              min={5}
              max={200}
              step={5}
              onChange={(next) => next && place({ ...draft, width: next })}
            />
          ) : null}
        </div>
        <div className="selected-actions">
          {isGm ? (
            <IconButton
              label={t.token.hidden}
              kind="gm"
              aria-pressed={hidden}
              onClick={() => place({ ...draft, hidden: !hidden })}
            >
              {hidden ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
            </IconButton>
          ) : null}
          <Button onClick={() => place(undefined)}>{t.cancel}</Button>
        </div>
      </div>
    </section>
  );
}

/** What can be done with an area that is on the map. */
export function AreaBar({ template, onClose }: { template: SeenTemplate; onClose(): void }) {
  const { tokens, run, aimAt, isGm, selected, scene } = useTable();
  const inside = insideOf(template, tokens, scene?.grid);
  const { id, name, shape, hidden = false, tokenId } = template;
  const holder = tokens.find((token) => token.id === tokenId);
  const change = (patch: Partial<SeenTemplate>) => {
    const { playerId: _by, own: _own, ...rest } = { ...template, ...patch };
    return run({ type: "template.put", template: rest });
  };
  const remove = async () => {
    if (await run({ type: "template.remove", templateId: id })) onClose();
  };
  return (
    <section className="selected plate" aria-label={name || t.areas.shapes[shape]}>
      <div className="selected-main">
        <div className="selected-who">
          <strong>{name || t.areas.shapes[shape]}</strong>
          <span className="selected-names">
            {inside.length ? inside.map((token) => token.name).join(", ") : t.areas.nobody}
          </span>
        </div>
        <div className="selected-actions">
          <Button
            kind="primary"
            disabled={inside.length === 0}
            onClick={() => aimAt(inside.map((token) => token.id))}
          >
            <Crosshair aria-hidden />
            {t.areas.aim(inside.length)}
          </Button>
          {holder ? (
            <IconButton
              label={t.areas.release(holder.name)}
              onClick={() =>
                change({ tokenId: undefined, origin: placed(template, tokens, scene?.grid).origin })
              }
            >
              <Link2Off aria-hidden />
            </IconButton>
          ) : selected ? (
            <IconButton
              label={t.areas.hold(selected.name)}
              onClick={() => change({ tokenId: selected.id })}
            >
              <Link2 aria-hidden />
            </IconButton>
          ) : null}
          {isGm ? (
            <IconButton
              label={t.token.hidden}
              kind="gm"
              aria-pressed={hidden}
              onClick={() => change({ hidden: !hidden })}
            >
              {hidden ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
            </IconButton>
          ) : null}
          <IconButton label={t.areas.remove} onClick={remove}>
            <Trash2 aria-hidden />
          </IconButton>
          <IconButton label={t.close} onClick={onClose}>
            <X aria-hidden />
          </IconButton>
        </div>
      </div>
    </section>
  );
}
