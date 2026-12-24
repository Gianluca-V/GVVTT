import { z } from "zod";

export const GRID_SHAPES = ["square", "hex", "none"] as const;
const FEET = { ft: 1, m: 10 / 3, km: 10_000 / 3, mi: 5280 } as const;
export const GRID_UNITS = Object.keys(FEET) as [keyof typeof FEET, ...(keyof typeof FEET)[]];

export const GridSchema = z
  .strictObject({
    shape: z
      .enum(GRID_SHAPES)
      .default("square")
      .describe(
        "In a grid of hexagons, x and y are its column and its row, and odd rows are half a " +
          'hexagon to the right. With "none", tokens stand anywhere and x and y can have decimals',
      ),
    size: z.number().positive().max(10_000).default(5).describe("What a square measures"),
    unit: z.enum(GRID_UNITS).default("ft"),
    color: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
    opacity: z.number().min(0).max(1).optional().describe("Of its lines; 0 hides them"),
  })
  .describe("Without it, squares of 5 feet");
export type Grid = z.infer<typeof GridSchema>;

/** Feet that each square measures. */
export const feetPerSquare = (grid?: Grid): number => (grid ? grid.size * FEET[grid.unit] : 5);

/** How far to the right a row stands, in squares. */
export const shiftOf = (grid: Grid | undefined, y: number): number =>
  grid?.shape === "hex" && Math.abs(Math.round(y)) % 2 === 1 ? 0.5 : 0;

/** The middle of a square or of a hexagon. */
export const centerOf = (grid: Grid | undefined, x: number, y: number) => ({
  x: x + 0.5 + shiftOf(grid, y),
  y: y + 0.5,
});

/** The square or the hexagon where a point of the map falls. */
export function squareAt(grid: Grid | undefined, { x, y }: { x: number; y: number }) {
  const row = Math.floor(y);
  return { x: Math.floor(x - shiftOf(grid, row)), y: row };
}

/** Hexagons that somebody crosses to go from one to another. */
export function hexagonsBetween(
  a: { x: number; y: number },
  b: { x: number; y: number },
): number {
  const slanted = ({ x, y }: { x: number; y: number }) => x - (y - (y & 1)) / 2;
  const [across, down] = [slanted(b) - slanted(a), b.y - a.y];
  return Math.max(Math.abs(across), Math.abs(down), Math.abs(across + down));
}
