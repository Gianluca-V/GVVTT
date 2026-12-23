import { FOG_PRESETS, type FogStyle, type LightLevel, squaresOf } from "@gvvtt/rules";
import {
  Box3,
  Color,
  CylinderGeometry,
  DataTexture,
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
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { SeenScene, SeenToken } from "../table/model";
import { CLOUDS, cloudValues, timeOf } from "./clouds";
import { DETAIL } from "./fog";
import { BASE, Furniture, groundUnder, type Standing } from "./furnish";
import { extend, FLOOR_HEIGHT, gridUpTo, shadowSheet } from "./grid";
import { FINENESS } from "./lighting";
import { Lights } from "./lights3d";
import type { Bounds } from "./model3d";
import { axesOf, FIELD_OF_VIEW, type Orbit, type Place } from "./orbit";

// The same colors as in styles.css, which this drawing cannot read.
const OBSIDIAN = "#14100e";
const SLAB = "#4a403a";
const BONE = "#f3e6d3";
const PEDESTAL = "#2b2420";
/** The surface of the clouds has at most this many pieces per side. */
const FINEST = 400;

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
  private readonly lights: Lights;
  private readonly table = new Group();
  private readonly bases = new Group();
  private readonly model = new Group();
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
  // After the fog, which its materials take.
  private readonly props = new Furniture((material) => this.cover(material, "prop"));

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.renderer.toneMapping = NeutralToneMapping;
    this.lights = new Lights(this.renderer, this.scene);
    this.scene.background = new Color(OBSIDIAN);
    this.scene.add(this.table, this.bases, this.model, this.props);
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
    // The floor is as bright as its image, so what darkens it is a sheet with only the shadows.
    const sheet = shadowSheet("table-shadows", this.fog, {
      inputs: FOG_INPUTS,
      after: `${HIDDEN_PART}\ngl_FragColor.a *= 1.0 - hiddenPart;`,
    });
    const shadows = new Mesh(plane.clone(), sheet);
    shadows.name = "shadows";
    shadows.position.copy(floor.position);
    shadows.receiveShadow = true;
    this.table.add(shadows);
    this.lights.frame(columns, rows);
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
    sky: LightLevel = "bright",
  ): void {
    this.lights.setSky(sky);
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
    const shadows = this.table.getObjectByName("shadows");
    if (shadows) {
      shadows.position.y = this.lowest + 0.004;
      // A model brings its own floor.
      shadows.visible = bounds === undefined;
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** What stands on the grid under each token; its face is drawn by the page. */
  setTokens(tokens: readonly SeenToken[], standings: readonly Standing[]): void {
    disposeOf(this.bases);
    this.bases.clear();
    this.props.put(standings);
    this.lights.shine(tokens, standings);
    this.renderer.shadowMap.needsUpdate = true;
    const drawn = new Set(
      standings.flatMap(({ token, isFigure }) => (isFigure ? [] : [token.id])),
    );
    const figures = new Set(
      standings.flatMap(({ token, isFigure }) => (isFigure ? [token.id] : [])),
    );
    for (const { id, position, size, color, hidden } of tokens) {
      if (drawn.has(id)) continue;
      const side = squaresOf(size);
      const [x, y] = [position.x + side / 2, position.y + side / 2];
      const height = groundUnder(standings, { x, y, elevation: position.elevation });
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
      add(side * 0.42, BASE - 0.01, height, color);
      // Under a figure only a ring keeps the color, so that the figure stands out.
      if (figures.has(id)) add(side * 0.36, BASE, height, PEDESTAL);
      if (position.elevation === 0) continue;
      // Off the ground, a post and a mark tell which squares are under it.
      add(0.035, Math.abs(height), Math.min(0, height), BONE);
      add(side * 0.2, 0.05, 0, BONE);
    }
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
    this.props.dispose();
    this.props.removeFromParent();
    disposeOf(this.scene);
    this.fog.fogMap.value.dispose();
    this.fog.lightMap.value.dispose();
    this.lights.dispose();
    this.renderer.dispose();
  }

  /**
   * Draws the grid and the fog on a material. The grid follows every surface of a model that looks
   * upwards, but only the floors among the props. A covered floor is painted with the color of the
   * fog, and anything that stands on a covered square is cut away, so players cannot see what is
   * there.
   */
  private cover(material: Material, how: "paint" | "cut" | "prop"): void {
    extend(material, `table-${how}`, this.fog, {
      inputs: FOG_INPUTS,
      before: `${HIDDEN_PART}\n${how === "paint" ? "" : "if (hiddenPart > 0.99) discard;"}`,
      after: [LAMPLIGHT, gridUpTo(how === "prop" ? FLOOR_HEIGHT : undefined), FOG].join("\n"),
    });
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

const FOG_INPUTS = /* glsl */ `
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

const LAMPLIGHT = /* glsl */ `
  if (!outside) {
    vec4 lamplight = texture2D(lightMap, fogAt);
    gl_FragColor.rgb = gl_FragColor.rgb * (1.0 - lamplight.a) + lamplight.rgb;
  }
`;

const FOG = /* glsl */ `
  if (hiddenPart > 0.0) {
    float billow = fogClouds > 0.0 ? cloudAt(vTable.xz) : 0.45;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, cloudColor(billow, covered), hiddenPart);
  }
`;
