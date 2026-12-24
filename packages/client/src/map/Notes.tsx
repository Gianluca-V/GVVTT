import type { Grid } from "@gvvtt/rules";
import { Coins, Flag, MapPin, ScrollText, Skull, Trash2, User } from "lucide-react";
import { t } from "../i18n";
import { useTable } from "../table/session";
import { Button, CheckField, ColorField, SelectField, TextField } from "../ui/controls";
import type { Point } from "./camera";
import type { Lens } from "./lens";
import {
  cornersOfLayer,
  type SeenDrawing,
  type SeenLayer,
  type SeenPin,
  type SeenRegion,
} from "./places";

export const PIN_LOOKS = {
  note: ScrollText,
  place: MapPin,
  danger: Skull,
  quest: Flag,
  person: User,
  treasure: Coins,
} as const;

/** Squares closer to the eye than this many heights of the map are almost behind it. */
const CLOSE = 4;

/** A line on the ground as a path of the screen, without what is behind the camera. */
function pathOn(lens: Lens, box: { height: number }, points: readonly Point[], isClosed: boolean) {
  const [first] = points;
  if (!first) return "";
  let isDown = false;
  let path = "";
  const go = ({ x, y }: Point) => {
    const at = lens.seen({ x, y, z: 0 });
    const isSeen = at.square < box.height * CLOSE;
    if (isSeen) path += `${isDown ? "L" : "M"}${at.x.toFixed(1)} ${at.y.toFixed(1)}`;
    isDown = isSeen;
  };
  go(first);
  const rest = isClosed ? [...points.slice(1), first] : points.slice(1);
  for (const [index, to] of rest.entries()) {
    const from = points[index] ?? first;
    const steps = Math.min(40, Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 2)));
    for (let step = 1; step <= steps; step++) {
      const part = step / steps;
      go({ x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part });
    }
  }
  return path && isClosed ? `${path}Z` : path;
}

/** The lines of a drawing in squares. */
export function strokesOf({ shape, points, arrow, size }: SeenDrawing): { points: Point[]; isClosed: boolean }[] {
  const [first, last] = [points[0], points.at(-1)];
  if (!first || !last || shape === "text") return [];
  if (shape === "rectangle") {
    const corners = [first, { x: last.x, y: first.y }, last, { x: first.x, y: last.y }];
    return [{ points: corners, isClosed: true }];
  }
  if (shape === "ellipse") {
    const [x, y] = [(first.x + last.x) / 2, (first.y + last.y) / 2];
    const [wide, high] = [Math.abs(last.x - first.x) / 2, Math.abs(last.y - first.y) / 2];
    const around = Array.from({ length: 48 }, (_, index) => {
      const turn = (index / 48) * Math.PI * 2;
      return { x: x + Math.cos(turn) * wide, y: y + Math.sin(turn) * high };
    });
    return [{ points: around, isClosed: true }];
  }
  const line = { points, isClosed: false };
  if (!arrow || points.length < 2) return [line];
  // It points where the last stretch goes, which can be made of many tiny ones.
  const long = 0.3 + size * 3;
  const before =
    points.findLast(({ x, y }) => Math.hypot(last.x - x, last.y - y) >= long / 2) ?? first;
  const turn = Math.atan2(last.y - before.y, last.x - before.x);
  const side = (by: number) => ({
    x: last.x - Math.cos(turn + by) * long,
    y: last.y - Math.sin(turn + by) * long,
  });
  return [line, { points: [side(0.5), last, side(-0.5)], isClosed: false }];
}

/** Each row of hexagons begins somewhere else, so an area is drawn row by row. */
function piecesOf({ areas }: SeenRegion, grid: Grid | undefined): Point[][] {
  return areas.flatMap(({ x, y, columns, rows }) => {
    const box = (left: number, top: number, high: number) => [
      { x: left, y: top },
      { x: left + columns, y: top },
      { x: left + columns, y: top + high },
      { x: left, y: top + high },
    ];
    if (grid?.shape !== "hex") return [box(x, y, rows)];
    return Array.from({ length: rows }, (_, row) => box(x + ((y + row) % 2) / 2, y + row, 1));
  });
}

