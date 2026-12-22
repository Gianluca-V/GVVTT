import { distanceBetween, pathLength, squaresOf } from "@gvvtt/rules";
import { CloudFog, Eraser, Maximize, Minus, MousePointer2, Plus, Ruler } from "lucide-react";
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { t } from "../i18n";
import { combatOf, type Position, type SeenScene, type SeenToken } from "../table/model";
import { useTable } from "../table/session";
import { assetUrl, Button, IconButton } from "../ui/controls";
import { type Camera, fit, moveBy, open, type Point, SQUARE, squareAt, zoomAt } from "./camera";
import { type Area, areaBetween } from "./fog";
import { FogLayer } from "./FogLayer";
import { SelectedToken } from "./SelectedToken";
import { TokenMark } from "./TokenMark";

type Tool = "move" | "measure" | "reveal" | "cover";

type Gesture =
  | { kind: "pan"; last: Point; moved: boolean }
  | { kind: "token"; token: SeenToken; grabbed: Point; moved: boolean }
  | { kind: "measure"; from: Point }
  | { kind: "fog"; from: Point; revealed: boolean };

/** Pixels that the pointer can shake before a press becomes a drag. */
const SHAKE = 4;
/** Pixels around a finger where it still touches a small token. */
const FINGER = 22;
/** Squares smaller than this have no room for the names of every token. */
const NAMES_FIT = 26;

export function MapView() {
  const { scene, isGm, edit } = useTable();
  if (!scene) {
    return (
      <div className="map-empty">
        <h2>{t.map.empty}</h2>
        <p>{isGm ? t.map.emptyGm : t.map.emptyPlayer}</p>
        {isGm ? (
          <Button kind="primary" onClick={() => edit({ kind: "scene" })}>
            {t.prepare.newScene}
          </Button>
        ) : null}
      </div>
    );
  }
  return <SceneMap key={scene.id} scene={scene} />;
}

