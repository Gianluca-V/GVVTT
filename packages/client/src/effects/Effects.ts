import {
  type BufferGeometry,
  Color,
  CylinderGeometry,
  CustomBlending,
  DataTexture,
  DoubleSide,
  FrontSide,
  Group,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  RedFormat,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";
import { PARTICLE_FRAGMENT, PARTICLE_VERTEX } from "./particles";
import { fragmentOf, KINDS, vertexOf } from "./shapes";
import {
  type Colors,
  EMITTERS,
  type Effect,
  endOf,
  type Layer,
  lengthOf,
  type Particles,
  ROUTES,
  type Shape,
  SPRITES,
  type Spot,
  type Triple,
} from "./types";

type Uniforms = Record<string, { value: unknown }>;

/** What the effects know about the table. The map keeps it up to date. */
export interface Surroundings extends Uniforms {
  fogMap: { value: DataTexture };
  fogSize: { value: Vector2 };
  fogStrength: { value: number };
  lightMap: { value: DataTexture };
}

/** A table without fog or night. */
export function openAir(columns = 1, rows = 1): Surroundings {
  const map = new DataTexture(new Uint8Array([0]), 1, 1, RedFormat);
  map.needsUpdate = true;
  const light = new DataTexture(new Uint8Array(4), 1, 1);
  light.needsUpdate = true;
  return {
    fogMap: { value: map },
    fogSize: { value: new Vector2(columns, rows) },
    fogStrength: { value: 0 },
    lightMap: { value: light },
  };
}

/** Over the whole scene, an effect never has more particles than these in each layer. */
const MOST = 3000;
/** In front of everything that has no depth of its own, such as water and glass. */
const ORDER = 20;
/** Between two drawings on the same ground. */
const GAP = 0.006;
/** The half of the height of who has none: where a hand or a chest is. */
const CHEST = 0.5;
/** The still pictures: when, for what is always there and for what happens, and for how long. */
const STILL = 22.2;
const MIDWAY = 0.45;
const SHOWN = 1.2;
/** How much of what is hidden the GM still sees. */
const GHOST = 0.4;

const quads = new Map<number, InstancedBufferGeometry>();
/** A square drawn many times. They are shared by every map, and never thrown away. */
function quadsOf(count: number): InstancedBufferGeometry {
  const known = quads.get(count);
  if (known) return known;
  const made = new InstancedBufferGeometry();
  const plane = new PlaneGeometry(2, 2);
  made.setIndex(plane.index);
  made.setAttribute("position", plane.getAttribute("position"));
  made.instanceCount = count;
  quads.set(count, made);
  return made;
}

const strips = new Map<number, InstancedBufferGeometry>();
function stripsOf(count: number): InstancedBufferGeometry {
  const known = strips.get(count);
  if (known) return known;
  const made = new InstancedBufferGeometry();
  const strip = new PlaneGeometry(1, 1, 40, 1);
  made.setIndex(strip.index);
  made.setAttribute("position", strip.getAttribute("position"));
  made.setAttribute("uv", strip.getAttribute("uv"));
  made.instanceCount = count;
  strips.set(count, made);
  return made;
}

let solids: Record<"dome" | "column" | "wall", BufferGeometry> | undefined;
const solidOf = (kind: "dome" | "column" | "wall") => {
  solids ??= {
    dome: new SphereGeometry(1, 40, 20),
    column: new CylinderGeometry(1, 1, 1, 40, 8, true).translate(0, 0.5, 0),
    wall: new PlaneGeometry(2, 1, 1, 1).translate(0, 0.5, 0),
  };
  return solids[kind];
};

function shapeOf(layer: Layer, count: number): BufferGeometry {
  switch (layer.kind) {
    case "dome":
    case "column":
    case "wall":
      return solidOf(layer.kind);
    case "beam":
      return stripsOf(1);
    case "bolt":
      return stripsOf(layer.detail ?? 1);
    default:
      return quadsOf(count);
  }
}

/** On a map, a square can be fifty pixels: what is tiny is drawn bigger than it is. */
const seenAs = (size: number) => size * (1 + 0.8 * Math.exp(-size / 0.07));

const vector = (triple: Triple = [0, 0, 0]) => new Vector3(...triple);

/** As they look on the screen: the shader mixes them there, and nothing converts them after. */
function colorsOf([first, second = first, third = second]: Colors): Uniforms {
  const value = (hex: string) => {
    const color = new Color().setStyle(hex, "");
    return { value: new Vector3(color.r, color.g, color.b) };
  };
  return { colorA: value(first), colorB: value(second), colorC: value(third) };
}

function materialOf(kind: Layer["kind"], uniforms: Uniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms,
    vertexShader: kind === "particles" ? PARTICLE_VERTEX : vertexOf(kind),
    fragmentShader: kind === "particles" ? PARTICLE_FRAGMENT : fragmentOf(kind),
    transparent: true,
    depthWrite: false,
    side: kind === "dome" ? FrontSide : DoubleSide,
    // Light is added and matter covers, both in the same drawing: see `painted`.
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    premultipliedAlpha: true,
    toneMapped: false,
  });
}