/** Regions, drawings and pins, over any of the two views. */
export function Notes({
  lens,
  box,
  grid,
  regions,
  drawings,
  pins,
  layers,
  isArranging,
  isErasing,
}: {
  lens: Lens;
  box: { width: number; height: number };
  grid: Grid | undefined;
  regions: readonly SeenRegion[];
  drawings: readonly SeenDrawing[];
  pins: readonly SeenPin[];
  /** Only while somebody arranges them. */
  layers: readonly SeenLayer[];
  isArranging: boolean;
  isErasing: boolean;
}) {
  const { read, edit, isGm } = useTable();
  const at = (point: Point) => lens.seen({ ...point, z: 0 });
  return (
    <div className={isErasing ? "notes notes-erasing" : "notes"}>
      <svg aria-hidden>
        {regions.map((region) => (
          <path
            key={region.id}
            className={region.off ? "region region-off" : "region"}
            d={piecesOf(region, grid)
              .map((piece) => pathOn(lens, box, piece, true))
              .join("")}
            style={{ fill: region.color, stroke: region.color }}
          />
        ))}
        {layers.map((layer) => (
          <path key={layer.id} className="layer-edge" d={pathOn(lens, box, cornersOfLayer(layer), true)} />
        ))}
        {drawings.map((drawing) => {
          const { id, shape, points, color, fill, size, text, hidden, own } = drawing;
          const [first] = points;
          if (!first) return null;
          const canErase = isGm || own;
          const look = {
            "data-drawing": canErase ? id : undefined,
            className: [hidden ? "drawing drawing-hidden" : "drawing", canErase ? "drawing-own" : ""].join(" "),
          };
          const { x, y, square } = at(first);
          if (square > box.height * CLOSE) return null;
          if (shape === "text") {
            return (
              <text key={id} {...look} x={x} y={y} fontSize={size * square} fill={color}>
                {text}
              </text>
            );
          }
          return (
            <path
              key={id}
              {...look}
              d={strokesOf(drawing)
                .map((stroke) => pathOn(lens, box, stroke.points, stroke.isClosed))
                .join("")}
              stroke={color}
              strokeWidth={Math.max(1.5, size * square)}
              fill={fill ? color : "none"}
              fillOpacity={fill}
            />
          );
        })}
      </svg>
      {isArranging
        ? regions.map(({ id, name, areas: [area] }) => {
            if (!area) return null;
            const { x, y } = at({ x: area.x + area.columns / 2, y: area.y + area.rows / 2 });
            return (
              <button
                key={id}
                type="button"
                className="region-name"
                data-mark={`region:${id}`}
                style={{ left: x, top: y }}
                onClick={({ detail }) => detail === 0 && edit({ kind: "region", id })}
              >
                {name}
              </button>
            );
          })
        : null}
      {pins.map(({ id, x, y, name, icon, color, journalId, hidden }) => {
        const Icon = PIN_LOOKS[icon];
        const place = at({ x, y });
        return (
          <button
            key={id}
            type="button"
            className={hidden ? "pin pin-hidden" : "pin"}
            data-mark={`pin:${id}`}
            style={{ left: place.x, top: place.y, ["--pin" as string]: color }}
            aria-label={t.pin.open(name)}
            onClick={({ detail }) => {
              // The map handles the pointer; only the keyboard arrives here without a press.
              if (detail !== 0) return;
              if (journalId) read(journalId);
              else if (isGm) edit({ kind: "pin", id });
            }}
          >
            <Icon aria-hidden />
            <span className="pin-name">{name}</span>
          </button>
        );
      })}
      {layers.flatMap((layer) => {
        const [, , corner] = cornersOfLayer(layer);
        const middle = at({ x: layer.x + layer.width / 2, y: layer.y + layer.height / 2 });
        const end = at(corner);
        return [
          <button
            key={layer.id}
            type="button"
            className="layer-name"
            data-mark={`layer:${layer.id}`}
            style={{ left: middle.x, top: middle.y }}
            onClick={({ detail }) => detail === 0 && edit({ kind: "layer", id: layer.id })}
          >
            {layer.name}
          </button>,
          <span
            key={`${layer.id} corner`}
            className="area-handle layer-corner"
            data-mark={`layer:${layer.id}`}
            data-sizes
            title={t.layer.stretch}
            style={{ left: end.x, top: end.y }}
          />,
        ];
      })}
    </div>
  );
}

