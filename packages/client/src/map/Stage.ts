import { FOG_PRESETS, type FogStyle, squaresOf } from "@gvvtt/rules";
import {
  AmbientLight,
  Box3,
  Color,
  CylinderGeometry,
  DataTexture,
  DirectionalLight,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  MeshDistanceMaterial,
  MeshStandardMaterial,
  LinearFilter,
  type Material,
  NeutralToneMapping,
  type Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  RedFormat,
  RGBAFormat,
  RGBADepthPacking,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { SeenScene, SeenToken } from "../table/model";
import { CLOUDS, cloudValues, timeOf } from "./clouds";
import { DETAIL } from "./fog";
import { FINENESS, glowsOf } from "./lighting";
import type { Bounds } from "./model3d";
import { axesOf, FIELD_OF_VIEW, type Orbit, type Place } from "./orbit";

// The same colors as in styles.css, which this drawing cannot read.
const OBSIDIAN = "#14100e";
const SLAB = "#4a403a";
const BONE = "#f3e6d3";
const FEET_PER_SQUARE = 5;
/** The surface of the clouds has at most this many pieces per side. */
const FINEST = 400;
/** Lamps that shine on the model. A fixed number, because every change of it compiles again. */
const LAMPS = 6;
/** Those that also cast shadows, which cost six drawings each. */
const SHADOWS = 2;

/** The grid has its rows towards the viewer and its heights upwards, as three.js expects. */
const toWorld = ({ x, y, z }: Place) => new Vector3(x, z, y);

export async function loadModel(url: string): Promise<Object3D> {
  const { scene } = await new GLTFLoader().loadAsync(url);
  // The table brings its own light and its own point of view.
  const extras: Object3D[] = [];
  scene.traverse((part) => {
    if ("isLight" in part || "isCamera" in part) extras.push(part);
  });
  for (const part of extras) part.removeFromParent();
  return scene;
}

export function boundsOf(model: Object3D): Bounds | undefined {
  const box = new Box3().setFromObject(model);
  if (box.isEmpty()) return undefined;
  const { min, max } = box;
  return { min: { x: min.x, y: min.z, z: min.y }, max: { x: max.x, y: max.z, z: max.y } };
}

/** Frees the memory that a part of the scene uses in the graphics card. */
export function disposeOf(root: Object3D): void {
  root.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    part.geometry.dispose();
    part.customDepthMaterial?.dispose();
    part.customDistanceMaterial?.dispose();
    for (const material of [part.material].flat() as Material[]) {
      for (const value of Object.values(material)) if (value instanceof Texture) value.dispose();
      material.dispose();
    }
  });
}