interface Piece {
  mesh: Mesh<BufferGeometry, ShaderMaterial>;
  layer: Layer;
  seed: number;
}

interface Running {
  effect: Effect;
  pieces: Piece[];
  /** Milliseconds, on the clock of the page. */
  since: number;
  length: number;
  look: string;
}

export interface Kept {
  id: string;
  effect: Effect;
  at: Spot;
  isGhost?: boolean;
}

export interface Played {
  effect: Effect;
  from: Spot;
  to?: Spot | undefined;
  isGhost?: boolean;
}

/** Effects always look the same for the same token, but two tokens never beat together. */
function saltOf(text: string): number {
  let sum = 7;
  for (const letter of text) sum = (sum * 31 + letter.charCodeAt(0)) % 9973;
  return sum;
}

/** Everything that burns, rains and shines on a map. */
export class Effects extends Group {
  private readonly kept = new Map<string, Running>();
  private readonly played = new Set<Running>();
  private readonly surroundings: Surroundings;
  private readonly lean: number;
  private salt = 0;
  /** One material of each shader stays, because a shader that nobody uses is thrown away. */
  private readonly spares = new Map<Layer["kind"], ShaderMaterial>();
  /** For whoever asks for less movement: each effect is one still picture. */
  isCalm = false;

  constructor(surroundings: Surroundings, lean = 0) {
    super();
    this.surroundings = surroundings;
    this.lean = lean;
  }

  /** The effects that are part of the place. Those that did not change go on as they were. */
  keep(wanted: readonly Kept[]): void {
    const size = this.surroundings.fogSize.value;
    const ids = new Set(wanted.map(({ id }) => id));
    for (const [id, running] of this.kept) {
      if (ids.has(id)) continue;
      this.forget(running);
      this.kept.delete(id);
    }
    for (const { id, effect, at, isGhost = false } of wanted) {
      const place = [at.x, at.y, at.z, at.turn].join();
      const look = [at.side, isGhost, size.x, size.y].join();
      const known = this.kept.get(id);
      if (known?.effect === effect && known.look === `${look} ${place}`) continue;
      if (known) this.forget(known);
      const salt = saltOf(id);
      // Since long ago, so that the smoke is already there when the map opens.
      const running = this.start(effect, at, at, isGhost, salt, -20_000 - salt);
      running.look = `${look} ${place}`;
      this.kept.set(id, running);
    }
  }

  /** Something that happens once. */
  play({ effect, from, to = from, isGhost = false }: Played, now: number): void {
    const running = this.start(effect, from, to, isGhost, (this.salt += 37) % 9973, now, CHEST);
    this.played.add(running);
  }

  private start(
    effect: Effect,
    from: Spot,
    to: Spot,
    isGhost: boolean,
    salt: number,
    since: number,
    chest = 0,
  ): Running {
    const pieces = effect.layers.map((layer, index): Piece => {
      const seed = salt + index * 101;
      const { uniforms, count } = this.uniformsOf(layer, index, from, to, chest);
      if (isGhost) (uniforms.opacity as { value: number }).value *= GHOST;
      const material = materialOf(layer.kind, { ...this.surroundings, ...uniforms });
      const mesh = new Mesh(shapeOf(layer, count), material);
      mesh.frustumCulled = false;
      mesh.renderOrder = ORDER + index;
      mesh.visible = false;
      this.add(mesh);
      return { mesh, layer, seed };
    });
    return { effect, pieces, since, length: lengthOf(effect), look: "" };
  }

