import type { Command } from "@gvvtt/server";
import { backOf, distanceBetween, fogStyleOf, isFloor, isOnAnEdge, joins, pathLength, sidesOf, squaresOf, type Wall } from "@gvvtt/rules";
import {
  Box as BoxIcon,
  BrickWall,
  BoxSelect,
  ChevronDown,
  ChevronUp,
  CloudFog,
  Cone,
  DoorOpen,
  Eraser,
  Lamp,
  LocateFixed,
  MapPinned,
  Maximize,
  Minus,
  MousePointer2,
  PenLine,
  PictureInPicture2,
  Plus,
  RotateCw,
  Ruler,
  Share2,
  Square,
  Trash2,
} from "lucide-react";
import {
  type DragEvent,
  Fragment,
  type KeyboardEvent,
  lazy,
  type PointerEvent,
  type ReactNode,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { t } from "../i18n";
import { carried } from "../prep/carry";
import {
  areaOf,
  cornerFor,
  dropCommand,
  fits,
  floorCommand,
  pictureCommand,
  stretchCommand,
  turnCommand,
} from "../prep/place";
import { combatOf, type Entries, isFigure, isParticles, listOf, type Position, type SeenScene, type SeenToken, visionOf, walks } from "../table/model";
import { useRemoval } from "../table/removal";
import { useTable } from "../table/session";
import { isWriting } from "../table/shortcuts";
import { assetUrl, Button, IconButton } from "../ui/controls";
import { type Point, SQUARE } from "./camera";
import { AreaBar, Areas, DraftBar } from "./AreasLayer";
import {
  angleTo,
  COLORS as AREA_COLORS,
  insideOf,
  isDirected,
  placed as placedArea,
  type SeenTemplate,
  snapped,
} from "./areas";
import { type Area, areaBetween, areaFrom, coverOf, shadesOf } from "./fog";
import { EffectMark } from "./EffectMark";
import { FogLayer } from "./FogLayer";
import { movedTogether, toggled, tokensIn } from "./group";
import { type Lens, useFlatLens, useOrbitLens } from "./lens";
import type { Standing } from "./furnish";
import { useMotion } from "./motion";
import type { Place, Seen } from "./orbit";
import { glowsOf, lightingOf } from "./lighting";
import { LightLayer } from "./LightLayer";
import { Pointers, useSignals } from "./Pointers";
import { hullOf, PropMarks } from "./PropMarks";
import { measure, withTurn } from "./ruler";
import { SelectedGroup } from "./SelectedGroup";
import { SelectedToken } from "./SelectedToken";
import { TokenMark } from "./TokenMark";
import { nearestWall, type Stroke, stretchesOf } from "./walls";
import { WallsLayer } from "./WallsLayer";
import { Bubbles } from "../talk/Bubbles";

const Stage3D = lazy(() => import("./Stage3D"));
const FlatProps = lazy(() => import("./FlatProps"));
const FlatLayer = lazy(() => import("../effects/FlatLayer"));

/** The models, which load apart and only when a map has some. */
type Models = typeof import("./furnish");
function useModels(isNeeded: boolean, entries: Entries) {
  const [models, setModels] = useState<Models>();
  const [failed, setFailed] = useState(false);
  // Counts the uploaded models that finished loading, to arrange them again.
  const [figures, setFigures] = useState(0);
  useEffect(() => {
    if (!isNeeded || models) return;
    import("./furnish").then(setModels, () => setFailed(true));
  }, [isNeeded, models]);
  // Those of the other scenes, which are not built until somebody opens them.
  const isLoaded = entries.size > 0;
  useEffect(
    () => (isLoaded ? models?.buildAhead(listOf<SeenToken>(entries, "token")) : undefined),
    [models, isLoaded],
  );
  useEffect(() => models?.onFigure(() => setFigures((count) => count + 1)), [models]);
  return { models, figures, failed, fail: () => setFailed(true) };
}

type Tool = "move" | "group" | "measure" | "ping" | "pull" | "reveal" | "cover" | Stroke | "erase" | "light" | "floor" | "area";

const isStroke = (tool: Tool): tool is Stroke =>
  tool === "wall" || tool === "room" || tool === "door";

type Gesture =
  | { kind: "pan"; last: Point; moved: boolean }
  | { kind: "turn"; last: Point }
  | { kind: "token"; token: SeenToken; grabbed: Point; moved: boolean }
  /** A drag measures while it lasts. A press begins a route that goes on with the next ones. */
  | { kind: "measure"; isFirst: boolean; moved: boolean }
  /** Chooses what is inside. A press on something that stands there aims at it instead. */
  | { kind: "box"; from: Point; token?: SeenToken | undefined; moved: boolean }
  | { kind: "ping" }
  | { kind: "fog"; from: Point; revealed: boolean }
  | { kind: "stroke"; from: Point; stroke: Stroke }
  | { kind: "erase" }
  | { kind: "light"; square: Point }
  /** The first press may be only where it begins, and the second one where it ends. */
  | { kind: "floor"; from: Point; isSecond: boolean }
  /** An area that somebody places, moves or turns. */
  | { kind: "area"; template: SeenTemplate; from: Point; does: "place" | "carry" | "turn"; moved: boolean }
  | { kind: "stretch"; token: SeenToken; still: Point; before: Area };

/** Pixels that the pointer can shake before a press becomes a drag. */
const SHAKE = 4;
/** Pixels around a finger where it still touches a small token. */
const FINGER = 22;
/** Pixels around a wall where a press still counts as on it. */
const NEAR_WALL = { mouse: 9, touch: 18 };
/** The light of a torch, which is the most common. */
const TORCH = { bright: 20, dim: 20 };
const LAMP_COLOR = "#e8a93a";
/** Squares smaller than this have no room for the names of every token. */
const NAMES_FIT = 26;
/** Radians that the 3D view turns for each pixel. */
const TURN = 0.008;
const FEET_PER_SQUARE = 5;
/** Milliseconds that a press on the ground takes to point at it. */
const LONG_PRESS = 550;
/** Milliseconds between two messages about a ruler that moves. */
const RULER_PACE = 80;
/** Milliseconds during which a scene that opens still goes to where the GM called everybody. */
const CALL_LASTS = 5000;
const NOBODY: ReadonlyMap<string, Position> = new Map();
/** What can be dropped from the computer. */
const PICTURES = new Set(["image/png", "image/jpeg", "image/webp"]);

const heightOf = ({ elevation }: Position) => elevation / FEET_PER_SQUARE;

export function MapView() {
  const { scene, isGm, edit, warn } = useTable();
  // A scene opens in 3D when it has a model. Each person can change it for themselves.
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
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
  const show = (solid: boolean) => setChosen({ ...chosen, [scene.id]: solid });
  return (
    <SceneMap
      key={scene.id}
      scene={scene}
      solid={chosen[scene.id] ?? scene.map3d !== undefined}
      onSolid={show}
      onFail={(reason) => {
        show(false);
        warn(reason === "model" ? t.map.modelFailed : t.map.stageFailed);
      }}
    />
  );
}

function SceneMap({
  scene,
  solid,
  onSolid,
  onFail,
}: {
  scene: SeenScene;
  solid: boolean;
  onSolid(solid: boolean): void;
  onFail(reason: "stage" | "model"): void;
}) {
  const { isGm, entries, tokens, selected, select, target, aim, controls, run, center } =
    useTable();
  const { upload, warn, floor, drawFloor, group, choose, chosenIds, point: signal, called, detach } =
    useTable();
  const { targets, aimAt, placing, place } = useTable();
  const viewport = useRef<HTMLDivElement>(null);
  const [chosen, setTool] = useState<Tool>("move");
  const tool = isGm && floor ? "floor" : placing ? "area" : chosen;
  const chooseTool = (next: Tool) => {
    drawFloor(undefined);
    place(next === "area" ? { shape: "sphere", size: 20 } : undefined);
    setTool(next === "area" ? "move" : next);
  };
  const gesture = useRef<Gesture>(undefined);
  const pointers = useRef(new Map<number, Point>());
  /** Who somebody grabs, and everybody that goes along. */
  const [drag, setDrag] = useState<{ token: SeenToken; to: Position; moves: Move[] }>();
  /** Where a ruler turns, and where it ends for now. */
  const [route, setRoute] = useState<{ turns: Point[]; tip: Point }>();
  const [isShared, setShared] = useState(!isGm);
  /** The area that follows the pointer, until the table answers. */
  const [shifting, setShifting] = useState<SeenTemplate>();
  const [areaId, setAreaId] = useState<string>();
  const press = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [area, setArea] = useState<Marked>();
  /** Where the floor that somebody draws with two presses begins. */
  const [begun, setBegun] = useState<Point>();
  const [stroke, setStroke] = useState<{ stroke: Stroke; from: Point; to: Point }>();
  /** Where what somebody drags from the panel would stand. */
  const [landing, setLanding] = useState<Area>();
  const [building, setBuilding] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(true);

  const { columns, rows } = scene;
  const vision = visionOf(entries, scene.id);
  const fogStyle = fogStyleOf(scene);
  // As text, because it takes a while to work out the cover and other tokens move all the time.
  const built = JSON.stringify(
    tokens.filter(({ fixed, model }) => fixed && isOnAnEdge(model)).map(backOf),
  );
  const clearing = useMemo(() => {
    const shades = shadesOf(scene, vision);
    const edges = scene.autoVision ? vision?.edges : undefined;
    return shades && coverOf(scene, shades, edges, fogStyle, JSON.parse(built));
  }, [scene, vision, fogStyle, built]);
  const lamps = JSON.stringify(glowsOf(tokens));
  const lamplight = useMemo(
    () => lightingOf(scene, JSON.parse(lamps), scene.fog && scene.autoVision ? vision : undefined),
    [scene, lamps, vision],
  );
  const { tokens: placed, cover, lighting } = useMotion(tokens, clearing, lamplight);
  // Walls only matter, and only show, while the scene works out what everybody sees.
  const walls = isGm && scene.fog && scene.autoVision ? (scene.walls ?? []) : undefined;
  const isBuilding = building && walls !== undefined;
  useEffect(() => {
    if (!isBuilding) setTool((current) => (needsWalls(current) ? "move" : current));
  }, [isBuilding]);
  // Chosen once: the map must not move by itself when the token or the turn change.
  const [focus] = useState((): Point => {
    const own = isGm ? undefined : tokens.find(({ actor }) => controls(actor));
    const acting = combatOf(entries, scene.id)?.currentTokenId;
    const token =
      own ?? tokens.find(({ id }) => id === acting) ?? tokens.find((each) => !each.model || isFigure(each));
    if (!token) return { x: columns / 2, y: rows / 2 };
    const half = squaresOf(token.size) / 2;
    return { x: token.position.x + half, y: token.position.y + half };
  });
  const [box, setBox] = useState({ width: 0, height: 0 });
  const flat = useFlatLens(scene, box, focus);
  const orbit = useOrbitLens(scene, box, focus);
  const lens: Lens = solid ? orbit : flat;

  // Things follow the pointer. Whoever walks stays, and a ghost of them shows where they will go.
  const ghosts = (drag?.moves ?? [])
    .filter(({ token }) => walks(token))
    .map(({ token, to }) => ({ ...token, position: to }));
  const carriedTo = useMemo(() => {
    const things = drag?.moves.filter(({ token }) => !walks(token)) ?? [];
    return things.length ? new Map(things.map(({ token, to }) => [token.id, to])) : NOBODY;
  }, [drag]);
  const shown = useMemo(
    () =>
      placed
        .map((token) => {
          const position = carriedTo.get(token.id);
          return position ? { ...token, position } : token;
        })
        // The small ones on top: a candle on a table must stay within reach.
        .sort((a, b) => sidesOf(b).columns * sidesOf(b).rows - sidesOf(a).columns * sidesOf(a).rows),
    [placed, carriedTo],
  );
  const { models, figures, failed: noModels, fail: dropModels } = useModels(
    shown.some((token) => (isFigure(token) ? solid : token.model && !isParticles(token.model))),
    entries,
  );
  const standings = useMemo(
    () => (models && !noModels ? models.arrange(shown, solid) : []),
    [models, figures, noModels, shown, solid],
  );
  const standing = useMemo(
    () => new Set(standings.flatMap(({ token, isFigure }) => (isFigure ? [token.id] : []))),
    [standings],
  );
  /** The tokens with a face of their own: creatures, and what has no model that can be drawn. */
  const faces = useMemo(() => {
    const drawn = new Set(standings.map(({ token }) => token.id));
    return shown.filter(
      (token) =>
        !isParticles(token.model) &&
        (isFigure(token) || (!drawn.has(token.id) && (!token.model || models || noModels))),
    );
  }, [shown, standings, models, noModels]);
  /** Players see the particles, and have nothing to grab. */
  const handles = isGm ? shown.filter(({ model }) => isParticles(model)) : [];
  const sky = scene.fog && scene.autoVision ? (vision?.light ?? "bright") : "bright";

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
    center.current = squareUnder(lens, middle) ?? { x: 0, y: 0 };
  });

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    // React listens passively, which cannot stop the page from zooming.
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const point = pointIn(element, event);
      const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 33 : 1;
      lens.zoom(point, Math.exp(-event.deltaY * lines * 0.0015));
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  });

  const zoomFromCenter = (factor: number) => lens.zoom(middle, factor);

  /** Where the middle of a token is drawn. In 3D it stands on its squares. */
  const faceOf = (token: Placed): Place => {
    const { position, size } = token;
    const { columns: wide, rows: deep } = sidesOf(token);
    const z = solid ? heightOf(position) + squaresOf(size) / 2 : 0;
    return { x: position.x + wide / 2, y: position.y + deep / 2, z };
  };

  const move = (moves: readonly Move[]) => {
    const going = moves.filter(
      ({ token: { position }, to }) => to.x !== position.x || to.y !== position.y,
    );
    const [first] = going;
    if (!first) return undefined;
    return going.length === 1
      ? run({ type: "token.move", tokenId: first.token.id, path: [first.to] })
      : run({
          type: "token.move-many",
          moves: going.map(({ token, to }) => ({ tokenId: token.id, path: [to] })),
        });
  };
  /** Everybody that goes along with somebody, who may be alone. */
  const companyOf = (token: SeenToken) =>
    chosenIds.has(token.id) && group.length > 1
      ? group.filter(({ actor, fixed }) => controls(actor) && !fixed)
      : [token];

  const ping = (point: Point, pull = false) => {
    const at = lens.at(point);
    if (!at || at.x < 0 || at.y < 0 || at.x > columns || at.y > rows) return;
    signal({ type: "signal.ping", sceneId: scene.id, at, ...(pull ? { pull } : {}) });
  };

  const closestTo = (point: Point) => {
    const reach = (token: SeenToken) => {
      const { x, y, square } = lens.seen(faceOf(token));
      return Math.hypot(x - point.x, y - point.y) - (squaresOf(token.size) * square) / 2;
    };
    const [closest] = [...faces, ...handles].sort((a, b) => reach(a) - reach(b));
    return closest && reach(closest) <= FINGER ? closest : undefined;
  };

  const cancelGesture = () => {
    gesture.current = undefined;
    clearTimeout(press.current);
    setDrag(undefined);
    setRoute(undefined);
    setArea(undefined);
    setStroke(undefined);
    setBegun(undefined);
    setShifting(undefined);
  };

  /** The corner of the grid closest to a point of the screen. */
  const cornerAt = (point: Point, z = 0): Point | undefined => {
    const at = lens.at(point, z);
    return (
      at && {
        x: Math.min(columns, Math.max(0, Math.round(at.x))),
        y: Math.min(rows, Math.max(0, Math.round(at.y))),
      }
    );
  };
  /** The closest square of the scene. */
  const inScene = ({ x, y }: Point): Point => ({
    x: Math.min(columns - 1, Math.max(0, x)),
    y: Math.min(rows - 1, Math.max(0, y)),
  });
  const markFloor = (from: Point, to: Point) => {
    const covered = areaBetween(from, inScene(to), scene);
    setArea(covered && { area: covered, revealed: true, isMeasured: true });
  };
  const layFloor = async (covered: Area) => {
    if (!floor) return;
    await run(floorCommand(scene, floor, covered));
    // The preview stays until the table answers.
    setArea((latest) => (latest?.area === covered ? undefined : latest));
  };
  // Choosing another floor, or none, forgets the one that was half drawn.
  useEffect(() => {
    setBegun(undefined);
    setArea(undefined);
    if (!floor) return;
    const press = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) drawFloor(undefined);
    };
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  }, [floor]);
  /** The floor that can be stretched by its corners. */
  const stretched =
    isGm && tool === "move" && selected && isFloor(selected.model) && !selected.figure
      ? selected
      : undefined;

  const wallAt = (point: Point, pointerType: string, among = walls) => {
    const at = lens.at(point);
    if (!at || !among) return undefined;
    const pixels = pointerType === "touch" ? NEAR_WALL.touch : NEAR_WALL.mouse;
    return nearestWall(among, at, pixels / lens.seen({ ...at, z: 0 }).square);
  };

  const swing = ({ from, to, door }: Wall) =>
    run({ type: "door.set", sceneId: scene.id, from, to, open: door === "closed" });

  /** Holding a press on the ground points at it. */
  const pointLater = (point: Point) => {
    clearTimeout(press.current);
    press.current = setTimeout(() => {
      const { current } = gesture;
      if ((current?.kind !== "pan" && current?.kind !== "token") || current.moved) return;
      gesture.current = { kind: "ping" };
      ping(point);
    }, LONG_PRESS);
  };

  const pointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button > (solid ? 2 : 1)) return;
    const point = pointIn(event.currentTarget, event);
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, point);
    if (pointers.current.size > 1) return cancelGesture();

    if (event.button === 2) {
      gesture.current = { kind: "turn", last: point };
      return;
    }
    const square = squareUnder(lens, point);
    const corner = (event.target as Element).closest<HTMLElement>("[data-corner]")?.dataset.corner;
    if (event.button === 0 && corner && stretched) {
      const before = { ...stretched.position, ...asArea(sidesOf(stretched)) };
      // What stays is the corner in front of it.
      const still = cornersIn(before)[(Number(corner) + 2) % 4] ?? before;
      gesture.current = { kind: "stretch", token: stretched, still, before };
      return;
    }
    const mark = (event.target as Element).closest<HTMLElement>("[data-template]");
    const held = saved.find((template) => template.id === mark?.dataset.template);
    const spot = lens.at(point);
    if (event.button === 0 && held && spot) {
      const does = mark?.dataset.turns === undefined ? "carry" : "turn";
      gesture.current = { kind: "area", template: held, from: spot, does, moved: false };
      return;
    }
    if (event.button === 0 && tool === "area" && placing && spot) {
      // An emanation belongs to whoever is under the pointer.
      const under = placing.shape === "emanation" ? tokenAt(tokens, squareUnder(lens, point) ?? spot) : undefined;
      const template: SeenTemplate = {
        ...{ id: "draft", sceneId: scene.id, name: placing.name ?? "", shape: placing.shape },
        ...{ size: placing.size, color: AREA_COLORS[placing.shape], origin: snapped(spot) },
        ...(placing.shape === "line" ? { width: placing.width ?? 5 } : {}),
        ...(isDirected(placing.shape) ? { angle: 0 } : {}),
        ...(placing.hidden ? { hidden: true } : {}),
        ...(under ? { tokenId: under.id } : {}),
      };
      gesture.current = { kind: "area", template, from: spot, does: "place", moved: false };
      setShifting(template);
      return;
    }
    const id = (event.target as Element).closest<HTMLElement>("[data-token]")?.dataset.token;
    const token =
      tokens.find((candidate) => candidate.id === id) ??
      (event.pointerType === "touch" ? closestTo(point) : undefined);
    const isPlace = !token || token.fixed === true;
    const isBoxing = tool === "group" || (tool === "move" && event.shiftKey);
    if (event.button === 0 && (tool === "ping" || tool === "pull" || (tool === "move" && event.altKey))) {
      gesture.current = { kind: "ping" };
      ping(point, tool === "pull" || (isGm && event.shiftKey));
    } else if (event.button === 0 && isBoxing && isPlace && square) {
      event.currentTarget.focus({ preventScroll: true });
      gesture.current = { kind: "box", from: square, token, moved: false };
    } else if (event.button === 1 || ((tool === "move" || tool === "group") && !token)) {
      event.preventDefault();
      event.currentTarget.focus({ preventScroll: true });
      gesture.current = { kind: "pan", last: point, moved: false };
      if (event.button === 0) pointLater(point);
    } else if (tool === "group" && token) {
      gesture.current = { kind: "token", token, grabbed: point, moved: false };
    } else if (tool === "move" && token) {
      gesture.current = { kind: "token", token, grabbed: point, moved: false };
      if (isPlace) pointLater(point);
    } else if (isStroke(tool)) {
      const from = cornerAt(point);
      if (!from) return;
      gesture.current = { kind: "stroke", from, stroke: tool };
      setStroke({ stroke: tool, from, to: from });
    } else if (tool === "erase") {
      gesture.current = { kind: "erase" };
    } else if (!square) {
      return;
    } else if (tool === "floor") {
      const from = begun ?? inScene(square);
      gesture.current = { kind: "floor", from, isSecond: begun !== undefined };
      markFloor(from, square);
    } else if (tool === "measure") {
      gesture.current = { kind: "measure", isFirst: !route, moved: false };
      setRoute({ turns: route?.turns ?? [square], tip: square });
    } else if (tool === "light") {
      gesture.current = { kind: "light", square };
    } else {
      const revealed = tool === "reveal";
      gesture.current = { kind: "fog", from: square, revealed };
      const first = areaBetween(square, square, scene);
      setArea(first && { area: first, revealed });
    }
  };

  const aimRuler = (tip: Point) =>
    setRoute((now) =>
      !now || (now.tip.x === tip.x && now.tip.y === tip.y) ? now : { ...now, tip },
    );

  const pointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const before = pointers.current.get(event.pointerId);
    const point = pointIn(event.currentTarget, event);
    if (!before) {
      const to = begun || route ? squareUnder(lens, point) : undefined;
      if (to && begun) markFloor(begun, to);
      if (to && route) aimRuler(to);
      return;
    }
    pointers.current.set(event.pointerId, point);

    if (pointers.current.size === 2) {
      const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
      if (!other) return;
      const spread = (a: Point) => Math.max(1, Math.hypot(a.x - other.x, a.y - other.y));
      const between = { x: (point.x + other.x) / 2, y: (point.y + other.y) / 2 };
      lens.zoom(between, spread(point) / spread(before));
      const half = { x: (point.x - before.x) / 2, y: (point.y - before.y) / 2 };
      lens.pan({ x: between.x - half.x, y: between.y - half.y }, between);
      if (solid) {
        const angle = (a: Point) => Math.atan2(a.y - other.y, a.x - other.x);
        const twist = angle(point) - angle(before);
        // Across the half turn, the angle jumps from one end to the other.
        orbit.turn(Math.atan2(Math.sin(twist), Math.cos(twist)), 0);
      }
      return;
    }

    const current = gesture.current;
    const square = squareUnder(lens, point);
    switch (current?.kind) {
      case "pan": {
        const { last } = current;
        if (!current.moved && Math.hypot(point.x - last.x, point.y - last.y) < SHAKE) return;
        gesture.current = { kind: "pan", last: point, moved: true };
        lens.pan(last, point);
        return;
      }
      case "turn": {
        const { last } = current;
        gesture.current = { kind: "turn", last: point };
        orbit.turn((last.x - point.x) * TURN, (point.y - last.y) * TURN);
        return;
      }
      case "token": {
        const { token, grabbed } = current;
        const distance = Math.hypot(point.x - grabbed.x, point.y - grabbed.y);
        if (!current.moved && distance < SHAKE) return;
        if (!controls(token.actor) || token.fixed) {
          // What does not move is part of the map, which does.
          gesture.current = { kind: "pan", last: point, moved: true };
          lens.pan(grabbed, point);
          return;
        }
        current.moved = true;
        // The face is grabbed at its own height, not where it covers the floor.
        const { z } = faceOf(token);
        const [from, to] = [lens.at(grabbed, z), lens.at(point, z)];
        if (!from || !to) return;
        const by = { x: Math.round(to.x - from.x), y: Math.round(to.y - from.y) };
        const moves = movedTogether(scene, companyOf(token), by);
        const own = moves.find((one) => one.token.id === token.id);
        if (own) setDrag({ ...own, moves });
        return;
      }
      case "measure":
        if (!square) return;
        if (square.x !== route?.tip.x || square.y !== route.tip.y) current.moved = true;
        aimRuler(square);
        return;
      case "box": {
        if (!square) return;
        if (square.x !== current.from.x || square.y !== current.from.y) current.moved = true;
        const covered = areaBetween(current.from, square, scene);
        setArea(covered && { area: covered, revealed: true });
        return;
      }
      case "fog": {
        if (!square) return;
        const covered = areaBetween(current.from, square, scene);
        setArea(covered && { area: covered, revealed: current.revealed });
        return;
      }
      case "stroke": {
        const to = cornerAt(point);
        if (to) setStroke({ stroke: current.stroke, from: current.from, to });
        return;
      }
      case "floor":
        if (square) markFloor(current.from, square);
        return;
      case "area": {
        const at = lens.at(point);
        if (!at) return;
        const { template, from, does } = current;
        const origin = placedArea(template, tokens).origin;
        const angle = does === "carry" ? undefined : angleTo(origin, at);
        if (does === "turn" || (does === "place" && isDirected(template.shape))) {
          if (angle === undefined) return;
          current.moved = true;
          setShifting({ ...template, angle });
          return;
        }
        // One that a token holds goes where the token goes.
        if (template.tokenId) return;
        if (!current.moved && Math.hypot(at.x - from.x, at.y - from.y) < 0.25) return;
        current.moved = true;
        setShifting({ ...template, origin: snapped(at) });
        return;
      }
      case "stretch": {
        const { token, still, before } = current;
        const to = cornerAt(point, solid ? heightOf(token.position) : 0);
        if (to) setArea({ area: areaFrom(still, to, before), revealed: true, isMeasured: true });
      }
    }
  };

  const pointerUp = async (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    const current = gesture.current;
    gesture.current = undefined;
    clearTimeout(press.current);
    const point = pointIn(event.currentTarget, event);
    const { pointerType } = event;
    switch (current?.kind) {
      case "pan": {
        if (current.moved) return;
        const doors = walls?.filter((wall) => wall.door);
        const door = event.button === 0 ? wallAt(point, pointerType, doors) : undefined;
        if (!door) return select(undefined);
        await swing(door);
        return;
      }
      case "token": {
        const { token, moved } = current;
        if (!moved) {
          if (event.shiftKey && (event.ctrlKey || event.metaKey)) return aimAt(toggled(targets.map(({ id }) => id), token.id));
          if (event.ctrlKey || event.metaKey || tool === "group") {
            return choose(toggled([...chosenIds], token.id));
          }
          if (event.shiftKey) return aim(target?.id === token.id ? undefined : token.id);
          select(token.id);
          // The model of a door swings with the door of the walls that it stands on, also in
          // scenes where the walls do not matter yet. Only the GM knows them.
          const back = token.fixed && token.model ? backOf(token) : undefined;
          const door = back && scene.walls?.find((wall) => wall.door && joins(wall, back.from, back.to));
          if (door) await swing(door);
          return;
        }
        if (!drag) return;
        if (drag.moves.length === 1) select(token.id);
        // The preview stays until the table answers, so nobody ever jumps back and forth.
        await move(drag.moves);
        setDrag((latest) => (latest === drag ? undefined : latest));
        return;
      }
      case "area": {
        const { template, does, moved } = current;
        if (!moved && does !== "place") {
          setAreaId(areaId === template.id ? undefined : template.id);
          return choose([]);
        }
        const { id, own: _own, playerId: _by, ...data } = shifting ?? template;
        const isNew = does === "place";
        const put = await run<SeenTemplate>({
          type: "template.put",
          template: { ...data, ...(isNew ? {} : { id }) },
        });
        setShifting(undefined);
        if (!put || !isNew) return;
        place(undefined);
        choose([]);
        setAreaId(put.id);
        // Only aims: whoever placed it still has to roll or ask for something.
        aimAt(insideOf(put, tokens).map((token) => token.id));
        return;
      }
      case "measure":
        if (!route) return;
        // A drag measures from one end to the other, and that is all.
        if (current.isFirst) {
          if (current.moved) setRoute(undefined);
          return;
        }
        {
          const turns = withTurn(route.turns, route.tip);
          setRoute(turns && { turns, tip: route.tip });
        }
        return;
      case "box": {
        const { token, moved } = current;
        setArea(undefined);
        if (!moved) {
          if (token && tool === "group") return choose(toggled([...chosenIds], token.id));
          if (token) return aim(target?.id === token.id ? undefined : token.id);
          return choose([]);
        }
        if (!area) return;
        const inside = tokensIn(tokens, area.area).filter(({ actor }) => controls(actor));
        const before = event.ctrlKey || event.metaKey ? [...chosenIds] : [];
        return choose([...new Set([...before, ...inside.map(({ id }) => id)])]);
      }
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
        return;
      case "floor": {
        const { from, isSecond } = current;
        if (!area) return;
        // A press that goes nowhere only tells where it begins.
        if (!isSecond && area.area.width * area.area.height === 1) return setBegun(from);
        setBegun(undefined);
        await layFloor(area.area);
        return;
      }
      case "stretch": {
        const { token, before } = current;
        if (!area) return;
        const { x, y, width: wide, height: deep } = area.area;
        const isSame = x === before.x && y === before.y && wide === before.width && deep === before.height;
        if (!isSame) await run(stretchCommand(token, area.area));
        setArea((latest) => (latest === area ? undefined : latest));
        return;
      }
      case "stroke": {
        const drawn = stroke ? stretchesOf(current.stroke, stroke.from, stroke.to) : [];
        if (drawn.length) await run({ type: "wall.place", sceneId: scene.id, walls: drawn });
        setStroke((latest) => (latest === stroke ? undefined : latest));
        return;
      }
      case "erase": {
        const wall = wallAt(point, pointerType);
        if (!wall) return;
        await run({ type: "wall.erase", sceneId: scene.id, from: wall.from, to: wall.to });
        return;
      }
      case "light": {
        const { x, y } = current.square;
        if (x < 0 || y < 0 || x >= columns || y >= rows) return;
        await run({
          type: "entity.create",
          kind: "token",
          data: {
            sceneId: scene.id,
            name: t.token.lamp,
            position: { x, y },
            hidden: true,
            color: LAMP_COLOR,
            light: TORCH,
          },
        });
      }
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
      if (solid && event.shiftKey) return orbit.turn(-step[0] * 0.2, -step[1] * 0.1);
      const [x, y] = lens.step(...step);
      const [first] = group.length ? group : selected ? [selected] : [];
      if (first && controls(first.actor) && (group.length || !first.fixed)) {
        void move(movedTogether(scene, companyOf(first), { x, y }));
      } else {
        const to = { x: middle.x - step[0] * SQUARE, y: middle.y - step[1] * SQUARE };
        lens.pan(middle, to);
      }
    } else if (event.key === "Escape") {
      cancelGesture();
      place(undefined);
      setAreaId(undefined);
      select(undefined);
      aim(undefined);
    } else if (event.key === "+") zoomFromCenter(1.25);
    else if (event.key === "-") zoomFromCenter(0.8);
  };

  const dragOver = (event: DragEvent<HTMLDivElement>) => {
    const cargo = carried();
    const hasFiles = event.dataTransfer.types.includes("Files");
    if (!isGm || (!cargo && !hasFiles)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    const square = squareUnder(lens, pointIn(event.currentTarget, event));
    if (!square) return setLanding(undefined);
    const area = cargo ? areaOf(entries, cargo) : { columns: 1, rows: 1 };
    const { x, y } = cornerFor(scene, square, area);
    const width = Math.min(area.columns, columns);
    const height = Math.min(area.rows, rows);
    setLanding((now) =>
      now?.x === x && now.y === y && now.width === width && now.height === height
        ? now
        : { x, y, width, height },
    );
  };

  const drop = async (event: DragEvent<HTMLDivElement>) => {
    const cargo = carried();
    const files = [...event.dataTransfer.files];
    setLanding(undefined);
    if (!isGm || (!cargo && !files.length)) return;
    event.preventDefault();
    const square = squareUnder(lens, pointIn(event.currentTarget, event));
    if (!square) return;
    event.currentTarget.focus({ preventScroll: true });
    const place = async (command: Command) => {
      const result = await run<{ id: string } | { id: string }[]>(command);
      const created = Array.isArray(result) ? result.at(-1) : result;
      if (created) select(created.id);
    };
    if (cargo?.kind === "prefab") {
      const { prefab } = cargo;
      if (!fits(scene, prefab)) return warn(t.props.tooBig(prefab.name, prefab.columns, prefab.rows));
      // So many things at once: none of them is the chosen one.
      return void (await run(dropCommand(entries, scene, tokens, cargo, square)));
    }
    if (cargo) return place(dropCommand(entries, scene, tokens, cargo, square));
    const picture = files.find(({ type }) => PICTURES.has(type));
    if (!picture) return warn(t.map.onlyPictures);
    const image = await upload(picture);
    if (image) await place(pictureCommand(scene, picture.name, image, cornerFor(scene, square, "medium")));
  };

  // Wherever the focus is: a token is often chosen from the panel.
  const { remove } = useRemoval();
  useEffect(() => {
    if (!isGm || !selected) return;
    const press = (event: globalThis.KeyboardEvent) => {
      const isTurn =
        event.key.toLowerCase() === "r" && (selected.model || selected.figure) && !event.ctrlKey && !event.metaKey;
      if ((event.key !== "Delete" && !isTurn) || event.repeat || isWriting(event.target)) return;
      if (document.querySelector("dialog[open]")) return;
      event.preventDefault();
      void (isTurn ? run(turnCommand(selected)) : remove("token", selected.id));
    };
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  });

  const saved = listOf<SeenTemplate>(entries, "template").filter(({ sceneId }) => sceneId === scene.id);
  const templates = [
    ...saved.filter(({ id }) => id !== shifting?.id),
    ...(shifting ? [shifting] : []),
  ];
  const chosenArea = saved.find(({ id }) => id === areaId);
  const canCarry = (template: SeenTemplate) => isGm || template.own === true;
  /** Along the edges when the view has depth, where some of them can be behind the camera. */
  const outlineOn = (corners: readonly Point[]) =>
    solid ? edgeOf(lens, box, corners.map((corner) => ({ ...corner, z: 0 }))) : corners.map((corner) => lens.seen({ ...corner, z: 0 }));

  const signals = useSignals(scene.id);
  const elevationAt = (square: Point) => tokenAt(tokens, square)?.position.elevation ?? 0;
  const own = route && (route.turns.length > 1 || !isSame(route.turns[0], route.tip))
    ? measure(isSame(route.turns.at(-1), route.tip) ? route.turns : [...route.turns, route.tip], elevationAt)
    : undefined;
  useEffect(() => {
    if (tool !== "measure") setRoute(undefined);
  }, [tool]);
  // Many moves of the pointer become a few messages, and the last one always arrives.
  const told = useRef({ at: 0, isShown: false });
  const drawn = route && isShared && own ? JSON.stringify([...route.turns, route.tip].map(middleOf)) : undefined;
  useEffect(() => {
    if (!drawn && !told.current.isShown) return;
    const tell = () => {
      told.current = { at: Date.now(), isShown: drawn !== undefined };
      signal({ type: "signal.ruler", sceneId: scene.id, points: drawn ? JSON.parse(drawn).slice(-50) : [] });
    };
    const timer = setTimeout(tell, Math.max(0, told.current.at + RULER_PACE - Date.now()));
    return () => clearTimeout(timer);
  }, [drawn, signal, scene.id]);
  // Whoever leaves the scene while measuring takes the ruler along.
  useEffect(
    () => () => {
      clearTimeout(press.current);
      if (told.current.isShown) signal({ type: "signal.ruler", sceneId: scene.id, points: [] });
    },
    [signal, scene.id],
  );
  const answered = useRef(0);
  useEffect(() => {
    if (!called || called.sceneId !== scene.id || box.width === 0) return;
    if (called.time === answered.current || Date.now() - called.time > CALL_LASTS) return;
    answered.current = called.time;
    lens.look(called.at);
  }, [called, scene.id, box.width]);

  const line = lineFor();
  /** What stands still, which is the same list while only creatures move. */
  const things = useMemo(
    () => (solid && models && !noModels ? models.arrange(shown, false) : standings),
    [solid, models, noModels, shown, standings],
  );
  const shapes = useMemo(
    () => (solid ? solidShapes() : flatShapes()),
    [models, things, solid, solid && orbit.orbit, box],
  );

  function flatShapes() {
    return things.map((standing) => ({
      standing,
      outline: (models?.cornersOf(standing).slice(0, 4) ?? []).map(({ x, y }) => ({
        x: x * SQUARE,
        y: y * SQUARE,
      })),
    }));
  }

  /** What is nearer covers what is farther, except the ground, which never covers anything. */
  function solidShapes() {
    const closeness = (standing: Standing): number => {
      if (models?.isGround(standing)) return -1;
      const own = lens.seen(standing).square;
      return standing.on ? Math.max(own, closeness(standing.on)) + 0.01 : own;
    };
    const outlineOf = (standing: Standing) => {
      const corners = models?.cornersOf(standing) ?? [];
      return standing.tiles ? edgeOf(lens, box, corners.slice(0, 4)) : corners.map((corner) => lens.seen(corner));
    };
    return things
      .map((standing) => ({ standing, near: closeness(standing) }))
      .sort((a, b) => a.near - b.near)
      .map(({ standing }) => ({
        standing,
        outline: hullOf(outlineOf(standing)),
      }));
  }

  /** At most one of these distances shows at a time: a drag, then the target. */
  function lineFor(): Line | undefined {
    const end = (token: Placed) => {
      const { x, y } = faceOf(token);
      return { x, y, z: solid ? heightOf(token.position) : 0 };
    };
    if (drag) {
      const { token, to } = drag;
      return {
        from: end(token),
        to: end({ position: to, size: token.size }),
        gap: { from: 0, to: squaresOf(token.size) / 2 },
        feet: pathLength([token.position, to]),
      };
    }
    if (!own && selected && target && selected !== target) {
      return {
        from: end(selected),
        to: end(target),
        gap: { from: squaresOf(selected.size) / 2, to: squaresOf(target.size) / 2 },
        feet: distanceBetween(selected, target),
      };
    }
    return undefined;
  }

  const [width, height] = [columns * SQUARE, rows * SQUARE];
  const { camera } = flat;
  const onSheet = ({ x, y }: Place): Seen => ({ x: x * SQUARE, y: y * SQUARE, square: SQUARE });
  return (
    <div className="map">
      <div
        ref={viewport}
        className={`map-view map-tool-${tool}`}
        role="application"
        aria-label={t.map.label(scene.name)}
        aria-description={[
          t.map.help,
          ...(walls ? [t.map.helpDoors] : []),
          ...(solid ? [t.map.help3d] : []),
        ].join(" ")}
        tabIndex={0}
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        onPointerCancel={(event) => {
          pointers.current.delete(event.pointerId);
          cancelGesture();
        }}
        onKeyDown={keyDown}
        onDragOver={dragOver}
        onDragLeave={() => setLanding(undefined)}
        onDrop={drop}
        onContextMenu={(event) => {
          if (solid) event.preventDefault();
        }}
      >
        {solid ? (
          <div className="solid">
            <Suspense
              fallback={
                <p className="stage-wait" role="status">
                  {t.map.loadingStage}
                </p>
              }
            >
              <Stage3D
                scene={scene}
                cover={cover}
                lighting={lighting}
                fogStyle={fogStyle}
                sky={sky}
                tokens={shown}
                standings={standings}
                orbit={orbit.orbit}
                box={box}
                seeThrough={isGm}
                onFail={onFail}
              />
            </Suspense>
            {standings.length ? (
              <PropMarks shapes={shapes} {...box} movingIds={carriedTo} />
            ) : null}
            {walls ? <WallsLayer walls={walls} place={lens.seen} {...box} /> : null}
            {stroke ? (
              <WallsLayer
                walls={stretchesOf(stroke.stroke, stroke.from, stroke.to)}
                place={lens.seen}
                {...box}
                drawing
              />
            ) : null}
            {area ? <AreaOutline {...area} lens={lens} box={box} /> : null}
            {stretched ? <Handles token={stretched} place={lens.seen} z={heightOf(stretched.position)} /> : null}
            {landing ? <AreaOutline area={landing} revealed lens={lens} box={box} /> : null}
            {line ? <DistanceLine {...line} place={lens.seen} {...box} /> : null}
            {faces.map((token) => (
              <SolidMark
                key={token.id}
                place={lens.seen(faceOf(token))}
                token={token}
                moving={carriedTo.has(token.id)}
                isStanding={standing.has(token.id)}
              />
            ))}
            {ghosts.map((ghost) => (
              <Fragment key={ghost.id}>
                <AreaOutline area={{ ...ghost.position, ...asArea(sidesOf(ghost)) }} revealed lens={lens} box={box} />
                <SolidMark place={lens.seen(faceOf(ghost))} token={ghost} isGhost />
              </Fragment>
            ))}
            {handles.map((token) => {
              const { x, y, square } = lens.seen({ ...faceOf(token), z: heightOf(token.position) + 0.3 });
              const half = (squaresOf(token.size) * SQUARE) / 2;
              return (
                <div
                  key={token.id}
                  className="mark"
                  style={{
                    transform: `translate(${x - half}px, ${y - half}px)`,
                    zIndex: Math.round(square * 10),
                    ["--unzoom" as string]: 1,
                  }}
                >
                  <EffectMark
                    token={{ ...token, position: { ...token.position, x: 0, y: 0 } }}
                    moving={carriedTo.has(token.id)}
                  />
                </div>
              );
            })}
            {line ? <DistanceLabel {...line} place={lens.seen} /> : null}
          </div>
        ) : (
          <div
            className={SQUARE * camera.zoom < NAMES_FIT ? "world world-far" : "world"}
            style={{
              width,
              height,
              transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})`,
              ["--unzoom" as string]: 1 / camera.zoom,
            }}
          >
            {scene.map2d ? (
              <img
                className="world-image"
                src={assetUrl(scene.map2d.assetId)}
                alt=""
                draggable={false}
              />
            ) : null}
            <div className={scene.map2d ? "world-grid world-grid-over" : "world-grid"} />
            {standings.length ? (
              <Suspense>
                <FlatProps
                  scene={scene}
                  sky={sky}
                  tokens={shown}
                  standings={standings}
                  camera={camera}
                  box={box}
                  onFail={dropModels}
                />
              </Suspense>
            ) : null}
            {lighting ? <LightLayer columns={columns} rows={rows} picture={lighting} /> : null}
            {cover ? (
              <FogLayer
                columns={columns}
                rows={rows}
                cover={cover}
                style={fogStyle}
                seeThrough={isGm}
              />
            ) : null}
            {standings.length ? (
              <PropMarks shapes={shapes} width={width} height={height} movingIds={carriedTo} />
            ) : null}
            {walls ? (
              <WallsLayer walls={walls} place={onSheet} width={width} height={height} />
            ) : null}
            {stroke ? (
              <WallsLayer
                walls={stretchesOf(stroke.stroke, stroke.from, stroke.to)}
                place={onSheet}
                width={width}
                height={height}
                drawing
              />
            ) : null}
            {line ? <DistanceLine {...line} place={onSheet} width={width} height={height} /> : null}
            {faces.map((token) => (
              <TokenMark key={token.id} token={token} moving={carriedTo.has(token.id)} />
            ))}
            {ghosts.map((ghost) => (
              <TokenMark key={ghost.id} token={ghost} isGhost />
            ))}
            <Suspense>
              <FlatLayer
                scene={scene}
                cover={cover}
                lighting={lighting}
                fogStyle={fogStyle}
                tokens={shown}
                camera={camera}
                box={box}
                seeThrough={isGm}
              />
            </Suspense>
            {handles.map((token) => (
              <EffectMark key={token.id} token={token} moving={carriedTo.has(token.id)} />
            ))}
            {area ? <FlatArea {...area} /> : null}
            {stretched ? <Handles token={stretched} place={onSheet} z={0} /> : null}
            {landing ? <FlatArea area={landing} revealed /> : null}
            {line ? <DistanceLabel {...line} place={onSheet} /> : null}
          </div>
        )}
        <Areas
          templates={templates}
          chosenId={shifting?.id ?? areaId}
          canMove={canCarry}
          outline={outlineOn}
          place={lens.seen}
        />
        <Bubbles lens={lens} tokens={tokens} />
        <Pointers lens={lens} box={box} signals={signals} own={own} elevationAt={elevationAt} />
      </div>

      <div
        className={toolsOpen ? "tools plate" : "tools tools-folded plate"}
        role="toolbar"
        aria-label={t.tools.label}
      >
        <IconButton
          className="tools-fold"
          label={toolsOpen ? t.tools.fold : t.tools.unfold}
          aria-expanded={toolsOpen}
          onClick={() => setToolsOpen(!toolsOpen)}
        >
          {toolsOpen ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
        </IconButton>
        <ToolButton tool="move" current={tool} onChoose={chooseTool} label={t.tools.move}>
          <MousePointer2 aria-hidden />
        </ToolButton>
        <ToolButton tool="group" current={tool} onChoose={chooseTool} label={t.tools.group}>
          <BoxSelect aria-hidden />
        </ToolButton>
        <ToolButton tool="measure" current={tool} onChoose={chooseTool} label={t.tools.measure}>
          <Ruler aria-hidden />
        </ToolButton>
        {isGm && tool === "measure" ? (
          <IconButton
            label={t.tools.share}
            aria-pressed={isShared}
            onClick={() => setShared(!isShared)}
          >
            <Share2 aria-hidden />
          </IconButton>
        ) : null}
        <ToolButton tool="area" current={tool} onChoose={chooseTool} label={t.tools.area}>
          <Cone aria-hidden />
        </ToolButton>
        <ToolButton tool="ping" current={tool} onChoose={chooseTool} label={t.tools.ping}>
          <LocateFixed aria-hidden />
        </ToolButton>
        {isGm ? (
          <ToolButton tool="pull" current={tool} onChoose={chooseTool} label={t.tools.pull}>
            <MapPinned aria-hidden />
          </ToolButton>
        ) : null}
        {isGm && scene.fog ? (
          <>
            <ToolButton tool="reveal" current={tool} onChoose={chooseTool} label={t.tools.reveal}>
              <Eraser aria-hidden />
            </ToolButton>
            <ToolButton tool="cover" current={tool} onChoose={chooseTool} label={t.tools.cover}>
              <CloudFog aria-hidden />
            </ToolButton>
          </>
        ) : null}
        {walls ? (
          <IconButton
            label={t.tools.build}
            aria-pressed={building}
            onClick={() => setBuilding(!building)}
          >
            <BrickWall aria-hidden />
          </IconButton>
        ) : null}
        {isBuilding ? (
          <div className="tools-build" role="group" aria-label={t.tools.build}>
            <ToolButton tool="wall" current={tool} onChoose={chooseTool} label={t.tools.wall}>
              <PenLine aria-hidden />
            </ToolButton>
            <ToolButton tool="room" current={tool} onChoose={chooseTool} label={t.tools.room}>
              <Square aria-hidden />
            </ToolButton>
            <ToolButton tool="door" current={tool} onChoose={chooseTool} label={t.tools.door}>
              <DoorOpen aria-hidden />
            </ToolButton>
            <ToolButton tool="erase" current={tool} onChoose={chooseTool} label={t.tools.erase}>
              <Trash2 aria-hidden />
            </ToolButton>
            <ToolButton tool="light" current={tool} onChoose={chooseTool} label={t.tools.light}>
              <Lamp aria-hidden />
            </ToolButton>
          </div>
        ) : null}
        <hr />
        <IconButton label={t.tools.zoomIn} onClick={() => zoomFromCenter(1.3)}>
          <Plus aria-hidden />
        </IconButton>
        <IconButton label={t.tools.zoomOut} onClick={() => zoomFromCenter(1 / 1.3)}>
          <Minus aria-hidden />
        </IconButton>
        <IconButton label={t.tools.fit} onClick={lens.whole}>
          <Maximize aria-hidden />
        </IconButton>
        {solid ? (
          <IconButton label={t.tools.turn} onClick={() => orbit.turn(Math.PI / 4, 0)}>
            <RotateCw aria-hidden />
          </IconButton>
        ) : null}
        <IconButton label={t.tools.detach} onClick={() => detach("map")}>
          <PictureInPicture2 aria-hidden />
        </IconButton>
        <IconButton label={t.tools.solid} aria-pressed={solid} onClick={() => onSolid(!solid)}>
          <BoxIcon aria-hidden />
        </IconButton>
      </div>
      {tool === "floor" && floor ? (
        <section className="selected selected-drawing plate" aria-label={floor.name}>
          <p className="selected-about" role="status">
            {begun ? t.map.floor.end : t.map.floor.hint}
          </p>
          <div className="selected-main">
            <div className="selected-who">
              <strong>{floor.name}</strong>
            </div>
            <div className="selected-actions">
              <Button onClick={() => layFloor({ x: 0, y: 0, width: columns, height: rows })}>
                {t.map.floor.whole}
              </Button>
              <Button kind="primary" onClick={() => drawFloor(undefined)}>
                {t.map.floor.done}
              </Button>
            </div>
          </div>
        </section>
      ) : placing ? (
        <DraftBar draft={placing} />
      ) : chosenArea && canCarry(chosenArea) && !selected && group.length === 0 ? (
        <AreaBar template={chosenArea} onClose={() => setAreaId(undefined)} />
      ) : (
        <>
          <SelectedToken />
          <SelectedGroup />
        </>
      )}
    </div>
  );
}

interface Move {
  token: SeenToken;
  to: Position;
}

const middleOf = ({ x, y }: Point): Point => ({ x: Math.max(0, x + 0.5), y: Math.max(0, y + 0.5) });
const isSame = (a: Point | undefined, b: Point) => a?.x === b.x && a.y === b.y;

type Placed = Pick<SeenToken, "position" | "size" | "model" | "area">;

const asArea = ({ columns, rows }: { columns: number; rows: number }) => ({ width: columns, height: rows });

/** The corners of some squares, clockwise. */
const cornersIn = ({ x, y, width, height }: Area): Point[] => [
  { x, y },
  { x: x + width, y },
  { x: x + width, y: y + height },
  { x, y: y + height },
];

/** What is grabbed to make a floor bigger or smaller. */
function Handles({ token, place, z }: { token: SeenToken; place: Placing; z: number }) {
  return cornersIn({ ...token.position, ...asArea(sidesOf(token)) }).map((corner, index) => {
    const { x, y } = place({ ...corner, z });
    return (
      <span
        key={index}
        className={index % 2 ? "floor-handle floor-handle-odd" : "floor-handle"}
        data-corner={index}
        title={t.map.floor.stretch}
        style={{ left: x, top: y }}
      />
    );
  });
}

/** The mark of a token on the 3D view, as big as its distance to the eye makes it. */
function SolidMark({
  place: { x, y, square },
  token,
  ...look
}: { place: Seen } & Parameters<typeof TokenMark>[0]) {
  const scale = square / SQUARE;
  const half = (squaresOf(token.size) * square) / 2;
  return (
    <div
      className={square < NAMES_FIT ? "mark world-far" : "mark"}
      style={{
        transform: `translate(${x - half}px, ${y - half}px) scale(${scale})`,
        // What is nearer covers what is farther.
        zIndex: Math.round(square * 10),
        ["--unzoom" as string]: 1 / scale,
      }}
    >
      <TokenMark token={{ ...token, position: { ...token.position, x: 0, y: 0 } }} {...look} />
    </div>
  );
}

/** Squares closer to the eye than this look so big that they are almost behind it. */
const CLOSE = 4;

/** The outline of something flat, as far as it is in front of the eye. */
function edgeOf(lens: Lens, box: { height: number }, corners: readonly Place[]): Seen[] {
  return corners
    .flatMap((from, index) => {
      const to = corners[(index + 1) % corners.length] ?? from;
      const steps = Math.min(40, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y)));
      return Array.from({ length: steps }, (_, step) => {
        const [x, y] = [from.x + ((to.x - from.x) * step) / steps, from.y + ((to.y - from.y) * step) / steps];
        return lens.seen({ x, y, z: from.z });
      });
    })
    .filter(({ square }) => square < box.height * CLOSE);
}

/** Squares that are about to change. */
interface Marked {
  area: Area;
  revealed: boolean;
  /** Its sides show, in squares. */
  isMeasured?: boolean;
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
  from: Place;
  to: Place;
  feet: number;
  /** Squares left free at each end, so the line touches the tokens without crossing them. */
  gap?: { from: number; to: number };
}

type Placing = (place: Place) => Seen;

function DistanceLine({
  from,
  to,
  gap,
  place,
  width,
  height,
}: Line & { place: Placing; width: number; height: number }) {
  const [a, b] = [place(from), place(to)];
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const [start, end] = [(gap?.from ?? 0) * a.square, length - (gap?.to ?? 0) * b.square];
  if (start >= end) return null;
  const at = (distance: number) => ({
    x: a.x + ((b.x - a.x) * distance) / length,
    y: a.y + ((b.y - a.y) * distance) / length,
  });
  const ends = { x1: at(start).x, y1: at(start).y, x2: at(end).x, y2: at(end).y };
  return (
    <svg className="distance-line" width={width} height={height} aria-hidden>
      <line {...ends} />
      <line {...ends} />
    </svg>
  );
}

function DistanceLabel({ from, to, feet, place }: Line & { place: Placing }) {
  const [a, b] = [place(from), place(to)];
  return (
    <output className="distance-label" style={{ left: (a.x + b.x) / 2, top: (a.y + b.y) / 2 }}>
      {t.feet(feet)}
    </output>
  );
}

function FlatArea({ area: { x, y, width, height }, revealed, isMeasured }: Marked) {
  const [left, top] = [x * SQUARE, y * SQUARE];
  return (
    <div
      className={revealed ? "fog-area fog-area-reveal" : "fog-area"}
      style={{ left, top, width: width * SQUARE, height: height * SQUARE }}
    >
      {isMeasured ? (
        <output className="distance-label area-sides">{t.map.sides(width, height)}</output>
      ) : null}
    </div>
  );
}

/** The squares that are about to be covered or revealed, seen in perspective. */
function AreaOutline({
  area,
  revealed,
  isMeasured,
  lens,
  box,
}: Marked & {
  lens: Lens;
  box: { width: number; height: number };
}) {
  const { x, y, width, height } = area;
  const outline = edgeOf(lens, box, cornersIn(area).map((corner) => ({ ...corner, z: 0 })));
  const middle = lens.seen({ x: x + width / 2, y: y + height / 2, z: 0 });
  return (
    <>
      <svg className="distance-line" {...box} aria-hidden>
        <polygon
          className={revealed ? "area-outline area-outline-reveal" : "area-outline"}
          points={outline.map(({ x, y }) => `${x},${y}`).join(" ")}
        />
      </svg>
      {isMeasured ? (
        <output className="distance-label" style={{ left: middle.x, top: middle.y }}>
          {t.map.sides(width, height)}
        </output>
      ) : null}
    </>
  );
}

const needsWalls = (tool: Tool) => isStroke(tool) || tool === "erase" || tool === "light";

/** The square under a point of the screen. It can be outside the scene. */
function squareUnder(lens: Lens, point: Point): Point | undefined {
  const at = lens.at(point);
  return at && { x: Math.floor(at.x), y: Math.floor(at.y) };
}

function pointIn(element: Element, event: { clientX: number; clientY: number }): Point {
  const { left, top } = element.getBoundingClientRect();
  return { x: event.clientX - left, y: event.clientY - top };
}

function tokenAt(tokens: readonly SeenToken[], { x, y }: Point): SeenToken | undefined {
  return tokens.find((token) => {
    const { position } = token;
    const { columns, rows } = sidesOf(token);
    return x >= position.x && x < position.x + columns && y >= position.y && y < position.y + rows;
  });
}