/** The three-dimensional drawing of a scene. It draws only when it is told to. */
export class Stage {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FIELD_OF_VIEW);
  private readonly sun = new DirectionalLight("#fff4e2", 2.2);
  private readonly surroundings: Texture;
  private readonly table = new Group();
  private readonly bases = new Group();
  private readonly model = new Group();
  private readonly lamps = Array.from({ length: LAMPS }, (_, index) => {
    const lamp = new PointLight("#ffffff", 0, 1, 1.4);
    lamp.castShadow = index < SHADOWS;
    lamp.shadow.mapSize.set(512, 512);
    lamp.shadow.bias = -0.004;
    lamp.shadow.normalBias = 0.04;
    return lamp;
  });
  private clouds: Mesh | undefined;
  private view: Parameters<Stage["render"]> | undefined;
  private lowest = 0;
  private floors = 0;
  private readonly fog = {
    fogMap: { value: new DataTexture(new Uint8Array([255]), 1, 1, RedFormat) },
    fogSize: { value: new Vector2(1, 1) },
    fogColor: { value: new Vector3() },
    fogClouds: { value: 0 },
    fogScale: { value: 1 },
    fogGlow: { value: 0 },
    fogMemory: { value: 0 },
    fogTime: { value: 0 },
    fogHeight: { value: 0 },
    /** How much of a covered square is hidden: everything for players, a part for the GM. */
    fogStrength: { value: 0 },
    lightMap: { value: blank() },
  };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    const generator = new PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.surroundings = generator.fromScene(room, 0.04).texture;
    room.dispose();
    generator.dispose();
    this.scene.background = new Color(OBSIDIAN);
    this.scene.environment = this.surroundings;
    this.scene.environmentIntensity = 0.45;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(new AmbientLight("#f3ece4", 0.5), this.sun, this.sun.target);
    this.scene.add(this.table, this.bases, this.model, ...this.lamps);
  }

  /** The floor of the scene: its image, or a plain slab. */
  async setFloor({ columns, rows }: SeenScene, imageUrl: string | undefined): Promise<void> {
    const turn = ++this.floors;
    const image = imageUrl ? await new TextureLoader().loadAsync(imageUrl) : undefined;
    // Another floor was asked for while the image was loading.
    if (turn !== this.floors) return image?.dispose();
    if (image) {
      image.colorSpace = SRGBColorSpace;
      image.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    }
    disposeOf(this.table);
    this.table.clear();

    const plane = new PlaneGeometry(columns, rows).rotateX(-Math.PI / 2);
    const ground = new MeshBasicMaterial({
      ...(image ? { map: image } : { color: SLAB }),
      toneMapped: false,
      side: DoubleSide,
    });
    this.cover(ground, "paint");
    const floor = new Mesh(plane, ground);
    floor.name = "floor";
    floor.position.set(columns / 2, 0, rows / 2);
    this.table.add(floor);

    const size = Math.max(columns, rows);
    this.sun.target.position.set(columns / 2, 0, rows / 2);
    this.sun.position.set(columns / 2 - size * 0.5, size, rows / 2 + size * 0.35);
    const { camera } = this.sun.shadow;
    [camera.left, camera.right, camera.top, camera.bottom] = [-size, size, size, -size];
    [camera.near, camera.far] = [0.1, size * 3];
    camera.updateProjectionMatrix();
    this.layDown();
  }

  setFog(
    { columns, rows }: Pick<SeenScene, "columns" | "rows">,
    cover: Uint8Array | undefined,
    style: FogStyle = FOG_PRESETS.dark,
    seeThrough = false,
  ): void {
    const map = cover
      ? new DataTexture(cover, columns * DETAIL, rows * DETAIL, RedFormat)
      : new DataTexture(new Uint8Array([0]), 1, 1, RedFormat);
    map.minFilter = map.magFilter = LinearFilter;
    // Rows of any length: by default, each one has to measure a multiple of four.
    map.unpackAlignment = 1;
    map.needsUpdate = true;
    this.fog.fogMap.value.dispose();
    this.fog.fogMap.value = map;
    this.fog.fogSize.value.set(columns, rows);
    const { fogColor, ...values } = cloudValues(style);
    this.fog.fogColor.value.set(...fogColor);
    for (const [name, value] of Object.entries(values)) {
      this.fog[name as keyof typeof values].value = value;
    }
    this.fog.fogTime.value = timeOf(style);
    this.fog.fogHeight.value = style.height;
    this.fog.fogStrength.value = cover ? (seeThrough ? style.gmOpacity / 100 : 1) : 0;
    this.raiseClouds(columns, rows);
    if (this.clouds) this.clouds.visible = cover !== undefined && style.height > 0;
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** The night and the lamps, laid over everything that stands on the table. */
  setLighting(
    { columns, rows }: Pick<SeenScene, "columns" | "rows">,
    picture: Uint8ClampedArray<ArrayBuffer> | undefined,
  ): void {
    this.fog.lightMap.value.dispose();
    this.fog.lightMap.value = picture ? lightMapOf(picture, columns, rows) : blank();
  }

  /** A sheet over the whole scene that rises in billows wherever nothing was ever seen. */
  private raiseClouds(columns: number, rows: number): void {
    const { width, height } = (this.clouds?.geometry as PlaneGeometry | undefined)?.parameters ?? {};
    if (width === columns && height === rows) return;
    if (this.clouds) {
      disposeOf(this.clouds);
      this.clouds.removeFromParent();
    }
    const pieces = (side: number) => Math.min(FINEST, side * DETAIL);
    this.clouds = new Mesh(
      new PlaneGeometry(columns, rows, pieces(columns), pieces(rows)).rotateX(-Math.PI / 2),
      new ShaderMaterial({
        uniforms: this.fog,
        vertexShader: BILLOWS,
        fragmentShader: BILLOW_COLOR,
        transparent: true,
        side: DoubleSide,
      }),
    );
    this.clouds.position.set(columns / 2, 0, rows / 2);
    // The shader moves the sheet, so its flat shape says nothing about what is on the screen.
    this.clouds.frustumCulled = false;
    this.scene.add(this.clouds);
  }

  /** Draws the same view again with the clouds of another moment. */
  moveClouds(time: number): void {
    this.fog.fogTime.value = time;
    if (this.view) this.render(...this.view);
  }

  setModel(model: Object3D | undefined): void {
    for (const part of [...this.model.children]) {
      disposeOf(part);
      part.removeFromParent();
    }
    if (!model) return;
    model.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      part.castShadow = part.receiveShadow = true;
      const materials = [part.material].flat() as MeshStandardMaterial[];
      for (const material of materials) this.cover(material, "cut");
      // Without this, the shadow of a covered wall would tell players that it is there.
      const { map, alphaTest, side } = materials[0] ?? new MeshStandardMaterial();
      const shadow = new MeshDepthMaterial({
        depthPacking: RGBADepthPacking,
        map: map ?? null,
        alphaTest,
        side,
      });
      this.cover(shadow, "cut");
      part.customDepthMaterial = shadow;
      const lampShadow = new MeshDistanceMaterial({ map: map ?? null, alphaTest, side });
      this.cover(lampShadow, "cut");
      part.customDistanceMaterial = lampShadow;
    });
    this.model.add(model);
  }

  placeModel({ map3d }: SeenScene): void {
    if (map3d) {
      const { scale, rotation, offset } = map3d;
      this.model.scale.setScalar(scale);
      this.model.rotation.y = (-rotation * Math.PI) / 180;
      this.model.position.copy(toWorld(offset));
    }
    this.layDown();
  }

  /** The floor goes under the model, so that it never shows through it. */
  private layDown(): void {
    this.model.updateMatrixWorld(true);
    const bounds = this.model.children.length ? boundsOf(this.model) : undefined;
    this.lowest = bounds ? Math.min(0, bounds.min.z) - 0.02 : 0;
    const floor = this.table.getObjectByName("floor");
    if (floor) floor.position.y = this.lowest;
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** What stands on the grid under each token; its face is drawn by the page. */
  setTokens(tokens: readonly SeenToken[]): void {
    disposeOf(this.bases);
    this.bases.clear();
    this.light(tokens);
    for (const { position, size, color, hidden } of tokens) {
      const side = squaresOf(size);
      const height = position.elevation / FEET_PER_SQUARE;
      const [x, y] = [position.x + side / 2, position.y + side / 2];
      const add = (radius: number, thick: number, z: number, tint: string) => {
        const base = new Mesh(
          new CylinderGeometry(radius, radius, thick, 48),
          new MeshBasicMaterial({
            color: tint,
            toneMapped: false,
            transparent: hidden,
            opacity: hidden ? 0.5 : 1,
          }),
        );
        base.position.copy(toWorld({ x, y, z: z + thick / 2 }));
        this.bases.add(base);
      };
      add(side * 0.46, 0.06, height, OBSIDIAN);
      add(side * 0.4, 0.08, height, color);
      if (height === 0) continue;
      // Off the ground, a post and a mark tell which squares are under it.
      add(0.035, Math.abs(height), Math.min(0, height), BONE);
      add(side * 0.2, 0.05, 0, BONE);
    }
  }

  /** The lamps that reach farthest shine on the model; the floor has its own drawing of them all. */
  private light(tokens: readonly SeenToken[]): void {
    const lit = tokens
      .flatMap((token) => glowsOf([token]).map((glow) => ({ glow, token })))
      .sort((a, b) => b.glow.bright + b.glow.dim - (a.glow.bright + a.glow.dim));
    for (const [index, lamp] of this.lamps.entries()) {
      const { glow, token } = lit[index] ?? {};
      lamp.intensity = glow ? 6 : 0;
      if (!glow || !token) continue;
      const z = token.position.elevation / FEET_PER_SQUARE + Math.max(0.6, glow.body * 1.4);
      lamp.position.copy(toWorld({ x: glow.x, y: glow.y, z }));
      lamp.distance = glow.body + glow.bright + glow.dim;
      const [red, green, blue] = glow.color;
      lamp.color.setRGB(red / 255, green / 255, blue / 255, SRGBColorSpace);
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  render(orbit: Orbit, { width, height }: { width: number; height: number }): void {
    if (width === 0 || height === 0) return;
    this.view = [orbit, { width, height }];
    const { eye, forward, right, up } = axesOf(orbit);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.near = Math.max(0.05, orbit.distance / 100);
    this.camera.far = orbit.distance * 10 + 500;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(toWorld(eye));
    const back = toWorld(forward).negate();
    this.camera.setRotationFromMatrix(new Matrix4().makeBasis(toWorld(right), toWorld(up), back));
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    disposeOf(this.scene);
    this.fog.fogMap.value.dispose();
    this.fog.lightMap.value.dispose();
    for (const lamp of this.lamps) lamp.dispose();
    this.surroundings.dispose();
    this.sun.dispose();
    this.renderer.dispose();
  }

  /**
   * Draws the grid and the fog on a material. The grid follows every surface that looks upwards,
   * whatever its height. A covered floor is painted with the color of the fog, and anything that
   * stands on a covered square is cut away, so players cannot see what is there.
   */
  private cover(material: Material, how: "paint" | "cut"): void {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.fog);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vTable;")
        .replace("#include <project_vertex>", `#include <project_vertex>\n${ON_TABLE}`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${FOG_INPUTS}`)
        .replace(
          "#include <clipping_planes_fragment>",
          `#include <clipping_planes_fragment>
          ${HIDDEN_PART}
          ${how === "cut" ? "if (hiddenPart > 0.99) discard;" : ""}`,
        )
        .replace("#include <colorspace_fragment>", `#include <colorspace_fragment>\n${GRID_AND_FOG}`);
    };
    material.customProgramCacheKey = () => `table-${how}`;
  }
}

function blank(): DataTexture {
  const map = new DataTexture(new Uint8Array(4), 1, 1, RGBAFormat);
  map.needsUpdate = true;
  return map;
}

/** With its colors already multiplied by their opacity, so that they mix well between points. */
function lightMapOf(picture: Uint8ClampedArray, columns: number, rows: number): DataTexture {
  const points = new Uint8Array(picture.length);
  for (let at = 0; at < picture.length; at += 4) {
    const opacity = picture[at + 3] ?? 0;
    for (let part = 0; part < 3; part++) {
      points[at + part] = Math.round(((picture[at + part] ?? 0) * opacity) / 255);
    }
    points[at + 3] = opacity;
  }
  const map = new DataTexture(points, columns * FINENESS, rows * FINENESS, RGBAFormat);
  map.minFilter = map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

const ON_TABLE = /* glsl */ `
  vec4 onTable = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    onTable = instanceMatrix * onTable;
  #endif
  vTable = (modelMatrix * onTable).xyz;
`;

const FOG_INPUTS = /* glsl */ `
  varying vec3 vTable;
  uniform sampler2D fogMap;
  uniform vec2 fogSize;
  uniform float fogStrength;
  uniform sampler2D lightMap;
  ${CLOUDS}
`;

const BILLOWS = /* glsl */ `
  varying vec2 place;
  uniform sampler2D fogMap;
  uniform vec2 fogSize;
  uniform float fogHeight;
  ${CLOUDS}
  void main() {
    place = position.xz + fogSize * 0.5;
    float unknown = unknownPart(texture2D(fogMap, place / fogSize).r);
    // Down to the floor at the border of the scene, so that nobody looks under the sheet.
    vec2 inside = min(place, fogSize - place);
    float border = smoothstep(0.0, 0.8, min(inside.x, inside.y));
    float billow = unknown > 0.0 ? cloudAt(place) : 0.0;
    vec3 raised = position;
    raised.y += 0.02 + fogHeight * unknown * border * (0.35 + 0.65 * billow);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(raised, 1.0);
  }
`;

const BILLOW_COLOR = /* glsl */ `
  varying vec2 place;
  uniform sampler2D fogMap;
  uniform vec2 fogSize;
  uniform float fogStrength;
  ${CLOUDS}
  void main() {
    float covered = texture2D(fogMap, place / fogSize).r;
    float unknown = unknownPart(covered);
    if (unknown < 0.02) discard;
    float billow = fogClouds > 0.0 ? cloudAt(place) : 0.45;
    gl_FragColor = vec4(cloudColor(billow, covered), unknown * fogStrength);
  }
`;

const HIDDEN_PART = /* glsl */ `
  vec2 fogAt = vTable.xz / fogSize;
  bool outside = any(lessThan(fogAt, vec2(0.0))) || any(greaterThan(fogAt, vec2(1.0)));
  float covered = outside ? 1.0 : texture2D(fogMap, fogAt).r;
  float hiddenPart = fogStrength * covered;
`;

/** Lines keep their width on the screen, and fade where the squares are too small to count. */
const GRID_AND_FOG = /* glsl */ `
  if (!outside) {
    vec4 lamplight = texture2D(lightMap, fogAt);
    gl_FragColor.rgb = gl_FragColor.rgb * (1.0 - lamplight.a) + lamplight.rgb;
  }
  vec2 squareStep = max(fwidth(vTable.xz), vec2(0.00001));
  vec2 toLine = abs(fract(vTable.xz - 0.5) - 0.5) / squareStep;
  float gridLine = 1.0 - smoothstep(0.6, 1.6, min(toLine.x, toLine.y));
  gridLine *= 1.0 - smoothstep(0.08, 0.2, max(squareStep.x, squareStep.y));
  vec3 surface = normalize(cross(dFdx(vTable), dFdy(vTable)));
  if (outside || abs(surface.y) < 0.7) gridLine = 0.0;
  float brightness = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  vec3 gridColor = brightness > 0.3 ? vec3(0.078, 0.063, 0.055) : vec3(0.953, 0.902, 0.827);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, gridColor, gridLine * 0.35);
  if (hiddenPart > 0.0) {
    float billow = fogClouds > 0.0 ? cloudAt(vTable.xz) : 0.45;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, cloudColor(billow, covered), hiddenPart);
  }
`;
