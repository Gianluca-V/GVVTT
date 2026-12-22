import type { Place } from "./orbit";

/** The box around a model, in its own units: x to the right, y towards the viewer, z upwards. */
export interface Bounds {
  min: Place;
  max: Place;
}

/** The box after turning the model clockwise, as seen from above. */
export function boundsAfterTurn({ min, max }: Bounds, degrees: number): Bounds {
  const angle = (degrees * Math.PI) / 180;
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const corners = [min.x, max.x].flatMap((x) =>
    [min.y, max.y].map((y) => ({ x: x * cos - y * sin, y: x * sin + y * cos })),
  );
  const of = (axis: "x" | "y") => corners.map((corner) => corner[axis]);
  return {
    min: { x: Math.min(...of("x")), y: Math.min(...of("y")), z: min.z },
    max: { x: Math.max(...of("x")), y: Math.max(...of("y")), z: max.z },
  };
}

/** Sizes and moves a model so that it covers the columns of a scene and rests on its floor. */
export function placeModel(bounds: Bounds, rotation: number, columns: number) {
  const { min, max } = boundsAfterTurn(bounds, rotation);
  const [width, depth] = [max.x - min.x, max.y - min.y];
  const round = (value: number) => Math.round(value * 1000) / 1000 + 0;
  const scale = round(width > 0 ? columns / width : 1) || 0.001;
  return {
    scale,
    rotation,
    offset: { x: round(-min.x * scale), y: round(-min.y * scale), z: round(-min.z * scale) },
    /** Rows that the model covers. */
    rows: Math.min(200, Math.max(1, Math.round(depth * scale))),
  };
}