function SceneMap({ scene }: { scene: SeenScene }) {
  const { isGm, entries, tokens, selected, select, target, aim, controls, run, center } =
    useTable();
  const viewport = useRef<HTMLDivElement>(null);
  const [tool, setTool] = useState<Tool>("move");
  const gesture = useRef<Gesture>(undefined);
  const pointers = useRef(new Map<number, Point>());
  const [drag, setDrag] = useState<{ token: SeenToken; to: Position }>();
  const [ruler, setRuler] = useState<{ from: Point; to: Point }>();
  const [area, setArea] = useState<{ area: Area; revealed: boolean }>();

  const { columns, rows } = scene;
  // Chosen once: the map must not move by itself when the token or the turn change.
  const [focus] = useState((): Point => {
    const own = isGm ? undefined : tokens.find(({ actor }) => controls(actor));
    const acting = combatOf(entries, scene.id)?.currentTokenId;
    const token = own ?? tokens.find(({ id }) => id === acting) ?? tokens[0];
    if (!token) return { x: columns / 2, y: rows / 2 };
    const half = squaresOf(token.size) / 2;
    return { x: token.position.x + half, y: token.position.y + half };
  });
  // Until somebody moves the view, it follows the size of the window.
  const [camera, setCamera] = useState<Camera | "whole">();
  const [box, setBox] = useState({ width: 0, height: 0 });
  const view =
    camera === "whole" ? fit(scene, box) : (camera ?? open(scene, box, focus));
  const changeView = (change: (view: Camera) => Camera) =>
    setCamera((current) => change(typeof current === "object" ? current : view));

  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      setBox({ width, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const middle = { x: box.width / 2, y: box.height / 2 };

  useEffect(() => {
    center.current = squareAt(view, middle);
  });

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    // React listens passively, which cannot stop the page from zooming.
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const point = pointIn(element, event);
      const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 33 : 1;
      changeView((current) => zoomAt(current, point, Math.exp(-event.deltaY * lines * 0.0015)));
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  });

  const zoomFromCenter = (factor: number) =>
    changeView((current) => zoomAt(current, middle, factor));

  const clampFor = (token: SeenToken, { x, y }: Point): Position => {
    const side = squaresOf(token.size);
    return {
      x: Math.min(Math.max(0, columns - side), Math.max(0, x)),
      y: Math.min(Math.max(0, rows - side), Math.max(0, y)),
      elevation: token.position.elevation,
    };
  };
  const moveToken = (token: SeenToken, to: Position) =>
    run({ type: "token.move", tokenId: token.id, path: [to] });

  const closestTo = (point: Point) => {
    const reach = ({ position, size }: SeenToken) => {
      const { x, y } = middleOf(position, squaresOf(size));
      const away = Math.hypot(view.x + x * view.zoom - point.x, view.y + y * view.zoom - point.y);
      return away - (squaresOf(size) * SQUARE * view.zoom) / 2;
    };
    const [closest] = [...tokens].sort((a, b) => reach(a) - reach(b));
    return closest && reach(closest) <= FINGER ? closest : undefined;
  };

  const cancelGesture = () => {
    gesture.current = undefined;
    setDrag(undefined);
    setRuler(undefined);
    setArea(undefined);
  };

  const pointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button > 1) return;
    const point = pointIn(event.currentTarget, event);
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, point);
    if (pointers.current.size > 1) return cancelGesture();

    const square = squareAt(view, point);
    const id = (event.target as Element).closest<HTMLElement>("[data-token]")?.dataset.token;
    const token =
      tokens.find((candidate) => candidate.id === id) ??
      (event.pointerType === "touch" ? closestTo(point) : undefined);
    if (event.button === 1 || (tool === "move" && !token)) {
      event.preventDefault();
      event.currentTarget.focus({ preventScroll: true });
      gesture.current = { kind: "pan", last: point, moved: false };
    } else if (tool === "move" && token) {
      gesture.current = { kind: "token", token, grabbed: point, moved: false };
    } else if (tool === "measure") {
      gesture.current = { kind: "measure", from: square };
      setRuler({ from: square, to: square });
    } else {
      const revealed = tool === "reveal";
      gesture.current = { kind: "fog", from: square, revealed };
      const first = areaBetween(square, square, scene);
      setArea(first && { area: first, revealed });
    }
  };

  const pointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const before = pointers.current.get(event.pointerId);
    if (!before) return;
    const point = pointIn(event.currentTarget, event);
    pointers.current.set(event.pointerId, point);

    if (pointers.current.size === 2) {
      const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
      if (!other) return;
      const spread = (a: Point) => Math.max(1, Math.hypot(a.x - other.x, a.y - other.y));
      const between = { x: (point.x + other.x) / 2, y: (point.y + other.y) / 2 };
      changeView((current) =>
        moveBy(
          zoomAt(current, between, spread(point) / spread(before)),
          (point.x - before.x) / 2,
          (point.y - before.y) / 2,
        ),
      );
      return;
    }

    const current = gesture.current;
    const square = squareAt(view, point);
    switch (current?.kind) {
      case "pan": {
        const { last } = current;
        if (!current.moved && Math.hypot(point.x - last.x, point.y - last.y) < SHAKE) return;
        gesture.current = { kind: "pan", last: point, moved: true };
        changeView((current) => moveBy(current, point.x - last.x, point.y - last.y));
        return;
      }
      case "token": {
        const { token, grabbed } = current;
        const distance = Math.hypot(point.x - grabbed.x, point.y - grabbed.y);
        if (!current.moved && distance < SHAKE) return;
        current.moved = true;
        if (!controls(token.actor)) return;
        const from = squareAt(view, grabbed);
        const { x, y } = token.position;
        setDrag({
          token,
          to: clampFor(token, { x: x + square.x - from.x, y: y + square.y - from.y }),
        });
        return;
      }
      case "measure":
        setRuler({ from: current.from, to: square });
        return;
      case "fog": {
        const covered = areaBetween(current.from, square, scene);
        setArea(covered && { area: covered, revealed: current.revealed });
      }
    }
  };

  const pointerUp = async (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    const current = gesture.current;
    gesture.current = undefined;
    switch (current?.kind) {
      case "pan":
        if (!current.moved) select(undefined);
        return;
      case "token": {
        const { token, moved } = current;
        if (!moved) {
          if (event.shiftKey) aim(target?.id === token.id ? undefined : token.id);
          else select(token.id);
          return;
        }
        if (!drag) return;
        select(token.id);
        const { x, y } = drag.to;
        // The preview stays until the table answers, so the token never jumps back and forth.
        if (x !== token.position.x || y !== token.position.y) await moveToken(token, drag.to);
        setDrag((latest) => (latest === drag ? undefined : latest));
        return;
      }
      case "measure":
        setRuler(undefined);
        return;
      case "fog":
        if (area) {
          await run({
            type: "fog.set",
            sceneId: scene.id,
            area: area.area,
            revealed: area.revealed,
          });
        }
        setArea(undefined);
    }
  };

  const keyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }[event.key] as [number, number] | undefined;
    if (step) {
      event.preventDefault();
      const [x, y] = step;
      if (selected && controls(selected.actor)) {
        const { position } = selected;
        const to = clampFor(selected, { x: position.x + x, y: position.y + y });
        if (to.x !== position.x || to.y !== position.y) void moveToken(selected, to);
      } else {
        changeView((current) => moveBy(current, -x * SQUARE, -y * SQUARE));
      }
    } else if (event.key === "Escape") {
      cancelGesture();
      select(undefined);
      aim(undefined);
    } else if (event.key === "+") zoomFromCenter(1.25);
    else if (event.key === "-") zoomFromCenter(0.8);
  };

  const shown = tokens.map((token) =>
    drag?.token.id === token.id ? { ...token, position: drag.to } : token,
  );
  const line = lineFor();

  /** At most one distance shows at a time: a drag, then the ruler, then the target. */
  function lineFor(): Line | undefined {
    if (drag) {
      const side = squaresOf(drag.token.size);
      return {
        from: middleOf(drag.token.position, side),
        to: middleOf(drag.to, side),
        gap: { from: 0, to: side / 2 },
        feet: pathLength([drag.token.position, drag.to]),
      };
    }
    if (ruler) {
      const end = (point: Point) => ({
        size: "medium" as const,
        position: { ...point, elevation: tokenAt(tokens, point)?.position.elevation ?? 0 },
      });
      return {
        from: middleOf(ruler.from, 1),
        to: middleOf(ruler.to, 1),
        feet: distanceBetween(end(ruler.from), end(ruler.to)),
      };
    }
    if (selected && target && selected !== target) {
      return {
        from: middleOf(selected.position, squaresOf(selected.size)),
        to: middleOf(target.position, squaresOf(target.size)),
        gap: { from: squaresOf(selected.size) / 2, to: squaresOf(target.size) / 2 },
        feet: distanceBetween(selected, target),
      };
    }
    return undefined;
  }

  const [width, height] = [columns * SQUARE, rows * SQUARE];
  return (
    <div className="map">
      <div
        ref={viewport}
        className={`map-view map-tool-${tool}`}
        role="application"
        aria-label={t.map.label(scene.name)}
        aria-description={t.map.help}
        tabIndex={0}
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        onPointerCancel={(event) => {
          pointers.current.delete(event.pointerId);
          cancelGesture();
        }}
        onKeyDown={keyDown}
      >
        <div
          className={SQUARE * view.zoom < NAMES_FIT ? "world world-far" : "world"}
          style={{
            width,
            height,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
            ["--unzoom" as string]: 1 / view.zoom,
          }}
        >
          {scene.map2d ? (
            <img className="world-image" src={assetUrl(scene.map2d.assetId)} alt="" draggable={false} />
          ) : null}
          <div className={scene.map2d ? "world-grid world-grid-over" : "world-grid"} />
          {scene.fog ? <FogLayer scene={scene} seeThrough={isGm} /> : null}
          {line ? <DistanceLine {...line} width={width} height={height} /> : null}
          {shown.map((token) => (
            <TokenMark key={token.id} token={token} moving={drag?.token.id === token.id} />
          ))}
          {area ? (
            <div
              className={area.revealed ? "fog-area fog-area-reveal" : "fog-area"}
              style={{
                left: area.area.x * SQUARE,
                top: area.area.y * SQUARE,
                width: area.area.width * SQUARE,
                height: area.area.height * SQUARE,
              }}
            />
          ) : null}
          {line ? (
            <output
              className="distance-label"
              style={{ left: (line.from.x + line.to.x) / 2, top: (line.from.y + line.to.y) / 2 }}
            >
              {t.feet(line.feet)}
            </output>
          ) : null}
        </div>
      </div>

      <div className="tools paper" role="toolbar" aria-label={t.tools.label}>
        <ToolButton tool="move" current={tool} onChoose={setTool} label={t.tools.move}>
          <MousePointer2 aria-hidden />
        </ToolButton>
        <ToolButton tool="measure" current={tool} onChoose={setTool} label={t.tools.measure}>
          <Ruler aria-hidden />
        </ToolButton>
        {isGm && scene.fog ? (
          <>
            <ToolButton tool="reveal" current={tool} onChoose={setTool} label={t.tools.reveal}>
              <Eraser aria-hidden />
            </ToolButton>
            <ToolButton tool="cover" current={tool} onChoose={setTool} label={t.tools.cover}>
              <CloudFog aria-hidden />
            </ToolButton>
          </>
        ) : null}
        <hr />
        <IconButton label={t.tools.zoomIn} onClick={() => zoomFromCenter(1.3)}>
          <Plus aria-hidden />
        </IconButton>
        <IconButton label={t.tools.zoomOut} onClick={() => zoomFromCenter(1 / 1.3)}>
          <Minus aria-hidden />
        </IconButton>
        <IconButton label={t.tools.fit} onClick={() => setCamera("whole")}>
          <Maximize aria-hidden />
        </IconButton>
      </div>
      <SelectedToken />
    </div>
  );
}

