/** Side of a square of the grid in pixels, at zoom 1. */
export const SQUARE = 64;
const MIN_ZOOM = 0.08;
const MAX_ZOOM = 4;
const MARGIN = 0.94;

export interface Point {
  x: number;
  y: number;
}

/** Where the corner of the scene is on screen, and its scale. */
export interface Camera extends Point {
  zoom: number;
}

export function zoomAt(camera: Camera, point: Point, factor: number): Camera {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, camera.zoom * factor));
  const ratio = zoom / camera.zoom;
  return {
    zoom,
    x: point.x - (point.x - camera.x) * ratio,
    y: point.y - (point.y - camera.y) * ratio,
  };
}

export function moveBy(camera: Camera, x: number, y: number): Camera {
  return { ...camera, x: camera.x + x, y: camera.y + y };
}

export function fit(
  scene: { columns: number; rows: number },
  view: { width: number; height: number },
): Camera {
  const [width, height] = [scene.columns * SQUARE, scene.rows * SQUARE];
  const wanted = Math.min(view.width / width, view.height / height) * MARGIN;
  const zoom = Math.min(1.5, Math.max(MIN_ZOOM, wanted));
  return { zoom, x: (view.width - width * zoom) / 2, y: (view.height - height * zoom) / 2 };
}

/** The square under a point of the screen. It can be outside the scene. */
export function squareAt(camera: Camera, point: Point): Point {
  return {
    x: Math.floor((point.x - camera.x) / (SQUARE * camera.zoom)),
    y: Math.floor((point.y - camera.y) / (SQUARE * camera.zoom)),
  };
}

/** Side of a square, in pixels, that can be read and touched. */
const TOUCHABLE = 36;
/** Below this side the whole scene is too small to play on. */
const TOO_SMALL = 24;

/**
 * How a scene opens: whole when its squares are big enough, or closer and around the token that
 * matters to this person.
 */
export function open(
  scene: { columns: number; rows: number },
  view: { width: number; height: number },
  focus: Point,
): Camera {
  const whole = fit(scene, view);
  if (whole.zoom * SQUARE >= TOO_SMALL || view.width === 0) return whole;
  const zoom = TOUCHABLE / SQUARE;
  const place = (squares: number, size: number, at: number) => {
    const length = squares * TOUCHABLE;
    if (length <= size) return (size - length) / 2;
    return Math.min(0, Math.max(size - length, size / 2 - at * TOUCHABLE));
  };
  return {
    zoom,
    x: place(scene.columns, view.width, focus.x),
    y: place(scene.rows, view.height, focus.y),
  };
}
