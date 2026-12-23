import {
  type Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  IcosahedronGeometry,
  LatheGeometry,
  type Material,
  Matrix3,
  Matrix4,
  Path,
  PlaneGeometry,
  Quaternion,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Surface } from "./surfaces";

/** x to the right, y upwards and z towards the viewer, in squares of the grid. */
export type Spot = readonly [x: number, y: number, z: number];
export type Outline = readonly (readonly [number, number])[];

export interface PartOptions {
  /** Degrees around each axis, on its own base. */
  turn?: Spot;
  /** How different its color can be from the asked one, out of 1. */
  vary?: number;
  /** The color of what looks downwards, such as the belly of an animal. */
  under?: string;
  /** Marks all over it, such as the stripes of a tiger. */
  marks?: Marks | undefined;
}

export interface Marks {
  kind: "stripes" | "spots" | "patches";
  color: string;
  /** How close they are to each other. */
  tight?: number;
  /** How much of the surface they take, out of 1. */
  much?: number;
}

/** A point of a body, how thick it is there, and how much wider than high. */
export type Joint = readonly [x: number, y: number, z: number, radius: number, wide?: number];

const RADIANS = Math.PI / 180;
/** Squares that one repetition of the textures covers. */
const TILE = 1.1;

/** A part of a model that somebody uploaded, with the material that came with it. */
export interface OwnPart {
  shape: BufferGeometry;
  material: Material;
}

/** What a model is made of, by surface. Ready for the graphics card. */
export interface Built {
  parts: Map<Surface, BufferGeometry>;
  /** What it is made of besides our surfaces. */
  own?: readonly OwnPart[];
  /** The space that it takes, when its shapes do not tell. */
  box?: Box3;
  /** Where its light comes from. */
  glow: Spot | undefined;
  /** Height of the place where small things stand on it. */
  top: number;
  /** The part of the model where that place is, when it is not all of it: x, z, x, z. */
  shelf?: Shelf;
}

export type Shelf = readonly [left: number, back: number, right: number, front: number];

interface Heap {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
}

/**
 * The tools that models are built with. Unless a tool says otherwise, a part is placed by the
 * middle of its base. The front of a model looks towards the viewer, and the middle of its token
 * is at 0, 0.
 */
export class Kit {
  private readonly heaps = new Map<Surface, Heap>();
  private frame = new Matrix4();
  private state: number;
  private glowAt: Spot | undefined;
  private topAt = 0;
  private shelf: Shelf | undefined;
  /** Parts close to the floor get the shade of the corner that they make with it. */
  grounded = true;
  /** How fine what is round is. Less for what is small and many times in the same model. */
  detail = 1;