function ToolButton({
  tool,
  current,
  onChoose,
  label,
  children,
}: {
  tool: Tool;
  current: Tool;
  onChoose(tool: Tool): void;
  label: string;
  children: ReactNode;
}) {
  return (
    <IconButton label={label} aria-pressed={tool === current} onClick={() => onChoose(tool)}>
      {children}
    </IconButton>
  );
}

interface Line {
  from: Point;
  to: Point;
  feet: number;
  /** Squares left free at each end, so the line touches the tokens without crossing them. */
  gap?: { from: number; to: number };
}

function DistanceLine({ from, to, gap, width, height }: Line & { width: number; height: number }) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const [start, end] = [(gap?.from ?? 0) * SQUARE, length - (gap?.to ?? 0) * SQUARE];
  if (start >= end) return null;
  const at = (distance: number) => ({
    x: from.x + ((to.x - from.x) * distance) / length,
    y: from.y + ((to.y - from.y) * distance) / length,
  });
  const ends = { x1: at(start).x, y1: at(start).y, x2: at(end).x, y2: at(end).y };
  return (
    <svg className="distance-line" width={width} height={height} aria-hidden>
      <line {...ends} />
      <line {...ends} />
    </svg>
  );
}

function pointIn(element: Element, event: { clientX: number; clientY: number }): Point {
  const { left, top } = element.getBoundingClientRect();
  return { x: event.clientX - left, y: event.clientY - top };
}

function middleOf({ x, y }: Point, side: number): Point {
  return { x: (x + side / 2) * SQUARE, y: (y + side / 2) * SQUARE };
}

function tokenAt(tokens: readonly SeenToken[], { x, y }: Point): SeenToken | undefined {
  return tokens.find(({ position, size }) => {
    const side = squaresOf(size);
    return x >= position.x && x < position.x + side && y >= position.y && y < position.y + side;
  });
}