/** What somebody draws with. */
export interface Pen {
  color: string;
  size: number;
  isFilled: boolean;
  hidden: boolean;
  text?: string | undefined;
}

export type PenTool = "pencil" | "arrow" | "rectangle" | "ellipse" | "text" | "rubber";
const THICK = { thin: 0.06, normal: 0.12, thick: 0.3 } as const;
const TALL = { thin: 0.5, normal: 0.9, thick: 1.8 } as const;

export function PenBar({
  tool,
  pen,
  onChange,
  drawings,
  onClose,
}: {
  tool: PenTool;
  pen: Pen;
  onChange(pen: Pen): void;
  drawings: readonly SeenDrawing[];
  onClose(): void;
}) {
  const { isGm, run } = useTable();
  const mine = drawings.filter(({ own }) => isGm || own);
  const sizes = tool === "text" ? TALL : THICK;
  const size = (Object.keys(THICK) as (keyof typeof THICK)[]).find((key) => THICK[key] === pen.size);
  return (
    <section className="selected selected-drawing plate" aria-label={t.pen.title}>
      <p className="selected-about" role="status">
        {t.pen.hints[tool]}
      </p>
      <div className="selected-main">
        {tool === "rubber" ? null : (
          <div className="area-fields">
            {tool === "text" ? (
              <TextField
                label={t.pen.text}
                value={pen.text}
                onChange={(text) => onChange({ ...pen, text })}
                maxLength={500}
              />
            ) : null}
            <ColorField
              label={t.token.color}
              value={pen.color}
              onChange={(color) => onChange({ ...pen, color })}
            />
            <SelectField
              label={t.pen.size}
              value={size}
              choices={Object.keys(sizes).map((key) => [key as keyof typeof THICK, t.pen.sizes[key as keyof typeof THICK]] as const)}
              required
              onChange={(next) => next && onChange({ ...pen, size: THICK[next] })}
            />
            {tool === "rectangle" || tool === "ellipse" ? (
              <CheckField
                label={t.pen.filled}
                checked={pen.isFilled}
                onChange={(isFilled) => onChange({ ...pen, isFilled })}
              />
            ) : null}
            {isGm ? (
              <CheckField
                label={t.pen.hidden}
                checked={pen.hidden}
                onChange={(hidden) => onChange({ ...pen, hidden })}
              />
            ) : null}
          </div>
        )}
        <div className="selected-actions">
          <Button
            disabled={mine.length === 0}
            onClick={() => run({ type: "drawing.remove", drawingIds: mine.map(({ id }) => id) })}
          >
            <Trash2 aria-hidden />
            {isGm ? t.pen.eraseAll : t.pen.eraseMine}
          </Button>
          <Button kind="primary" onClick={onClose}>
            {t.map.floor.done}
          </Button>
        </div>
      </div>
    </section>
  );
}

/** What a tool draws between two points, or along all of them. */
export function sketchOf(
  tool: Exclude<PenTool, "rubber">,
  pen: Pen,
  points: Point[],
): Omit<SeenDrawing, "id" | "sceneId"> {
  const size = tool === "text" ? TALL[sizeNameOf(pen.size)] : pen.size;
  return {
    shape: tool === "pencil" || tool === "arrow" ? "line" : tool,
    points,
    color: pen.color,
    size,
    ...(tool === "arrow" ? { arrow: true } : {}),
    ...(tool === "text" ? { text: pen.text ?? "" } : {}),
    ...(pen.isFilled && (tool === "rectangle" || tool === "ellipse") ? { fill: 0.3 } : {}),
    ...(pen.hidden ? { hidden: true } : {}),
  };
}

const sizeNameOf = (size: number): keyof typeof THICK =>
  (Object.keys(THICK) as (keyof typeof THICK)[]).find((key) => THICK[key] === size) ?? "normal";
