import { type Wall, WALL_KINDS } from "@gvvtt/rules";
import type { Place, Seen } from "./orbit";

/** Closer to the camera than this many heights of the map per square, a place cannot be drawn. */
const TOO_CLOSE = 15;

/** Walls and doors. A path for each kind, whatever the view. Players only have doors. */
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
  const pathOf = (isIt: (wall: Wall) => unknown) =>
    walls
      .filter(isIt)
      .map((wall) => strokeOf(wall, place, height))
      .join("");
  const solid = pathOf(({ door, kind }) => !door && !kind);
  const [closed, open] = [pathOf(({ door }) => door === "closed"), pathOf(({ door }) => door === "open")];
  const kinds = WALL_KINDS.map((kind) => [kind, pathOf((wall) => !wall.door && wall.kind === kind)] as const);
  return (
    <svg
      className={drawing ? "walls walls-drawing" : "walls"}
      width={width}
      height={height}
      aria-hidden
    >
      <path className="wall-edge" d={solid + open} />
      <path className="wall" d={solid} />
      {kinds.map(([kind, path]) => (path ? <path key={kind} className={`wall-${kind}`} d={path} /> : null))}
      <path className="door-secret" d={pathOf(({ secret }) => secret)} />
      <path className="door-locked" d={pathOf(({ locked }) => locked)} />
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