  /** `tint` is the color of the token, for the cloth and the paint that take it. */
  constructor(
    name: string,
    readonly tint: string,
  ) {
    this.state = [...name].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) | 0, 7) >>> 0;
  }

  /** A number that looks random, but is always the same for the same model. */
  any(low = 0, high = 1): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return low + (((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296) * (high - low);
  }

  oneOf<T>(list: readonly T[]): T {
    return list[Math.floor(this.any(0, list.length))] as T;
  }

  /** Builds something somewhere else, turned clockwise as seen from above. */
  at(spot: Spot, turn: number | Spot, build: () => void, scale = 1): void {
    const before = this.frame;
    const [x, y, z] = typeof turn === "number" ? [0, -turn, 0] : turn;
    const rotation = new Quaternion().setFromEuler(
      new Euler(x * RADIANS, y * RADIANS, z * RADIANS),
    );
    const step = new Matrix4().compose(
      new Vector3(...spot),
      rotation,
      new Vector3(scale, scale, scale),
    );
    this.frame = before.clone().multiply(step);
    build();
    this.frame = before;
  }

  /** The same around a middle, a number of times. */
  around(count: number, radius: number, build: (index: number, angle: number) => void, first = 0) {
    for (let index = 0; index < count; index++) {
      const angle = first + (360 / count) * index;
      const [sin, cos] = [Math.sin(angle * RADIANS), Math.cos(angle * RADIANS)];
      // Whatever it builds has its back to the middle.
      this.at([-sin * radius, 0, cos * radius], angle, () => build(index, angle));
    }
  }

  light(spot: Spot): void {
    const { x, y, z } = new Vector3(...spot).applyMatrix4(this.frame);
    this.glowAt = [x, y, z];
  }

  rest(height: number, shelf?: Shelf): void {
    this.topAt = height;
    this.shelf = shelf;
  }

  box(surface: Surface, color: string, size: Spot, spot: Spot, options: PartOptions & { bevel?: number } = {}) {
    const [width, height, depth] = size;
    const bevel = options.bevel ?? Math.min(0.02, Math.min(...size) * 0.18);
    const shape =
      bevel > 0
        ? new RoundedBoxGeometry(width, height, depth, 1, bevel)
        : new BoxGeometry(width, height, depth);
    shape.translate(0, height / 2, 0);
    const longest = width >= height && width >= depth ? 0 : height >= depth ? 1 : 2;
    this.add(surface, color, shape, spot, options, longest);
  }

  /** A column, or a cone when its top has another radius. */
  rod(
    surface: Surface,
    color: string,
    radius: number | readonly [bottom: number, top: number],
    height: number,
    spot: Spot,
    options: PartOptions & { sides?: number; open?: boolean } = {},
  ) {
    const [bottom, top] = typeof radius === "number" ? [radius, radius] : radius;
    const shape = new CylinderGeometry(top, bottom, height, options.sides ?? 12, 1, options.open);
    shape.translate(0, height / 2, 0);
    this.add(surface, color, shape, spot, options, 1);
  }

  /** A round bar lying down, placed by its middle. A direction of 0 goes from left to right. */
  bar(
    surface: Surface,
    color: string,
    radius: number,
    length: number,
    spot: Spot,
    direction = 0,
    options: PartOptions & { sides?: number } = {},
  ) {
    const shape = new CylinderGeometry(radius, radius, length, options.sides ?? 10);
    this.at(spot, direction, () =>
      this.add(surface, color, shape, [0, 0, 0], { ...options, turn: [0, 0, 90] }, 1),
    );
  }

  /** Something round made on a wheel, from its outline: distance to the middle and height. */
  turned(
    surface: Surface,
    color: string,
    outline: Outline,
    spot: Spot,
    options: PartOptions & { sides?: number } = {},
  ) {
    const points = outline.map(([radius, height]) => new Vector2(Math.max(0, radius), height));
    this.add(surface, color, new LatheGeometry(points, options.sides ?? 16), spot, options, 1);
  }

  /** Placed by its middle. */
  ball(
    surface: Surface,
    color: string,
    radius: number | Spot,
    spot: Spot,
    options: PartOptions & { sides?: number } = {},
  ) {
    const sides = this.fine(options.sides ?? 14);
    const shape = new SphereGeometry(1, sides, Math.ceil(sides * 0.7));
    shape.scale(...(typeof radius === "number" ? ([radius, radius, radius] as const) : radius));
    this.add(surface, color, shape, spot, options, 1);
  }

  /** A ring lying down, placed by its middle. */
  ring(
    surface: Surface,
    color: string,
    radius: number,
    thick: number,
    spot: Spot,
    options: PartOptions & { arc?: number; sides?: number } = {},
  ) {
    const arc = (options.arc ?? 360) * RADIANS;
    const shape = new TorusGeometry(radius, thick, 6, options.sides ?? 20, arc);
    shape.rotateX(-Math.PI / 2);
    this.add(surface, color, shape, spot, options, 0);
  }

  /** A flat outline with some thickness. It stands and looks to the front, unless it is turned. */
  slab(
    surface: Surface,
    color: string,
    outline: Outline,
    thick: number,
    spot: Spot,
    options: PartOptions & { bevel?: number; holes?: readonly Outline[] } = {},
  ) {
    const pointsOf = (line: Outline) => line.map(([x, y]) => new Vector2(x, y));
    const shape = new Shape(pointsOf(outline));
    for (const hole of options.holes ?? []) shape.holes.push(new Path(pointsOf(hole)));
    if (surface === "leaf" && thick <= 0.004) {
      // Leaves are seen from both sides, so one face is enough.
      this.add(surface, color, new ShapeGeometry(shape), spot, options, 1);
      return;
    }
    const bevel = options.bevel ?? Math.min(0.012, thick * 0.2);
    const solid = new ExtrudeGeometry(shape, {
      depth: Math.max(0.001, thick - bevel * 2),
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelSegments: 1,
      curveSegments: 8,
    });
    solid.translate(0, 0, -thick / 2 + bevel);
    this.add(surface, color, solid, spot, options, 1);
  }

  /** A branch or a rope through some points. Its end can be thinner than its start. */
  tube(
    surface: Surface,
    color: string,
    points: readonly Spot[],
    radius: number | readonly [start: number, end: number],
    options: PartOptions & { sides?: number; steps?: number } = {},
  ) {
    const [start, end] = typeof radius === "number" ? [radius, radius] : radius;
    const curve = new CatmullRomCurve3(points.map((point) => new Vector3(...point)));
    const [steps, sides] = [this.fine(options.steps ?? points.length * 3), this.fine(options.sides ?? 7)];
    const shape = new TubeGeometry(curve, steps, 1, sides);
    const position = shape.getAttribute("position");
    const [point, middle] = [new Vector3(), new Vector3()];
    for (let step = 0; step <= steps; step++) {
      curve.getPointAt(step / steps, middle);
      const thick = start + (end - start) * (step / steps);
      for (let side = 0; side <= sides; side++) {
        const index = step * (sides + 1) + side;
        point.fromBufferAttribute(position, index).sub(middle).multiplyScalar(thick).add(middle);
        position.setXYZ(index, point.x, point.y, point.z);
      }
    }
    this.add(surface, color, shape, [0, 0, 0], options, 1);
  }

  /**
   * Something that grew: a body, a limb or a neck through its joints, with round ends. The wide side
   * goes from left to right, whichever way it bends.
   */
  loft(
    surface: Surface,
    color: string,
    joints: readonly Joint[],
    options: PartOptions & { sides?: number; steps?: number } = {},
  ) {
    const sides = this.fine(options.sides ?? 10);
    const steps = this.fine(options.steps ?? Math.max(6, joints.length * 4));
    const path = new CatmullRomCurve3(joints.map(([x, y, z]) => new Vector3(x, y, z)));
    const thickness = new CatmullRomCurve3(joints.map(([, , , radius, wide = 1]) => new Vector3(radius, wide, 0)));
    const [middle, ahead, side, up, size] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    const positions: number[] = [];
    const ring = (along: number, slide: number, shrink: number) => {
      path.getPoint(along, middle);
      path.getTangent(along, ahead).normalize();
      thickness.getPoint(along, size);
      const radius = Math.max(0.001, size.x);
      if (positions.length === 0) {
        if (Math.abs(ahead.y) < 0.9) side.set(0, 1, 0).cross(ahead).normalize();
        else side.set(1, 0, 0);
      }
      side.addScaledVector(ahead, -side.dot(ahead)).normalize();
      up.crossVectors(ahead, side);
      middle.addScaledVector(ahead, slide * radius);
      for (let at = 0; at <= sides; at++) {
        const angle = (at / sides) * Math.PI * 2;
        const [across, high] = [Math.cos(angle) * radius * shrink * size.y, Math.sin(angle) * radius * shrink];
        positions.push(
          middle.x + side.x * across + up.x * high,
          middle.y + side.y * across + up.y * high,
          middle.z + side.z * across + up.z * high,
        );
      }
    };
    for (const angle of [85, 55, 25]) ring(0, -Math.sin(angle * RADIANS), Math.cos(angle * RADIANS));
    for (let step = 0; step <= steps; step++) ring(step / steps, 0, 1);
    for (const angle of [25, 55, 85]) ring(1, Math.sin(angle * RADIANS), Math.cos(angle * RADIANS));
    this.net(surface, color, positions, sides + 1, options, true);
  }

  /** A skin stretched over some points, such as a wing or a cape. Each row has as many points. */
  drape(
    surface: Surface,
    color: string,
    rows: readonly (readonly Spot[])[],
    options: PartOptions = {},
  ) {
    this.net(surface, color, rows.flat(2), rows[0]?.length ?? 0, options, false);
  }

  private fine(count: number): number {
    return this.detail === 1 ? count : Math.max(4, Math.round(count * this.detail));
  }

  private net(surface: Surface, color: string, positions: number[], across: number, options: PartOptions, isRound: boolean) {
    const shape = new BufferGeometry();
    shape.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
    const index: number[] = [];
    for (let row = 0; row + 1 < positions.length / 3 / across; row++) {
      for (let at = 0; at + 1 < across; at++) {
        const [a, b] = [row * across + at, (row + 1) * across + at];
        index.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    shape.setIndex(index);
    shape.computeVertexNormals();
    if (isRound) {
      // Its first and its last side are the same one, so they must catch the same light.
      const normal = shape.getAttribute("normal");
      const [first, last] = [new Vector3(), new Vector3()];
      for (let at = 0; at < normal.count; at += across) {
        first.fromBufferAttribute(normal, at).add(last.fromBufferAttribute(normal, at + across - 1)).normalize();
        normal.setXYZ(at, first.x, first.y, first.z);
        normal.setXYZ(at + across - 1, first.x, first.y, first.z);
      }
    }
    this.add(surface, color, shape, [0, 0, 0], options, 1);
  }

  /** A sheet lying down, with its middle on the spot and the height that it has at each point. */
  sheet(
    surface: Surface,
    color: string,
    size: readonly [width: number, depth: number],
    height: (x: number, z: number) => number,
    spot: Spot,
    options: PartOptions & { pieces?: readonly [number, number] } = {},
  ) {
    const [across, along] = options.pieces ?? [10, 10];
    const shape = new PlaneGeometry(...size, across, along).rotateX(-Math.PI / 2);
    const position = shape.getAttribute("position");
    for (let index = 0; index < position.count; index++) {
      position.setY(index, height(position.getX(index), position.getZ(index)));
    }
    shape.computeVertexNormals();
    this.add(surface, color, shape, spot, options, 0);
  }

  /** A flat patch on the floor with an uneven border, such as a puddle. */
  patch(
    surface: Surface,
    color: string,
    radius: readonly [x: number, z: number],
    spot: Spot,
    options: PartOptions & { uneven?: number; thick?: number; sides?: number } = {},
  ) {
    const { uneven = 0.18, thick = 0.012, sides = 28 } = options;
    const phases = [this.any(0, 6), this.any(0, 6), this.any(0, 6)] as const;
    const outline = Array.from({ length: sides }, (_, index) => {
      const angle = (index / sides) * Math.PI * 2;
      const bumps =
        Math.sin(angle * 2 + phases[0]) * 0.5 +
        Math.sin(angle * 3 + phases[1]) * 0.3 +
        Math.sin(angle * 5 + phases[2]) * 0.2;
      const far = 1 + bumps * uneven;
      return [Math.cos(angle) * radius[0] * far, Math.sin(angle) * radius[1] * far] as const;
    });
    const [x, y, z] = spot;
    this.slab(surface, color, outline, thick, [x, y + thick / 2, z], { ...options, turn: [-90, 0, 0] });
  }

  /** A stone of any shape. */
  rock(
    surface: Surface,
    color: string,
    size: Spot,
    spot: Spot,
    options: PartOptions & { rough?: number; detail?: number; smooth?: boolean } = {},
  ) {
    const { rough = 0.22, detail = 2, smooth = false } = options;
    const shape = new IcosahedronGeometry(1, detail);
    const position = shape.getAttribute("position");
    const waves = Array.from({ length: 7 }, (_, index) => ({
      way: new Vector3(this.any(-1, 1), this.any(-1, 1), this.any(-1, 1)).multiplyScalar(1.3 + index * 0.7),
      phase: this.any(0, 6.3),
      force: 1 / (1 + index * 0.55),
    }));
    // Planes that cut the ball, which give stones their faces.
    const cuts = Array.from({ length: smooth ? 0 : 9 }, () => ({
      way: new Vector3(this.any(-1, 1), this.any(-0.5, 1), this.any(-1, 1)).normalize(),
      far: this.any(0.66, 0.9),
    }));
    const point = new Vector3();
    for (let index = 0; index < position.count; index++) {
      point.fromBufferAttribute(position, index);
      const bump = waves.reduce(
        (sum, { way, phase, force }) => sum + Math.sin(point.dot(way) * 2 + phase) * force,
        0,
      );
      point.multiplyScalar(1 + (bump * rough) / 2.6);
      for (const { way, far } of cuts) {
        const over = point.dot(way) - far;
        if (over > 0) point.addScaledVector(way, -over * 0.85);
      }
      position.setXYZ(index, point.x * 0.55 * size[0], Math.max(0, (point.y * 0.62 + 0.42) * size[1]), point.z * 0.55 * size[2]);
    }
    shape.computeVertexNormals();
    this.add(surface, color, shape, spot, options, 1, !smooth);
  }

  /** The leaves of a tree or a bush: a dark heart with small leaves all over it. */
  foliage(
    color: string,
    radius: Spot,
    spot: Spot,
    options: { leaves?: number; leaf?: number; vary?: number } = {},
  ) {
    const { leaves = 130, leaf = 0.11, vary = 0.28 } = options;
    this.ball("leaf", shade(color, 0.68), radius.map((side) => side * 0.86) as unknown as Spot, spot, { sides: 10, vary: 0 });
    const [positions, normals, uvs, colors]: [number[], number[], number[], number[]] = [[], [], [], []];
    const [out, side, tip] = [new Vector3(), new Vector3(), new Vector3()];
    const base = new Color(color);
    for (let index = 0; index < leaves; index++) {
      // Spread evenly over the ball.
      const height = 1 - (2 * (index + 0.5)) / leaves;
      const flat = Math.sqrt(1 - height * height);
      const angle = index * 2.39996 + this.any(-0.3, 0.3);
      out.set(Math.cos(angle) * flat, height, Math.sin(angle) * flat);
      side.set(this.any(-1, 1), this.any(-1, 1), this.any(-1, 1)).cross(out).normalize();
      tip.crossVectors(side, out).addScaledVector(out, this.any(0.2, 0.9)).normalize();
      const long = leaf * this.any(0.75, 1.35);
      const far = this.any(0.84, 1.06);
      const middle = new Vector3(out.x * radius[0], out.y * radius[1], out.z * radius[2]).multiplyScalar(far);
      const corners = [
        middle.clone().addScaledVector(tip, -long * 0.8),
        middle.clone().addScaledVector(side, long * 0.5),
        middle.clone().addScaledVector(tip, long),
        middle.clone().addScaledVector(side, -long * 0.5),
      ];
      // Lower leaves get less light from the sky.
      const tone = (0.72 + 0.38 * (height * 0.5 + 0.5)) * (1 + this.any(-vary, vary) * 0.6);
      const [red, green, blue] = [base.r * tone, base.g * tone, base.b * tone * (1 - vary * 0.2)];
      for (const corner of [0, 1, 2, 0, 2, 3]) {
        const { x, y, z } = corners[corner] as Vector3;
        positions.push(x, y, z);
        normals.push(out.x, out.y * 0.8 + 0.35, out.z);
        uvs.push(x, z);
        colors.push(red, green, blue);
      }
    }
    this.pour("leaf", spot, { positions, normals, uvs, colors });
  }

  /** A fire of several tongues. */
  flame(spot: Spot, size: number, colors: readonly [string, string, string] = FLAMES.fire) {
    const tongue = (color: string, wide: number, high: number, [x, y, z]: Spot) => {
      const lean = this.any(-0.25, 0.25) * wide;
      const outline = [[0, 0], [0.62, 0.12], [0.86, 0.3], [0.7, 0.52], [0.38, 0.75], [0.14, 0.92], [0, 1.04]] as const;
      const points = outline.map(([far, up]) => new Vector2(far * wide, up * high));
      const shape = new LatheGeometry(points, 9);
      const position = shape.getAttribute("position");
      for (let index = 0; index < position.count; index++) {
        const up = position.getY(index) / high;
        position.setX(index, position.getX(index) + lean * up * up * 2);
      }
      this.add("fire", color, shape, [spot[0] + x, spot[1] + y, spot[2] + z], { vary: 0.05 }, 1);
    };
    const [edge, heart, core] = colors;
    for (let index = 0; index < 5; index++) {
      const angle = index * 72 * RADIANS + this.any(0, 0.6);
      const far = size * 0.24;
      tongue(edge, size * this.any(0.15, 0.22), size * this.any(0.55, 0.85), [Math.cos(angle) * far, 0, Math.sin(angle) * far]);
    }
    tongue(edge, size * 0.27, size * 1.1, [0, 0, 0]);
    tongue(heart, size * 0.25, size * 0.78, [size * 0.05, size * 0.03, size * 0.09]);
    tongue(heart, size * 0.2, size * 0.7, [-size * 0.08, size * 0.03, -size * 0.06]);
    tongue(core, size * 0.17, size * 0.52, [0, size * 0.05, size * 0.15]);
    this.light([spot[0], spot[1] + size * 0.9, spot[2]]);
  }

  /**
   * Makes everything built so far as big as it can be inside some measures, standing on the middle
   * of the floor, or over it when it floats. It never grows more than `most` times.
   */
  fit(wide: number, high: number, over = 0, most = 99): void {
    const [low, top]: [number[], number[]] = [[9, 9, 9], [-9, -9, -9]];
    for (const { positions } of this.heaps.values()) {
      for (let at = 0; at < positions.length; at++) {
        const value = positions[at] ?? 0;
        low[at % 3] = Math.min(low[at % 3] ?? 0, value);
        top[at % 3] = Math.max(top[at % 3] ?? 0, value);
      }
    }
    const [x0 = 0, y0 = 0, z0 = 0, x1 = 0, y1 = 0, z1 = 0] = [...low, ...top];
    const scale = Math.min(most, wide / Math.max(x1 - x0, z1 - z0), high / (y1 - y0));
    const place = ([x, y, z]: Spot): Spot => [(x - (x0 + x1) / 2) * scale, (y - y0) * scale + over, (z - (z0 + z1) / 2) * scale];
    for (const { positions } of this.heaps.values()) {
      for (let at = 0; at < positions.length; at += 3) {
        [positions[at], positions[at + 1], positions[at + 2]] = place([positions[at] ?? 0, positions[at + 1] ?? 0, positions[at + 2] ?? 0]);
      }
    }
    if (this.glowAt) this.glowAt = place(this.glowAt);
  }

  /** What is built so far, ready to draw. */
  finish(): Built {
    const parts = new Map<Surface, BufferGeometry>();
    for (const [surface, { positions, normals, uvs, colors }] of this.heaps) {
      const shape = new BufferGeometry();
      const put = (name: string, values: number[], each: number) =>
        shape.setAttribute(name, new BufferAttribute(new Float32Array(values), each));
      put("position", positions, 3);
      put("normal", normals, 3);
      put("uv", uvs, 2);
      put("color", colors, 3);
      parts.set(surface, shape);
    }
    return { parts, glow: this.glowAt, top: this.topAt, ...(this.shelf ? { shelf: this.shelf } : {}) };
  }

  /**
   * Adds a part. Its texture is laid on its own axes before it is turned, with the grain of the
   * wood along the axis that it says.
   */
  private add(
    surface: Surface,
    color: string,
    shape: BufferGeometry,
    spot: Spot,
    { turn = [0, 0, 0], vary = 0.09, under, marks }: PartOptions,
    grain: 0 | 1 | 2,
    flat = false,
  ) {
    const solid = shape.index ? shape.toNonIndexed() : shape;
    if (flat) solid.computeVertexNormals();
    const [position, normal] = [solid.getAttribute("position"), solid.getAttribute("normal")];
    const tone = new Color(color);
    const dark = 1 + this.any(-vary, vary);
    const warm = this.any(-vary, vary) * 0.25;
    tone.setRGB(tone.r * dark * (1 + warm), tone.g * dark, tone.b * dark * (1 - warm));

    const belly = under === undefined ? undefined : new Color(under);
    const mark = marks && new Color(marks.color);
    const [phase, blend] = [this.any(0, 40), new Color()];

    const heap = { positions: [] as number[], normals: [] as number[], uvs: [] as number[], colors: [] as number[] };
    const [slideU, slideV] = [this.any(), this.any()];
    const corners = [new Vector3(), new Vector3(), new Vector3()] as const;
    const [one, two, face] = [new Vector3(), new Vector3(), new Vector3()];
    const rotation = new Euler(turn[0] * RADIANS, turn[1] * RADIANS, turn[2] * RADIANS);
    const spin = new Matrix4().makeRotationFromEuler(rotation);
    const facing = new Vector3();
    for (let first = 0; first + 2 < position.count; first += 3) {
      for (const [index, corner] of corners.entries()) corner.fromBufferAttribute(position, first + index);
      face.crossVectors(one.subVectors(corners[1], corners[0]), two.subVectors(corners[2], corners[0]));
      const sides = [Math.abs(face.x), Math.abs(face.y), Math.abs(face.z)] as const;
      if (sides[0] + sides[1] + sides[2] < 1e-12) continue;
      const out = sides[0] >= sides[1] && sides[0] >= sides[2] ? 0 : sides[1] >= sides[2] ? 1 : 2;
      const others = ([0, 1, 2] as const).filter((axis) => axis !== out);
      const [along, across] = others[1] === grain ? [others[1], others[0]] : [others[0], others[1]];
      for (const [index, corner] of corners.entries()) {
        heap.uvs.push(
          corner.getComponent(along ?? 0) / TILE + slideU,
          corner.getComponent(across ?? 1) / TILE + slideV,
        );
        facing.fromBufferAttribute(normal, first + index);
        blend.copy(tone);
        if (marks && mark) blend.lerp(mark, markAt(marks, corner, phase));
        if (belly) blend.lerp(belly, Math.min(1, Math.max(0, 0.15 - facing.y * 1.6)));
        facing.applyMatrix4(spin);
        corner.applyMatrix4(spin);
        heap.positions.push(corner.x, corner.y, corner.z);
        heap.normals.push(facing.x, facing.y, facing.z);
        heap.colors.push(blend.r, blend.g, blend.b);
      }
    }
    this.pour(surface, spot, heap);
    shape.dispose();
  }

  /** Puts some points in their place of the model. */
  private pour(surface: Surface, spot: Spot, { positions, normals, uvs, colors }: Heap) {
    let heap = this.heaps.get(surface);
    if (!heap) this.heaps.set(surface, (heap = { positions: [], normals: [], uvs: [], colors: [] }));
    const place = this.frame.clone().multiply(new Matrix4().makeTranslation(...spot));
    const turned = new Matrix3().getNormalMatrix(place);
    const isShaded = this.grounded && surface !== "fire" && surface !== "glass";
    const point = new Vector3();
    for (let at = 0; at < positions.length; at += 3) {
      point.set(positions[at] ?? 0, positions[at + 1] ?? 0, positions[at + 2] ?? 0).applyMatrix4(place);
      heap.positions.push(point.x, point.y, point.z);
      const low = Math.min(1, Math.max(0, point.y / 0.22));
      point.set(normals[at] ?? 0, normals[at + 1] ?? 0, normals[at + 2] ?? 0).applyMatrix3(turned).normalize();
      heap.normals.push(point.x, point.y, point.z);
      const light = isShaded ? (0.68 + 0.32 * low) * (point.y < -0.4 ? 0.8 : 1) : 1;
      heap.colors.push((colors[at] ?? 1) * light, (colors[at + 1] ?? 1) * light, (colors[at + 2] ?? 1) * light);
    }
    for (const value of uvs) heap.uvs.push(value);
  }
}

/** How much of the color of the marks a point takes. */
function markAt({ kind, tight = 1, much = 0.4 }: Marks, { x, y, z }: Vector3, phase: number): number {
  const by = tight * 16;
  const wave =
    kind === "stripes"
      ? Math.sin(z * by * 2.6 + Math.sin(y * by * 0.9 + phase) * 0.9 + Math.abs(x) * by * 0.7)
      : kind === "spots"
        ? Math.sin(x * by * 2 + phase) * Math.sin(y * by * 2.1 + phase * 2) + Math.sin(z * by * 1.9 + phase * 3) * 0.9
        : Math.sin(x * by * 0.5 + phase) + Math.sin(z * by * 0.55 + phase * 2) + Math.sin(y * by * 0.45 + phase * 3) * 0.6;
  const edge = 1 - much * 2;
  return Math.min(1, Math.max(0, (wave - edge) * 4));
}

/** The same color, lighter or darker. */
export function shade(color: string, amount: number): string {
  const { r, g, b } = new Color(color);
  const by = (value: number) => Math.min(1, value * amount);
  return `#${new Color(by(r), by(g), by(b)).getHexString()}`;
}

export function mix(one: string, other: string, part: number): string {
  return `#${new Color(one).lerp(new Color(other), part).getHexString()}`;
}

/** From the edge of a flame to its heart. */
export const FLAMES = {
  fire: ["#ff6a14", "#ffb02e", "#fff2a8"],
  blue: ["#2f7dff", "#6fd0ff", "#e8fbff"],
  green: ["#2fae4a", "#8ff06a", "#efffd0"],
  violet: ["#7a3cff", "#c08bff", "#f6e8ff"],
} as const satisfies Record<string, readonly [string, string, string]>;

/** The materials that the models share. */
export const PAINT = {
  oak: "#a8743f",
  pine: "#c4935a",
  walnut: "#74482a",
  ebony: "#4a3226",
  gray: "#8b7d6d",
  bark: "#6a4c34",
  birch: "#ddd6c8",
  stone: "#a09a90",
  slate: "#6f7378",
  sand: "#cbb489",
  marble: "#e6e0d6",
  brick: "#a4553c",
  obsidian: "#2d2a33",
  iron: "#8b9097",
  dark: "#4d5157",
  steel: "#c3cad1",
  brass: "#d6a548",
  gold: "#f2bd42",
  copper: "#c97a4a",
  silver: "#dfe4ea",
  leather: "#7d4f2e",
  rope: "#c2a470",
  straw: "#dcb95f",
  linen: "#e4d8c0",
  paper: "#efe2c2",
  wax: "#f3e7c9",
  bone: "#e6dabd",
  leaf: "#6fa048",
  moss: "#566f3c",
  pineleaf: "#3f7a4c",
  grass: "#82ab4c",
  dirt: "#8a6848",
  blood: "#8e1f1c",
  water: "#4f93a8",
  red: "#b53a32",
  blue: "#3c5f9c",
  green: "#4c7d4f",
  violet: "#7650a8",
  cream: "#ead9b4",
} as const;
