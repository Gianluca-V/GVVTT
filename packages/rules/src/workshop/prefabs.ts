import { squaresOf } from "../table";
import { type Prop, PROPS } from "./props";
import { tokenOfProp } from "./token";

/** The families of prefabs, in the order of the panel. */
export const PREFAB_GROUPS = ["town", "wild", "dungeon"] as const;
export type PrefabGroup = (typeof PREFAB_GROUPS)[number];

type Changes = Partial<Pick<Prop, "name" | "color" | "description" | "gmNotes" | "hidden">>;
/** A prop, the corner of its squares, and its degrees clockwise. At 0, its front looks south. */
export type Piece = readonly [prop: string, x: number, y: number, rotation?: number, changes?: Changes];

interface Corner {
  x: number;
  y: number;
}
export interface PrefabWall {
  from: Corner;
  to: Corner;
  door?: "closed";
}

/** A common place, ready to put on a scene. Each thing inside is a token of its own. */
export interface Prefab {
  id: string;
  name: string;
  group: PrefabGroup;
  description: string;
  columns: number;
  rows: number;
  pieces: readonly Piece[];
  /** What blocks sight. Doors open with the ones that are drawn. */
  walls: readonly PrefabWall[];
}

const propsById = new Map(PROPS.map((prop) => [prop.id, prop]));
function known(id: string): Prop {
  const prop = propsById.get(id);
  if (!prop) throw new Error(`There is no prop called ${id}`);
  return prop;
}

export interface PrefabOptions {
  /** Quarter turns clockwise. */
  turns?: number;
  /** Without them, the place stands on the map of the scene. */
  floors?: boolean;
}

/** The squares that a prefab takes. */
export function prefabArea({ columns, rows }: Prefab, { turns = 0 }: PrefabOptions = {}) {
  return turns % 2 ? { columns: rows, rows: columns } : { columns, rows };
}

/** The tokens and the walls of a prefab whose corner is on a square of a scene. */
export function prefabAt(
  prefab: Prefab,
  sceneId: string,
  corner: Corner,
  { turns = 0, floors = true }: PrefabOptions = {},
) {
  const quarters = ((turns % 4) + 4) % 4;
  // Turning a sheet of so many rows takes its left bottom corner to the left top one.
  const turned = (at: Corner, side: number): Corner => {
    let { x, y } = at;
    let { columns, rows } = prefab;
    for (let turn = 0; turn < quarters; turn++) {
      [x, y] = [rows - y - side, x];
      [columns, rows] = [rows, columns];
    }
    return { x: corner.x + x, y: corner.y + y };
  };
  const tokens = prefab.pieces
    .filter(([id]) => floors || !id.startsWith("floor-"))
    .map(([id, x, y, rotation = 0, changes]) => {
      const prop = { ...known(id), ...changes };
      const degrees = (rotation + quarters * 90) % 360;
      return {
        sceneId,
        ...tokenOfProp(prop),
        position: { ...turned({ x, y }, squaresOf(prop.size)), elevation: 0 },
        ...(degrees ? { rotation: degrees } : {}),
      };
    });
  const walls = prefab.walls.map(({ from, to, door }) => ({
    from: turned(from, 0),
    to: turned(to, 0),
    ...(door ? { door } : {}),
  }));
  return { tokens, walls };
}

// ---- How places are drawn ----

type Side = "n" | "e" | "s" | "w";
/** A door, a window or a gap: its side, how far from the left or from the top, and its prop. */
type Opening = readonly [side: Side, at: number, prop: string];
/** Squares without a wall. */
const GAP = "gap";

interface Drawing {
  pieces: Piece[];
  walls: PrefabWall[];
}

const TURNS: Record<Side, number> = { n: 0, e: 90, s: 180, w: 270 };
const sideOf = (id: string) => (id === GAP ? 2 : squaresOf(known(id).size));

/** Walls of these kinds come in lengths of 4, 2 and 1 squares; the others, only of 2. */
const LENGTHS: Record<string, readonly (readonly [string, number])[]> = Object.fromEntries(
  ["wall-stone", "wall-plaster", "wall-wood"].map((id) => [
    id,
    [
      [`${id}-4`, 4],
      [id, 2],
      [`${id}-1`, 1],
    ] as const,
  ]),
);

/**
 * A straight wall. Its side says which way it looks: one of the north goes along the top of its
 * squares, which are to its south.
 */
function wall(
  kind: string,
  side: Side,
  line: number,
  from: number,
  to: number,
  openings: readonly (readonly [at: number, prop: string])[] = [],
  blocks = true,
): Drawing {
  const drawing: Drawing = { pieces: [], walls: [] };
  const flat = side === "n" || side === "s";
  const put = (id: string, at: number, length: number) => {
    const across = side === "n" || side === "w" ? line : line - length;
    drawing.pieces.push(flat ? [id, at, across, TURNS[side]] : [id, across, at, TURNS[side]]);
  };
  const block = (start: number, end: number, door?: "closed") => {
    const point = (at: number) => (flat ? { x: at, y: line } : { x: line, y: at });
    drawing.walls.push({ from: point(start), to: point(end), ...(door ? { door } : {}) });
  };
  const fill = (start: number, end: number) => {
    if (start >= end) return;
    if (blocks) block(start, end);
    let at = start;
    for (const [id, length] of LENGTHS[kind] ?? [[kind, 2] as const]) {
      for (; end - at >= length; at += length) put(id, at, length);
    }
  };
  let at = from;
  for (const [start, id] of [...openings].sort(([one], [other]) => one - other)) {
    fill(at, start);
    at = start + sideOf(id);
    if (id === GAP) continue;
    put(id, start, sideOf(id));
    // A window lets everybody look through it.
    if (/^(door-|portcullis|bars)/.test(id)) block(start, at, "closed");
  }
  fill(at, to);
  return drawing;
}