  private uniformsOf(layer: Layer, index: number, from: Spot, to: Spot, chest: number) {
    const { x: columns, y: rows } = this.surroundings.fogSize.value;
    const isScene = layer.on === "scene";
    const own = layer.on === "target" ? to : from;
    const unit = layer.fixed || isScene ? 1 : own.side;
    const heightOf = ({ z, side }: Spot) => z + chest * Math.min(side, 2);
    const route = layer.kind === "particles" ? ROUTES.indexOf(layer.route ?? "stay") : 0;
    const isBetween = route > 0 || layer.kind === "beam" || layer.kind === "bolt";
    const isSign = layer.kind === "slash" || layer.kind === "claws" || layer.kind === "bite";
    const middle = isScene
      ? new Vector3(columns / 2, 0, rows / 2)
      : isBetween || isSign
        ? new Vector3(own.x, heightOf(own), own.y)
        : new Vector3(own.x, own.z, own.y);
    const start = isBetween ? new Vector3(from.x, heightOf(from), from.y) : middle;
    const end = isBetween ? new Vector3(to.x, heightOf(to), to.y) : middle;
    // Towards the target, when there is one: that is where the front of a cone goes.
    const isAimed = Math.hypot(to.x - from.x, to.y - from.y) > 0.01;
    const turn = isAimed ? Math.atan2(to.y - from.y, to.x - from.x) - Math.PI / 2 : own.turn;
    const shared: Uniforms = {
      time: { value: 0 },
      seed: { value: 0 },
      lean: { value: this.lean },
      middle: { value: chest ? own.z + chest * Math.min(own.side, 2) : 0 },
      unit: { value: unit },
      turn: { value: isScene ? 0 : turn },
      origin: { value: start },
      goal: { value: end },
      glow: { value: layer.glow ?? 1 },
      opacity: { value: layer.alpha ?? 1 },
      ...colorsOf(layer.colors),
    };
    if (layer.kind === "particles") return this.particlesOf(layer, shared, isScene, [columns, rows]);
    const at = vector(layer.at);
    at.y += (0.02 + index * GAP) / unit;
    const uniforms: Uniforms = {
      ...shared,
      at: { value: at },
      part: { value: 0 },
      strength: { value: 0 },
      radius: { value: new Vector2(...layer.radius) },
      height: { value: layer.height ?? (layer.kind === "dome" ? 0 : 1) },
      top: { value: layer.top ?? 1 },
      spin: { value: layer.spin ?? 0 },
      detail: { value: layer.detail ?? 0 },
      speed: { value: layer.speed ?? 1 },
      width: { value: layer.width ?? 0.3 },
    };
    if (isScene) {
      // A drawing over the whole scene is as big as its longest side.
      (uniforms.radius as { value: Vector2 }).value.multiplyScalar(Math.hypot(columns, rows) / 2);
    }
    return { uniforms, count: 1 };
  }

