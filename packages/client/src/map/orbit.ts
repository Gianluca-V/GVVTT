import type { Point } from "./camera";

/** A position in squares: the column, the row and the height. */
export interface Place extends Point {
  z: number;
}

/** A place on the screen, with the pixels that one square measures there. */
export interface Seen extends Point {
  square: number;
}

/** A camera that turns around a point of the floor. Angles are in radians. */
export interface Orbit extends Point {
  distance: number;
  /** 0 looks north, with the rows as in the 2D map. */
  turn: number;
  /** Height of the camera over the horizon; a quarter turn looks straight down. */
  tilt: number;
}

interface Box {
  width: number;
  height: number;
}

interface Scene {
  columns: number;
  rows: number;
}

export const FIELD_OF_VIEW = 35;
const FIRST_TILT = 0.95;
const MIN_TILT = 0.36;
const MIN_DISTANCE = 4;
const MARGIN = 0.94;
/** Side of a square, in pixels, that can be read and touched. */
const TOUCHABLE = 40;
const TOO_SMALL = 24;

const focal = ({ height }: Box) => height / 2 / Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
const limit = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const dot = (a: Place, b: Place) => a.x * b.x + a.y * b.y + a.z * b.z;

/** Where the camera is and the directions of its screen. */
export function axesOf({ x, y, distance, turn, tilt }: Orbit) {
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  const [high, flat] = [Math.sin(tilt), Math.cos(tilt)];
  return {
    eye: { x: x + distance * sin * flat, y: y + distance * cos * flat, z: distance * high },
    forward: { x: -sin * flat, y: -cos * flat, z: -high },
    right: { x: cos, y: -sin, z: 0 },
    up: { x: -sin * high, y: -cos * high, z: flat },
  };
}

export function seen(orbit: Orbit, box: Box, place: Place): Seen {
  const { eye, forward, right, up } = axesOf(orbit);
  const away = { x: place.x - eye.x, y: place.y - eye.y, z: place.z - eye.z };
  // Behind the camera there is nothing to see; the smallest depth keeps the numbers finite.
  const square = focal(box) / Math.max(0.01, dot(away, forward));
  return {
    x: box.width / 2 + dot(away, right) * square,
    y: box.height / 2 - dot(away, up) * square,
    square,
  };
}

/** The position under a point of the screen, on a floor at that height. */
export function groundAt(orbit: Orbit, box: Box, point: Point, z: number): Point | undefined {
  const { eye, forward, right, up } = axesOf(orbit);
  const across = (point.x - box.width / 2) / focal(box);
  const above = (box.height / 2 - point.y) / focal(box);
  const along = (axis: "x" | "y" | "z") => forward[axis] + right[axis] * across + up[axis] * above;
  const steps = (z - eye.z) / along("z");
  if (!Number.isFinite(steps) || steps <= 0) return undefined;
  return { x: eye.x + along("x") * steps, y: eye.y + along("y") * steps };
}

function within(orbit: Orbit, { columns, rows }: Scene): Orbit {
  return { ...orbit, x: limit(orbit.x, 0, columns), y: limit(orbit.y, 0, rows) };
}

export function pan(orbit: Orbit, box: Box, scene: Scene, from: Point, to: Point): Orbit {
  const start = groundAt(orbit, box, from, 0);
  const end = groundAt(orbit, box, to, 0);
  if (!start || !end) return orbit;
  return within({ ...orbit, x: orbit.x + start.x - end.x, y: orbit.y + start.y - end.y }, scene);
}

export function zoom(orbit: Orbit, box: Box, scene: Scene, point: Point, factor: number): Orbit {
  const farthest = Math.max(whole(scene, box).distance * 1.5, MIN_DISTANCE);
  const distance = limit(orbit.distance / factor, MIN_DISTANCE, farthest);
  const ratio = distance / orbit.distance;
  const still = groundAt(orbit, box, point, 0) ?? orbit;
  return within(
    {
      ...orbit,
      distance,
      x: still.x + (orbit.x - still.x) * ratio,
      y: still.y + (orbit.y - still.y) * ratio,
    },
    scene,
  );
}

export function turn(orbit: Orbit, around: number, over: number): Orbit {
  return {
    ...orbit,
    turn: orbit.turn + around,
    tilt: limit(orbit.tilt + over, MIN_TILT, Math.PI / 2),
  };
}

export function whole({ columns, rows }: Scene, box: Box): Orbit {
  const at = (distance: number): Orbit => ({
    x: columns / 2,
    y: rows / 2,
    distance,
    turn: 0,
    tilt: FIRST_TILT,
  });
  const fits = (distance: number) =>
    [0, columns].every((x) =>
      [0, rows].every((y) => {
        const corner = seen(at(distance), box, { x, y, z: 0 });
        return (
          Math.abs(corner.x - box.width / 2) <= (box.width / 2) * MARGIN &&
          Math.abs(corner.y - box.height / 2) <= (box.height / 2) * MARGIN
        );
      }),
    );
  // Near enough for a corner to be behind the camera never counts as fitting.
  let [near, far] = [Math.hypot(columns, rows) / 2 + 0.1, 100_000];
  if (box.width === 0 || box.height === 0) return at(near);
  for (let step = 0; step < 40; step++) {
    const middle = Math.sqrt(near * far);
    if (fits(middle)) far = middle;
    else near = middle;
  }
  return at(far);
}

/** Like the 2D map: whole when its squares are big enough, or closer to what matters. */
export function openOrbit(scene: Scene, box: Box, focus: Point): Orbit {
  const all = whole(scene, box);
  if (box.height === 0 || focal(box) / all.distance >= TOO_SMALL) return all;
  return { ...all, ...focus, distance: focal(box) / TOUCHABLE };
}

/** A step on the screen as a step on the grid, whatever side the camera looks from. */
export function quarter({ turn }: Orbit, x: number, y: number): [number, number] {
  let step: [number, number] = [x, y];
  const quarters = ((Math.round(turn / (Math.PI / 2)) % 4) + 4) % 4;
  for (let index = 0; index < quarters; index++) step = [step[1], -step[0]];
  // Adding zero turns -0 into 0.
  return [step[0] + 0, step[1] + 0];
}
