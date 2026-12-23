import { NeutralToneMapping, OrthographicCamera, Scene, Vector3, WebGLRenderer } from "three";
import type { SeenToken } from "../table/model";
import { arrange, cornersOf, Furniture, type Standing } from "./furnish";
import { Lights } from "./lights3d";

/** From where a picture is taken: over the right shoulder of whoever looks from the south. */
const FROM = new Vector3(0.45, 0.8, 1).normalize();
/** The same for a whole place, higher so that its walls do not hide what is inside. */
const FROM_ABOVE = new Vector3(0.12, 1.25, 1).normalize();

/** Takes pictures of models, all with one renderer: browsers allow only a few of them. */
class Studio {
  private readonly renderer = new WebGLRenderer({ antialias: true, alpha: true });
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera();
  private readonly props = new Furniture();
  private readonly lights = new Lights(this.renderer, this.scene);

  constructor() {
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.setClearColor(0x000000, 0);
    this.scene.add(this.props);
  }

  shoot(tokens: readonly SeenToken[], width: number, height: number, isPlace: boolean): string {
    const standings = arrange(tokens);
    this.props.put(standings);
    this.lights.frame(...sidesOf(standings));
    this.lights.shine(tokens, standings);
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.setSize(width, height, false);
    this.aim(standings, width / height, isPlace ? FROM_ABOVE : FROM);
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL("image/webp", 0.9);
  }

  /** Fits everything into the picture. */
  private aim(standings: readonly Standing[], ratio: number, from: Vector3): void {
    const { camera } = this;
    const corners = standings.flatMap((standing) =>
      cornersOf(standing).map(({ x, y, z }) => new Vector3(x, z, y)),
    );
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
}

let studio: Studio | undefined;
const taken = new Map<string, string>();
const waiting = new Map<Shot, (picture: string | undefined) => void>();
let isWorking = false;

export const takenOf = (key: string): string | undefined => taken.get(key);

/** One at a time, with a rest in between, so that the table keeps moving. */
function work(): void {
  const [next] = waiting;
  isWorking = Boolean(next);
  if (!next) return;
  const [shot, give] = next;
  waiting.delete(shot);
  let picture = taken.get(shot.key);
  if (!picture) {
    try {
      studio ??= new Studio();
      picture = studio.shoot(shot.tokens(), shot.width, shot.height, shot.isPlace ?? false);
      taken.set(shot.key, picture);
    } catch (problem) {
      console.warn("There is no picture of", shot.key, problem);
      // Without WebGL, the emblem stays.
    }
  }
  give(picture);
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
