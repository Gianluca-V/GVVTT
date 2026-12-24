import {
  BoxGeometry,
  BufferGeometry,
  DodecahedronGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  OctahedronGeometry,
  TetrahedronGeometry,
  Vector3,
} from "three";
import type { Shape } from "./dice";

export interface Face {
  center: Vector3;
  normal: Vector3;
  /** Where the top of its number points to. */
  up: Vector3;
  /** Distance from the center to the closest side. */
  room: number;
}

export interface Solid {
  geometry: BufferGeometry;
  faces: Face[];
}

const cache = new Map<Shape, Solid>();

/** The shape of a die, about as big as a ball of radius 1, with its flat faces found. */
export function solidOf(shape: Shape): Solid {
  const known = cache.get(shape);
  if (known) return known;
  const geometry = geometryOf(shape).toNonIndexed();
  geometry.computeVertexNormals();
  const solid = { geometry, faces: facesOf(geometry) };
  cache.set(shape, solid);
  return solid;
}

function geometryOf(shape: Shape): BufferGeometry {
  switch (shape) {
    case 4:
      return indexed(new TetrahedronGeometry(1.25));
    case 6:
      return indexed(new BoxGeometry(1.3, 1.3, 1.3));
    case 8:
      return indexed(new OctahedronGeometry(1.1));
    case 10:
      return indexed(kites());
    case 12:
      return indexed(new DodecahedronGeometry(1));
    case 20:
      return indexed(new IcosahedronGeometry(1.05));
  }
}

/** Every shape with an index, even a trivial one, so that all of them are taken apart alike. */
function indexed(geometry: BufferGeometry): BufferGeometry {
  if (!geometry.index) {
    geometry.setIndex([...Array(geometry.getAttribute("position").count).keys()]);
  }
  return geometry;
}

/** Ten kites around two points. The heights are those that make each kite flat. */
function kites(): BufferGeometry {
  const zigzag = 0.1056;
  const pole = zigzag * 9.472;
  const ring = Array.from({ length: 10 }, (_, index) => {
    const angle = (index * Math.PI) / 5;
    return new Vector3(Math.cos(angle), Math.sin(angle), index % 2 ? zigzag : -zigzag);
  });
  const at = (index: number) => ring[(index + 10) % 10] as Vector3;
  const points = ring.flatMap((middle, index) => {
    const end = new Vector3(0, 0, index % 2 ? -pole : pole);
    const [before, after] = [at(index - 1), at(index + 1)];
    return index % 2
      ? [end, middle, before, end, after, middle]
      : [end, before, middle, end, middle, after];
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(points.flatMap(({ x, y, z }) => [x * 1.1, y * 1.1, z * 1.1]), 3),
  );
  return geometry;
}

function facesOf(geometry: BufferGeometry): Face[] {
  const position = geometry.getAttribute("position");
  const found: { normal: Vector3; corners: Vector3[] }[] = [];
  for (let at = 0; at < position.count; at += 3) {
    const corners = [0, 1, 2].map((more) => new Vector3().fromBufferAttribute(position, at + more));
    const [a, b, c] = corners as [Vector3, Vector3, Vector3];
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const same = found.find((one) => one.normal.dot(normal) > 0.99);
    const face = same ?? { normal, corners: [] };
    if (!same) found.push(face);
    for (const corner of corners) {
      if (!face.corners.some((one) => one.distanceTo(corner) < 0.001)) face.corners.push(corner);
    }
  }
  return found.map(({ normal, corners }) => {
    const center = corners
      .reduce((sum, corner) => sum.add(corner), new Vector3())
      .divideScalar(corners.length);
    const side = corners[0]?.clone().sub(center).normalize() ?? new Vector3(0, 1, 0);
    const turn = (corner: Vector3) => {
      const arm = corner.clone().sub(center);
      return Math.atan2(arm.dot(normal.clone().cross(side)), arm.dot(side));
    };
    const around = [...corners].sort((a, b) => turn(a) - turn(b));
    const sides = around.map((corner, index) => {
      const next = around[(index + 1) % around.length] ?? corner;
      return { middle: corner.clone().add(next).divideScalar(2), corner, next };
    });
    const room = Math.min(
      ...sides.map(({ corner, next }) => {
        const edge = next.clone().sub(corner).normalize();
        return corner.clone().sub(center).cross(edge).length();
      }),
    );
    // A square stands on its side; everything else, with its sharpest corner upwards.
    const farthest = [...corners].sort((a, b) => b.distanceTo(center) - a.distanceTo(center))[0];
    const goal = corners.length === 4 && isSquare(corners, center) ? sides[0]?.middle : farthest;
    const up = (goal ?? center).clone().sub(center).normalize();
    return { center, normal, up, room };
  });
}

function isSquare(corners: readonly Vector3[], center: Vector3): boolean {
  const reach = corners.map((corner) => corner.distanceTo(center));
  return Math.max(...reach) - Math.min(...reach) < 0.001;
}
