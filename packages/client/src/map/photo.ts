import {
  Box3,
  CircleGeometry,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  OrthographicCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { Effects, openAir } from "../effects/Effects";
import { type Effect, isWide as coversAll } from "../effects/types";
import { boxOf } from "../models";
import type { SeenToken } from "../table/model";
import { loadFigure } from "./figures";
import { arrange, cornersOf, Furniture, type Standing } from "./furnish";
import { Lights } from "./lights3d";

/** From where a picture is taken: over the right shoulder of whoever looks from the south. */
const FROM = new Vector3(0.45, 0.8, 1).normalize();
/** Lower for somebody, whose face matters more than the top of the head. */
const FROM_THE_FRONT = new Vector3(0.42, 0.45, 1).normalize();
/** The same for a whole place, higher so that its walls do not hide what is inside. */
const FROM_ABOVE = new Vector3(0.12, 1.25, 1).normalize();
const UP = new Vector3(0, 1, 0);

/** Squares per side of the piece of a scene where the weather is shown. */
const WIDE = 5;
const BACKDROP = "#2f2823";

/** Effects that are kept ready: preparing one takes far longer than drawing it. */
const READY = 48;

/** Takes pictures of models, all with one renderer: browsers allow only a few of them. */
class Studio {
  private readonly renderer = new WebGLRenderer({ antialias: true, alpha: true });
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera();
  private readonly props = new Furniture();
  private readonly lights = new Lights(this.renderer, this.scene);

  /** The effects have a room of their own, dark enough for what shines and for what does not. */
  private readonly stage = new Scene();
  private readonly small = openAir(1, 1);
  private readonly wide = openAir(WIDE, WIDE);
  private readonly rooms = new Map<Effect, Effects>();
  private readonly floor = new Mesh(
    new CircleGeometry(1, 48).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: "#5a4e46", toneMapped: false }),
  );

  constructor() {
    this.stage.add(this.floor);
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.setClearColor(0x000000, 0);
    this.scene.add(this.props);
  }

  /** Draws a shot, from another side when it gets an angle, and gives where it is drawn. */
  shoot({ tokens, width, height, isPlace, isPortrait }: Shot, angle?: number): HTMLCanvasElement {
    const shown = tokens();
    const standings = arrange(shown);
    if (this.props.put(standings)) {
      this.lights.frame(...sidesOf(standings));
      this.lights.shine(shown, standings);
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.renderer.setSize(width, height, false);
    const isSomebody = standings.some(({ isFigure }) => isFigure);
    const from = (isPlace ? FROM_ABOVE : isSomebody ? FROM_THE_FRONT : FROM).clone();
    const corners = standings.flatMap((standing) =>
      cornersOf(isPortrait ? bustOf(standing) : standing).map(({ x, y, z }) => new Vector3(x, z, y)),
    );
    if (angle === undefined) this.aim(corners, width / height, from);
    else this.aim(around(corners), width / height, from.applyAxisAngle(UP, angle));
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement;
  }

  /** Draws an effect that never ends, as it is after some seconds. */
  film(effect: Effect, seconds: number, side: number): HTMLCanvasElement {
    const { renderer, stage } = this;
    const isWide = coversAll(effect);
    const middle = isWide ? WIDE / 2 : 0.5;
    const room = this.roomOf(effect, isWide, middle);
    for (const other of this.rooms.values()) other.visible = other === room;
    this.floor.position.set(middle, 0, middle);
    this.floor.scale.setScalar(isWide ? 3 : 0.8);
    room.tick(seconds * 1000);
    renderer.setSize(side, side, false);
    renderer.setClearColor(BACKDROP, 1);
    const reach = isWide ? 1.5 : 0.55;
    const high = isWide ? 2.4 : 1.15;
    const corners = [0, high].flatMap((y) =>
      [-reach, reach].flatMap((x) =>
        [-reach, reach].map((z) => new Vector3(middle + x, y, middle + z)),
      ),
    );
    this.aim(corners, 1, FROM.clone());
    renderer.render(stage, this.camera);
    renderer.setClearColor(0x000000, 0);
    return renderer.domElement;
  }

  /** Where an effect is, prepared the first time. Whoever has not been drawn for longest leaves. */
  private roomOf(effect: Effect, isWide: boolean, middle: number): Effects {
    let room = this.rooms.get(effect);
    if (!room) {
      room = new Effects(isWide ? this.wide : this.small);
      room.keep([{ id: "film", effect, at: { x: middle, y: middle, z: 0, side: 1, turn: -0.6 } }]);
      this.stage.add(room);
    }
    this.rooms.delete(effect);
    this.rooms.set(effect, room);
    const [oldest] = this.rooms;
    if (oldest && this.rooms.size > READY) {
      this.rooms.delete(oldest[0]);
      this.stage.remove(oldest[1]);
      oldest[1].dispose();
    }
    return room;
  }

  /** Fits everything into the picture. */
  private aim(corners: readonly Vector3[], ratio: number, from: Vector3): void {
    const { camera } = this;
    camera.position.copy(from);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    for (const corner of corners) corner.applyMatrix4(camera.matrixWorldInverse);
    const range = (pick: (corner: Vector3) => number) => {
      const all = corners.map(pick);
      return [Math.min(...all), Math.max(...all)] as const;
    };
    const [left, right] = range(({ x }) => x);
    const [bottom, top] = range(({ y }) => y);
    const [far, near] = range(({ z }) => z);
    const half = Math.max((right - left) / ratio, top - bottom) * 0.53;
    const [across, up] = [(left + right) / 2, (bottom + top) / 2];
    [camera.left, camera.right] = [across - half * ratio, across + half * ratio];
    [camera.bottom, camera.top] = [up - half, up + half];
    [camera.near, camera.far] = [-near - 1, -far + 1];
    camera.updateProjectionMatrix();
  }
}

