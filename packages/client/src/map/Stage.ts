import { FOG_PRESETS, type FogStyle, type Grid, type LightLevel, squaresOf } from "@gvvtt/rules";
import {
  Box3,
  BoxGeometry,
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
  type Material,
  NeutralToneMapping,
  type Object3D,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  RedFormat,
  RGBADepthPacking,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
  Vector4,
  VideoTexture,
  WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { isParticles, type SeenScene, type SeenToken } from "../table/model";
import { type Camera, SQUARE } from "./camera";
import { CLOUDS, cloudValues, timeOf } from "./clouds";
import { DETAIL } from "./fog";
import { Effects } from "../effects/Effects";
import { keptOf, spotOf } from "../effects/places";
import { Reel } from "../effects/reel";
import type { Spot } from "../effects/types";
import { blank, paintFog, paintLight } from "./textures";
import { BASE, Furniture, groundUnder, type Standing } from "./furnish";
import { extend, FLOOR_HEIGHT, GRID_INK, GRID_INPUTS, gridUpTo, shadowSheet } from "./grid";
import { Keeper } from "./keep";
import { Lights, type Spread } from "./lights3d";
import { colorOf } from "./lighting";
import { isVideo, type SeenLayer } from "./places";
import { fitTo, prepare } from "./renderer";
import type { Bounds } from "./model3d";
import { axesOf, FIELD_OF_VIEW, type Orbit, type Place } from "./orbit";

// The same colors as in styles.css, which this drawing cannot read.
const OBSIDIAN = "#14100e";
const SLAB = "#4a403a";
const BONE = "#f3e6d3";
const PEDESTAL = "#2b2420";
/** The surface of the clouds has at most this many pieces per side. */
const FINEST = 400;
/** Higher than anything that stands on the map. */
const ABOVE = 1000;
/** From this part on, what is covered is cut away: see `cover`. */
const CUT = 0.99;

/** From where the map is seen: from any side, or from right above as a sheet over its image. */
export type View = { orbit: Orbit } | { camera: Camera };

/** One square of floor, and a round base of one square: whoever uses them makes them bigger. */
const PLANE = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const DISC = new CylinderGeometry(1, 1, 1, 48);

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

/** An image, or a video that plays without sound for as long as somebody looks at it. */
async function loadPicture(url: string): Promise<Texture> {
  if (!isVideo(url)) return new TextureLoader().loadAsync(url);
  const video = document.createElement("video");
  Object.assign(video, { muted: true, loop: true, playsInline: true, src: url });
  await new Promise((resolve, reject) => {
    video.addEventListener("loadeddata", resolve, { once: true });
    video.addEventListener("error", reject, { once: true });
  });
  await video.play().catch(() => undefined);
  return new VideoTexture(video);
}

function dropPicture(picture: Texture | null | undefined): void {
  if (picture instanceof VideoTexture) (picture.image as HTMLVideoElement).pause();
  picture?.dispose();
}

/** A layer as it lies on the table. */
export type LaidLayer = SeenLayer & { url: string; opacity: number };

interface Sheet {
  mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  url: string;
}

/** Squares over the floor of the layers that are above the tokens. */
const ROOF = 2.2;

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

/**
 * The drawing of the models of a scene, in perspective or seen from right above over the image of
 * the 2D map. Both views share it, because its models, its shaders and its lights are the same. It
 * draws only when it is told to, and only if something changed.
 */
export class Stage {
  readonly canvas = document.createElement("canvas");
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly perspective = new PerspectiveCamera(FIELD_OF_VIEW);
  private readonly above = new OrthographicCamera();
  private readonly lights: Lights;
  private readonly table = new Group();
  private readonly sheets = new Map<string, Sheet>();
  private readonly bases = new Group();
  private readonly model = new Group();
  private readonly background = new Color(OBSIDIAN);
  private readonly ground = new MeshBasicMaterial({
    color: SLAB,
    toneMapped: false,
    side: DoubleSide,
  });
  /** The floor of the scenes that have an image. */
  private readonly picture = new MeshBasicMaterial({
    map: blank(),
    toneMapped: false,
    side: DoubleSide,
  });
  private readonly floor = new Mesh<PlaneGeometry, MeshBasicMaterial>(PLANE, this.ground);
  private clouds: Mesh<PlaneGeometry, ShaderMaterial> | undefined;
  private view: Parameters<Stage["render"]> | undefined;
  /** Something changed since the last picture. */
  private isStale = true;
  private isSolid = false;
  private sceneId = "";
  private image: string | undefined;
  private floors = 0;
  /** The model that is on the table, and the one that is on its way. */
  private modelUrl: string | undefined;
  private preparing: Promise<void> | undefined;
  /** Whether the first picture can be drawn without stopping the page. */
  isReady = false;
  /** What the fog cuts away, for whoever cannot see through it. */
  private cut: Uint8Array | undefined;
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
    gridShape: { value: 0 },
    gridInk: { value: new Vector4(0, 0, 0, GRID_INK) },
  };
  // After the fog, which its materials take.
  private readonly props = new Furniture((material) => this.cover(material, "prop"));

  readonly effects = new Effects(this.fog);
  readonly reel = new Reel(this.effects, () => this.redraw());
  private standings: readonly Standing[] = [];
  private readonly discs = new Map<string, MeshBasicMaterial>();

  private readonly billows = new ShaderMaterial({
    uniforms: this.fog,
    vertexShader: BILLOWS,
    fragmentShader: BILLOW_COLOR,
    transparent: true,
    side: DoubleSide,
  });
  /** The floor is as bright as its image, so what darkens it is a sheet with only the shadows. */
  private readonly shadows = new Mesh(
    PLANE,
    shadowSheet("table-shadows", this.fog, {
      inputs: FOG_INPUTS,
      after: `${HIDDEN_PART}\ngl_FragColor.a *= 1.0 - hiddenPart;`,
    }),
  );

  constructor() {
    const { canvas } = this;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.setClearColor(0x000000, 0);
    this.lights = new Lights(this.renderer, this.scene);
    this.above.up.set(0, 0, -1);
    this.above.near = 1;
    this.above.far = ABOVE * 2;
    for (const material of [this.ground, this.picture]) this.cover(material, "paint");
    this.floor.visible = false;
    this.shadows.receiveShadow = true;
    this.table.add(this.floor);
    this.scene.add(this.table, this.shadows, this.bases, this.model, this.props, this.effects);
  }

  /** Begins to show a scene in one of the views, without anything of the scene before it. */
  open(sceneId: string, isSolid: boolean): void {
    if (sceneId !== this.sceneId) {
      this.sceneId = sceneId;
      this.floors++;
      this.image = undefined;
      this.floor.visible = false;
      this.setModel(undefined, undefined);
      this.setLayers([]);
      this.close();
      this.lights.cast();
    }
    if (isSolid !== this.isSolid) {
      this.isSolid = isSolid;
      this.scene.background = isSolid ? this.background : null;
      if (!isSolid) this.close();
      // The model of the scene, and what its fog cuts, are only in one of the views.
      if (this.model.children.length || this.cut) this.lights.cast();
    }
    for (const part of [this.table, this.bases, this.model, this.effects]) part.visible = isSolid;
    if (this.clouds) this.clouds.visible = false;
    this.layDown();
    this.isStale = true;
  }

  /** Nothing goes on moving when nobody looks at it. */
  close(): void {
    this.reel.stop();
    this.effects.clear();
  }

  /**
   * Prepares the shaders of everything that can be on the table while the page goes on. Otherwise
   * the page would stop for seconds, and again for each thing that was not there before.
   */
  prepare(): Promise<void> {
    if (this.preparing) return this.preparing;
    const samples = this.props.samples(new BoxGeometry());
    samples.add(
      new Mesh(DISC, this.discOf(BONE, false)),
      new Mesh(DISC, this.discOf(BONE, true)),
      new Mesh(PLANE, this.ground),
      new Mesh(PLANE, this.picture),
      new Mesh(PLANE, this.billows),
      new Mesh(PLANE, this.shadows.material),
    );
    this.preparing = prepare(this.renderer, samples, this.perspective, this.scene).then(() => {
      this.isReady = true;
      // Magic comes later, if it does.
      void prepare(this.renderer, this.effects.samples(), this.perspective, this.scene);
    });
    return this.preparing;
  }

  /** The floor of the scene: its image, or a plain slab. */
  async setFloor({ columns, rows }: SeenScene, url: string | undefined): Promise<void> {
    this.measure(columns, rows);
    const turn = ++this.floors;
    if (this.floor.visible && url === this.image) return;
    const image = url ? await loadPicture(url) : undefined;
    // Another floor was asked for while the image was loading.
    if (turn !== this.floors) return dropPicture(image);
    if (image) {
      image.colorSpace = SRGBColorSpace;
      image.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    }
    if (image) {
      dropPicture(this.picture.map);
      this.picture.map = image;
    }
    this.floor.material = image ? this.picture : this.ground;
    this.image = url;
    this.floor.visible = true;
    this.isStale = true;
  }

  /** The lines over the floor, as the scene wants them. */
  setGrid(grid: Grid | undefined): void {
    const { gridShape, gridInk } = this.fog;
    gridShape.value = { square: 0, hex: 1, none: 2 }[grid?.shape ?? "square"];
    const [red, green, blue] = colorOf(grid?.color ?? "#000000");
    const strength = grid?.opacity ?? Math.abs(GRID_INK);
    gridInk.value.set(red / 255, green / 255, blue / 255, grid?.color ? strength : -strength);
    this.isStale = true;
  }

  /** Images and videos over the floor, and roofs over the tokens. */
  setLayers(layers: readonly LaidLayer[]): void {
    const there = new Set(layers.map(({ id }) => id));
    for (const [id, { mesh }] of this.sheets) {
      if (there.has(id)) continue;
      dropPicture(mesh.material.map);
      mesh.material.dispose();
      mesh.removeFromParent();
      this.sheets.delete(id);
      this.isStale = true;
    }
    const inOrder = [...layers].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    for (const [index, layer] of inOrder.entries()) {
      const { id, url, x, y, width, height, rotation = 0, opacity, above } = layer;
      const sheet = this.sheets.get(id) ?? this.newSheet(id);
      const { mesh } = sheet;
      mesh.scale.set(width, 1, height);
      mesh.position.set(x + width / 2, (above ? ROOF : 0.005) + index * 0.001, y + height / 2);
      mesh.rotation.y = (-rotation * Math.PI) / 180;
      mesh.renderOrder = index + 1;
      mesh.material.opacity = opacity;
      this.isStale = true;
      if (sheet.url === url) continue;
      sheet.url = url;
      mesh.visible = false;
      loadPicture(url).then(
        (picture) => {
          if (this.sheets.get(id) !== sheet || sheet.url !== url) return dropPicture(picture);
          picture.colorSpace = SRGBColorSpace;
          dropPicture(mesh.material.map);
          mesh.material.map = picture;
          mesh.visible = true;
          this.redraw();
        },
        () => undefined,
      );
    }
  }

  private newSheet(id: string): Sheet {
    const material = new MeshBasicMaterial({
      map: blank(),
      toneMapped: false,
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    // Like a prop: only what lies on the floor shows the grid.
    this.cover(material, "prop");
    const sheet = { mesh: new Mesh(PLANE, material), url: "" };
    this.sheets.set(id, sheet);
    this.table.add(sheet.mesh);
    return sheet;
  }

  /** Whether something on the table is a video, which has to be drawn all the time. */
  get isPlaying(): boolean {
    const pictures = [this.picture.map, ...[...this.sheets.values()].map(({ mesh }) => mesh.material.map)];
    return this.isSolid && pictures.some((picture) => picture instanceof VideoTexture);
  }

  /** Draws the same view again. */
  redraw(): void {
    this.isStale = true;
    if (this.view) this.render(...this.view);
  }

  /** The size of the table, in squares. */
  measure(columns: number, rows: number): void {
    const { x, y } = this.fog.fogSize.value;
    if (x === columns && y === rows && this.floor.scale.x === columns) return;
    this.fog.fogSize.value.set(columns, rows);
    for (const sheet of [this.floor, this.shadows]) {
      sheet.scale.set(columns, 1, rows);
      sheet.position.setX(columns / 2).setZ(rows / 2);
    }
    this.lights.frame(columns, rows);
    this.isStale = true;
  }

  setFog(
    { columns, rows }: Pick<SeenScene, "columns" | "rows">,
    cover: Uint8Array | undefined,
    style: FogStyle = FOG_PRESETS.dark,
    seeThrough = false,
  ): void {
    paintFog(this.fog.fogMap, cover, columns, rows);
    const { fogColor, ...values } = cloudValues(style);
    this.fog.fogColor.value.set(...fogColor);
    for (const [name, value] of Object.entries(values)) {
      this.fog[name as keyof typeof values].value = value;
    }
    this.fog.fogTime.value = timeOf(style);
    this.fog.fogHeight.value = style.height;
    this.fog.fogStrength.value = cover ? (seeThrough ? style.gmOpacity / 100 : 1) : 0;
    const isCloudy = cover !== undefined && style.height > 0;
    if (isCloudy) this.raiseClouds(columns, rows);
    if (this.clouds) this.clouds.visible = isCloudy;
    this.cutShadows(this.fog.fogStrength.value > CUT ? cover : undefined, columns);
    this.isStale = true;
  }

  /** What is cut away has no shadow either, which would tell that it is there. */
  private cutShadows(cover: Uint8Array | undefined, columns: number): void {
    const [before, now] = [this.cut, cover?.slice()];
    this.cut = now;
    if (!before && !now) return;
    if (before?.length !== now?.length || !before || !now) return this.lights.cast();
    const changed = changeOf(before, now, columns * DETAIL);
    if (changed) this.lights.cast([changed]);
  }

  /** The night and the lamps, laid over everything that stands on the table. */
  setLighting(
    { columns, rows }: Pick<SeenScene, "columns" | "rows">,
    picture: Uint8ClampedArray<ArrayBuffer> | undefined,
    sky: LightLevel = "bright",
  ): void {
    this.lights.setSky(sky);
    paintLight(this.fog.lightMap, picture, columns, rows);
    this.isStale = true;
  }

  /** A sheet over the whole scene that rises in billows wherever nothing was ever seen. */
  private raiseClouds(columns: number, rows: number): void {
    const { width, height } = this.clouds?.geometry.parameters ?? {};
    if (width === columns && height === rows) return;
    const pieces = (side: number) => Math.min(FINEST, side * DETAIL);
    const sheet = new PlaneGeometry(columns, rows, pieces(columns), pieces(rows));
    sheet.rotateX(-Math.PI / 2);
    this.clouds?.geometry.dispose();
    this.clouds ??= new Mesh(sheet, this.billows);
    this.clouds.geometry = sheet;
    this.clouds.position.set(columns / 2, 0, rows / 2);
    // The shader moves the sheet, so its flat shape says nothing about what is on the screen.
    this.clouds.frustumCulled = false;
    this.scene.add(this.clouds);
  }

  /** Draws the same view again with the clouds of another moment. */
  moveClouds(time: number): void {
    this.fog.fogTime.value = time;
    this.redraw();
  }

  hasModel(url: string | undefined): boolean {
    return url === this.modelUrl;
  }

  /** Puts the model of the scene on the table, or takes it off. */
  setModel(url: string | undefined, model: Object3D | undefined): void {
    if (!model && !this.model.children.length) return;
    for (const part of [...this.model.children]) {
      disposeOf(part);
      part.removeFromParent();
    }
    this.modelUrl = url;
    this.isStale = true;
    this.lights.cast();
    if (model) this.model.add(model);
  }

  /** Gives a model the fog and the grid of the table, and prepares its shaders. */
  async dress(model: Object3D): Promise<void> {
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
    await prepare(this.renderer, model, this.perspective, this.scene);
  }

  placeModel({ map3d }: SeenScene): void {
    if (map3d) {
      const { scale, rotation, offset } = map3d;
      this.model.scale.setScalar(scale);
      this.model.rotation.y = (-rotation * Math.PI) / 180;
      this.model.position.copy(toWorld(offset));
    }
    if (this.model.children.length) this.lights.cast();
    this.layDown();
  }

  /** The floor goes under the model, so that it never shows through it. */
  private layDown(): void {
    this.model.updateMatrixWorld(true);
    const isThere = this.isSolid && this.model.children.length > 0;
    const bounds = isThere ? boundsOf(this.model) : undefined;
    const lowest = bounds ? Math.min(0, bounds.min.z) - 0.02 : 0;
    this.floor.position.y = lowest;
    this.shadows.position.y = lowest + 0.004;
    // A model brings its own floor.
    this.shadows.visible = bounds === undefined;
    this.isStale = true;
  }

  /** What stands on the grid under each token; its face is drawn by the page. */
  setTokens(tokens: readonly SeenToken[], standings: readonly Standing[]): void {
    this.standings = standings;
    const isMoved = this.props.put(standings);
    if (this.lights.shine(tokens, standings) || isMoved) this.isStale = true;
    this.lights.cast(this.props.touched);
    if (!this.isSolid) return;
    this.effects.keep(keptOf(tokens, (token) => this.spotOf(token).z));
    this.effects.tick(performance.now());
    this.reel.start();
    this.setBases(tokens, standings);
    this.isStale = true;
  }

  private setBases(tokens: readonly SeenToken[], standings: readonly Standing[]): void {
    const drawn = new Set(
      standings.flatMap(({ token, isFigure }) => (isFigure ? [] : [token.id])),
    );
    const figures = new Set(
      standings.flatMap(({ token, isFigure }) => (isFigure ? [token.id] : [])),
    );
    let count = 0;
    for (const { id, position, size, color, hidden, model } of tokens) {
      if (drawn.has(id) || isParticles(model)) continue;
      const side = squaresOf(size);
      const [x, y] = [position.x + side / 2, position.y + side / 2];
      const height = groundUnder(standings, { x, y, elevation: position.elevation });
      const add = (radius: number, thick: number, z: number, tint: string) => {
        const material = this.discOf(tint, hidden);
        const base = (this.bases.children[count] as Mesh | undefined) ?? new Mesh(DISC, material);
        if (!base.parent) this.bases.add(base);
        count++;
        base.visible = true;
        base.material = material;
        base.scale.set(radius, thick, radius);
        base.position.copy(toWorld({ x, y, z: z + thick / 2 }));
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
    for (const spare of this.bases.children.slice(count)) spare.visible = false;
  }

  /** The color of a base. They stay, because a shader that nobody uses is thrown away. */
  private discOf(color: string, isGhost: boolean): MeshBasicMaterial {
    const key = `${color} ${isGhost}`;
    const known = this.discs.get(key);
    if (known) return known;
    const made = new MeshBasicMaterial({
      color,
      toneMapped: false,
      transparent: isGhost,
      opacity: isGhost ? 0.5 : 1,
    });
    this.discs.set(key, made);
    return made;
  }

  /** Where a token is, on whatever is under it. */
  spotOf(token: SeenToken): Spot {
    const { x, y } = spotOf(token);
    const { elevation } = token.position;
    return spotOf(token, groundUnder(this.standings, { x, y, elevation }));
  }

  render(view: View, box: { width: number; height: number }): void {
    if (box.width === 0 || box.height === 0) return;
    const isSame = JSON.stringify(this.view) === JSON.stringify([view, box]);
    this.view = [view, box];
    if ((isSame && !this.isStale) || !this.isReady) return;
    this.isStale = false;
    fitTo(this.renderer, box);
    this.renderer.render(this.scene, "orbit" in view ? this.turnTo(view.orbit, box) : this.lookDown(view.camera, box));
  }

  private turnTo(orbit: Orbit, { width, height }: { width: number; height: number }) {
    const { perspective: camera } = this;
    const { eye, forward, right, up } = axesOf(orbit);
    camera.aspect = width / height;
    camera.near = Math.max(0.05, orbit.distance / 100);
    camera.far = orbit.distance * 10 + 500;
    camera.updateProjectionMatrix();
    camera.position.copy(toWorld(eye));
    const back = toWorld(forward).negate();
    camera.setRotationFromMatrix(new Matrix4().makeBasis(toWorld(right), toWorld(up), back));
    return camera;
  }

  private lookDown({ x, y, zoom }: Camera, { width, height }: { width: number; height: number }) {
    const { above: camera } = this;
    const square = SQUARE * zoom;
    const [across, down] = [width / square / 2, height / square / 2];
    const [middle, front] = [-x / square + across, -y / square + down];
    [camera.left, camera.right, camera.top, camera.bottom] = [-across, across, down, -down];
    camera.position.set(middle, ABOVE, front);
    camera.lookAt(middle, 0, front);
    camera.updateProjectionMatrix();
    return camera;
  }

  dispose(): void {
    this.reel.stop();
    this.setLayers([]);
    for (const own of [this.effects, this.props]) {
      own.dispose();
      own.removeFromParent();
    }
    disposeOf(this.scene);
    const materials = [this.ground, this.picture, this.billows, ...this.discs.values()];
    for (const material of materials) material.dispose();
    this.picture.map?.dispose();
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
      before: `${HIDDEN_PART}\n${how === "paint" ? "" : `if (hiddenPart > ${CUT}) discard;`}`,
      after: [LAMPLIGHT, gridUpTo(how === "prop" ? FLOOR_HEIGHT : undefined), FOG].join("\n"),
    });
  }
}

/** The circle around every point that starts or stops being cut away, in squares. */
export function changeOf(before: Uint8Array, now: Uint8Array, width: number): Spread | undefined {
  const least = CUT * 255;
  let [left, right, top, bottom] = [width, -1, now.length, -1];
  for (let at = 0; at < now.length; at++) {
    if ((before[at] as number) > least === (now[at] as number) > least) continue;
    const [x, y] = [at % width, Math.floor(at / width)];
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = y;
  }
  if (right < 0) return undefined;
  const squares = (points: number) => points / DETAIL;
  return {
    x: squares((left + right + 1) / 2),
    y: squares((top + bottom + 1) / 2),
    reach: squares(Math.hypot(right - left + 1, bottom - top + 1) / 2 + 1),
  };
}

/** One for the whole page: preparing it takes seconds. */
export const stages = new Keeper(() => new Stage(), true);

const FOG_INPUTS = /* glsl */ `
  uniform sampler2D fogMap;
  uniform vec2 fogSize;
  uniform float fogStrength;
  uniform sampler2D lightMap;
  ${GRID_INPUTS}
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
