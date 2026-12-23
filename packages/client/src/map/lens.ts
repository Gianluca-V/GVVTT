import { useMemo, useState } from "react";
import type { SeenScene } from "../table/model";
import { type Camera, fit, moveBy, open, type Point, positionAt, SQUARE, zoomAt } from "./camera";
import { groundAt, openOrbit, type Orbit, pan, type Place, quarter, type Seen, seen, turn, whole, zoom } from "./orbit";

/** How a view shows the grid. The map handles the pointer in the same way through any of them. */
export interface Lens {
  /** The position in squares under a point of the screen, at that height. */
  at(point: Point, height?: number): Point | undefined;
  seen(place: Place): Seen;
  /** Moves the view so that what was under one point goes to the other. */
  pan(from: Point, to: Point): void;
  zoom(point: Point, factor: number): void;
  whole(): void;
  /** Puts a place of the grid in the middle. */
  look(at: Point): void;
  /** A step on the screen as a step on the grid. */
  step(x: number, y: number): [number, number];
}

export interface OrbitLens extends Lens {
  orbit: Orbit;
  turn(around: number, over: number): void;
}

interface Box {
  width: number;
  height: number;
}

// Until somebody moves a view, it follows the size of the window.

export function useFlatLens(scene: SeenScene, box: Box, focus: Point): Lens & { camera: Camera } {
  const [chosen, setChosen] = useState<Camera | "whole">();
  const { columns, rows } = scene;
  const camera = useMemo(() => {
    if (typeof chosen === "object") return chosen;
    return chosen ? fit({ columns, rows }, box) : open({ columns, rows }, box, focus);
  }, [chosen, columns, rows, box, focus]);
  const change = (next: (camera: Camera) => Camera) =>
    setChosen((current) => next(typeof current === "object" ? current : camera));
  const square = SQUARE * camera.zoom;
  return {
    camera,
    at: (point) => positionAt(camera, point),
    seen: ({ x, y }) => ({ x: camera.x + x * square, y: camera.y + y * square, square }),
    pan: (from, to) => change((current) => moveBy(current, to.x - from.x, to.y - from.y)),
    zoom: (point, factor) => change((current) => zoomAt(current, point, factor)),
    whole: () => setChosen("whole"),
    look: ({ x, y }) =>
      change(({ zoom }) => ({
        zoom,
        x: box.width / 2 - x * SQUARE * zoom,
        y: box.height / 2 - y * SQUARE * zoom,
      })),
    step: (x, y) => [x, y],
  };
}

export function useOrbitLens(scene: SeenScene, box: Box, focus: Point): OrbitLens {
  const [chosen, setChosen] = useState<Orbit | "whole">();
  const { columns, rows } = scene;
  // The same one until the view moves, so that whoever draws with it knows that it did not.
  const orbit = useMemo(() => {
    if (typeof chosen === "object") return chosen;
    return chosen ? whole({ columns, rows }, box) : openOrbit({ columns, rows }, box, focus);
  }, [chosen, columns, rows, box, focus]);
  const change = (next: (orbit: Orbit) => Orbit) =>
    setChosen((current) => next(typeof current === "object" ? current : orbit));
  return {
    orbit,
    at: (point, height = 0) => groundAt(orbit, box, point, height),
    seen: (place) => seen(orbit, box, place),
    pan: (from, to) => change((current) => pan(current, box, scene, from, to)),
    zoom: (point, factor) => change((current) => zoom(current, box, scene, point, factor)),
    turn: (around, over) => change((current) => turn(current, around, over)),
    whole: () => setChosen("whole"),
    look: ({ x, y }) => change((current) => ({ ...current, x, y })),
    step: (x, y) => quarter(orbit, x, y),
  };
}