/** Below this, somebody is wider than tall and has no bust: a wolf is seen whole. */
const TALL = 1.25;

/** The upper half of somebody who stands, which is what tells who it is. */
function bustOf(standing: Standing): Standing {
  const { min, max } = boxOf(standing.model);
  const [height, width] = [max.y - min.y, Math.max(max.x - min.x, max.z - min.z)];
  if (height < width * TALL && !/^npc-/.test(standing.token.model ?? "")) return standing;
  const half = Math.min(width, height * 0.5) / 2;
  const [x, z] = [(min.x + max.x) / 2, (min.z + max.z) / 2];
  const box = new Box3(
    new Vector3(x - half, max.y - height * 0.52, z - half * 0.6),
    new Vector3(x + half, max.y, z + half * 0.6),
  );
  return { ...standing, model: { ...standing.model, box } };
}

/** The points of a drum around some others, which looks as big from every side. */
function around(corners: readonly Vector3[]): Vector3[] {
  const [low, high] = [
    corners.reduce((least, corner) => least.clone().min(corner), new Vector3(9e9, 9e9, 9e9)),
    corners.reduce((most, corner) => most.clone().max(corner), new Vector3(-9e9, -9e9, -9e9)),
  ];
  const middle = low.clone().lerp(high, 0.5);
  const radius = Math.max(high.x - low.x, high.z - low.z) / 2;
  return Array.from({ length: 24 }, (_, index) => {
    const angle = (index * Math.PI) / 12;
    return [low.y, high.y].map(
      (y) => new Vector3(middle.x + Math.cos(angle) * radius, y, middle.z + Math.sin(angle) * radius),
    );
  }).flat();
}

function sidesOf(standings: readonly Standing[]): [columns: number, rows: number] {
  const corners = standings.flatMap(cornersOf);
  return [Math.max(1, ...corners.map(({ x }) => x)), Math.max(1, ...corners.map(({ y }) => y))];
}

export interface Shot {
  /** The same key always gives the same picture. */
  key: string;
  /** What is in it, from the corner of a scene of its own. */
  tokens(): readonly SeenToken[];
  width: number;
  height: number;
  isPlace?: boolean;
  /** Only the head and the shoulders of whoever is taller than wide. */
  isPortrait?: boolean;
}

