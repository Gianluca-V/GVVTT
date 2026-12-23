import { OrthographicCamera, Scene, WebGLRenderer } from "three";
import { type Camera, SQUARE } from "../map/camera";
import { fogMapOf, lightMapOf, blank } from "../map/textures";
import { Effects, openAir } from "./Effects";
import { Reel } from "./reel";

/** Higher than anything that flies. */
const ABOVE = 1000;
/** Squares that something is drawn further up for each square that it rises. */
const LEAN = 0.55;

/** The effects of the 2D map, on a clear sheet over everything else. */
export class FlatEffects {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera();
  private readonly surroundings = openAir();
  readonly effects = new Effects(this.surroundings, LEAN);
  readonly reel = new Reel(this.effects, () => this.render());
  private view: { camera: Camera; width: number; height: number } | undefined;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true });
    this.renderer.setClearColor(0x000000, 0);
    this.camera.up.set(0, 0, -1);
    this.camera.near = 1;
    this.camera.far = ABOVE * 2;
    this.scene.add(this.effects);
  }

  setTable(
    { columns, rows }: { columns: number; rows: number },
    cover: Uint8Array | undefined,
    strength: number,
    lighting: Uint8ClampedArray | undefined,
  ): void {
    const { fogMap, fogSize, fogStrength, lightMap } = this.surroundings;
    fogMap.value.dispose();
    fogMap.value = fogMapOf(cover, columns, rows);
    fogSize.value.set(columns, rows);
    fogStrength.value = cover ? strength : 0;
    lightMap.value.dispose();
    lightMap.value = lighting ? lightMapOf(lighting, columns, rows) : blank();
  }

  look(camera: Camera, { width, height }: { width: number; height: number }): void {
    this.view = { camera, width, height };
    this.render();
  }

  private render(): void {
    if (!this.view) return;
    const { camera: seen, width, height } = this.view;
    if (width === 0 || height === 0) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    const square = SQUARE * seen.zoom;
    const [across, down] = [width / square / 2, height / square / 2];
    const [middle, front] = [-seen.x / square + across, -seen.y / square + down];
    const { camera } = this;
    [camera.left, camera.right, camera.top, camera.bottom] = [-across, across, down, -down];
    camera.position.set(middle, ABOVE, front);
    camera.lookAt(middle, 0, front);
    camera.updateProjectionMatrix();
    this.renderer.render(this.scene, camera);
  }

  dispose(): void {
    this.reel.stop();
    this.effects.dispose();
    this.surroundings.fogMap.value.dispose();
    this.surroundings.lightMap.value.dispose();
    this.renderer.dispose();
  }
}
