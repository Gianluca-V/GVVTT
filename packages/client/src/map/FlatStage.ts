import type { LightLevel } from "@gvvtt/rules";
import {
  Mesh,
  NeutralToneMapping,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  Vector2,
  WebGLRenderer,
} from "three";
import type { SeenToken } from "../table/model";
import { type Camera, SQUARE } from "./camera";
import { Furniture, type Standing } from "./furnish";
import { extend, FLOOR_HEIGHT, gridUpTo, shadowSheet } from "./grid";
import { Lights } from "./lights3d";

/** Higher than anything that stands on the map. */
const ABOVE = 1000;

/** The models of the 2D map: the same as in 3D, seen from right above, on a clear sheet. */
export class FlatStage {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera();
  private readonly size = { value: new Vector2(1, 1) };
  private readonly lights: Lights;
  private readonly props = new Furniture((material) =>
    extend(material, "flat", { mapSize: this.size }, {
      inputs: "uniform vec2 mapSize;",
      after: `
        bool outside = any(lessThan(vTable.xz, vec2(0.0))) || any(greaterThan(vTable.xz, mapSize));
        ${gridUpTo(FLOOR_HEIGHT)}`,
    }),
  );
  /** The floor is the image under this drawing: here there are only the shadows on it. */
  private readonly shadows = new Mesh(
    new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    shadowSheet("flat-shadows"),
  );

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.setClearColor(0x000000, 0);
    this.lights = new Lights(this.renderer, this.scene);
    this.camera.up.set(0, 0, -1);
    this.camera.near = 1;
    this.camera.far = ABOVE * 2;
    this.shadows.receiveShadow = true;
    this.scene.add(this.shadows, this.props);
  }

  setFloor(columns: number, rows: number, sky: LightLevel): void {
    this.size.value.set(columns, rows);
    this.shadows.scale.set(columns, 1, rows);
    this.shadows.position.set(columns / 2, 0.004, rows / 2);
    this.lights.frame(columns, rows);
    this.lights.setSky(sky);
    this.renderer.shadowMap.needsUpdate = true;
  }

  setTokens(tokens: readonly SeenToken[], standings: readonly Standing[]): void {
    this.props.put(standings);
    this.lights.shine(tokens, standings);
    this.renderer.shadowMap.needsUpdate = true;
  }

  render({ x, y, zoom }: Camera, { width, height }: { width: number; height: number }): void {
    if (width === 0 || height === 0) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    const square = SQUARE * zoom;
    const [across, down] = [width / square / 2, height / square / 2];
    const [middle, front] = [-x / square + across, -y / square + down];
    const { camera } = this;
    [camera.left, camera.right, camera.top, camera.bottom] = [-across, across, down, -down];
    camera.position.set(middle, ABOVE, front);
    camera.lookAt(middle, 0, front);
    camera.updateProjectionMatrix();
    this.renderer.render(this.scene, camera);
  }

  dispose(): void {
    this.props.dispose();
    this.shadows.geometry.dispose();
    this.shadows.material.dispose();
    this.lights.dispose();
    this.renderer.dispose();
  }
}