/** Tiles that look right whatever their turn; the others only half a turn, and some never. */
const ANY_TURN = new Set(["floor-dungeon", "floor-dirt", "floor-grass"]);
const NO_TURN = new Set(["floor-marble", "floor-water", "floor-sand"]);

/** Tiles of a kind of floor, the biggest that fit, each turned so that they do not look the same. */
function floor(kind: string, x: number, y: number, columns: number, rows: number): Piece[] {
  const pieces: Piece[] = [];
  const small = propsById.has(`${kind}-2`);
  const turnOf = (column: number, row: number) => {
    if (NO_TURN.has(kind)) return 0;
    const turn = (column * 3 + row * 5 + Math.floor((column * row) / 3)) % 4;
    return ANY_TURN.has(kind) ? turn * 90 : (turn % 2) * 180;
  };
  for (let row = 0; row < rows; row += 4) {
    for (let column = 0; column < columns; column += 4) {
      if (columns - column >= 4 && rows - row >= 4) {
        pieces.push([kind, x + column, y + row, turnOf(column / 4, row / 4)]);
        continue;
      }
      if (!small) throw new Error(`${kind} does not fill ${columns} by ${rows}`);
      for (let down = 0; down < Math.min(4, rows - row); down += 2) {
        for (let right = 0; right < Math.min(4, columns - column); right += 2) {
          const [across, along] = [column + right, row + down];
          pieces.push([`${kind}-2`, x + across, y + along, turnOf(across / 2, along / 2)]);
        }
      }
    }
  }
  return pieces;
}

const PILLARS: Record<string, string> = {
  "wall-stone": "pillar-stone",
  "wall-plaster": "pillar-wood",
  "wall-wood": "pillar-wood",
};

function around(kind: string, columns: number, rows: number, openings: readonly Opening[], blocks = true, left = 0, top = 0): Drawing {
  const on = (side: Side, start: number) =>
    openings.filter((one) => one[0] === side).map(([, at, id]) => [start + at, id] as const);
  const parts = [
    wall(kind, "n", top, left, left + columns, on("n", left), blocks),
    wall(kind, "s", top + rows, left, left + columns, on("s", left), blocks),
    wall(kind, "w", left, top, top + rows, on("w", top), blocks),
    wall(kind, "e", left + columns, top, top + rows, on("e", top), blocks),
  ];
  const pillar = PILLARS[kind];
  const corners: Piece[] = pillar
    ? [
        [pillar, left, top],
        [pillar, left + columns - 1, top, 90],
        [pillar, left + columns - 1, top + rows - 1, 180],
        [pillar, left, top + rows - 1, 270],
      ]
    : [];
  return join(...parts, { pieces: corners, walls: [] });
}

const join = (...drawings: readonly Drawing[]): Drawing => ({
  pieces: drawings.flatMap(({ pieces }) => pieces),
  walls: drawings.flatMap(({ walls }) => walls),
});

interface Plan {
  id: string;
  name: string;
  group: PrefabGroup;
  description: string;
  size: readonly [columns: number, rows: number];
  ground?: string;
  /** What goes all around, with its doors and windows. */
  outside?: readonly [kind: string, ...openings: Opening[]];
  inside?: readonly Drawing[];
  pieces: readonly Piece[];
}

function plan({ size: [columns, rows], ground, outside, inside = [], pieces, ...about }: Plan): Prefab {
  const [kind, ...openings] = outside ?? [];
  // Fences do not hide what is behind them.
  const built = join(...(kind ? [around(kind, columns, rows, openings, !/fence/.test(kind))] : []), ...inside);
  return {
    ...about,
    columns,
    rows,
    pieces: [...(ground ? floor(ground, 0, 0, columns, rows) : []), ...built.pieces, ...pieces],
    walls: built.walls,
  };
}

// Whole sets of furniture, by the corner of the table.
const laidOut = (x: number, y: number, table = "table", seat = "chair"): Piece[] => [
  [table, x, y],
  [seat, x, y, 0],
  [seat, x + 1, y, 0],
  [seat, x, y + 1, 180],
  [seat, x + 1, y + 1, 180],
];
const roundTable = (x: number, y: number, seat = "chair"): Piece[] => [
  ["table-round", x, y],
  [seat, x, y, 315],
  [seat, x + 1, y, 45],
  [seat, x + 1, y + 1, 135],
  [seat, x, y + 1, 225],
];
const longTable = (x: number, y: number): Piece[] => [
  ["table-long", x, y],
  ["bench", x, y, 0],
  ["bench", x + 2, y, 0],
  ["bench", x, y + 2, 180],
  ["bench", x + 2, y + 2, 180],
];

/** The same thing in several places. */
const many = (id: string, ...places: readonly (readonly [x: number, y: number, rotation?: number])[]): Piece[] =>
  places.map(([x, y, rotation = 0]) => [id, x, y, rotation]);

