import type { Signal } from "@gvvtt/server";
import type { Grid } from "@gvvtt/rules";
import { useEffect, useState } from "react";
import { t } from "../i18n";
import type { SeenPlayer } from "../table/model";
import { listOf } from "../table/model";
import { useTable } from "../table/session";
import type { Lens } from "./lens";
import { type Measured, measure, stopAt } from "./ruler";

type Ping = Extract<Signal, { kind: "ping" }> & { key: number };
type Ruler = Extract<Signal, { kind: "ruler" }>;

/** Milliseconds that a ping stays. */
const PING_LASTS = 3200;
/** Whoever loses the connection while measuring would leave the ruler there forever. */
const RULER_LASTS = 30_000;
/** Pixels between the edge of the map and a ping that is farther away. */
const EDGE = 28;
const COLORS = ["#7fb4ff", "#8fe08a", "#e58cff", "#ffd45a", "#6fe0d6", "#ff9f6b", "#c9b2ff", "#f58fb0"];

let lastPing = 0;

/** What the others point at and measure in a scene. */
export function useSignals(sceneId: string) {
  const { onSignal } = useTable();
  const [pings, setPings] = useState<Ping[]>([]);
  const [rulers, setRulers] = useState<ReadonlyMap<string, Ruler>>(new Map());
  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const expiring = new Map<string, ReturnType<typeof setTimeout>>();
    const later = (run: () => void, wait: number) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        run();
      }, wait);
      timers.add(timer);
      return timer;
    };
    const without = (id: string) =>
      setRulers((current) => new Map([...current].filter(([one]) => one !== id)));
    const stop = onSignal((signal) => {
      if (!("sceneId" in signal) || signal.sceneId !== sceneId) return;
      if (signal.kind === "ping") {
        const ping = { ...signal, key: ++lastPing };
        setPings((current) => [...current, ping]);
        later(() => setPings((current) => current.filter((one) => one !== ping)), PING_LASTS);
        return;
      }
      const { id } = signal.by;
      clearTimeout(expiring.get(id));
      if (signal.points.length === 0) return without(id);
      setRulers((current) => new Map(current).set(id, signal));
      expiring.set(id, later(() => without(id), RULER_LASTS));
    });
    return () => {
      stop();
      for (const timer of timers) clearTimeout(timer);
      setPings([]);
      setRulers(new Map());
    };
  }, [onSignal, sceneId]);
  return { pings, rulers };
}

/** Each player always has the same color. The GM has the color of the embers. */
export function useColors(): (id: string) => string {
  const { entries } = useTable();
  const ids = listOf<SeenPlayer>(entries, "player")
    .map(({ id }) => id)
    .sort();
  return (id) => {
    const place = ids.indexOf(id);
    return place < 0 ? "#ffb347" : (COLORS[place % COLORS.length] ?? "#ffb347");
  };
}

/** Over any of the two views: everything here is in pixels of the screen. */
export function Pointers({
  lens,
  box,
  signals: { pings, rulers },
  own,
  elevationAt,
  grid,
}: {
  lens: Lens;
  box: { width: number; height: number };
  signals: ReturnType<typeof useSignals>;
  /** What this person measures, which nobody has to tell them. */
  own: Measured | undefined;
  elevationAt(square: { x: number; y: number }): number;
  grid: Grid | undefined;
}) {
  const colorOf = useColors();
  return (
    <div className="pointers" aria-live="polite">
      {[...rulers.values()].map(({ by, points }) => (
        <Route
          key={by.id}
          lens={lens}
          // They arrive as the middle of each square.
          measured={measure(points.map((point) => stopAt(grid, point)), elevationAt, grid)}
          color={colorOf(by.id)}
          name={by.name}
        />
      ))}
      {own ? <Route lens={lens} measured={own} /> : null}
      {pings.map(({ key, at, by }) => {
        const { x, y } = lens.seen({ ...at, z: 0 });
        const inside = (value: number, most: number) => Math.min(Math.max(EDGE, value), most - EDGE);
        const [left, top] = [inside(x, box.width), inside(y, box.height)];
        const isAway = left !== x || top !== y;
        return (
          <span
            key={key}
            className={isAway ? "ping ping-away" : "ping"}
            style={{ left, top, ["--ping" as string]: colorOf(by.id) }}
          >
            <span className="ping-name" role="status" aria-label={t.map.pingOf(by.name)}>
              {by.name}
            </span>
          </span>
        );
      })}
    </div>
  );
}

function Route({
  lens,
  measured: { legs, feet },
  color,
  name,
}: {
  lens: Lens;
  measured: Measured;
  color?: string;
  name?: string;
}) {
  const last = legs.at(-1);
  if (!last) return null;
  const end = lens.seen(last.to);
  return (
    <>
      <svg className="distance-line route" aria-hidden style={{ ["--route" as string]: color }}>
        {legs.map((leg, index) => {
          const [a, b] = [lens.seen(leg.from), lens.seen(leg.to)];
          const ends = { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
          return (
            <g key={index}>
              <line {...ends} />
              <line {...ends} />
              <circle cx={a.x} cy={a.y} r={4} />
            </g>
          );
        })}
        <circle cx={end.x} cy={end.y} r={4} />
      </svg>
      <output
        className="distance-label"
        style={{ left: end.x, top: end.y - 22, ...(color ? { borderColor: color } : {}) }}
      >
        {name ? `${name}: ` : ""}
        {t.feet(feet)}
        {legs.length > 1 ? <small> +{last.feet}</small> : null}
      </output>
    </>
  );
}
