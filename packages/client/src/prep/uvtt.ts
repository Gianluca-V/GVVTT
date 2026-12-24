import type { Wall } from "@gvvtt/rules";
import { z } from "zod";

/**
 * Maps with their walls, doors and lamps, as other programs save them: Universal VTT, which are
 * the files .dd2vtt, .uvtt and .df2vtt.
 */
export const UVTT_FILES = ".dd2vtt,.uvtt,.df2vtt";

const Point = z.object({ x: z.number(), y: z.number() });
const Stretches = z.array(z.array(Point)).default([]);
const FileSchema = z.object({
  resolution: z.object({ map_origin: Point.default({ x: 0, y: 0 }), map_size: Point }),
  line_of_sight: Stretches,
  objects_line_of_sight: Stretches,
  portals: z.array(z.object({ bounds: z.array(Point), closed: z.boolean().default(true) })).default([]),
  lights: z
    .array(z.object({ position: Point, range: z.number(), color: z.string().optional() }))
    .default([]),
  environment: z.object({ ambient_light: z.string().optional() }).optional(),
  image: z.string().optional(),
});

const LARGEST = 200;
const MOST_WALLS = 2000;
const MOST_LAMPS = 190;
const FEET_PER_SQUARE = 5;

export interface ReadMap {
  scene: {
    name: string;
    columns: number;
    rows: number;
    fog: true;
    autoVision: true;
    light: "bright" | "dim" | "dark";
    walls: Wall[];
  };
  lamps: {
    position: { x: number; y: number };
    light: { bright: number; dim: number; color?: string };
  }[];
  image: File | undefined;
  /** Walls that do not fit in a scene. */
  lost: number;
}

export function readUvtt(text: string, name: string): ReadMap | undefined {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return undefined;
  }
  const read = FileSchema.safeParse(json);
  if (!read.success) return undefined;
  const { resolution, line_of_sight, objects_line_of_sight, portals, lights, environment, image } =
    read.data;
  const { map_origin: origin, map_size: size } = resolution;
  const [columns, rows] = [size.x, size.y].map((side) =>
    Math.min(LARGEST, Math.max(1, Math.round(side))),
  ) as [number, number];
  const place = ({ x, y }: { x: number; y: number }) => ({
    x: within(x - origin.x, columns),
    y: within(y - origin.y, rows),
  });
  const stretch = (from: { x: number; y: number }, to: { x: number; y: number }): Wall[] => {
    const [a, b] = [place(from), place(to)];
    return a.x === b.x && a.y === b.y ? [] : [{ from: a, to: b }];
  };
  const walls = [...line_of_sight, ...objects_line_of_sight].flatMap((line) =>
    line.slice(1).flatMap((to, index) => stretch(line[index] ?? to, to)),
  );
  const doors = portals.flatMap(({ bounds: [from, to], closed }) =>
    from && to
      ? stretch(from, to).map((wall): Wall => ({ ...wall, door: closed ? "closed" : "open" }))
      : [],
  );
  const fitting = [...walls.slice(0, MOST_WALLS - doors.length), ...doors].slice(0, MOST_WALLS);
  return {
    scene: {
      name,
      columns,
      rows,
      fog: true,
      autoVision: true,
      light: lightOf(environment?.ambient_light),
      walls: fitting,
    },
    lamps: lights
      .filter(({ range }) => range > 0)
      .slice(0, MOST_LAMPS)
      .map(({ position, range, color }) => {
        const { x, y } = place(position);
        const half = Math.min(500, Math.round((range * FEET_PER_SQUARE) / 2));
        const tint = colorIn(color);
        return {
          position: { x: Math.min(columns - 1, Math.floor(x)), y: Math.min(rows - 1, Math.floor(y)) },
          light: { bright: half, dim: half, ...(tint ? { color: tint } : {}) },
        };
      }),
    image: image ? pictureOf(image, name) : undefined,
    lost: walls.length + doors.length - fitting.length,
  };
}

const within = (value: number, most: number): number =>
  Math.round(Math.min(most, Math.max(0, value)) * 100) / 100;

/** Colors have their opacity first, and only some programs leave it out. */
function colorIn(color: string | undefined): string | undefined {
  const digits = color?.replace("#", "").slice(-6).toLowerCase();
  return digits && /^[0-9a-f]{6}$/.test(digits) ? `#${digits}` : undefined;
}

function lightOf(ambient: string | undefined): ReadMap["scene"]["light"] {
  const color = colorIn(ambient);
  if (!color) return "bright";
  const value = Number.parseInt(color.slice(1), 16);
  const brightest = Math.max(value >> 16, (value >> 8) & 255, value & 255);
  return brightest > 170 ? "bright" : brightest > 70 ? "dim" : "dark";
}

const KINDS = [
  ["iVBOR", "png"],
  ["UklGR", "webp"],
  ["/9j/", "jpeg"],
] as const;

function pictureOf(encoded: string, name: string): File | undefined {
  const text = encoded.replace(/^data:[^,]*,/, "");
  const kind = KINDS.find(([start]) => text.startsWith(start))?.[1];
  if (!kind) return undefined;
  const bytes = Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
  return new File([bytes], `${name}.${kind}`, { type: `image/${kind}` });
}
