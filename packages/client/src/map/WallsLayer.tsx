import type { Wall } from "@gvvtt/rules";
import type { Place, Seen } from "./orbit";

/** Closer to the camera than this many heights of the map per square, a place cannot be drawn. */
const TOO_CLOSE = 15;

/** Walls and doors, only for the GM. A path for each kind, whatever the view. */
export function WallsLayer({
  walls,
  place,
  width,
  height,
  drawing = false,
}: {
  walls: readonly Wall[];
  place(place: Place): Seen;
  width: number;
  height: number;
  /** Still being drawn. */
  drawing?: boolean;
}) {
  const pathOf = (door: Wall["door"]) =>
    walls
      .filter((wall) => wall.door === door)
      .map((wall) => strokeOf(wall, place, height))
      .join("");
  const [solid, closed, open] = [pathOf(undefined), pathOf("closed"), pathOf("open")];
  return (
    <svg
      className={drawing ? "walls walls-drawing" : "walls"}
      width={width}
      height={height}
      aria-hidden
    >
      <path className="wall-edge" d={solid + open} />
      <path className="wall" d={solid} />
      <path className="door-edge" d={closed} />
      <path className="door" d={closed} />
      <path className="door door-open" d={open} />
    </svg>
  );
}

/** In steps of a square, so that a long wall can go behind the camera without disappearing. */
function strokeOf({ from, to }: Wall, place: (place: Place) => Seen, height: number): string {
  const steps = Math.ceil(Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)));
  let isDown = false;
  let path = "";
  for (let step = 0; step <= steps; step++) {
    const part = step / steps;
    const { x, y, square } = place({
      x: from.x + (to.x - from.x) * part,
      y: from.y + (to.y - from.y) * part,
      z: 0,
    });
    const isSeen = square < height * TOO_CLOSE;
    if (isSeen) path += `${isDown ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    isDown = isSeen;
  }
  return path;
}