  private particlesOf(
    layer: Particles,
    shared: Uniforms,
    isScene: boolean,
    [columns, rows]: readonly [number, number],
  ) {
    const area = vector(layer.area);
    // Over the whole scene, `area` only says how high they are.
    if (isScene) area.set(columns / 2, area.y, rows / 2);
    const count = isScene
      ? Math.min(MOST, Math.max(1, Math.round(layer.count * columns * rows)))
      : layer.count;
    const uniforms: Uniforms = {
      ...shared,
      sprite: { value: SPRITES.indexOf(layer.sprite) },
      life: { value: new Vector2(...layer.life) },
      start: { value: layer.start ?? 0 },
      lasts: { value: layer.lasts ?? -1 },
      emitter: { value: EMITTERS.indexOf(isScene ? "box" : (layer.from ?? "point")) },
      route: { value: ROUTES.indexOf(layer.route ?? "stay") },
      area: { value: area },
      at: { value: vector(layer.at) },
      velocity: { value: vector(layer.velocity) },
      spread: { value: vector(layer.spread) },
      outward: { value: layer.outward ?? 0 },
      above: { value: layer.above ? 1 : 0 },
      gravity: { value: layer.gravity ?? 0 },
      drag: { value: layer.drag ?? 0 },
      swirl: { value: layer.swirl ?? 0 },
      pull: { value: layer.pull ?? 0 },
      wobble: { value: new Vector2(...(layer.wobble ?? [0, 0])) },
      size: { value: new Vector2(...layer.size.map(seenAs)) },
      uneven: { value: layer.uneven ?? 0.4 },
      fade: { value: new Vector2(...(layer.fade ?? [0.15, 0.5])) },
      spin: { value: layer.spin ?? 0 },
      upright: { value: layer.upright ? 1 : 0 },
      stretch: { value: layer.stretch ?? 0 },
      flatten: { value: layer.flat ? 1 : 0 },
      twinkle: { value: layer.twinkle ?? 0 },
      arc: { value: layer.arc ?? 0 },
      bow: { value: layer.bow ?? 0 },
    };
    return { uniforms, count };
  }

  /** Puts everything where it is at a moment. */
  tick(now: number): void {
    for (const running of this.kept.values()) {
      setTime(running, this.isCalm ? STILL : (now - running.since) / 1000);
    }
    for (const running of this.played) {
      const passed = (now - running.since) / 1000;
      const seconds = this.isCalm ? running.length * MIDWAY : passed;
      if (passed > (this.isCalm ? SHOWN : running.length)) {
        this.played.delete(running);
        this.forget(running);
      } else setTime(running, seconds);
    }
  }

  /** Whether something is happening, besides what is always there. */
  get isAction(): boolean {
    return this.played.size > 0;
  }

  get isBusy(): boolean {
    return this.played.size > 0 || this.kept.size > 0;
  }

  /** The shapes stay: every map shares them. */
  private forget({ pieces }: Running): void {
    for (const { mesh, layer } of pieces) {
      if (this.spares.has(layer.kind)) mesh.material.dispose();
      else this.spares.set(layer.kind, mesh.material);
      mesh.removeFromParent();
    }
  }

  /** One small piece of everything that an effect can be made of, to prepare its shaders. */
  samples(): Group {
    const group = new Group();
    for (const kind of ["particles", ...KINDS] as const) {
      const material = this.spares.get(kind) ?? materialOf(kind, this.surroundings);
      this.spares.set(kind, material);
      group.add(new Mesh(quadsOf(1), material));
    }
    return group;
  }

  /** Takes everything away. */
  clear(): this {
    for (const running of [...this.kept.values(), ...this.played]) this.forget(running);
    this.kept.clear();
    this.played.clear();
    return this;
  }

  dispose(): void {
    this.clear();
    for (const material of this.spares.values()) material.dispose();
    this.spares.clear();
  }
}

/** Seconds that what never ends takes to appear. */
const DAWN = 0.5;

function setTime({ pieces }: Running, seconds: number): void {
  for (const { mesh, layer, seed } of pieces) {
    const start = layer.start ?? 0;
    const { every, lasts } = layer;
    const lap = every === undefined ? 0 : Math.max(0, Math.floor((seconds - start) / every));
    const time = seconds - lap * (every ?? 0);
    const { uniforms } = mesh.material;
    mesh.visible = time >= start && (every !== undefined || time <= endOf(layer));
    if (!mesh.visible) continue;
    const set = (name: string, value: number) => {
      const uniform = uniforms[name];
      if (uniform) uniform.value = value;
    };
    set("time", time);
    set("seed", seed + (lap % 97) * 53);
    if (layer.kind === "particles") continue;
    const part = lasts === undefined ? 1 : (time - start) / lasts;
    mesh.visible = part <= 1;
    set("part", Math.min(1, part));
    set("strength", strengthOf(layer, part, time - start));
  }
}

function strengthOf({ lasts, fade = [0.12, 0.45] }: Shape, part: number, seconds: number): number {
  if (lasts === undefined) return Math.min(1, seconds / DAWN);
  const [appear, leave] = fade;
  return Math.min(1, appear ? part / appear : 1) * Math.min(1, leave ? (1 - part) / leave : 1);
}