let studio: Studio | undefined;
const open = () => (studio ??= new Studio());
const taken = new Map<string, string>();
const waiting = new Map<Shot, (picture: string | undefined) => void>();
let isWorking = false;

/** Waits for the models that somebody uploaded. */
const ready = (shot: Shot) =>
  Promise.all(shot.tokens().flatMap(({ figure }) => (figure ? [loadFigure(figure.assetId)] : [])));

/** One at a time, with a rest in between, so that the table keeps moving. */
async function work(): Promise<void> {
  const [next] = waiting;
  isWorking = Boolean(next);
  if (!next) return;
  const [shot, give] = next;
  let picture = taken.get(shot.key);
  if (!picture) {
    try {
      await ready(shot);
      picture = open().shoot(shot).toDataURL("image/webp", 0.9);
      taken.set(shot.key, picture);
    } catch (problem) {
      console.warn("There is no picture of", shot.key, problem);
      // Without WebGL, the emblem stays.
    }
  }
  // Whoever asked may have left while the model was loading.
  if (waiting.delete(shot)) give(picture);
  setTimeout(work);
}

/** Asks for a picture. The function that returns forgets it, when nobody waits for it any more. */
export function takePicture(shot: Shot, give: (picture: string | undefined) => void): () => void {
  waiting.set(shot, give);
  if (!isWorking) {
    isWorking = true;
    setTimeout(work);
  }
  return () => void waiting.delete(shot);
}

/** Milliseconds that the previews may take from each frame of the page. */
const BUDGET = 7;
/** A moment when every effect has something to see. */
const STILL = 2.2;
const films = new Map<HTMLCanvasElement, Effect>();
let rolling = 0;

function roll(now: number): void {
  rolling = films.size ? requestAnimationFrame(roll) : 0;
  const from = performance.now();
  for (const [canvas, effect] of films) {
    // To the end of the line, so that everyone gets a turn.
    films.delete(canvas);
    films.set(canvas, effect);
    if (!show(canvas, effect, now / 1000)) return;
    if (performance.now() - from > BUDGET) return;
    if ([...films.keys()][0] === canvas) return;
  }
}

function show(canvas: HTMLCanvasElement, effect: Effect, seconds: number): boolean {
  try {
    const drawn = open().film(effect, seconds, canvas.width);
    canvas.getContext("2d")?.drawImage(drawn, 0, 0);
    return true;
  } catch (problem) {
    films.clear();
    console.warn("The effects cannot be shown", problem);
    return false;
  }
}

/** Shows an effect as it moves on a square canvas, until the function that returns is called. */
export function film(effect: Effect, canvas: HTMLCanvasElement): () => void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    show(canvas, effect, STILL);
    return () => undefined;
  }
  films.set(canvas, effect);
  rolling ||= requestAnimationFrame(roll);
  return () => void films.delete(canvas);
}

/** Radians of each second that a model turns by itself. */
const SPIN = 0.55;

/** Shows a model from every side on a canvas. It turns by itself until somebody turns it. */
export function turntable(shot: Shot, canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  let [angle, last, frame] = [0, 0, 0];
  let isFree = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  let isGone = false;
  [canvas.width, canvas.height] = [shot.width, shot.height];
  const draw = () => {
    if (isGone) return;
    try {
      const drawn = open().shoot(shot, angle);
      context?.clearRect(0, 0, canvas.width, canvas.height);
      context?.drawImage(drawn, 0, 0);
    } catch (problem) {
      isGone = true;
      console.warn("There is no view of", shot.key, problem);
    }
  };
  const turn = (now: number) => {
    if (isGone) return;
    if (isFree) {
      angle += (Math.min(100, now - (last || now)) / 1000) * SPIN;
      draw();
      frame = requestAnimationFrame(turn);
    }
    last = now;
  };
  void ready(shot).then(() => {
    draw();
    frame = requestAnimationFrame(turn);
  });
  return {
    turn(by: number) {
      isFree = false;
      angle += by;
      draw();
    },
    stop() {
      isGone = true;
      cancelAnimationFrame(frame);
    },
  };
}