export const PREFABS: readonly Prefab[] = [
  // ---- Town ----
  plan({
    id: "tavern",
    name: "Taberna",
    group: "town",
    description: "Barra, hogar, mesas y una escalera a las habitaciones.",
    size: [16, 12],
    ground: "floor-wood",
    outside: [
      "wall-plaster",
      ["s", 7, "door-double"],
      ["s", 2, "window-plaster"],
      ["s", 12, "window-plaster"],
      ["w", 7, "window-plaster"],
      ["e", 5, "window-plaster"],
      ["e", 9, "window-plaster"],
    ],
    pieces: [
      ...many("shelf-bottles", [1, 0], [3, 0]),
      ["barrel-stack", 5, 0],
      ...many("counter", [1, 2], [3, 2], [5, 2]),
      ...many("stool", [1, 3], [2, 3], [4, 3], [6, 3]),
      ...many("mug", [2, 2], [4, 2]),
      ["candle", 5, 2],
      ["keg", 0, 1, 270],
      ["fireplace", 9, 0],
      ["rug-bear", 9, 1],
      ["armchair", 8, 1, 300],
      ["armchair", 11, 1, 60],
      ["stairs-wood", 13, 0],
      ["barrel", 15, 0],
      ...longTable(9, 4),
      ["meal", 10, 5],
      ["candle", 11, 6],
      ...roundTable(1, 5),
      ["candle", 1, 5],
      ["mug", 2, 6],
      ...laidOut(12, 9),
      ["mug", 12, 9],
      ...laidOut(3, 9),
      ["meal", 4, 9],
      ["banner-wall", 7, 0],
      ["rug-runner", 6, 8],
      ...roundTable(5, 6),
      ["mug", 6, 6],
      ["barrel", 0, 11],
      ["crate", 15, 7],
    ],
  }),
  plan({
    id: "bar",
    name: "Bar del puerto",
    group: "town",
    description: "Un bar chico y ruidoso, con barriles por mesas.",
    size: [12, 8],
    ground: "floor-planks",
    outside: [
      "wall-wood",
      ["s", 5, "door-wood"],
      ["s", 2, "window-wood"],
      ["s", 9, "window-wood"],
      ["e", 3, "window-wood"],
    ],
    pieces: [
      ...many("shelf-bottles", [2, 0], [4, 0], [6, 0]),
      ...many("counter", [2, 1], [4, 1], [6, 1]),
      ...many("stool", [2, 2], [3, 2], [5, 2], [7, 2]),
      ...many("mug", [3, 1], [6, 1]),
      ["lantern", 5, 1],
      ...many("keg", [0, 0], [1, 0]),
      ["barrel-stack", 9, 0],
      ["crate", 11, 0],
      ["barrel", 1, 4],
      ["mug", 1, 4],
      ...many("stool", [0, 4], [2, 4], [1, 5]),
      ...roundTable(8, 3),
      ["candle", 8, 3],
      ...laidOut(1, 6, "table", "stool"),
      ["mug", 2, 6],
      ["table-fallen", 8, 5, 20],
      ["chair-broken", 10, 6, 40],
      ["target", 11, 5, 90],
      ["lantern-wall", 0, 5, 270],
    ],
  }),
  plan({
    id: "shop",
    name: "Tienda general",
    group: "town",
    description: "Estantes, mostrador y mercadería hasta el techo.",
    size: [10, 8],
    ground: "floor-wood",
    outside: [
      "wall-plaster",
      ["s", 4, "door-plaster"],
      ["s", 1, "window-plaster"],
      ["s", 7, "window-plaster"],
    ],
    pieces: [
      ...many("shelf-goods", [0, 0], [2, 0]),
      ["shelf-potions", 4, 0],
      ["wardrobe", 6, 0],
      ["barrel", 9, 0],
      ...many("counter", [2, 1], [4, 1]),
      ["coins", 3, 1],
      ["book-open", 4, 1],
      ["lantern", 5, 1],
      ...many("shelf-goods", [0, 2, 270], [0, 4, 270]),
      ["crate-stack", 8, 1],
      ["crate-fruit", 9, 3],
      ["crate-vegetables", 9, 4],
      ["sacks", 9, 5],
      ["display-case", 4, 4],
      ["barrel-fish", 7, 4],
      ["basket", 7, 5],
      ["basket", 2, 6],
      ["bucket", 3, 6],
      ["sack", 0, 7],
      ["backpack", 8, 6],
    ],
  }),
  plan({
    id: "smithy",
    name: "Herrería",
    group: "town",
    description: "Fragua encendida, yunque y armas a la venta.",
    size: [12, 8],
    ground: "floor-stone",
    outside: [
      "wall-stone",
      ["s", 5, "door-double"],
      ["s", 9, "window-stone"],
      ["w", 5, "window-stone"],
    ],
    pieces: [
      ["forge", 1, 0],
      ["anvil", 2, 2],
      ["barrel-water", 0, 2],
      ["bucket", 3, 1],
      ["crate-open", 0, 3, 0, { name: "Carbón" }],
      ["grindstone", 4, 2],
      ["workbench", 4, 0],
      ["lantern", 5, 0],
      ...many("weapon-rack", [7, 0], [9, 0]),
      ...many("armor-stand", [11, 2, 90], [11, 3, 90]),
      ...many("counter", [7, 4], [9, 4]),
      ["sword", 8, 4],
      ["shield", 11, 5, 90],
      ["woodpile", 0, 6, 180],
      ["crate-long", 2, 6],
      ["dummy", 9, 2],
    ],
  }),
  plan({
    id: "alchemist",
    name: "Tienda del alquimista",
    group: "town",
    description: "Pociones, un caldero y plantas raras.",
    size: [10, 8],
    ground: "floor-wood",
    outside: [
      "wall-plaster",
      ["s", 4, "door-plaster"],
      ["s", 7, "window-plaster"],
      ["w", 5, "window-plaster"],
    ],
    pieces: [
      ...many("shelf-potions", [0, 0], [2, 0], [4, 0]),
      ["scroll-rack", 6, 0],
      ["planter", 8, 0],
      ["planter", 9, 0],
      ["counter", 2, 1],
      ["counter", 4, 1],
      ["potion", 3, 1],
      ["potions", 5, 1],
      ["candle-skull", 2, 1],
      ["table-alchemy", 7, 2],
      ["cauldron", 8, 5],
      ["bookshelf", 0, 2, 270],
      ["crystal-blue", 0, 4],
      ["mushrooms-glowing", 0, 6],
      ["books-pile", 1, 5],
      ["display-case", 1, 6],
      ["crystal-ball", 4, 1],
      ["basket", 7, 7],
      ["barrel", 9, 4],
      ["rug-round", 4, 4],
    ],
  }),
  plan({
    id: "house",
    name: "Casa",
    group: "town",
    description: "Cocina con comedor y un dormitorio aparte.",
    size: [12, 8],
    ground: "floor-wood",
    outside: [
      "wall-plaster",
      ["s", 3, "door-plaster"],
      ["s", 6, "window-plaster"],
      ["s", 9, "window-plaster"],
      ["w", 4, "window-plaster"],
      ["e", 4, "window-plaster"],
    ],
    inside: [wall("wall-plaster", "e", 8, 0, 8, [[5, "door-plaster"]])],
    pieces: [
      ["fireplace", 1, 0],
      ["rug-round", 1, 1],
      ["armchair", 0, 2, 270],
      ["oven", 4, 0],
      ["shelf-goods", 6, 0],
      ["barrel-water", 7, 2],
      ["sacks", 7, 3],
      ...laidOut(4, 3),
      ["meal", 4, 3],
      ["candle", 5, 4],
      ["dresser", 0, 5, 270],
      ["bench", 5, 6, 180],
      ["basket", 1, 7],
      ["bed-double", 9, 0],
      ["trunk", 11, 0],
      ["table-small", 8, 0],
      ["candle", 8, 0],
      ["wardrobe", 10, 3, 90],
      ["crib", 9, 7, 180],
      ["mirror", 11, 6, 90],
      ["rug-bear", 8, 3],
    ],
  }),
  plan({
    id: "inn",
    name: "Habitaciones de posada",
    group: "town",
    description: "Un pasillo y seis cuartos con su cama y su baúl.",
    size: [12, 12],
    ground: "floor-wood",
    outside: [
      "wall-plaster",
      ["w", 5, "door-double"],
      ["n", 1, "window-plaster"],
      ["n", 5, "window-plaster"],
      ["n", 9, "window-plaster"],
      ["s", 1, "window-plaster"],
      ["s", 5, "window-plaster"],
      ["s", 9, "window-plaster"],
    ],
    inside: [
      wall("wall-plaster", "s", 5, 0, 12, [
        [1, "door-plaster"],
        [5, "door-plaster"],
        [9, "door-plaster"],
      ]),
      wall("wall-plaster", "n", 7, 0, 12, [
        [1, "door-plaster"],
        [5, "door-plaster"],
        [9, "door-plaster"],
      ]),
      ...[4, 8].flatMap((x) => [
        wall("wall-plaster", "w", x, 0, 5),
        wall("wall-plaster", "w", x, 7, 12),
      ]),
    ],
    pieces: [
      ...[0, 4, 8].flatMap((x): Piece[] => [
        ["bed", x + 2, 0],
        ["trunk", x + 3, 2, 90],
        ["table-small", x, 0],
        ["candle", x, 0],
        ["chair", x, 1, 180],
        ["bed", x + 2, 10, 180],
        ["trunk", x + 3, 9, 90],
        ["table-small", x, 11],
        ["chair", x, 10],
      ]),
      ["rug-runner", 0, 4, 90],
      ["rug-runner", 4, 4, 90],
      ["rug-runner", 8, 4, 90],
      ["planter", 11, 5],
      ["lantern-wall", 11, 6, 90],
    ],
  }),
  plan({
    id: "library",
    name: "Biblioteca",
    group: "town",
    description: "Pasillos de libros, escritorios y un hogar.",
    size: [16, 12],
    ground: "floor-wood",
    outside: [
      "wall-stone",
      ["s", 7, "door-double"],
      ["s", 2, "window-stone"],
      ["s", 13, "window-stone"],
      ["w", 10, "window-stone"],
      ["e", 10, "window-stone"],
    ],
    pieces: [
      ...many("bookshelf", [0, 0], [2, 0], [4, 0], [10, 0], [12, 0], [14, 0]),
      ["fireplace-noble", 7, 0],
      ...many("armchair", [6, 1, 300], [9, 1, 60]),
      ...many("bookshelf", [0, 2, 270], [0, 4, 270], [0, 6, 270]),
      ...many("scroll-rack", [14, 2, 90], [14, 4, 90], [14, 6, 90]),
      ...many("bookshelf", [3, 3, 180], [3, 5, 0], [11, 3, 180], [11, 5, 0]),
      ...longTable(6, 3),
      ["candelabra", 8, 4],
      ["book-open", 7, 5],
      ["books-pile", 5, 9],
      ["desk", 3, 9],
      ["chair-noble", 3, 9, 0],
      ["candle", 4, 9],
      ["desk", 11, 9],
      ["chair-noble", 11, 9, 0],
      ["scrolls", 12, 9],
      ["lectern", 10, 8],
      ["rug-runner", 6, 8],
      ["statue-mage", 0, 11],
      ["statue-mage", 15, 11],
      ["ladder", 5, 1],
    ],
  }),
  plan({
    id: "chapel",
    name: "Capilla",
    group: "town",
    description: "Un altar sagrado al fondo de una nave con bancos.",
    size: [12, 16],
    ground: "floor-stone",
    outside: [
      "wall-stone",
      ["s", 5, "door-double"],
      ...([4, 7, 10] as const).flatMap((at): Opening[] => [
        ["w", at, "window-stone"],
        ["e", at, "window-stone"],
      ]),
    ],
    pieces: [
      ["altar-holy", 5, 1],
      ...many("candelabra-standing", [4, 1], [7, 1]),
      ...many("statue-angel", [2, 1], [9, 1]),
      ...many("tapestry", [0, 0], [10, 0]),
      ...many("rug-runner", [4, 3], [4, 7], [4, 11]),
      ["lectern", 7, 3],
      ...[5, 7, 9, 11].flatMap((y) => many("pew", [1, y, 180], [3, y, 180], [7, y, 180], [9, y, 180])),
      ...many("column", [0, 3], [11, 3], [0, 13], [11, 13]),
      ["shrine", 0, 15, 180],
      ["candles", 1, 15],
      ["fountain-wall", 11, 15, 180, { name: "Pila de agua bendita" }],
    ],
  }),
  plan({
    id: "stable",
    name: "Establo",
    group: "town",
    description: "Tres corrales con paja, bebedero y una carreta.",
    size: [12, 8],
    ground: "floor-dirt",
    outside: ["wall-wood", ["s", 5, "door-double"], ["e", 5, "window-wood"], ["w", 5, "window-wood"]],
    inside: [
      ...[4, 8].map((x) => wall("fence", "w", x, 0, 4, [], false)),
      wall("fence", "n", 4, 0, 12, [
        [2, GAP],
        [6, GAP],
        [10, GAP],
      ], false),
    ],
    pieces: [
      ...many("trough", [0, 0], [4, 0], [8, 0]),
      ...many("hay-bale", [3, 0], [7, 0], [11, 0]),
      ["straw-bed", 1, 2, 90],
      ["straw-bed", 9, 2, 90],
      ["haystack", 0, 6],
      ["cart-hay", 9, 5, 60],
      ["wheelbarrow", 3, 6, 30],
      ["barrel-water", 8, 7],
      ["bucket", 7, 4],
      ["sacks", 2, 7],
      ["lantern-wall", 11, 4, 90],
    ],
  }),
  plan({
    id: "barracks",
    name: "Cuartel",
    group: "town",
    description: "Literas, armas y una mesa con el plano de la guerra.",
    size: [16, 8],
    ground: "floor-stone",
    outside: [
      "wall-stone",
      ["s", 8, "door-double"],
      ["s", 2, "window-stone"],
      ["s", 13, "window-stone"],
    ],
    inside: [wall("wall-stone", "e", 7, 0, 8, [[4, "door-stone"]])],
    pieces: [
      ...many("bunk", [0, 0], [2, 0], [4, 0]),
      ...many("bunk", [0, 6, 180], [4, 6, 180]),
      ...many("trunk", [1, 3], [3, 3], [5, 3]),
      ["table-war", 10, 3],
      ...many("chair", [10, 3], [11, 4, 180]),
      ...many("weapon-rack", [8, 0], [10, 0]),
      ...many("armor-stand", [13, 0], [14, 0], [15, 0]),
      ["dummy", 14, 3],
      ["target", 15, 5, 90],
      ["brazier", 13, 7],
      ["banner-wall", 12, 0],
      ["crate-long", 11, 6],
      ["barrel", 7, 7],
    ],
  }),
  plan({
    id: "market",
    name: "Mercado",
    group: "town",
    description: "Una plaza empedrada con puestos alrededor de su fuente.",
    size: [20, 16],
    ground: "floor-cobble",
    pieces: [
      ["fountain", 9, 6],
      ["stall-fruit", 1, 1],
      ["stall", 6, 1],
      ["stall-weapons", 11, 1],
      ["stall-potions", 16, 1],
      ["stall", 2, 12, 180],
      ["stall-fruit", 15, 12, 180],
      ["cart-merchant", 1, 6, 270],
      ["crate-stack", 4, 1],
      ["crate-fruit", 4, 3],
      ["crate-vegetables", 5, 3],
      ["sacks", 9, 2],
      ["barrel-fish", 9, 3],
      ["barrel", 14, 2],
      ["crate-long", 14, 0],
      ["basket", 15, 3],
      ["crate-covered", 5, 13],
      ["sack", 7, 14],
      ["cart", 17, 6, 90],
      ["notice-board", 14, 7, 90],
      ...many("bench", [9, 4], [9, 9, 180]),
      ...many("street-lamp", [6, 5], [14, 5], [6, 10], [14, 10]),
      ...many("flag", [0, 0], [19, 0]),
      ["hitching-post", 9, 13],
      ["planter", 8, 10],
      ["planter", 12, 10],
    ],
  }),
  plan({
    id: "docks",
    name: "Muelle",
    group: "town",
    description: "Dos pasarelas sobre el agua, con botes y carga.",
    size: [16, 12],
    pieces: [
      ...floor("floor-sand", 0, 0, 16, 4),
      ...floor("floor-water", 0, 4, 16, 8),
      ...many("dock", [2, 3], [2, 7], [10, 3], [10, 7]),
      ["boat", 6, 5, 10],
      ["boat", 13, 7, 350],
      ["raft", 0, 8, 5],
      ["crate-stack", 1, 1],
      ["crate-covered", 6, 0],
      ["crate-long", 8, 2, 15],
      ...many("barrel-fish", [4, 1], [5, 2]),
      ["barrel", 9, 1],
      ["barrel-lying", 13, 2, 60],
      ["net-trap", 13, 0, 0, { name: "Red de pesca", hidden: false, description: "Una red puesta a secar.", gmNotes: "" }],
      ...many("lantern-post", [5, 3], [14, 3]),
      ["cart", 10, 0, 90],
      ["reeds", 7, 9],
      ["reeds", 8, 10],
    ],
  }),
  plan({
    id: "farm",
    name: "Granja",
    group: "town",
    description: "Sembrados, un corral, el pozo y el granero.",
    size: [20, 16],
    ground: "floor-grass",
    inside: [
      around("wall-wood", 8, 6, [["s", 3, "door-double"], ["e", 2, "window-wood"]], true),
      around("fence", 8, 6, [["w", 2, GAP]], false, 12, 0),
    ],
    pieces: [
      ["haystack", 0, 0],
      ["hay-bale", 2, 0],
      ["hay-bale", 3, 0],
      ["crate-stack", 6, 0],
      ["sacks", 7, 2],
      ["barrel", 7, 5],
      ["workbench", 4, 0],
      ["trough", 15, 1],
      ["hay-bale", 18, 4],
      ["straw-bed", 16, 3, 90],
      ["well-roof", 9, 7],
      ["cart-hay", 5, 7, 80],
      ...many("crops", [0, 9], [3, 9], [0, 12], [3, 12], [13, 9], [16, 9], [13, 12], [16, 12]),
      ["scarecrow", 6, 11],
      ["scarecrow", 12, 11],
      ["wheelbarrow", 8, 11, 40],
      ["tree", 9, 13],
      ["tree", 9, 1],
      ["bush-berries", 11, 15],
      ["woodpile", 8, 4, 90],
      ["bucket", 11, 8],
    ],
  }),

  // ---- Wild ----
  plan({
    id: "camp",
    name: "Campamento",
    group: "wild",
    description: "Carpas alrededor de un fogón, con la carreta cerca.",
    size: [16, 12],
    ground: "floor-grass",
    pieces: [
      ["campfire-pot", 7, 5],
      ["log-seat", 7, 3],
      ["log-seat", 5, 5, 270],
      ["log-seat", 9, 5, 90],
      ["tent", 3, 1, 330],
      ["tent", 10, 1, 30],
      ["tent-lean", 2, 6, 290],
      ["bedroll", 11, 7, 100],
      ["cart-covered", 6, 8, 80],
      ["hitching-post", 10, 10],
      ["trunk", 5, 2],
      ["crate", 9, 1],
      ["barrel", 10, 8],
      ["sack", 5, 8],
      ["backpack", 11, 5],
      ["woodpile", 7, 0],
      ["lantern-post", 6, 7],
      ...many("tree", [0, 0], [14, 0], [13, 9]),
      ...many("pine", [0, 4], [14, 4], [0, 9]),
      ["bush", 2, 4],
      ["bush", 13, 3],
      ["rocks", 12, 11],
      ["fern", 3, 10],
      ["grass", 5, 11],
      ["stump", 13, 7],
    ],
  }),
  plan({
    id: "clearing",
    name: "Claro del bosque",
    group: "wild",
    description: "Un estanque entre árboles viejos y un círculo de hongos.",
    size: [16, 16],
    ground: "floor-grass",
    pieces: [
      ["tree-ancient", 0, 0],
      ["pond", 9, 5],
      ["mushroom-ring", 4, 9],
      ...many("tree", [5, 0], [13, 1], [0, 7], [1, 13], [13, 13]),
      ...many("pine", [9, 0], [14, 9], [8, 14]),
      ...many("birch", [7, 2], [0, 10], [11, 13]),
      ["willow", 13, 4],
      ["boulder-mossy", 7, 7],
      ["log", 4, 5, 30],
      ["mushroom-log", 5, 13, 340],
      ...many("fern", [4, 4], [11, 11], [3, 12], [11, 2]),
      ...many("flowers", [7, 5], [8, 10], [10, 11], [3, 7]),
      ...many("grass", [6, 6], [12, 10], [8, 12]),
      ...many("bush", [11, 3], [2, 5], [15, 7], [7, 13]),
      ...many("reeds", [9, 4], [13, 8]),
      ["mushrooms-red", 2, 9],
      ["mushrooms-glowing", 5, 8],
      ["shrine", 11, 0],
    ],
  }),
  plan({
    id: "crossroads",
    name: "Cruce de caminos",
    group: "wild",
    description: "Dos caminos, un cartel y una carreta rota.",
    size: [16, 12],
    pieces: [
      ...floor("floor-grass", 0, 0, 4, 4),
      ...floor("floor-grass", 8, 0, 8, 4),
      ...floor("floor-grass", 0, 8, 4, 4),
      ...floor("floor-grass", 8, 8, 8, 4),
      ["floor-path-cross", 4, 4],
      ...many("floor-path", [4, 0], [4, 8], [0, 4, 90], [8, 4, 90], [12, 4, 90]),
      ["signpost", 8, 3],
      ["street-lamp", 3, 3],
      ["cart-broken", 11, 5, 70],
      ["crate-open", 10, 7],
      ["barrel-broken", 13, 7],
      ["sack", 9, 6],
      ["shrine", 9, 8, 90],
      ["fence", 9, 3],
      ["fence", 11, 3],
      ...many("tree", [0, 0], [12, 0], [1, 9], [14, 9]),
      ["pine", 9, 0],
      ["tree-dead", 11, 9],
      ["boulder", 2, 1],
      ["rocks", 3, 8],
      ["bush", 14, 2],
      ["bush", 0, 8],
      ["grass", 9, 10],
      ["log", 0, 2, 60],
    ],
  }),
  plan({
    id: "graveyard",
    name: "Cementerio",
    group: "wild",
    description: "Tumbas detrás de una reja y un mausoleo cerrado.",
    size: [16, 12],
    ground: "floor-grass",
    outside: ["fence-iron", ["s", 7, GAP]],
    inside: [around("wall-stone", 4, 4, [["s", 1, "door-iron"]], true, 6, 0)],
    pieces: [
      ...floor("floor-stone", 6, 0, 4, 4),
      ["sarcophagus", 7, 0],
      ["candles", 6, 0],
      ...many("tombstone", [2, 5], [4, 5], [11, 5], [13, 5], [2, 8], [13, 8]),
      ...many("tombstone-cross", [1, 1], [12, 1]),
      ...many("tombstone-broken", [4, 8], [11, 8], [4, 2]),
      ["grave-open", 10, 9, 0],
      ...many("statue-angel", [5, 4], [10, 4]),
      ["tree-dead", 14, 2],
      ["tree-dead", 1, 9],
      ...many("lantern-post", [6, 11], [9, 11]),
      ["lantern-ghost", 12, 7],
      ["bones", 12, 10],
      ["coffin", 4, 9, 20],
      ["grass", 1, 4],
      ["grass", 14, 6],
      ["flowers", 2, 6],
    ],
  }),
  plan({
    id: "ruins",
    name: "Ruinas",
    group: "wild",
    description: "Lo que queda de un templo que la hierba se llevó.",
    size: [12, 12],
    ground: "floor-grass",
    inside: [
      wall("wall-ruined", "n", 1, 2, 10, [[6, GAP]]),
      wall("wall-ruined", "w", 1, 2, 10, [[4, GAP]]),
      wall("wall-ruined", "e", 11, 4, 8),
    ],
    pieces: [
      ...floor("floor-dungeon", 4, 4, 4, 4),
      ["statue-broken", 6, 3],
      ...many("column", [3, 3], [8, 7]),
      ...many("column-broken", [8, 3], [3, 8]),
      ["altar", 5, 5],
      ["rubble", 1, 1],
      ["rubble", 8, 9, 90],
      ["vines", 4, 1],
      ["tree-dead", 9, 1],
      ["tree", 0, 10],
      ["bush", 5, 10],
      ["fern", 2, 7],
      ["grass", 7, 9],
      ["grass", 6, 8],
      ["rocks", 4, 9],
      ["skeleton", 4, 7],
      ["chest", 7, 5, 90],
    ],
  }),
  plan({
    id: "ritual",
    name: "Círculo de ritual",
    group: "wild",
    description: "Piedras paradas alrededor de un altar de sangre.",
    size: [12, 12],
    ground: "floor-grass",
    pieces: [
      ["rune-pentacle", 5, 5],
      ["altar-dark", 5, 2],
      ...many("standing-stone", [2, 3, 30], [9, 3, 330], [1, 6, 90], [10, 6, 90], [2, 9, 330], [9, 9, 30], [5, 10], [7, 10]),
      ...many("torch-standing", [4, 2], [7, 2]),
      ...many("brazier-skull", [3, 8], [8, 8]),
      ["candles", 5, 5],
      ["candles", 7, 7],
      ["skull-pile", 3, 4],
      ["blood", 6, 4],
      ["totem", 6, 0],
      ["tree-dead", 0, 0],
      ["tree-dead", 10, 0],
      ["cage", 0, 10],
      ["pine", 10, 10],
    ],
  }),

  // ---- Dungeon ----
  plan({
    id: "cells",
    name: "Calabozo",
    group: "dungeon",
    description: "Seis celdas a los lados de un pasillo, con su guardia.",
    size: [16, 12],
    ground: "floor-dungeon",
    outside: ["wall-stone", ["w", 5, "door-iron"]],
    inside: [
      wall("wall-stone", "s", 4, 4, 16, [
        [6, "bars"],
        [10, "bars"],
        [14, "bars"],
      ]),
      wall("wall-stone", "n", 8, 4, 16, [
        [6, "bars"],
        [10, "bars"],
        [14, "bars"],
      ]),
      ...[4, 8, 12].flatMap((x) => [
        wall("wall-stone", "w", x, 0, 4),
        wall("wall-stone", "w", x, 8, 12),
      ]),
    ],
    pieces: [
      ...laidOut(1, 8),
      ["key", 1, 8],
      ["candle", 2, 9],
      ["mug", 1, 9],
      ["weapon-rack", 0, 0],
      ["armor-stand", 3, 0],
      ["chest-iron", 0, 2, 270],
      ["barrel", 0, 11],
      ["cot", 2, 10, 90],
      ["stocks", 1, 3, 0],
      ...many("straw-bed", [4, 0], [12, 0], [8, 10, 180], [12, 10, 180]),
      ["cot", 8, 0],
      ["cot", 4, 10],
      ...many("bucket", [7, 0], [11, 0], [15, 11], [7, 11]),
      ...many("chain", [6, 0], [14, 1], [10, 11]),
      ["skeleton", 13, 9],
      ["bones", 10, 1],
      ["torch-standing", 5, 4],
      ["torch-standing", 11, 7],
      ["puddle", 9, 5],
    ],
  }),
  plan({
    id: "crypt",
    name: "Cripta",
    group: "dungeon",
    description: "Sarcófagos en hilera ante un altar oscuro.",
    size: [12, 12],
    ground: "floor-dungeon",
    outside: ["wall-stone", ["s", 5, "door-iron"]],
    pieces: [
      ["altar-dark", 5, 1],
      ...many("candelabra-standing", [4, 1], [7, 1]),
      ...many("statue-gargoyle", [2, 0], [9, 0]),
      ...many("sarcophagus", [1, 3, 270], [1, 6, 270], [9, 3, 90], [9, 9, 90]),
      ["sarcophagus-open", 9, 6, 90],
      ["coffin", 1, 9, 270],
      ...many("column", [4, 4], [7, 4], [4, 8], [7, 8]),
      ["candles-ritual", 5, 5],
      ["skull-pile", 0, 0],
      ["urn-gold", 11, 1],
      ["web", 10, 0],
      ["bones", 6, 9],
      ["tile-pressure", 5, 9],
      ["dart-trap", 0, 8, 270],
      ["torch-blue", 0, 5],
      ["torch-blue", 11, 5],
    ],
  }),
  plan({
    id: "throne",
    name: "Sala del trono",
    group: "dungeon",
    description: "Dos tronos al final de una alfombra entre columnas.",
    size: [16, 16],
    ground: "floor-marble",
    outside: [
      "wall-stone",
      ["s", 7, "door-double"],
      ...([5, 10] as const).flatMap((at): Opening[] => [
        ["w", at, "window-stone"],
        ["e", at, "window-stone"],
      ]),
    ],
    pieces: [
      ["throne", 7, 1],
      ["throne", 8, 1],
      ["tapestry", 7, 0],
      ...many("rug-runner", [6, 3], [6, 7], [6, 11]),
      ...many("brazier-gold", [5, 1], [10, 1]),
      ...many("banner-wall", [3, 0], [5, 0], [10, 0], [12, 0]),
      ...[3, 6, 9, 12].flatMap((y) => many("column", [4, y], [11, y])),
      ...many("armor-stand", [6, 1], [9, 1]),
      ...many("statue", [0, 7, 270], [15, 7, 90], [0, 2, 270], [15, 2, 90]),
      ...many("tapestry", [0, 8, 270], [14, 8, 90]),
      ...many("bench", [1, 11, 270], [13, 11, 90]),
      ...many("candelabra-standing", [6, 14], [9, 14]),
      ...many("planter", [0, 15], [15, 15]),
    ],
  }),
  plan({
    id: "lair",
    name: "Guarida del dragón",
    group: "dungeon",
    description: "Una cueva con un tesoro, huesos y huevos por nacer.",
    size: [16, 16],
    ground: "floor-dirt",
    outside: ["wall-cave", ["s", 7, GAP]],
    pieces: [
      ["gold-hoard", 7, 2],
      ["gold-hoard", 4, 4, 90],
      ["chest-treasure", 10, 3, 30],
      ["chest-ornate", 7, 5, 340],
      ["crown", 9, 5],
      ...many("gold-pile", [10, 5], [6, 7]),
      ["pedestal-sword", 12, 2],
      ["ribcage", 11, 8, 50],
      ["skeleton", 5, 11, 60],
      ["bones", 9, 11],
      ["skull-pile", 3, 9],
      ["eggs", 2, 3],
      ["eggs", 3, 2],
      ...many("stalagmites", [1, 1], [14, 2], [14, 6], [1, 13], [13, 13], [5, 14]),
      ...many("rock-spire", [1, 6], [12, 5]),
      ...many("boulder", [2, 11], [11, 12]),
      ["rock-lava", 13, 10],
      ["crystal-cluster", 5, 1],
      ["mushrooms-glowing", 14, 14],
      ["puddle", 8, 9],
      ["chest", 4, 13, 200],
    ],
  }),
  plan({
    id: "wizard",
    name: "Estudio del mago",
    group: "dungeon",
    description: "Un portal, un círculo de runas y demasiados libros.",
    size: [12, 12],
    ground: "floor-stone",
    outside: [
      "wall-stone",
      ["s", 5, "door-double"],
      ["w", 6, "window-stone"],
      ["e", 6, "window-stone"],
    ],
    pieces: [
      ["portal-ring", 5, 0],
      ["rune-circle", 5, 4],
      ...many("bookshelf", [0, 0], [2, 0], [8, 0]),
      ["scroll-rack", 10, 0],
      ["bookshelf", 0, 2, 270],
      ["bookshelf", 0, 4, 270],
      ["table-alchemy", 9, 3],
      ["cauldron", 10, 5],
      ["desk", 1, 8],
      ["chair-noble", 1, 8, 0],
      ["book-open", 1, 8],
      ["crystal-ball", 2, 8],
      ["trunk", 2, 10],
      ["stairs-spiral", 10, 10],
      ["mirror", 11, 7, 90],
      ["statue-mage", 4, 11],
      ["statue-mage", 7, 11],
      ["brazier-arcane", 3, 3],
      ["brazier-arcane", 8, 7],
      ["crystal-floating", 8, 9],
      ["books-pile", 0, 10],
      ["pedestal-orb", 3, 6],
    ],
  }),
  plan({
    id: "vault",
    name: "Sala de trampas",
    group: "dungeon",
    description: "Un corredor con cuchillas y púas hasta el tesoro.",
    size: [16, 8],
    ground: "floor-dungeon",
    outside: ["wall-stone", ["w", 3, "portcullis"]],
    inside: [wall("wall-stone", "e", 12, 0, 8, [[3, "door-double"]])],
    pieces: [
      ["tile-pressure", 3, 3],
      ["dart-trap", 3, 0],
      ["pit-covered", 5, 3],
      ["blade-trap", 8, 3, 90],
      ["flame-trap", 10, 0],
      ["spike-trap", 10, 4],
      ["skeleton", 4, 5, 30],
      ["bones", 7, 6],
      ["blood", 8, 5],
      ...many("statue-gargoyle", [2, 1, 270], [2, 6, 270]),
      ...many("torch-standing", [0, 1], [0, 6], [11, 1], [11, 6]),
      ["lever-wall", 1, 0],
      ["gears", 7, 0],
      ["web", 9, 6],
      ["pedestal-idol", 14, 3],
      ["pedestal-idol", 14, 4],
      ["chest-treasure", 13, 0],
      ["mimic", 15, 0],
      ["gold-pile", 14, 1],
      ["chest-iron", 15, 6, 90],
      ["urn-gold", 13, 7],
    ],
  }),
];
