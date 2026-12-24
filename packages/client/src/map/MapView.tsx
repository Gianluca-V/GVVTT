import type { Command } from "@gvvtt/server";
import {
  backOf,
  centerOf,
  distanceBetween,
  isOver,
  fogStyleOf,
  type Grid,
  isFloor,
  isOnAnEdge,
  joins,
  pathLength,
  shiftOf,
  sidesOf,
  squareAt,
  squaresOf,
  wayCost,
  wayThrough,
  type Wall,
  WALL_KINDS,
} from "@gvvtt/rules";
import {
  ArrowUpRight,
  Box as BoxIcon,
  BrickWall,
  BoxSelect,
  ChevronDown,
  ChevronUp,
  Circle,
  CloudFog,
  Cone,
  DoorOpen,
  Eraser,
  Footprints,
  ImagePlus,
  KeyRound,
  Lamp,
  Layers2,
  LocateFixed,
  MapPinned,
  MapPinPlus,
  Maximize,
  Minus,
  MousePointer2,
  Paintbrush,
  Pencil,
  PenLine,
  PictureInPicture2,
  Plus,
  RotateCw,
  Ruler,
  Share2,
  Square,
  Trash2,
  Type,
} from "lucide-react";
import {
  type ChangeEvent,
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
import { combatOf, type Entries, isFigure, isParticles, listOf, type Position, type SeenScene, type SeenToken, speedOf, visionOf, walks } from "../table/model";
import { useRemoval } from "../table/removal";
import { type Boxing, useTable } from "../table/session";
import { isWriting } from "../table/shortcuts";
import { assetUrl, Button, choicesOf, IconButton, imageSize, Picture, SelectField } from "../ui/controls";
import { cargoOf } from "./cargo";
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
import { FlatGrid } from "./FlatGrid";
import { FlatLayers } from "./Layers";
import { Flickers } from "./Flickers";
import { type Area, areaBetween, areaFrom, coverOf, DETAIL, shadesOf } from "./fog";
import { EffectMark } from "./EffectMark";
import { isBefore, useEyes } from "./eyes";
import { FogLayer } from "./FogLayer";
import { movedTogether, toggled, tokensIn } from "./group";
import { type Lens, useFlatLens, useOrbitLens } from "./lens";
import type { Standing } from "./furnish";
import { useMotion } from "./motion";
import type { Place, Seen } from "./orbit";
import { LAMP_COLOR, glowsOf, lightingOf } from "./lighting";
import { LightLayer } from "./LightLayer";
import { Notes, type Pen, PenBar, type PenTool, sketchOf } from "./Notes";
import {
  drawnOn,
  isUnder,
  nextLock,
  type SeenDrawing,
  type SeenLayer,
  type SeenPin,
  type SeenRegion,
  shiftRows,
  shortened,
} from "./places";
import { Pointers, useSignals } from "./Pointers";
import { hullOf, PropMarks } from "./PropMarks";
import { measure, stopAt, withTurn } from "./ruler";
import { SelectedGroup } from "./SelectedGroup";
import { SelectedToken } from "./SelectedToken";
import { ManyWalls } from "./ManyWalls";
import type { LaidLayer } from "./Stage";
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

type Tool =
  | "move"
  | "group"
  | "measure"
  | "ping"
  | "pull"
  | "reveal"
  | "cover"
  | Stroke
  | "erase"
  | "lock"
  | "light"
  | "floor"
  | "area"
  | "box"
  | "region"
  | "pin"
  | PenTool;

const PEN_TOOLS: ReadonlySet<Tool> = new Set<PenTool>([
  "pencil",
  "arrow",
  "rectangle",
  "ellipse",
  "text",
  "rubber",
]);
const isPen = (tool: Tool): tool is PenTool => PEN_TOOLS.has(tool);
const FIRST_PEN: Pen = { color: "#f2c14e", size: 0.12, isFilled: false, hidden: false };
const WALL_CHOICES = ["wall", ...WALL_KINDS] as const;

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
  /** A press on a door says who opens it. */
  | { kind: "lock" }
  | { kind: "draw"; tool: Exclude<PenTool, "rubber">; points: Point[] }
  | { kind: "rub"; ids: Set<string> }
  | { kind: "region"; from: Point }
  | { kind: "pin" }
  /** A pin, a layer or the name of a region. */
  | { kind: "mark"; mark: Mark; from: Point; isSizing: boolean; moved: boolean }
  | { kind: "light"; square: Point }
  /** The first press may be only where it begins, and the second one where it ends. */
  | { kind: "floor"; from: Point; isSecond: boolean }
  /** An area that somebody places, moves or turns. */
  | { kind: "area"; template: SeenTemplate; from: Point; does: "place" | "carry" | "turn"; moved: boolean }
  | { kind: "stretch"; token: SeenToken; still: Point; before: Area };

type Mark =
  | { kind: "pin"; saved: SeenPin }
  | { kind: "layer"; saved: SeenLayer }
  | { kind: "region"; saved: SeenRegion };

/** Pixels that the pointer can shake before a press becomes a drag. */
const SHAKE = 4;
/** Pixels around a finger where it still touches a small token. */
const FINGER = 22;
/** Pixels around a wall where a press still counts as on it. */
const NEAR_WALL = { mouse: 9, touch: 18 };
/** The light of a torch, which is the most common. */
const TORCH = { bright: 20, dim: 20 };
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
/** How bright what lies over the tokens is, by the light of the scene. */
const ROOF_LIGHT = { bright: 1, dim: 0.72, dark: 0.48 } as const;
/** How much a roof shows while somebody is under it. */
const LIFTED = 0.12;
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
  const { isGm, entries, tokens, selected, select, target, aim, moves, run, center } =
    useTable();
  const { upload, warn, floor, drawFloor, group, choose, chosenIds, point: signal, called, detach } =
    useTable();
  const { targets, aimAt, placing, place, edit, read, boxing, setBoxing } = useTable();
  const viewport = useRef<HTMLDivElement>(null);
  const [chosen, setTool] = useState<Tool>("move");
  const tool = isGm && floor ? "floor" : isGm && boxing ? "box" : placing ? "area" : chosen;
  const chooseTool = (next: Tool) => {
    drawFloor(undefined);
    setBoxing(undefined);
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
  /** Where the GM changes several walls at once. */
  const [wallsIn, setWallsIn] = useState<Area>();
  const [wallKind, setWallKind] = useState<(typeof WALL_CHOICES)[number]>("wall");
  const [isDrawing, setDrawing] = useState(false);
  /** The GM is moving layers, pins and regions. */
  const [isArranging, setArranging] = useState(false);
  const [pen, setPen] = useState(FIRST_PEN);
  const [sketch, setSketch] = useState<SeenDrawing>();
  /** A pin or a layer that follows the pointer, until the table answers. */
  const [carrying, setCarrying] = useState<Mark>();
  const [toolsOpen, setToolsOpen] = useState(true);

  const { columns, rows, grid } = scene;
  const eyes = useEyes(scene);
  const vision = eyes?.vision ?? visionOf(entries, scene.id);
  /** The GM sees through the fog, unless they look with the eyes of somebody. */
  const isAbove = isGm && !eyes;
  const fogStyle = fogStyleOf(scene);
  // As text, because it takes a while to work out the cover and other tokens move all the time.
  const built = JSON.stringify(
    tokens.filter(({ fixed, model }) => fixed && isOnAnEdge(model)).map(backOf),
  );
  const clearing = useMemo(() => {
    const shades = shadesOf(scene, vision);
    const edges = scene.autoVision ? vision?.edges : undefined;
    if (!shades) return undefined;
    const cover = coverOf(scene, shades, edges, fogStyle, JSON.parse(built));
    return shiftRows(cover, scene.columns * DETAIL, DETAIL, scene.grid);
  }, [scene, vision, fogStyle, built]);
  const onSheets = useMemo(() => (grid ? tokens.map((token) => drawnOn(grid, token)) : tokens), [tokens, grid]);
  const lamps = JSON.stringify(glowsOf(onSheets));
  const lamplight = useMemo(
    () => lightingOf(scene, JSON.parse(lamps), scene.fog && scene.autoVision ? vision : undefined),
    [scene, lamps, vision],
  );
  const { tokens: placed, cover, lighting } = useMotion(onSheets, clearing, lamplight);
  // Walls only matter, and only show, while the scene works out what everybody sees.
  const walls = isGm && scene.fog && scene.autoVision ? (scene.walls ?? []) : undefined;
  /** The doors that this person can open. */
  const doors = isGm ? walls?.filter((wall) => wall.door) : scene.doors;
  const isBuilding = building && walls !== undefined;
  useEffect(() => {
    if (!isBuilding) setTool((current) => (needsWalls(current) ? "move" : current));
  }, [isBuilding]);
  // Chosen once: the map must not move by itself when the token or the turn change.
  const [focus] = useState((): Point => {
    const own = isGm ? undefined : tokens.find(moves);
    const acting = combatOf(entries, scene.id)?.currentTokenId;
    const first = own ?? tokens.find(({ id }) => id === acting);
    if (!first && scene.start) return { x: scene.start.x + 0.5, y: scene.start.y + 0.5 };
    const token =
      first ?? tokens.find((each) => !each.model || isFigure(each));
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
    .map(({ token, to }) => drawnOn(grid, { ...token, position: to }));
  const carriedTo = useMemo(() => {
    const things = drag?.moves.filter(({ token }) => !walks(token)) ?? [];
    return things.length ? new Map(things.map(({ token, to }) => [token.id, drawnOn(grid, { ...token, position: to }).position])) : NOBODY;
  }, [drag, grid]);
  const shown = useMemo(
    () =>
      placed
        .filter((token) => !eyes || isBefore(eyes.vision, eyes.token, token))
        .map((token) => {
          const position = carriedTo.get(token.id);
          return position ? { ...token, position } : token;
        })
        // The small ones on top: a candle on a table must stay within reach.
        .sort((a, b) => sidesOf(b).columns * sidesOf(b).rows - sidesOf(a).columns * sidesOf(a).rows),
    [placed, carriedTo, eyes],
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

  const here = <T extends { sceneId: string }>(kind: string): T[] =>
    listOf<T>(entries, kind).filter(({ sceneId }) => sceneId === scene.id);
  const regions = useMemo(() => here<SeenRegion>("region"), [entries, scene.id]);
  const drawings = useMemo(() => here<SeenDrawing>("drawing"), [entries, scene.id]);
  const savedPins = useMemo(() => here<SeenPin>("pin"), [entries, scene.id]);
  const savedLayers = useMemo(() => here<SeenLayer>("layer"), [entries, scene.id]);
  const pins = savedPins.map((pin) =>
    carrying?.kind === "pin" && carrying.saved.id === pin.id ? carrying.saved : pin,
  );
  const laid = savedLayers.map((layer) =>
    carrying?.kind === "layer" && carrying.saved.id === layer.id ? carrying.saved : layer,
  );
  // Roofs open for whoever is under them, and for the GM when they choose somebody there.
  const inside = isGm ? tokens.filter(({ id }) => chosenIds.has(id)) : tokens.filter(moves);
  const looks = JSON.stringify(
    laid.map((layer): LaidLayer => {
      const isLifted = layer.above && inside.some((token) => isUnder(layer, drawnOn(grid, token)));
      const faint = isLifted ? LIFTED : layer.above && isArranging ? 0.6 : layer.hidden ? 0.5 : 1;
      return { ...layer, url: assetUrl(layer.assetId), opacity: (layer.opacity ?? 1) * faint };
    }),
  );
  // The same list while they look the same, whoever moves.
  const layers = useMemo(() => JSON.parse(looks) as LaidLayer[], [looks]);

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
    center.current = squareUnder(lens, middle, grid) ?? { x: 0, y: 0 };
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
      ? group.filter((one) => moves(one) && !one.fixed)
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
    if (!closest || reach(closest) > FINGER) return undefined;
    return tokens.find(({ id }) => id === closest.id);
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
    setSketch(undefined);
    setCarrying(undefined);
  };

  /** The corner of the grid closest to a point of the screen. */
  const cornerAt = (point: Point, z = 0, step = 1): Point | undefined => {
    const at = lens.at(point, z);
    const closest = (value: number, most: number) =>
      Math.min(most, Math.max(0, Math.round(value / step) * step));
    return at && { x: closest(at.x, columns), y: closest(at.y, rows) };
  };
  /** Walls go along the squares, or anywhere near where there are none. */
  const wallStep = !grid || grid.shape === "square" ? 1 : 0.25;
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
    const square = squareUnder(lens, point, grid);
    const corner = (event.target as Element).closest<HTMLElement>("[data-corner]")?.dataset.corner;
    if (event.button === 0 && corner && stretched) {
      const before = { ...stretched.position, ...asArea(sidesOf(stretched)) };
      // What stays is the corner in front of it.
      const still = cornersIn(before)[(Number(corner) + 2) % 4] ?? before;
      gesture.current = { kind: "stretch", token: stretched, still, before };
      return;
    }
    const noted = (event.target as Element).closest<HTMLElement>("[data-mark]");
    const known = noted && markOf(noted.dataset.mark ?? "");
    const pressed = lens.at(point);
    if (event.button === 0 && known && pressed && !isPen(tool)) {
      const isSizing = noted.dataset.sizes !== undefined;
      gesture.current = { kind: "mark", mark: known, from: pressed, isSizing, moved: false };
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
      const under = placing.shape === "emanation" ? tokenAt(tokens, squareUnder(lens, point, grid) ?? spot) : undefined;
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
    if (event.button === 0 && tool === "box") {
      if (square) gesture.current = { kind: "box", from: square, moved: false };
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
    } else if (isPen(tool)) {
      if (!pressed) return;
      if (tool === "rubber") {
        gesture.current = { kind: "rub", ids: new Set() };
        rub(event);
        return;
      }
      const points = [rounded(pressed)];
      gesture.current = { kind: "draw", tool, points };
      setSketch({ id: "sketch", sceneId: scene.id, ...sketchOf(tool, pen, points) });
    } else if (tool === "pin") {
      gesture.current = { kind: "pin" };
    } else if (tool === "lock") {
      gesture.current = { kind: "lock" };
    } else if (isStroke(tool)) {
      const from = cornerAt(point, 0, wallStep);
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
      const stop = pressed ? stopAt(grid, pressed) : square;
      gesture.current = { kind: "measure", isFirst: !route, moved: false };
      setRoute({ turns: route?.turns ?? [stop], tip: stop });
    } else if (tool === "region") {
      gesture.current = { kind: "region", from: square };
      const first = areaBetween(square, square, scene);
      setArea(first && { area: first, revealed: true, isMeasured: true });
    } else if (tool === "light") {
      gesture.current = { kind: "light", square };
    } else {
      const revealed = tool === "reveal";
      gesture.current = { kind: "fog", from: square, revealed };
      const first = areaBetween(square, square, scene);
      setArea(first && { area: first, revealed });
    }
  };

  /** What a mark on the map is about. */
  const markOf = (data: string): Mark | undefined => {
    const [kind, ...rest] = data.split(":");
    const id = rest.join(":");
    const pin = kind === "pin" && pins.find((one) => one.id === id);
    if (pin) return { kind: "pin", saved: pin };
    const layer = kind === "layer" && laid.find((one) => one.id === id);
    if (layer) return { kind: "layer", saved: layer };
    const region = kind === "region" && regions.find((one) => one.id === id);
    return region ? { kind: "region", saved: region } : undefined;
  };

  /** Notes which drawings are under the pointer, to erase them together. */
  const rub = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
    const { current } = gesture;
    if (current?.kind !== "rub") return;
    const under = viewport.current?.ownerDocument.elementFromPoint(clientX, clientY);
    const id = under?.closest<SVGElement>("[data-drawing]")?.dataset.drawing;
    if (id) current.ids.add(id);
  };

  const aimRuler = (tip: Point) =>
    setRoute((now) =>
      !now || (now.tip.x === tip.x && now.tip.y === tip.y) ? now : { ...now, tip },
    );

  const pointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const before = pointers.current.get(event.pointerId);
    const point = pointIn(event.currentTarget, event);
    if (!before) {
      const to = begun ? squareUnder(lens, point, grid) : undefined;
      if (to && begun) markFloor(begun, to);
      const tip = route ? lens.at(point) : undefined;
      if (tip) aimRuler(stopAt(grid, tip));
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
    const square = squareUnder(lens, point, grid);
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
        if (!moves(token) || token.fixed) {
          // What does not move is part of the map, which does.
          gesture.current = { kind: "pan", last: point, moved: true };
          lens.pan(grabbed, point);
          return;
        }
        current.moved = true;
        // The face is grabbed at its own height, not where it covers the floor.
        const { z } = faceOf(drawnOn(grid, token));
        const [from, to] = [lens.at(grabbed, z), lens.at(point, z)];
        if (!from || !to) return;
        const by = stepOf(grid, token.position, { x: to.x - from.x, y: to.y - from.y });
        const together = movedTogether(scene, companyOf(token), by);
        const own = together.find((one) => one.token.id === token.id);
        if (own) setDrag({ ...own, moves: together });
        return;
      }
      case "measure": {
        const at = lens.at(point);
        if (!at) return;
        const tip = stopAt(grid, at);
        if (tip.x !== route?.tip.x || tip.y !== route.tip.y) current.moved = true;
        aimRuler(tip);
        return;
      }
      case "region": {
        const covered = square && areaBetween(current.from, square, scene);
        if (covered) setArea({ area: covered, revealed: true, isMeasured: true });
        return;
      }
      case "rub":
        rub(event);
        return;
      case "draw": {
        const at = lens.at(point);
        if (!at) return;
        const [first = at] = current.points;
        if (current.tool === "text") current.points = [rounded(at)];
        else if (current.tool === "pencil") current.points.push(rounded(at));
        else current.points = [first, rounded(at)];
        setSketch({ id: "sketch", sceneId: scene.id, ...sketchOf(current.tool, pen, [...current.points]) });
        return;
      }
      case "mark": {
        const at = lens.at(point);
        const { mark, from, isSizing } = current;
        if (!at || !isGm || !isArranging || mark.kind === "region") return;
        const far = Math.hypot(at.x - from.x, at.y - from.y) * lens.seen({ ...at, z: 0 }).square;
        if (!current.moved && far < SHAKE) return;
        current.moved = true;
        const by = { x: at.x - from.x, y: at.y - from.y };
        if (mark.kind === "pin") {
          const { x, y } = mark.saved;
          setCarrying({ kind: "pin", saved: { ...mark.saved, ...rounded({ x: x + by.x, y: y + by.y }) } });
          return;
        }
        setCarrying({ kind: "layer", saved: isSizing ? grown(mark.saved, at) : { ...mark.saved, ...rounded({ x: mark.saved.x + by.x, y: mark.saved.y + by.y }) } });
        return;
      }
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
        const to = cornerAt(point, 0, wallStep);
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
        const origin = placedArea(template, tokens, grid).origin;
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

  const severalWalls = (
    <div className="selected-actions">
      <Button onClick={() => setBoxing({ for: "walls" })}>
        <BoxSelect aria-hidden />
        {t.many.inBox}
      </Button>
    </div>
  );

  const boxed = async (boxing: Boxing, inside: Area | undefined) => {
    setBoxing(undefined);
    if (!inside) return;
    if (boxing.for === "walls") return setWallsIn(inside);
    const { carrierId } = boxing;
    const done = await run<{ count: number }>({ type: "token.attach", carrierId, area: inside });
    if (done?.count === 0) warn(t.cargo.nothing);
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
          // scenes where the walls do not matter yet, which only the GM knows.
          const back = token.fixed && token.model ? backOf(token) : undefined;
          const door = back && (scene.walls ?? scene.doors)?.find((wall) => wall.door && joins(wall, back.from, back.to));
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
        aimAt(insideOf(put, tokens, grid).map((token) => token.id));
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
        if (boxing) {
          const only = areaBetween(current.from, current.from, scene);
          return boxed(boxing, area?.area ?? only);
        }
        if (!moved) {
          if (token && tool === "group") return choose(toggled([...chosenIds], token.id));
          if (token) return aim(target?.id === token.id ? undefined : token.id);
          return choose([]);
        }
        if (!area) return;
        const inside = tokensIn(tokens, area.area).filter(moves);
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
        const drawn = stroke ? wallsOf(stroke) : [];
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
      case "lock": {
        const door = wallAt(point, pointerType, doors);
        if (door) await run({ type: "wall.place", sceneId: scene.id, walls: [nextLock(door)] });
        return;
      }
      case "region":
        setArea(undefined);
        if (!area) return;
        {
          const { x, y, width: wide, height: high } = area.area;
          const areas = [{ x, y, columns: wide, rows: high }];
          edit({ kind: "region", template: { sceneId: scene.id, areas } });
        }
        return;
      case "pin": {
        const at = lens.at(point);
        if (at) edit({ kind: "pin", template: { sceneId: scene.id, ...rounded(at) } });
        return;
      }
      case "rub":
        rub(event);
        if (current.ids.size) await run({ type: "drawing.remove", drawingIds: [...current.ids] });
        return;
      case "draw": {
        const points = shortened(current.points);
        const drawing = sketchOf(current.tool, pen, points);
        const isNothing = current.tool === "text" ? !pen.text?.trim() : points.length < 2;
        if (isNothing) {
          if (current.tool === "text") warn(t.pen.noText);
        } else await run({ type: "drawing.put", drawing: { sceneId: scene.id, ...drawing } });
        setSketch(undefined);
        return;
      }
      case "mark": {
        const { mark, moved } = current;
        if (moved && carrying) {
          const { id } = mark.saved;
          await run(
            carrying.kind === "layer"
              ? {
                  type: "entity.update",
                  kind: "layer",
                  id,
                  patch: (({ x, y, width, height }) => ({ x, y, width, height }))(carrying.saved),
                }
              : {
                  type: "entity.update",
                  kind: "pin",
                  id,
                  patch: (({ x, y }) => ({ x, y }))(carrying.saved as SeenPin),
                },
          );
          return setCarrying(undefined);
        }
        const { journalId } = mark.kind === "pin" ? mark.saved : {};
        if (journalId && !isArranging) return read(journalId);
        if (isGm) edit({ kind: mark.kind, id: mark.saved.id });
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
      if (first && moves(first) && (group.length || !first.fixed)) {
        void move(movedTogether(scene, companyOf(first), { x, y }));
      } else {
        const to = { x: middle.x - step[0] * SQUARE, y: middle.y - step[1] * SQUARE };
        lens.pan(middle, to);
      }
    } else if (event.key === "Escape") {
      cancelGesture();
      place(undefined);
      setAreaId(undefined);
      // The first one only gives up the box.
      if (boxing) return setBoxing(undefined);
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
    const square = squareUnder(lens, pointIn(event.currentTarget, event), grid);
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
    const square = squareUnder(lens, pointIn(event.currentTarget, event), grid);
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
        event.key.toLowerCase() === "r" &&
        (selected.model || selected.figure || selected.light?.angle) &&
        !event.ctrlKey && !event.metaKey;
      if ((event.key !== "Delete" && !isTurn) || event.repeat || isWriting(event.target)) return;
      if (document.querySelector("dialog[open]")) return;
      event.preventDefault();
      void (isTurn ? run(turnCommand(selected, cargoOf(entries, selected.id) > 0)) : remove("token", selected.id));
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
    ? measure(isSame(route.turns.at(-1), route.tip) ? route.turns : [...route.turns, route.tip], elevationAt, grid)
    : undefined;
  useEffect(() => {
    if (tool !== "measure") setRoute(undefined);
  }, [tool]);
  // Many moves of the pointer become a few messages, and the last one always arrives.
  const told = useRef({ at: 0, isShown: false });
  const drawn = route && isShared && own ? JSON.stringify([...route.turns, route.tip].map(({ x, y }) => middleOf(grid, { x, y }))) : undefined;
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

  /** What a drag costs, with what they already walked in their turn. */
  function effortOf(token: SeenToken, to: Position): Pick<Line, "feet" | "effort"> {
    const isRough = (at: Position) =>
      at.elevation <= 0 &&
      regions.some(({ difficult, off, areas }) => difficult && !off && isOver(areas, sidesOf(token), at));
    const way = walks(token) ? wayThrough({ ...scene, walls: vision ? (scene.walls ?? []).filter(({ attachedTo }) => attachedTo !== token.id) : [] }, sidesOf(token), [token.position, to]) : [];
    const feet = wayCost([token.position, ...(way.length ? way : [to])], isRough, grid);
    const combat = combatOf(entries, scene.id);
    const speed = speedOf(entries, token);
    if (!speed || !combat || combat.currentTokenId !== token.id) return { feet };
    const spent = (combat.walked?.[token.id] ?? 0) + feet;
    return { feet, effort: spent <= speed ? "walk" : spent <= speed * 2 ? "dash" : "beyond" };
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
        from: end(drawnOn(grid, token)),
        to: end(drawnOn(grid, { ...token, position: to })),
        gap: { from: 0, to: squaresOf(token.size) / 2 },
        ...effortOf(token, to),
      };
    }
    if (!own && selected && target && selected !== target) {
      return {
        from: end(drawnOn(grid, selected)),
        to: end(drawnOn(grid, target)),
        gap: { from: squaresOf(selected.size) / 2, to: squaresOf(target.size) / 2 },
        feet: distanceBetween(selected, target, grid),
      };
    }
    return undefined;
  }

  const wallsOf = ({ stroke: kind, from, to }: NonNullable<typeof stroke>) =>
    stretchesOf(kind, from, to).map((wall) =>
      wallKind === "wall" || wall.door ? wall : { ...wall, kind: wallKind },
    );
  /** What everybody sees of the walls, which for players are only doors. */
  const seenWalls = walls ?? scene.doors;

  const addLayer = async ({ target: input }: ChangeEvent<HTMLInputElement>) => {
    const file = input.files?.[0];
    input.value = "";
    const at = squareUnder(lens, middle, grid);
    if (!file || !at) return;
    const [assetId, size] = await Promise.all([upload(file), imageSize(file)]);
    if (!assetId) return;
    // A third of the map, with the shape of the picture.
    const width = Math.max(1, Math.round(columns / 3));
    const height = Math.round((size ? (width * size.height) / size.width : width) * 100) / 100;
    await run({
      type: "entity.create",
      kind: "layer",
      data: {
        ...{ sceneId: scene.id, name: file.name.replace(/\.\w+$/, "").slice(0, 120) || t.layer.title },
        ...{ assetId, x: at.x - Math.floor(width / 2), y: at.y - Math.floor(height / 2), width, height },
      },
    });
  };

  const [width, height] = [columns * SQUARE, rows * SQUARE];
  const { camera } = flat;
  const onSheet = ({ x, y }: Place): Seen => ({ x: x * SQUARE, y: y * SQUARE, square: SQUARE });
  return (
    <div className="map">
      <div
        ref={viewport}
        className={`map-view map-tool-${tool} map-enter-${scene.transition ?? "fade"}`}
        role="application"
        aria-label={t.map.label(scene.name)}
        aria-description={[
          t.map.help,
          ...(doors?.length ? [t.map.helpDoors] : []),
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
                layers={layers}
                orbit={orbit.orbit}
                box={box}
                seeThrough={isAbove}
                onFail={onFail}
              />
            </Suspense>
            {standings.length ? (
              <PropMarks shapes={shapes} {...box} movingIds={carriedTo} />
            ) : null}
            {seenWalls?.length ? <WallsLayer walls={seenWalls} place={lens.seen} {...box} /> : null}
            {stroke ? (
              <WallsLayer
                walls={wallsOf(stroke)}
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
              <Picture className="world-image" assetId={scene.map2d.assetId} />
            ) : null}
            <FlatLayers layers={layers.filter(({ above }) => !above)} columns={columns} />
            <FlatGrid grid={grid} isOver={scene.map2d !== undefined} />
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
                seeThrough={isAbove}
              />
            ) : null}
            {standings.length ? (
              <PropMarks shapes={shapes} width={width} height={height} movingIds={carriedTo} />
            ) : null}
            {seenWalls?.length ? (
              <WallsLayer walls={seenWalls} place={onSheet} width={width} height={height} />
            ) : null}
            {stroke ? (
              <WallsLayer
                walls={wallsOf(stroke)}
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
            <FlatLayers
              layers={layers.filter(({ above }) => above)}
              cover={isAbove ? undefined : cover}
              columns={columns}
              light={ROOF_LIGHT[sky]}
            />
            <Suspense>
              <FlatLayer
                scene={scene}
                cover={cover}
                lighting={lighting}
                fogStyle={fogStyle}
                tokens={shown}
                camera={camera}
                box={box}
                seeThrough={isAbove}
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
        <Flickers
          lens={lens}
          tokens={shown}
          lit={scene.fog && scene.autoVision ? vision?.lit : undefined}
          grid={grid}
        />
        <Notes
          lens={lens}
          box={box}
          grid={grid}
          regions={isGm && !isArranging ? regions.filter(({ shown }) => shown) : regions}
          drawings={sketch ? [...drawings, sketch] : drawings}
          pins={pins}
          layers={isArranging ? laid : []}
          isArranging={isArranging}
          isErasing={tool === "rubber"}
        />
        <Areas
          templates={templates}
          chosenId={shifting?.id ?? areaId}
          canMove={canCarry}
          outline={outlineOn}
          place={lens.seen}
        />
        <Bubbles lens={lens} tokens={shown} />
        <Pointers lens={lens} box={box} signals={signals} own={own} elevationAt={elevationAt} grid={grid} />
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
            <ToolButton tool="lock" current={tool} onChoose={chooseTool} label={t.tools.lock}>
              <KeyRound aria-hidden />
            </ToolButton>
            <ToolButton tool="erase" current={tool} onChoose={chooseTool} label={t.tools.erase}>
              <Trash2 aria-hidden />
            </ToolButton>
            <ToolButton tool="light" current={tool} onChoose={chooseTool} label={t.tools.light}>
              <Lamp aria-hidden />
            </ToolButton>
          </div>
        ) : null}
        <IconButton
          label={t.tools.draw}
          aria-pressed={isDrawing}
          onClick={() => {
            setBuilding(false);
            setArranging(false);
            setDrawing(!isDrawing);
            chooseTool(isDrawing ? "move" : "pencil");
          }}
        >
          <Paintbrush aria-hidden />
        </IconButton>
        {isDrawing ? (
          <div className="tools-build" role="group" aria-label={t.tools.draw}>
            {(
              [
                ["pencil", Pencil],
                ["arrow", ArrowUpRight],
                ["rectangle", Square],
                ["ellipse", Circle],
                ["text", Type],
                ["rubber", Eraser],
              ] as const
            ).map(([one, Icon]) => (
              <ToolButton key={one} tool={one} current={tool} onChoose={chooseTool} label={t.pen.tools[one]}>
                <Icon aria-hidden />
              </ToolButton>
            ))}
          </div>
        ) : null}
        {isGm ? (
          <IconButton
            label={t.tools.arrange}
            aria-pressed={isArranging}
            onClick={() => {
              setBuilding(false);
              setDrawing(false);
              setArranging(!isArranging);
              // The tools of the other groups are no longer at hand.
              if (needsWalls(tool) || isPen(tool) || tool === "region" || tool === "pin") chooseTool("move");
            }}
          >
            <Layers2 aria-hidden />
          </IconButton>
        ) : null}
        {isArranging ? (
          <div className="tools-build" role="group" aria-label={t.tools.arrange}>
            <ToolButton tool="region" current={tool} onChoose={chooseTool} label={t.tools.region}>
              <Footprints aria-hidden />
            </ToolButton>
            <ToolButton tool="pin" current={tool} onChoose={chooseTool} label={t.tools.pin}>
              <MapPinPlus aria-hidden />
            </ToolButton>
            <label className="button icon-button button-quiet" title={t.tools.layer}>
              <ImagePlus aria-hidden />
              <input
                className="visually-hidden"
                type="file"
                accept="image/png,image/jpeg,image/webp,video/mp4,video/webm"
                aria-label={t.tools.layer}
                onChange={addLayer}
              />
            </label>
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
      {isPen(tool) ? (
        <PenBar
          tool={tool}
          pen={pen}
          onChange={setPen}
          drawings={drawings}
          onClose={() => {
            setDrawing(false);
            chooseTool("move");
          }}
        />
      ) : isBuilding && (tool === "wall" || tool === "room") ? (
        <section className="selected selected-drawing plate" aria-label={t.walls.title}>
          <p className="selected-about" role="status">
            {t.walls.hints[wallKind]}
          </p>
          <div className="selected-main">
            <div className="area-fields">
              <SelectField
                label={t.walls.title}
                value={wallKind}
                choices={choicesOf(t.walls.kinds)}
                required
                onChange={(next) => setWallKind(next ?? "wall")}
              />
            </div>
            {severalWalls}
          </div>
        </section>
      ) : tool === "lock" ? (
        <section className="selected selected-drawing plate" aria-label={t.tools.lock}>
          <p className="selected-about" role="status">
            {t.walls.lockHint}
          </p>
          <div className="selected-main">{severalWalls}</div>
        </section>
      ) : tool === "floor" && floor ? (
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
      ) : tool === "box" && boxing ? (
        <section
          className="selected selected-drawing plate"
          aria-label={boxing.for === "walls" ? t.many.walls : t.cargo.title}
        >
          <p className="selected-about" role="status">
            {boxing.for === "walls"
              ? t.many.draw
              : t.cargo.draw(tokens.find(({ id }) => id === boxing.carrierId)?.name ?? "")}
          </p>
          <div className="selected-actions">
            <Button onClick={() => setBoxing(undefined)}>{t.cancel}</Button>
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
      {wallsIn ? (
        <ManyWalls sceneId={scene.id} area={wallsIn} onClose={() => setWallsIn(undefined)} />
      ) : null}
    </div>
  );
}

interface Move {
  token: SeenToken;
  to: Position;
}

const middleOf = (grid: Grid | undefined, { x, y }: Point): Point => {
  const middle = centerOf(grid, x, y);
  return { x: Math.max(0, middle.x), y: Math.max(0, middle.y) };
};

const rounded = ({ x, y }: Point): Point => ({
  x: Math.round(x * 100) / 100,
  y: Math.round(y * 100) / 100,
});

/** How many squares somebody goes when they are dragged that far. */
function stepOf(grid: Grid | undefined, { x, y }: Point, by: Point): Point {
  if (grid?.shape === "none") return { x: Math.round(by.x * 20) / 20, y: Math.round(by.y * 20) / 20 };
  const down = Math.round(by.y);
  const across = Math.round(by.x + shiftOf(grid, y) - shiftOf(grid, y + down));
  return { x: across, y: down };
}

/** A layer whose corner goes to a point. It keeps its shape, its middle and its turn. */
function grown(layer: SeenLayer, to: Point): SeenLayer {
  const { x, y, width, height } = layer;
  const middle = { x: x + width / 2, y: y + height / 2 };
  const by = Math.hypot(to.x - middle.x, to.y - middle.y) / (Math.hypot(width, height) / 2);
  const scale = Math.min(1000 / Math.max(width, height), Math.max(0.2 / Math.min(width, height), by));
  const [wide, high] = [width * scale, height * scale].map((side) => Math.round(side * 100) / 100) as [number, number];
  return { ...layer, ...rounded({ x: middle.x - wide / 2, y: middle.y - high / 2 }), width: wide, height: high };
}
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
  /** Whether it fits in the turn of whoever moves: walking, with a dash, or not at all. */
  effort?: "walk" | "dash" | "beyond";
}

type Placing = (place: Place) => Seen;

function DistanceLine({
  from,
  to,
  gap,
  effort,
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
    <svg className={`distance-line distance-${effort ?? "free"}`} width={width} height={height} aria-hidden>
      <line {...ends} />
      <line {...ends} />
    </svg>
  );
}

function DistanceLabel({ from, to, feet, effort, place }: Line & { place: Placing }) {
  const [a, b] = [place(from), place(to)];
  return (
    <output
      className={`distance-label distance-${effort ?? "free"}`}
      style={{ left: (a.x + b.x) / 2, top: (a.y + b.y) / 2 }}
    >
      {effort && effort !== "walk" ? `${t.feet(feet)} · ${t.map.efforts[effort]}` : t.feet(feet)}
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

const needsWalls = (tool: Tool) =>
  isStroke(tool) || tool === "erase" || tool === "light" || tool === "lock";

/** The square under a point of the screen. It can be outside the scene. */
function squareUnder(lens: Lens, point: Point, grid: Grid | undefined): Point | undefined {
  const at = lens.at(point);
  return at && squareAt(grid, at);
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
