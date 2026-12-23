import { Box3, NeutralToneMapping, OrthographicCamera, Scene, Vector3, WebGLRenderer } from "three";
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

/** Takes pictures of models, all with one renderer: browsers allow only a few of them. */
class Studio {
  private readonly renderer = new WebGLRenderer({ antialias: true, alpha: true });
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera();
  private readonly props = new Furniture();
  private readonly lights = new Lights(this.renderer, this.scene);

  constructor() {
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
