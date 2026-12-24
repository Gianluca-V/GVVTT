import { FLAMES, type Joint, type Kit, type Marks, mix, PAINT, shade, type Spot } from "../kit";
import { axe, book, bottle, bread, chain, coinStack, gem, mug, openBook, sack, shard, shield, spear, sword, torchHead } from "../parts";
import type { Surface } from "../surfaces";
import { both, claws, eyes, horn, type HornKind, horns, taper, teeth, type WingLook, wings, wisp } from "./body";

export type Face =
  | "human" | "orc" | "goblin" | "skull" | "wolf" | "hyena" | "lizard" | "dragon" | "cat" | "rat" | "bear"
  | "boar" | "bull" | "goat" | "fish" | "snake" | "vulture" | "crocodile" | "demon" | "toad" | "squid"
  | "blank" | "horse" | "elephant" | "flame" | "deer" | "ape" | "rhino" | "hippo" | "camel" | "badger" | "weasel"
  | "eagle" | "raven" | "owl" | "beak" | "ant" | "stone";

export type Hair = "short" | "long" | "bun" | "braids" | "bald" | "crest" | "curls" | "ponytail" | "snakes" | "fire" | "wild" | "leaves" | "monk";
export type Beard = "short" | "long" | "braided" | "mustache" | "fire" | "goatee";
export type Hat =
  | "helmet" | "greathelm" | "horned" | "wizard" | "crown" | "straw" | "tricorn" | "cap" | "chef" | "mitre"
  | "turban" | "feather" | "headband" | "circlet" | "bandana" | "hood" | "coif" | "beret" | "flowers" | "nemes" | "plume";
export type Wear =
  | "tunic" | "robe" | "dress" | "leather" | "mail" | "plate" | "bare" | "rags" | "apron" | "coat" | "wraps" | "gown" | "fur" | "none";
export type Held =
  | "sword" | "greatsword" | "dagger" | "axe" | "greataxe" | "mace" | "hammer" | "spear" | "trident" | "staff"
  | "crystal-staff" | "bow" | "crossbow" | "shield" | "tower-shield" | "torch" | "lantern" | "book" | "open-book" | "mug"
  | "tray" | "broom" | "pitchfork" | "smith-hammer" | "lute" | "flute" | "bottle" | "bread" | "sack" | "coins" | "club"
  | "whip" | "scimitar" | "rapier" | "flame" | "orb" | "wand" | "skull" | "flowers" | "basket" | "fish-rod" | "cane"
  | "scythe" | "halberd" | "chain" | "holy" | "scroll" | "pickaxe" | "ladle" | "net" | "drum" | "flail" | "hook"
  | "lightning" | "frost" | "rock" | "banner" | "bell" | "doll" | "fan";

export interface Person {
  /** Height in squares. A person measures a little over one. */
  tall?: number;
  bulk?: number;
  skin?: string;
  hide?: Surface;
  marks?: Marks;
  face?: Face;
  ears?: "round" | "elf" | "goblin" | "none";
  eye?: string;
  /** Eyes that shine in the dark. */
  burning?: boolean;
  hair?: readonly [Hair, string];
  beard?: readonly [Beard, string];
  hat?: readonly [Hat, string];
  horns?: HornKind;
  horn?: string;
  /** How long it is, and what is at its end. */
  tail?: readonly [length: number, tip?: "tuft" | "spike" | "sting" | "fin"];
  wings?: Partial<WingLook> & Pick<WingLook, "kind">;
  /** Without legs, it is the upper half of something else. */
  legs?: "feet" | "hooves" | "paws" | "snake" | "fish" | "ghost" | "bird" | "none";
  wear?: readonly [Wear, string, string?];
  cloak?: string;
  right?: Held;
  left?: Held;
  /** The color of a banner, a shield or a flame in the hands. */
  held?: string;
  stance?: "easy" | "ready" | "cast" | "hunch" | "arms-out" | "crossed" | "pray";
  /** How much bigger than usual the head is: more in children and halflings. */
  head?: number;
  /** More arms, one pair under the other. */
  arms?: 1 | 2 | 3;
  claws?: boolean;
  pack?: string;
  /** Feet over the ground, in squares. */
  float?: number;
  /** Something else that only this one has, in the measures of a person one square high. */
  more?(kit: Kit): void;
}

/** Shoulder, elbow and hand of the right arm, in a person one square high. */
type Arm = readonly [elbow: Spot, hand: Spot];
const ARMS: Record<NonNullable<Person["stance"]>, { right: Arm; left: Arm }> = {
  easy: { right: [[0.185, 0.63, -0.02], [0.2, 0.5, 0.07]], left: [[0.185, 0.63, -0.02], [0.195, 0.49, 0.05]] },
  ready: { right: [[0.21, 0.66, 0.02], [0.23, 0.63, 0.17]], left: [[0.2, 0.65, 0.05], [0.14, 0.62, 0.2]] },
  cast: { right: [[0.23, 0.74, 0.03], [0.27, 0.9, 0.12]], left: [[0.2, 0.65, 0.06], [0.2, 0.66, 0.22]] },
  hunch: { right: [[0.21, 0.6, 0.02], [0.22, 0.46, 0.17]], left: [[0.21, 0.6, 0.02], [0.2, 0.47, 0.18]] },
  "arms-out": { right: [[0.25, 0.72, 0], [0.35, 0.76, 0.06]], left: [[0.25, 0.72, 0], [0.35, 0.76, 0.06]] },
  crossed: { right: [[0.19, 0.64, 0.05], [0.03, 0.65, 0.15]], left: [[0.19, 0.64, 0.05], [0.04, 0.68, 0.14]] },
  pray: { right: [[0.18, 0.62, 0.05], [0.02, 0.69, 0.16]], left: [[0.18, 0.62, 0.05], [0.02, 0.69, 0.16]] },
};

const LONG: ReadonlySet<Wear> = new Set(["robe", "dress", "gown", "coat"]);

/** Somebody who stands on two legs, or on what they have in their place. */
export function person(kit: Kit, look: Person): void {
  const { tall = 1.06, float = 0 } = look;
  kit.at([0, float, 0], 0, () => build(kit, look), tall);
}

function build(kit: Kit, look: Person) {
  const {
    bulk: b = 1, skin = "#d9a47c", hide = "skin", marks, face = "human", legs = "feet", wear = ["tunic", PAINT.leather],
    stance = "easy", head = 1, arms = 1, cloak, tail, pack,
  } = look;
  const [kind, color, second = shade(color, 0.6)] = wear;
  const coat = { marks };
  const isHunched = stance === "hunch";
  const lean = isHunched ? 0.07 : 0;
  const isLong = LONG.has(kind);
  const isBare = kind === "bare" || kind === "none";
  const cloth: Surface = kind === "plate" ? "metal" : kind === "mail" ? "metal" : kind === "fur" ? "fur" : "cloth";
  const chest = isBare ? skin : color;
  const chestOf: Surface = isBare ? hide : cloth;

  // From the waist down.
  if (legs === "snake") serpentLegs(kit, skin, b, marks);
  else if (legs === "fish") fishLegs(kit, skin, b);
  else if (legs === "ghost") wisp(kit, "cloth", isBare ? skin : color, [[0, 0.12, -0.05, 0.07 * b], [0, 0.3, -0.02, 0.1 * b], [0, 0.5, 0, 0.095 * b, 1.15]], 0.04);
  else if (legs !== "none") walkingLegs(kit, look, b, isLong, kind);

  if (isLong && legs !== "snake" && legs !== "fish" && legs !== "none") skirt(kit, kind, color, second, b);

  // The body.
  const wide = 1.32;
  const body: Joint[] = [
    [0, 0.48, 0, 0.082 * b, 1.3],
    [0, 0.57, 0.005, 0.077 * b, 1.22],
    [0, 0.69, lean * 0.5, 0.093 * b, wide],
    [0, 0.785 - lean * 0.4, lean, 0.066 * b, 1.55],
  ];
  kit.loft(chestOf, chest, body, { sides: 14, ...(isBare ? coat : {}) });
  dress(kit, kind, color, second, b, lean);
  if (kind === "bare") kit.loft("cloth", color, [[0, 0.43, 0, 0.088 * b, 1.3], [0, 0.5, 0, 0.09 * b, 1.32]], { sides: 12 });

  // The arms, and what the hands hold.
  const sleeve = kind === "leather" || kind === "apron" || kind === "rags" || isBare ? 0.45 : 1;
  const pose = ARMS[stance];
  for (let pair = 0; pair < arms; pair++) {
    both((side) => {
      const [elbow, hand] = side === 1 ? pose.right : pose.left;
      const drop = pair * 0.085;
      const out = 1 + pair * 0.3;
      const at = ([x, y, z]: Spot, by = 1): Spot => [x * side * (0.55 + 0.45 * b) * by, y - drop - lean * 0.5, z + lean];
      const shoulder = at([0.118, 0.77, 0]);
      const [bend, end] = [at(elbow, out), at(hand, out)];
      kit.loft(hide, skin, [[...shoulder, 0.043 * b], [...bend, 0.034 * b], [...end, 0.026 * b]], { sides: 8, ...coat });
      if (!isBare) {
        const cuff: Spot = sleeve === 1 ? [bend[0] + (end[0] - bend[0]) * 0.72, bend[1] + (end[1] - bend[1]) * 0.72, bend[2] + (end[2] - bend[2]) * 0.72] : [shoulder[0] + (bend[0] - shoulder[0]) * 0.75, shoulder[1] + (bend[1] - shoulder[1]) * 0.75, shoulder[2] + (bend[2] - shoulder[2]) * 0.75];
        const loose = isLong && kind !== "coat" ? 0.056 : 0.04;
        const middle: Joint[] = sleeve === 1 ? [[...bend, 0.043 * b]] : [];
        kit.loft(cloth, color, [[...shoulder, 0.054 * b], ...middle, [...cuff, loose * b]], { sides: 9 });
      }
      if (kind === "plate") {
        kit.ball("metal", color, [0.075 * b, 0.05 * b, 0.07 * b], [shoulder[0] * 1.1, shoulder[1] + 0.012, shoulder[2]], { sides: 12 });
        kit.ring("metal", second, 0.066 * b, 0.008, [shoulder[0] * 1.12, shoulder[1] - 0.006, shoulder[2]], { sides: 14 });
      }
      if (look.claws) claws(kit, [end[0], end[1] - 0.05, end[2] + 0.005], 0.045 * b, "#d8ccb0");
      else kit.ball(hide, kind === "plate" ? shade(color, 0.8) : skin, [0.03 * b, 0.034 * b, 0.032 * b], end, { sides: 8 });
      const what = pair === 0 ? (side === 1 ? look.right : look.left) : (["sword", "scimitar", "axe"] as const)[pair % 3];
      if (what) hold(kit, what, end, side, look.held ?? color);
    });
  }

  if (cloak) cape(kit, cloak, b, lean, isLong);
  if (pack) {
    kit.box("cloth", pack, [0.17 * b, 0.2, 0.1], [0, 0.56, -0.15 * b], { bevel: 0.03 });
    kit.bar("cloth", shade(pack, 1.3), 0.04, 0.2, [0, 0.79, -0.15 * b], 0, { sides: 9 });
    both((side) => kit.box("plain", PAINT.leather, [0.018, 0.14, 0.012], [side * 0.05, 0.58, -0.2 * b]));
  }
  if (look.wings) wings(kit, [0.03, 0.73, -0.075 * b], { color: shade(skin, 0.75), span: 0.52, lift: 38, sweep: 24, ...look.wings });
  if (tail) {
    const [long, tip] = tail;
    const points: Spot[] = [[0, 0.5, -0.07], [0.02, 0.36, -0.2], [-0.05, 0.18 + 0.02 * long, -0.2 - 0.14 * long], [0.05, 0.12, -0.2 - 0.3 * long], [0.12, 0.2, -0.22 - 0.42 * long]];
    kit.loft(hide, skin, taper(points, 0.045 * b, 0.012), { sides: 8, ...coat });
    const end = points[4] as Spot;
    if (tip === "tuft") kit.ball("fur", shade(skin, 0.5), [0.035, 0.05, 0.035], end, { sides: 7 });
    if (tip === "spike") kit.slab("plain", shade(skin, 0.5), [[0, -0.02], [0.05, 0.03], [0, 0.11], [-0.05, 0.03]], 0.015, end, { turn: [30, 0, 0] });
    if (tip === "sting") horn(kit, [end, [end[0], end[1] + 0.05, end[2] + 0.02], [end[0], end[1] + 0.06, end[2] + 0.09]], 0.025, "#2b2320");
  }

  const top = 0.905 - lean * 1.1;
  kit.loft(hide, skin, [[0, 0.78 - lean * 0.6, lean, 0.043 * b], [0, 0.86 - lean, lean * 1.6 + 0.005, 0.04 * b]], { sides: 9, ...coat });
  kit.at([0, top, 0.012 + lean * 2], [isHunched ? 8 : 0, 0, 0], () => headOf(kit, look), head);
  look.more?.(kit);
}

function walkingLegs(kit: Kit, look: Person, b: number, isLong: boolean, kind: Wear) {
  const { skin = "#d9a47c", hide = "skin", marks, legs = "feet", wear } = look;
  const second = wear?.[2] ?? shade(wear?.[1] ?? PAINT.leather, 0.6);
  const isDressed = !isLong && kind !== "bare" && kind !== "none" && kind !== "rags" && legs === "feet";
  const [surface, tint]: [Surface, string] = isDressed ? [kind === "plate" ? "metal" : "cloth", kind === "plate" ? (wear?.[1] ?? PAINT.steel) : second] : [hide, skin];
  both((side) => {
    const x = side * (0.048 + 0.012 * b);
    if (legs === "hooves" || legs === "paws") {
      kit.loft("fur", shade(skin, 0.72), [[x, 0.47, 0, 0.066 * b], [x * 1.15, 0.31, 0.06, 0.052 * b], [x * 1.2, 0.17, -0.035, 0.03 * b], [x * 1.2, 0.05, 0.01, 0.026 * b]], { sides: 9 });
      if (legs === "hooves") kit.rod("plain", "#2d2622", [0.042 * b, 0.028 * b], 0.055, [x * 1.2, 0, 0.018], { sides: 9 });
      else {
        kit.ball("fur", shade(skin, 0.72), [0.042 * b, 0.03, 0.062 * b], [x * 1.2, 0.028, 0.045], { sides: 8 });
        claws(kit, [x * 1.2, 0, 0.085], 0.035);
      }
      return;
    }
    if (legs === "bird") {
      kit.loft("fur", shade(skin, 0.8), [[x, 0.47, 0, 0.06 * b], [x * 1.1, 0.32, 0.04, 0.036 * b]], { sides: 8 });
      kit.tube("scales", "#c79a4a", [[x * 1.1, 0.33, 0.04], [x * 1.15, 0.17, -0.04], [x * 1.15, 0.03, 0.01]], [0.02 * b, 0.015], {});
      claws(kit, [x * 1.15, 0, 0.01], 0.075, "#c79a4a");
      return;
    }
    kit.loft(surface, tint, [[x, 0.47, 0, 0.058 * b], [x * 1.08, 0.27, 0.012, 0.043 * b], [x * 1.12, 0.07, -0.005, 0.034 * b]], { sides: 9, ...(isDressed ? {} : { marks }) });
    if (look.claws || (kind === "none" && !isLong)) {
      kit.ball(hide, skin, [0.036 * b, 0.026, 0.06 * b], [x * 1.15, 0.024, 0.03], { sides: 8 });
      if (look.claws) claws(kit, [x * 1.15, 0, 0.075], 0.032);
      return;
    }
    const shoe = kind === "plate" ? shade(wear?.[1] ?? PAINT.steel, 0.85) : kind === "bare" || kind === "rags" ? shade(PAINT.leather, 0.9) : "#4a3426";
    const shoeOf: Surface = kind === "plate" ? "metal" : "plain";
    kit.loft(shoeOf, shoe, [[x * 1.13, 0.16, -0.004, 0.044 * b], [x * 1.13, 0.045, -0.004, 0.038 * b]], { sides: 9 });
    kit.ball(shoeOf, shoe, [0.038 * b, 0.032, 0.066 * b], [x * 1.18, 0.03, 0.028], { sides: 9 });
    if (kind === "plate") kit.ball("metal", second, [0.036 * b, 0.036, 0.026], [x * 1.08, 0.275, 0.035], { sides: 8 });
  });
}

function skirt(kit: Kit, kind: Wear, color: string, second: string, b: number) {
  const full = kind === "gown" ? 1.45 : kind === "dress" ? 1.22 : kind === "coat" ? 0.95 : 1.05;
  const low = kind === "coat" ? 0.2 : kind === "dress" ? 0.07 : 0.012;
  // Folds that open towards the floor.
  const folds = 12;
  const rows = [0.53, 0.45, 0.32, 0.18, low].map((y, row) => {
    const part = row / 4;
    return Array.from({ length: folds * 3 + 1 }, (_, at) => {
      const angle = (at / (folds * 3)) * Math.PI * 2;
      const fold = 1 + Math.sin(angle * folds) * 0.055 * part;
      const far = (0.088 + 0.115 * part ** 0.85 * full) * b * fold;
      return [Math.sin(angle) * far * (1.25 - part * 0.2), y, Math.cos(angle) * far] as const;
    });
  });
  kit.drape("cloth", color, rows, { vary: 0.05 });
  const hem = rows[4] as Spot[];
  kit.tube("cloth", second, hem, 0.009, { sides: 5, steps: 40 });
  if (kind === "robe") kit.box("cloth", second, [0.045 * b, 0.42, 0.012], [0, 0.09, 0.165 * b], { turn: [-13, 0, 0], bevel: 0.004 });
}

/** What makes each kind of clothes different, over the chest. */
function dress(kit: Kit, kind: Wear, color: string, second: string, b: number, lean: number) {
  const belt = (tint: string, buckle: string = PAINT.brass) => {
    kit.ring("plain", tint, 0.092 * b, 0.013, [0, 0.505, 0], { sides: 20 });
    kit.ring("plain", tint, 0.1 * b, 0.013, [0, 0.505, 0], { sides: 20 });
    kit.box("metal", buckle, [0.034, 0.034, 0.012], [0, 0.488, 0.108 * b]);
  };
  if (kind === "tunic" || kind === "apron" || kind === "leather" || kind === "mail" || kind === "fur") {
    // The skirt of the tunic, open at the sides.
    kit.loft(kind === "mail" ? "metal" : kind === "fur" ? "fur" : "cloth", color, [[0, 0.5, 0, 0.086 * b, 1.3], [0, 0.42, 0, 0.1 * b, 1.3], [0, 0.375, 0, 0.106 * b, 1.3]], { sides: 13 });
  }
  if (kind !== "none" && kind !== "bare" && kind !== "wraps") belt(kind === "robe" || kind === "gown" ? second : "#4a3020");
  if (kind === "apron") {
    kit.loft("cloth", second, [[0, 0.3, 0.09 * b, 0.02, 4.2 * b], [0, 0.48, 0.1 * b, 0.02, 4.4 * b], [0, 0.7, 0.105 * b, 0.018, 3.2 * b]], { sides: 10 });
  }
  if (kind === "leather") {
    kit.loft("plain", second, [[0, 0.55, 0.004, 0.083 * b, 1.27], [0, 0.69, 0.004 + lean * 0.5, 0.099 * b, 1.33], [0, 0.755, lean * 0.9, 0.076 * b, 1.45]], { sides: 14 });
    kit.box("plain", "#3d2a1c", [0.02, 0.32, 0.008], [0.07 * b, 0.51, 0.099 * b], { turn: [0, 0, 24] });
    for (const x of [-0.05, 0.05]) kit.ball("metal", PAINT.brass, 0.008, [x * b, 0.66, 0.108 * b], { sides: 5 });
  }
  if (kind === "mail") {
    for (const y of [0.6, 0.64, 0.68, 0.72]) kit.ring("metal", shade(color, 0.72), 0.1 * b, 0.007, [0, y, lean * 0.5], { sides: 18 });
    kit.loft("cloth", second, [[0, 0.36, 0.1 * b, 0.012, 5 * b], [0, 0.52, 0.098 * b, 0.012, 5 * b], [0, 0.74, 0.092 * b, 0.012, 5.6 * b]], { sides: 8 });
  }
  if (kind === "plate") {
    kit.loft("metal", color, [[0, 0.57, 0.012, 0.085 * b, 1.24], [0, 0.69, 0.02, 0.102 * b, 1.3], [0, 0.76, 0.006, 0.078 * b, 1.5]], { sides: 14 });
    kit.box("metal", second, [0.012, 0.19, 0.012], [0, 0.57, 0.118 * b], { turn: [-3, 0, 0] });
    kit.ring("metal", second, 0.062 * b, 0.013, [0, 0.8, 0.004], { sides: 14 });
    both((side) => {
      for (const [y, far] of [[0.4, 0.098], [0.45, 0.092]] as const) kit.loft("metal", color, [[side * 0.03 * b, y, 0.02, far * b, 0.92], [side * 0.05 * b, y - 0.05, 0.02, far * b * 1.04, 0.9]], { sides: 9 });
    });
  }
  if (kind === "coat" || kind === "gown") {
    both((side) => kit.box("cloth", second, [0.022, 0.24, 0.01], [side * 0.03 * b, 0.53, 0.105 * b], { turn: [0, 0, side * -7] }));
    for (const y of [0.56, 0.62, 0.68]) kit.ball("metal", PAINT.gold, 0.008, [0, y, 0.115 * b], { sides: 5 });
  }
  if (kind === "robe") both((side) => kit.box("cloth", second, [0.024, 0.25, 0.012], [side * 0.03 * b, 0.53, 0.102 * b], { turn: [0, 0, side * -9] }));
  if (kind === "rags") {
    kit.around(9, 0.095 * b, (index) => kit.slab("cloth", index % 2 ? color : second, [[-0.045, 0], [0.045, 0], [0.03, -0.11], [0.005, -0.07], [-0.02, -0.15]], 0.006, [0, 0.5, 0], { turn: [-9, 0, 0], bevel: 0 }));
    kit.box("cloth", second, [0.05, 0.33, 0.01], [0.02, 0.5, 0.097 * b], { turn: [0, 0, 28] });
  }
  if (kind === "wraps") {
    for (let index = 0; index < 9; index++) kit.ring("cloth", index % 2 ? color : shade(color, 0.85), (0.088 + 0.016 * Math.sin((index / 8) * Math.PI)) * b, 0.014, [0, 0.45 + index * 0.038, 0], { turn: [kit.any(-10, 10), 0, kit.any(-12, 12)], sides: 16 });
    both((side) => {
      for (const y of [0.1, 0.17, 0.24, 0.31, 0.38]) kit.ring("cloth", kit.any() > 0.5 ? color : shade(color, 0.85), 0.05 * b, 0.011, [side * 0.066, y, 0], { turn: [kit.any(-14, 14), 0, kit.any(-14, 14)], sides: 12 });
    });
    kit.tube("cloth", color, [[0.12, 0.47, 0.05], [0.16, 0.36, 0.03], [0.13, 0.22, 0.05]], [0.016, 0.01]);
  }
}

function cape(kit: Kit, color: string, b: number, lean: number, isLong: boolean) {
  const rows = [0.8, 0.66, 0.46, 0.26, 0.05].map((y, row) => {
    const part = row / 4;
    return Array.from({ length: 13 }, (_, at) => {
      const angle = ((at / 12 - 0.5) * (200 - part * 70) * Math.PI) / 180;
      const far = ((isLong ? 0.115 : 0.1) + 0.115 * part) * b * (1 + Math.cos(angle * 9) * 0.05 * part);
      return [Math.sin(angle) * far * 1.4, y, lean * (1 - part) - Math.cos(angle) * far] as const;
    });
  });
  kit.drape("cloth", color, rows, { vary: 0.05 });
  kit.ring("cloth", shade(color, 0.85), 0.07 * b, 0.022, [0, 0.8 - lean * 0.6, lean], { sides: 14 });
  kit.ball("metal", PAINT.gold, 0.014, [0, 0.79 - lean * 0.6, lean + 0.08 * b], { sides: 7 });
}

function serpentLegs(kit: Kit, skin: string, b: number, marks?: Marks) {
  const joints: Joint[] = [[0, 0.52, 0, 0.09 * b, 1.2], [0, 0.32, 0.02, 0.095 * b], [0.03, 0.11, 0.07, 0.1 * b], [0.22, 0.08, 0.02, 0.09 * b], [0.2, 0.075, -0.2, 0.08 * b], [-0.08, 0.07, -0.27, 0.07 * b], [-0.29, 0.06, -0.08, 0.055 * b], [-0.27, 0.05, 0.16, 0.037 * b], [-0.12, 0.05, 0.3, 0.014]];
  kit.loft("scales", skin, joints, { sides: 12, steps: 44, under: mix(skin, "#e9dcae", 0.6), marks });
}

function fishLegs(kit: Kit, skin: string, b: number) {
  kit.loft("scales", skin, [[0, 0.5, 0, 0.088 * b, 1.25], [0, 0.34, 0.02, 0.082 * b], [0, 0.17, -0.02, 0.062 * b], [0.02, 0.07, -0.16, 0.04 * b], [0.03, 0.09, -0.3, 0.024]], { sides: 11, under: mix(skin, "#dfe8c8", 0.5) });
  both((side) => kit.slab("leaf", shade(skin, 1.25), [[0, 0], [0.1, 0.06], [0.19, 0.2], [0.08, 0.15]].map(([x = 0, y = 0]) => [x * side, y] as const), 0.004, [0.03, 0.09, -0.29], { turn: [-62, 0, 0], bevel: 0 }));
}

/** A head around its middle, about a tenth of a square from there to its top. Animals use it too. */
export function headOf(kit: Kit, look: Person) {
  const { skin = "#d9a47c", hide = "skin", face = "human", eye = "#241a15", burning = false, hair, beard, hat, ears = "round", marks } = look;
  const dark = shade(skin, 0.72);
  let top = 0.095;
  const snout = (surface: Surface, long: number, thick: number, y = -0.015, nose: string = "#241a17", wide = 1.15) => {
    kit.loft(surface, skin, [[0, y + 0.02, 0.03, thick * 1.5, wide], [0, y, 0.05 + long * 0.5, thick * 1.1, wide], [0, y - 0.004, 0.05 + long, thick * 0.8, wide]], { sides: 9, under: mix(skin, "#efe3cd", 0.35) });
    kit.ball("plain", nose, [thick * 0.5, thick * 0.36, thick * 0.35], [0, y + thick * 0.45, 0.05 + long + thick * 0.55], { sides: 6 });
  };
  const pointed = (x: number, y: number, size: number, tint = skin, spread = 20) =>
    both((side) => kit.slab("fur", tint, [[-size * 0.42, 0], [size * 0.42, 0], [0, size]], size * 0.16, [side * x, y, -0.01], { turn: [-6, side * 12, side * -spread], bevel: 0 }));
  const skullShape = (surface: Surface = hide, size: Spot = [0.072, 0.09, 0.082]) =>
    kit.ball(surface, skin, size, [0, 0.01, 0], { sides: 14, marks });
  const look2 = (x: number, y: number, z: number, size = 0.013) => eyes(kit, [x, y, z], size, eye, burning);

  switch (face) {
    case "human":
    case "orc":
    case "goblin": {
      skullShape();
      kit.ball(hide, skin, [0.056, 0.048, 0.055], [0, -0.045, 0.022], { sides: 10 });
      const nose = face === "goblin" ? 0.032 : face === "orc" ? 0.021 : 0.015;
      kit.ball(hide, shade(skin, 0.93), [nose * 0.8, nose * 1.1, nose * 1.6], [0, -0.012, 0.083], { sides: 7 });
      look2(0.029, 0.014, 0.071, burning ? 0.014 : 0.0115);
      both((side) => kit.box(hide, hair ? shade(hair[1], 0.75) : dark, [0.03, 0.008, 0.012], [side * 0.03, 0.031, 0.074], { turn: [0, 0, side * (face === "human" ? 3 : 15)], bevel: 0.002 }));
      kit.box("plain", shade(skin, 0.5), [0.036, 0.005, 0.01], [0, -0.046, 0.073], { bevel: 0 });
      if (face === "orc") both((side) => horn(kit, [[side * 0.022, -0.05, 0.072], [side * 0.026, -0.03, 0.086], [side * 0.026, -0.008, 0.086]], 0.0085));
      break;
    }
    case "skull": {
      kit.ball("plain", skin, [0.074, 0.08, 0.084], [0, 0.02, -0.005], { sides: 14 });
      kit.box("plain", skin, [0.074, 0.06, 0.06], [0, -0.07, 0.03], { bevel: 0.014 });
      both((side) => {
        kit.ball("plain", "#191310", [0.02, 0.021, 0.014], [side * 0.029, 0.012, 0.069], { sides: 9 });
        if (burning) kit.ball("fire", eye, 0.01, [side * 0.029, 0.012, 0.082], { sides: 6 });
      });
      kit.slab("plain", "#191310", [[-0.011, 0], [0.011, 0], [0, 0.022]], 0.01, [0, -0.026, 0.078], { bevel: 0 });
      for (let index = 0; index < 5; index++) kit.box("plain", shade(skin, 0.55), [0.003, 0.026, 0.006], [(index - 2) * 0.012, -0.063, 0.059], { bevel: 0 });
      break;
    }
    case "wolf":
    case "hyena":
      skullShape("fur");
      snout("fur", face === "wolf" ? 0.085 : 0.06, face === "wolf" ? 0.033 : 0.038);
      look2(0.036, 0.026, 0.066);
      teeth(kit, [0.022, -0.026, 0.12], 0.02, 3, 0.05);
      pointed(0.044, 0.068, face === "wolf" ? 0.08 : 0.06, dark, face === "wolf" ? 12 : 30);
      break;
    case "cat":
      skullShape("fur", [0.078, 0.08, 0.075]);
      snout("fur", 0.028, 0.034, -0.02, "#8a4a42", 1.3);
      look2(0.034, 0.02, 0.066);
      pointed(0.052, 0.062, 0.055, dark, 24);
      both((side) => { for (const up of [-1, 0, 1]) kit.tube("plain", "#efe8da", [[side * 0.03, -0.02 + up * 0.008, 0.085], [side * 0.085, -0.018 + up * 0.018, 0.08]], 0.0012, { sides: 3 }); });
      break;
    case "rat":
      skullShape("fur", [0.062, 0.07, 0.078]);
      snout("fur", 0.075, 0.024, -0.02, "#d28a86", 1);
      look2(0.034, 0.02, 0.062, 0.012);
      both((side) => kit.ball("skin", "#d59a92", [0.034, 0.038, 0.009], [side * 0.058, 0.07, -0.015], { sides: 9 }));
      kit.box("plain", PAINT.bone, [0.012, 0.018, 0.005], [0, -0.05, 0.125], { bevel: 0 });
      break;
    case "bear":
      skullShape("fur", [0.092, 0.09, 0.09]);
      snout("fur", 0.05, 0.036);
      look2(0.038, 0.024, 0.08);
      both((side) => kit.ball("fur", dark, [0.028, 0.03, 0.014], [side * 0.066, 0.082, -0.01], { sides: 8 }));
      break;
    case "boar":
      skullShape("fur", [0.082, 0.085, 0.09]);
      snout("fur", 0.075, 0.037, -0.03, "#c98d82", 1.05);
      look2(0.04, 0.02, 0.076);
      pointed(0.056, 0.058, 0.055, dark, 34);
      both((side) => horn(kit, [[side * 0.034, -0.045, 0.105], [side * 0.058, -0.03, 0.12], [side * 0.056, 0.01, 0.122]], 0.012));
      break;
    case "bull":
      skullShape("fur", [0.088, 0.09, 0.09]);
      snout("fur", 0.075, 0.045, -0.035, "#3a2a26", 1.15);
      look2(0.052, 0.02, 0.072);
      both((side) => kit.ball("fur", dark, [0.05, 0.02, 0.014], [side * 0.105, 0.015, -0.015], { sides: 8, turn: [0, 0, side * -18] }));
      kit.ring("metal", PAINT.gold, 0.018, 0.0035, [0, -0.06, 0.158], { turn: [90, 0, 0], sides: 12 });
      break;
    case "goat":
    case "horse":
      skullShape("fur", [0.062, 0.074, 0.074]);
      snout("fur", face === "horse" ? 0.115 : 0.08, 0.03, -0.035, "#3a2a26", 1);
      look2(0.046, 0.018, 0.052);
      both((side) => kit.ball("fur", dark, [0.042, 0.016, 0.012], [side * 0.082, 0.02, -0.015], { sides: 7, turn: [0, 0, side * -24] }));
      break;
    case "elephant":
      skullShape("skin", [0.098, 0.1, 0.092]);
      kit.loft("skin", skin, taper([[0, -0.01, 0.07], [0, -0.09, 0.14], [0.02, -0.19, 0.13], [0.05, -0.24, 0.17]], 0.036, 0.016), { sides: 8 });
      look2(0.052, 0.02, 0.078);
      both((side) => {
        kit.slab("skin", dark, [[0, -0.06], [0.1, -0.08], [0.14, 0], [0.11, 0.08], [0, 0.07]].map(([x = 0, y = 0]) => [x * side, y] as const), 0.012, [side * 0.075, 0, -0.02], { turn: [0, side * 24, 0] });
        horn(kit, [[side * 0.045, -0.05, 0.08], [side * 0.065, -0.09, 0.15], [side * 0.06, -0.06, 0.2]], 0.014);
      });
      break;
    case "lizard":
    case "dragon":
    case "crocodile":
      skullShape("scales", [0.066, 0.066, 0.08]);
      kit.loft("scales", skin, [[0, 0.004, 0.03, 0.055, 1.05], [0, -0.01, face === "crocodile" ? 0.13 : 0.1, 0.033, 1.35], [0, -0.014, face === "crocodile" ? 0.19 : 0.14, 0.022, 1.5]], { sides: 9, under: mix(skin, "#efe3b8", 0.6) });
      look2(0.042, 0.034, 0.058);
      teeth(kit, [0.032, -0.02, face === "crocodile" ? 0.2 : 0.145], 0.014, 5, 0.1);
      if (face === "dragon") horns(kit, "devil", [0, 0.055, -0.02], 0.09, "#e2d3a8");
      else kit.at([0, 0.02, -0.045], 0, () => { for (const up of [0, 1, 2]) kit.slab("plain", dark, [[-0.02, 0], [0.02, 0], [-0.012, 0.045]], 0.006, [0, 0.045 - up * 0.035, -up * 0.03], { turn: [0, -90, 0], bevel: 0 }); });
      break;
    case "snake":
      kit.loft("scales", skin, [[0, 0, -0.05, 0.05, 1.2], [0, 0.015, 0.02, 0.055, 1.35], [0, 0, 0.09, 0.034, 1.4], [0, -0.004, 0.12, 0.02, 1.5]], { sides: 11, under: mix(skin, "#efe3b8", 0.6), marks });
      look2(0.052, 0.03, 0.06);
      kit.tube("plain", "#b3322e", [[0, -0.012, 0.13], [0, -0.016, 0.18]], 0.004, { sides: 4 });
      both((side) => kit.tube("plain", "#b3322e", [[0, -0.016, 0.178], [side * 0.012, -0.012, 0.205]], 0.0025, { sides: 4 }));
      break;
    case "fish":
      kit.loft("scales", skin, [[0, 0.01, -0.05, 0.06], [0, 0.015, 0.02, 0.075, 0.95], [0, -0.01, 0.085, 0.045, 1.15]], { sides: 11, under: mix(skin, "#dfe8c8", 0.55) });
      both((side) => kit.ball("plain", "#e8d978", 0.019, [side * 0.058, 0.03, 0.055], { sides: 9 }));
      eyes(kit, [0.066, 0.03, 0.068], 0.01, eye, burning);
      teeth(kit, [0.034, -0.02, 0.115], 0.013, 5, 0.06);
      kit.slab("leaf", shade(skin, 1.3), [[-0.09, 0], [0.06, 0], [0.02, 0.05], [-0.06, 0.1]], 0.004, [0, 0.065, -0.01], { turn: [0, 90, 0], bevel: 0 });
      both((side) => kit.slab("leaf", shade(skin, 1.3), [[0, -0.05], [0.075, -0.03], [0.095, 0.03], [0.06, 0.06], [0, 0.04]].map(([x = 0, y = 0]) => [x * side, y] as const), 0.004, [side * 0.06, 0, -0.01], { turn: [0, side * 32, 0], bevel: 0 }));
      break;
    case "vulture":
      kit.ball("skin", skin, [0.055, 0.062, 0.066], [0, 0.02, 0], { sides: 11 });
      horn(kit, [[0, 0.01, 0.05], [0, 0.012, 0.12], [0, -0.03, 0.155]], 0.03, "#3b342c");
      look2(0.04, 0.032, 0.045);
      kit.ball("fur", shade(skin, 0.6), [0.085, 0.04, 0.085], [0, -0.07, -0.01], { sides: 12 });
      break;
    case "toad":
      kit.ball("skin", skin, [0.11, 0.075, 0.095], [0, 0, 0.015], { sides: 13, marks });
      both((side) => kit.ball("plain", "#e8c34a", 0.026, [side * 0.058, 0.066, 0.05], { sides: 9 }));
      eyes(kit, [0.06, 0.07, 0.07], 0.012, "#1c1512", false);
      kit.tube("plain", shade(skin, 0.45), [[-0.095, -0.01, 0.055], [0, -0.02, 0.108], [0.095, -0.01, 0.055]], 0.005, { sides: 4 });
      break;
    case "squid":
      kit.ball("skin", skin, [0.08, 0.11, 0.09], [0, 0.03, -0.02], { sides: 13 });
      look2(0.036, 0.014, 0.066, 0.016);
      for (let index = 0; index < 5; index++) {
        const x = (index - 2) * 0.022;
        kit.loft("skin", shade(skin, 1.08), taper([[x, -0.04, 0.05], [x * 1.4, -0.09, 0.085], [x * 1.7, -0.15, 0.065], [x * 2 + 0.01, -0.19, 0.09]], 0.014, 0.004), { sides: 6 });
      }
      break;
    case "demon":
      skullShape(hide, [0.076, 0.085, 0.082]);
      kit.ball(hide, skin, [0.062, 0.045, 0.06], [0, -0.045, 0.03], { sides: 10 });
      look2(0.031, 0.016, 0.07, 0.014);
      both((side) => kit.box(hide, dark, [0.042, 0.014, 0.022], [side * 0.033, 0.028, 0.068], { turn: [0, 0, side * 20], bevel: 0.004 }));
      kit.box("plain", "#2a1210", [0.066, 0.02, 0.01], [0, -0.062, 0.083], { bevel: 0.003 });
      teeth(kit, [0.028, -0.042, 0.09], 0.016, 4, 0.008);
      break;
    case "deer":
      skullShape("fur", [0.056, 0.066, 0.07]);
      snout("fur", 0.085, 0.024, -0.03, "#2a1f1b", 1);
      look2(0.044, 0.018, 0.045, 0.014);
      both((side) => kit.ball("fur", dark, [0.056, 0.024, 0.012], [side * 0.085, 0.042, -0.02], { sides: 8, turn: [0, 0, side * 24] }));
      break;
    case "camel":
      skullShape("fur", [0.052, 0.06, 0.075]);
      snout("fur", 0.09, 0.031, -0.02, "#6d5038", 1.1);
      look2(0.042, 0.022, 0.045, 0.013);
      kit.ball("fur", dark, [0.04, 0.03, 0.045], [0, 0.055, -0.01], { sides: 9 });
      both((side) => kit.ball("fur", dark, [0.012, 0.024, 0.012], [side * 0.045, 0.06, -0.035], { sides: 7 }));
      break;
    case "ape":
      skullShape("fur", [0.082, 0.09, 0.085]);
      kit.ball("skin", "#3a3230", [0.062, 0.07, 0.04], [0, -0.006, 0.052], { sides: 11 });
      kit.ball("skin", "#4a403c", [0.052, 0.036, 0.045], [0, -0.042, 0.075], { sides: 10 });
      kit.box("fur", dark, [0.12, 0.022, 0.03], [0, 0.03, 0.075], { bevel: 0.009 });
      look2(0.026, 0.02, 0.094, 0.01);
      kit.box("plain", "#1c1512", [0.06, 0.005, 0.01], [0, -0.048, 0.114], { bevel: 0 });
      both((side) => {
        kit.ball("skin", "#3a3230", [0.012, 0.026, 0.02], [side * 0.086, 0, 0], { sides: 7 });
        kit.ball("plain", "#1c1512", 0.008, [side * 0.014, -0.012, 0.106], { sides: 5 });
      });
      break;
    case "rhino":
      skullShape("skin", [0.08, 0.08, 0.09]);
      snout("skin", 0.12, 0.048, -0.035, dark, 1.1);
      look2(0.06, 0.018, 0.075, 0.01);
      horn(kit, [[0, 0.005, 0.17], [0, 0.07, 0.195], [0, 0.15, 0.17]], 0.03, "#8d8372");
      horn(kit, [[0, 0.02, 0.1], [0, 0.055, 0.108], [0, 0.085, 0.1]], 0.022, "#8d8372");
      both((side) => kit.ball("skin", dark, [0.02, 0.036, 0.012], [side * 0.05, 0.082, -0.03], { sides: 7, turn: [0, 0, side * -16] }));
      break;
    case "hippo":
      skullShape("skin", [0.085, 0.08, 0.09]);
      kit.loft("skin", skin, [[0, 0, 0.03, 0.07, 1.1], [0, -0.02, 0.12, 0.058, 1.4], [0, -0.02, 0.17, 0.05, 1.7]], { sides: 11, under: "#c98f88" });
      look2(0.052, 0.066, 0.05, 0.012);
      both((side) => {
        kit.ball("skin", dark, 0.016, [side * 0.046, 0.032, 0.185], { sides: 7 });
        kit.ball("skin", dark, [0.018, 0.022, 0.01], [side * 0.066, 0.08, -0.03], { sides: 7 });
        horn(kit, [[side * 0.05, -0.05, 0.19], [side * 0.052, -0.02, 0.212], [side * 0.05, 0.01, 0.205]], 0.011);
      });
      break;
    case "badger":
    case "weasel":
      skullShape("fur", [0.062, 0.058, 0.074]);
      snout("fur", 0.055, 0.026, -0.012);
      look2(0.036, 0.018, 0.06, 0.011);
      both((side) => kit.ball("fur", dark, [0.018, 0.02, 0.01], [side * 0.05, 0.045, -0.015], { sides: 7 }));
      if (face === "badger") {
        kit.loft("fur", "#efe9dc", [[0, 0.056, -0.06, 0.012, 1.6], [0, 0.056, 0.02, 0.013, 1.6], [0, 0.024, 0.085, 0.01, 1.4]], { sides: 7 });
        both((side) => kit.loft("fur", "#efe9dc", [[side * 0.056, -0.012, -0.04, 0.012], [side * 0.054, -0.012, 0.03, 0.012], [side * 0.032, -0.016, 0.075, 0.008]], { sides: 7 }));
      }
      break;
    case "eagle":
    case "raven":
    case "beak": {
      kit.ball("fur", skin, [0.058, 0.062, 0.07], [0, 0.01, 0], { sides: 12 });
      const bill = look.horn ?? (face === "eagle" ? "#e3a92f" : "#33302e");
      if (face === "eagle") horn(kit, [[0, 0.012, 0.045], [0, 0.016, 0.1], [0, -0.03, 0.128]], 0.03, bill);
      else if (face === "raven") horn(kit, [[0, 0.006, 0.045], [0, 0.008, 0.1], [0, -0.012, 0.155]], 0.024, bill);
      else kit.slab("plain", bill, [[0, 0.05], [0.09, 0.045], [0.2, -0.02], [0.15, -0.1], [0.08, -0.06], [0, -0.03]], 0.026, [0, 0.01, 0.045], { turn: [0, -90, 0] });
      look2(0.044, 0.024, 0.042, 0.013);
      if (face === "eagle") both((side) => kit.box("fur", dark, [0.01, 0.01, 0.045], [side * 0.05, 0.04, 0.04], { turn: [14, side * 14, 0], bevel: 0.003 }));
      break;
    }
    case "owl":
      kit.ball("fur", skin, [0.088, 0.08, 0.076], [0, 0.01, 0], { sides: 13, marks });
      both((side) => {
        kit.ball("fur", mix(skin, "#fff4dc", 0.6), [0.044, 0.048, 0.018], [side * 0.036, 0.012, 0.062], { sides: 11, turn: [0, side * 20, 0] });
        kit.ball("plain", look.eye ?? "#f2b52e", [0.022, 0.022, 0.01], [side * 0.037, 0.016, 0.077], { sides: 10 });
        kit.ball("plain", "#15100d", [0.012, 0.012, 0.008], [side * 0.037, 0.016, 0.085], { sides: 8 });
      });
      pointed(0.05, 0.065, 0.05, dark, 26);
      horn(kit, [[0, 0.004, 0.07], [0, -0.008, 0.092], [0, -0.03, 0.092]], 0.014, "#4b4238");
      break;
    case "ant":
      kit.ball("scales", skin, [0.074, 0.066, 0.076], [0, 0, 0], { sides: 11 });
      both((side) => {
        kit.ball("plain", look.eye ?? "#1c1512", [0.024, 0.03, 0.026], [side * 0.055, 0.02, 0.03], { sides: 9 });
        horn(kit, [[side * 0.04, -0.03, 0.05], [side * 0.062, -0.04, 0.11], [side * 0.012, -0.045, 0.145]], 0.018, "#2f241d");
        kit.tube("plain", dark, [[side * 0.022, 0.05, 0.045], [side * 0.05, 0.12, 0.09], [side * 0.075, 0.115, 0.17]], [0.006, 0.002], { sides: 4 });
      });
      break;
    case "stone":
      kit.rock("stone", skin, [0.16, 0.19, 0.16], [0, -0.085, 0], { rough: 0.12 });
      kit.box("stone", dark, [0.12, 0.03, 0.05], [0, 0.022, 0.055], { bevel: 0.01 });
      look2(0.028, 0.012, 0.078, 0.013);
      break;
    case "flame":
      kit.flame([0, -0.07, 0], 0.2, [skin, mix(skin, "#fff2a8", 0.5), "#fff6cf"]);
      break;
    case "blank":
      skullShape(hide, [0.07, 0.092, 0.078]);
      if (look.eye) look2(0.03, 0.01, 0.068, 0.013);
      break;
  }
  if (ears !== "none" && (face === "human" || face === "orc" || face === "goblin" || face === "demon")) {
    const long = ears === "goblin" ? 0.115 : ears === "elf" ? 0.062 : 0.02;
    both((side) => {
      if (ears === "round") kit.ball(hide, skin, [0.012, 0.021, 0.015], [side * 0.074, -0.002, 0], { sides: 6 });
      else kit.slab(hide, skin, [[0, -0.022], [long, long * 0.42], [0, 0.026]].map(([x = 0, y = 0]) => [x * side, y] as const), 0.01, [side * 0.064, 0, -0.002], { turn: [0, side * 22, 0], bevel: 0.002 });
    });
  }
  if (hair && !(hat && ["greathelm", "hood", "nemes", "turban"].includes(hat[0]))) hairOf(kit, hair, Boolean(hat));
  if (beard) beardOf(kit, beard);
  if (hat) top = hatOf(kit, hat);
  if (look.horns) horns(kit, look.horns, look.horns === "nose" ? [0, 0.03, 0.1] : [0, Math.min(top, 0.08), 0], 0.085, look.horn ?? PAINT.bone);
}

function hairOf(kit: Kit, [kind, color]: readonly [Hair, string], isCovered: boolean) {
  if (kind === "bald") return;
  if (kind === "snakes") {
    for (let index = 0; index < 13; index++) {
      const angle = index * 2.4;
      const [sin, cos] = [Math.sin(angle), Math.cos(angle) - 0.25];
      const up = 0.07 + (index % 4) * 0.016;
      const end: Spot = [sin * 0.16, up + kit.any(-0.02, 0.08), cos * 0.13];
      kit.loft("scales", color, taper([[sin * 0.04, 0.06, cos * 0.04], [sin * 0.09, up + 0.05, cos * 0.08], [sin * 0.13, up + 0.01, cos * 0.12], end], 0.013, 0.009), { sides: 6, vary: 0.2 });
      kit.ball("scales", color, [0.016, 0.012, 0.02], end, { sides: 6 });
    }
    return;
  }
  if (kind === "fire") return kit.flame([0, 0.04, -0.01], 0.17);
  const cap = (size: Spot, y = 0.028, z = -0.014) => kit.ball("fur", color, size, [0, y, z], { sides: 13 });
  if (kind === "leaves") {
    kit.foliage(color, [0.1, 0.075, 0.1], [0, 0.07, -0.015], { leaves: 60, leaf: 0.045 });
    return;
  }
  if (kind === "monk") {
    kit.ring("fur", color, 0.066, 0.022, [0, 0.022, -0.008], { sides: 16 });
    return;
  }
  if (kind === "crest") {
    for (let index = 0; index < 7; index++) {
      const angle = ((index / 6) * 150 - 30) * (Math.PI / 180);
      kit.slab("fur", color, [[-0.02, 0], [0.02, 0], [0.004, 0.075]], 0.02, [0, 0.01 + Math.sin(angle + 0.5) * 0.085, 0.045 - (index / 6) * 0.13], { turn: [30 - index * 24, 90, 0], bevel: 0 });
    }
    return;
  }
  cap([0.081, 0.083, 0.086]);
  if (!isCovered) kit.ball("fur", color, [0.066, 0.03, 0.03], [0.008, 0.078, 0.052], { sides: 9 });
  if (kind === "long" || kind === "wild") {
    const low = kind === "wild" ? 0.2 : 0.17;
    kit.loft("fur", color, [[0, 0.03, -0.04, 0.07, 1.15], [0, -0.07, -0.05, 0.058, 1.4], [0, -low, -0.06, 0.03, 2]], { sides: 11 });
    both((side) => kit.loft("fur", color, taper([[side * 0.062, 0.04, 0.02], [side * 0.082, -0.05, 0.02], [side * 0.075, -low * 0.8, 0.03]], 0.024, 0.01), { sides: 7 }));
    if (kind === "wild") for (let index = 0; index < 12; index++) {
      const angle = index * 2.4;
      kit.rod("fur", color, [0.02, 0.001], kit.any(0.05, 0.09), [Math.sin(angle) * 0.06, 0.06, Math.cos(angle) * 0.05 - 0.02], { sides: 5, turn: [Math.cos(angle) * 60, 0, -Math.sin(angle) * 60] });
    }
  }
  if (kind === "bun") kit.ball("fur", color, 0.038, [0, 0.085, -0.06], { sides: 10 });
  if (kind === "curls") for (let index = 0; index < 22; index++) {
    const angle = index * 2.4;
    const up = 0.1 - (index / 22) * 0.12;
    const far = Math.sqrt(Math.max(0.1, 1 - ((up - 0.02) / 0.1) ** 2)) * 0.078;
    kit.ball("fur", color, 0.023, [Math.sin(angle) * far, up, Math.cos(angle) * far - 0.02], { sides: 6 });
  }
  if (kind === "ponytail") kit.loft("fur", color, taper([[0, 0.06, -0.08], [0, 0.04, -0.13], [0.01, -0.06, -0.14], [0, -0.14, -0.11]], 0.026, 0.008, 1.2), { sides: 8 });
  if (kind === "braids") both((side) => {
    for (let index = 0; index < 6; index++) kit.ball("fur", index % 2 ? color : shade(color, 0.86), [0.017, 0.019, 0.016], [side * (0.074 + index * 0.003), -0.02 - index * 0.026, 0.024 + index * 0.004], { sides: 7 });
    kit.ring("metal", PAINT.gold, 0.012, 0.004, [side * 0.09, -0.17, 0.045], { sides: 8 });
  });
}

function beardOf(kit: Kit, [kind, color]: readonly [Beard, string]) {
  if (kind === "fire") {
    kit.flame([0, -0.1, 0.06], 0.13, FLAMES.fire);
    return;
  }
  both((side) => kit.ball("fur", color, [0.024, 0.009, 0.012], [side * 0.018, -0.034, 0.081], { sides: 7, turn: [0, 0, side * -16] }));
  if (kind === "mustache") return;
  if (kind === "goatee") return kit.loft("fur", color, taper([[0, -0.07, 0.07], [0, -0.1, 0.082], [0, -0.13, 0.08]], 0.017, 0.004), { sides: 7 });
  kit.ball("fur", color, [0.061, 0.044, 0.05], [0, -0.062, 0.03], { sides: 11 });
  if (kind === "short") return;
  kit.loft("fur", color, taper([[0, -0.06, 0.05], [0, -0.13, 0.085], [0, -0.2, 0.09], [0, -0.26, 0.085]], 0.055, 0.012), { sides: 10 });
  if (kind === "braided") both((side) => {
    for (let index = 0; index < 5; index++) kit.ball("fur", shade(color, 0.9), 0.015, [side * 0.036, -0.12 - index * 0.024, 0.094], { sides: 6 });
    kit.ring("metal", PAINT.gold, 0.012, 0.005, [side * 0.036, -0.24, 0.094], { sides: 8 });
  });
}

/** Returns the height of its top, where horns would come out. */
function hatOf(kit: Kit, [kind, color]: readonly [Hat, string]): number {
  const dark = shade(color, 0.65);
  const dome = (surface: Surface, size: Spot, y = 0.03) => kit.ball(surface, color, size, [0, y, -0.006], { sides: 15 });
  switch (kind) {
    case "helmet":
    case "horned":
    case "plume":
      dome("metal", [0.086, 0.085, 0.091]);
      kit.ring("metal", dark, 0.086, 0.01, [0, 0.03, -0.004], { sides: 18 });
      kit.box("metal", dark, [0.014, 0.07, 0.012], [0, -0.03, 0.086]);
      both((side) => kit.slab("metal", color, [[-0.03, 0], [0.03, 0], [0.02, -0.075], [-0.012, -0.08]], 0.01, [side * 0.077, 0.03, 0.02], { turn: [0, 90, 0] }));
      if (kind === "horned") horns(kit, "bull", [0, 0.055, 0], 0.085);
      if (kind === "plume") kit.loft("fur", PAINT.red, taper([[0, 0.11, 0.05], [0, 0.17, 0], [0, 0.15, -0.09], [0, 0.03, -0.15]], 0.02, 0.012, 1.5), { sides: 7 });
      return 0.09;
    case "greathelm":
      kit.rod("metal", color, [0.083, 0.078], 0.15, [0, -0.075, 0.002], { sides: 14 });
      dome("metal", [0.079, 0.035, 0.079], 0.075);
      kit.box("plain", "#120e0c", [0.1, 0.012, 0.014], [0, 0.008, 0.074], { bevel: 0 });
      kit.box("metal", PAINT.brass, [0.012, 0.13, 0.01], [0, -0.065, 0.083]);
      kit.box("metal", PAINT.brass, [0.11, 0.01, 0.01], [0, 0.022, 0.079]);
      return 0.1;
    case "coif":
      dome("metal", [0.084, 0.088, 0.088], 0.02);
      kit.loft("metal", color, [[0, -0.03, -0.018, 0.078], [0, -0.1, -0.008, 0.07, 1.25]], { sides: 13 });
      return 0.09;
    case "wizard":
      kit.turned("cloth", color, [[0, 0.032], [0.165, 0.028], [0.17, 0.038], [0.09, 0.055], [0.076, 0.09], [0.05, 0.17], [0.026, 0.25]], [0, 0, 0], { sides: 18 });
      kit.loft("cloth", color, taper([[0, 0.24, 0], [0.006, 0.29, -0.012], [0.03, 0.325, -0.035]], 0.027, 0.006), { sides: 8 });
      kit.ring("cloth", dark, 0.086, 0.011, [0, 0.066, 0], { sides: 18 });
      kit.ball("fire", "#ffe28a", 0.011, [0, 0.12, 0.069], { sides: 5 });
      return 0.1;
    case "crown":
      kit.rod("metal", color, 0.081, 0.032, [0, 0.05, -0.004], { sides: 18, open: true });
      kit.ring("metal", dark, 0.081, 0.006, [0, 0.052, -0.004], { sides: 18 });
      kit.around(8, 0.08, (index) => {
        kit.rod("metal", color, [0.016, 0.002], 0.05, [0, 0.078, -0.004], { sides: 5 });
        if (index % 2 === 0) kit.ball("plain", index % 4 ? "#3c5fd0" : "#c22f38", 0.009, [0, 0.066, 0.004], { sides: 6 });
      });
      return 0.1;
    case "straw":
      kit.turned("cloth", color, [[0, 0.036], [0.17, 0.024], [0.172, 0.032], [0.084, 0.05], [0.078, 0.1], [0, 0.118]], [0, 0, 0], { sides: 18 });
      kit.ring("cloth", "#7a3e30", 0.084, 0.009, [0, 0.058, 0], { sides: 18 });
      return 0.1;
    case "tricorn":
      dome("cloth", [0.084, 0.07, 0.088], 0.045);
      kit.around(3, 0.092, () => kit.slab("cloth", color, [[-0.13, 0], [0.13, 0], [0.06, 0.066], [-0.06, 0.066]], 0.012, [0, 0.04, 0], { turn: [-14, 0, 0] }), 60);
      kit.around(3, 0.1, () => kit.box("cloth", PAINT.gold, [0.16, 0.008, 0.014], [0, 0.1, 0.012]), 60);
      return 0.1;
    case "cap":
    case "beret":
      kit.ball("cloth", color, kind === "beret" ? [0.108, 0.04, 0.105] : [0.088, 0.062, 0.09], [kind === "beret" ? 0.022 : 0, 0.07, -0.01], { sides: 13, turn: [0, 0, kind === "beret" ? -14 : 0] });
      if (kind === "cap") kit.ball("cloth", dark, [0.06, 0.009, 0.045], [0, 0.052, 0.085], { sides: 9 });
      return 0.1;
    case "chef":
      kit.rod("cloth", color, 0.08, 0.06, [0, 0.045, -0.005], { sides: 16 });
      for (let index = 0; index < 6; index++) kit.ball("cloth", color, 0.052, [Math.sin(index * 1.05) * 0.05, 0.13, Math.cos(index * 1.05) * 0.05], { sides: 9, vary: 0.03 });
      kit.ball("cloth", color, 0.06, [0, 0.15, 0], { sides: 9, vary: 0.03 });
      return 0.1;
    case "mitre":
      kit.rod("cloth", PAINT.gold, 0.084, 0.026, [0, 0.036, -0.004], { sides: 16 });
      for (const z of [-0.045, 0.05]) kit.slab("cloth", color, [[-0.08, 0], [0.08, 0], [0.088, 0.09], [0, 0.2], [-0.088, 0.09]], 0.022, [0, 0.055, z]);
      kit.box("cloth", PAINT.gold, [0.016, 0.12, 0.01], [0, 0.07, 0.063]);
      kit.box("cloth", PAINT.gold, [0.07, 0.016, 0.01], [0, 0.13, 0.063]);
      return 0.12;
    case "turban":
      for (const [y, far, thick] of [[0.04, 0.066, 0.031], [0.075, 0.058, 0.031], [0.105, 0.036, 0.03]] as const) kit.ring("cloth", y === 0.075 ? shade(color, 1.12) : color, far, thick, [0, y, -0.008], { turn: [6, 0, y * 60], sides: 16 });
      kit.ball("cloth", color, [0.05, 0.03, 0.05], [0, 0.12, -0.008], { sides: 9 });
      gem(kit, [0, 0.06, 0.09], "#3bb0c9", 0.016);
      return 0.12;
    case "feather":
      kit.turned("cloth", color, [[0, 0.04], [0.13, 0.034], [0.135, 0.042], [0.083, 0.055], [0.066, 0.1], [0, 0.112]], [0, 0, 0], { sides: 16, turn: [0, 0, 7] });
      kit.slab("cloth", PAINT.red, [[0, 0], [0.024, 0.06], [0.02, 0.15], [0, 0.19], [-0.016, 0.1]], 0.006, [0.075, 0.06, -0.01], { turn: [-38, 0, -14], bevel: 0 });
      return 0.1;
    case "headband":
    case "circlet":
      kit.ring(kind === "circlet" ? "metal" : "cloth", color, 0.081, kind === "circlet" ? 0.006 : 0.012, [0, 0.048, -0.004], { turn: [-5, 0, 0], sides: 18 });
      if (kind === "circlet") gem(kit, [0, 0.036, 0.084], "#58b8e8", 0.013);
      return 0.09;
    case "bandana":
      dome("cloth", [0.085, 0.074, 0.09], 0.036);
      kit.slab("cloth", color, [[0, 0], [0.04, -0.09], [0, -0.075], [-0.03, -0.1]], 0.006, [0.02, 0.02, -0.1], { turn: [14, 0, 0], bevel: 0 });
      return 0.09;
    case "flowers":
      for (let index = 0; index < 10; index++) {
        const angle = (index / 10) * Math.PI * 2;
        kit.ball(index % 3 ? "leaf" : "plain", index % 3 ? PAINT.leaf : kit.oneOf([color, "#f2f0e0", "#e8b13a"]), index % 3 ? 0.018 : 0.022, [Math.sin(angle) * 0.08, 0.052, Math.cos(angle) * 0.084 - 0.004], { sides: 6 });
      }
      return 0.09;
    case "nemes":
      dome("cloth", [0.088, 0.078, 0.092], 0.032);
      both((side) => kit.slab("cloth", color, [[0, 0.05], [0.055, 0.02], [0.06, -0.14], [0.005, -0.15]].map(([x = 0, y = 0]) => [x * side, y] as const), 0.022, [side * 0.06, 0, 0.015], { turn: [0, side * -16, 0] }));
      kit.loft("metal", PAINT.gold, taper([[0, 0.08, 0.075], [0, 0.12, 0.1], [0, 0.145, 0.085]], 0.011, 0.012), { sides: 6 });
      return 0.1;
    case "hood":
      kit.loft("cloth", color, [[0, -0.09, -0.024, 0.085, 1.25], [0, -0.02, -0.032, 0.09, 1.02], [0, 0.055, -0.024, 0.08, 1], [0, 0.1, -0.045, 0.034, 1]], { sides: 14 });
      kit.ring("cloth", dark, 0.077, 0.016, [0, 0.008, 0.036], { turn: [82, 0, 0], sides: 18 });
      return 0.1;
  }
}

/** Something in a hand. The side is 1 in the right hand of the model, and -1 in the left one. */
function hold(kit: Kit, what: Held, [x, y, z]: Spot, side: 1 | -1, color: string) {
  const at = (turn: Spot, build: () => void, spot: Spot = [x, y, z]) => kit.at(spot, turn, build);
  const pole = (long: number, tint: string = PAINT.walnut, thick = 0.012) => kit.rod("wood", tint, thick, long, [0, 0, 0], { sides: 8 });
  const upright = (build: () => void, lean = 6) => at([lean, 0, side * -4], build, [x, 0.01, z + 0.02]);
  switch (what) {
    case "sword":
    case "scimitar":
    case "rapier":
      return at([48, 0, side * -14], () => {
        if (what === "sword") return sword(kit, [0, -0.07, 0], [0, 0, 0], 0.72);
        kit.rod("plain", PAINT.leather, 0.011, 0.08, [0, -0.04, 0], { sides: 7 });
        if (what === "rapier") {
          kit.ring("metal", PAINT.brass, 0.034, 0.006, [0, 0.045, 0], { sides: 12 });
          return kit.rod("metal", PAINT.steel, [0.008, 0.002], 0.48, [0, 0.045, 0], { sides: 5 });
        }
        kit.box("metal", PAINT.brass, [0.08, 0.016, 0.022], [0, 0.04, 0]);
        kit.slab("metal", PAINT.steel, [[-0.015, 0], [0.015, 0], [0.03, 0.18], [0.075, 0.38], [0.01, 0.26], [-0.012, 0.12]], 0.01, [0, 0.055, 0], { turn: [0, 90, 0] });
      });
    case "greatsword":
      return at([58, 0, side * 24], () => sword(kit, [0, -0.1, 0], [0, 0, 0], 1.12, PAINT.iron));
    case "dagger":
      return at([64, 0, side * -10], () => sword(kit, [0, -0.045, 0], [0, 0, 0], 0.42));
    case "axe":
      return at([34, 90, side * -10], () => axe(kit, [0, -0.13, 0], [0, 0, 0], 0.62));
    case "greataxe":
      return at([26, 0, side * 14], () => {
        pole(0.78);
        for (const way of [-1, 1]) kit.slab("metal", PAINT.steel, [[0, 0.03], [0.1, -0.05], [0.16, 0.06], [0.1, 0.17], [0, 0.09]].map(([a = 0, c = 0]) => [a * way, c] as const), 0.022, [0, 0.62, 0]);
        kit.box("metal", PAINT.dark, [0.05, 0.1, 0.04], [0, 0.63, 0]);
      }, [x, y - 0.26, z - 0.1]);
    case "mace":
    case "flail":
      return at([32, 0, side * -12], () => {
        kit.rod("wood", PAINT.walnut, 0.011, 0.34, [0, -0.08, 0], { sides: 8 });
        const head: Spot = what === "flail" ? [0.05, 0.16, 0.07] : [0, 0.29, 0];
        if (what === "flail") chain(kit, [0, 0.26, 0], [0.05, 0.19, 0.07], 0.022);
        kit.ball("metal", PAINT.iron, 0.042, head, { sides: 10 });
        for (let index = 0; index < 8; index++) kit.rod("metal", PAINT.steel, [0.012, 0.002], 0.035, [head[0] + Math.sin(index * 0.785) * 0.035, head[1], head[2] + Math.cos(index * 0.785) * 0.035], { sides: 4, turn: [Math.cos(index * 0.785) * 90, 0, -Math.sin(index * 0.785) * 90] });
      });
    case "hammer":
    case "smith-hammer":
      return at([36, 0, side * -10], () => {
        const long = what === "hammer" ? 0.5 : 0.3;
        kit.rod("wood", PAINT.walnut, 0.013, long, [0, -0.1, 0], { sides: 8 });
        kit.box("metal", what === "hammer" ? PAINT.iron : PAINT.dark, what === "hammer" ? [0.08, 0.09, 0.17] : [0.045, 0.05, 0.11], [0, long - 0.12, 0]);
      });
    case "spear":
      return upright(() => spear(kit, [0, 0, 0], [0, 0, 0], 0.92));
    case "trident":
    case "pitchfork":
      return upright(() => {
        pole(0.92, what === "trident" ? PAINT.dark : PAINT.oak);
        for (const aside of [-0.05, 0, 0.05]) kit.rod("metal", what === "trident" ? PAINT.brass : PAINT.iron, [0.009, 0.002], 0.17, [aside, 0.94, 0], { sides: 6 });
        kit.box("metal", what === "trident" ? PAINT.brass : PAINT.iron, [0.12, 0.018, 0.018], [0, 0.93, 0]);
      });
    case "halberd":
      return upright(() => {
        pole(1);
        kit.slab("metal", PAINT.steel, [[0, 0], [0.11, -0.03], [0.13, 0.09], [0, 0.13]], 0.016, [0, 0.86, 0], { turn: [0, -90, 0] });
        kit.rod("metal", PAINT.steel, [0.016, 0.002], 0.17, [0, 1, 0], { sides: 5 });
      });
    case "scythe":
      return upright(() => {
        pole(1);
        kit.slab("metal", PAINT.steel, [[0, 0], [0.16, 0.05], [0.34, -0.06], [0.17, -0.005], [0, -0.05]], 0.01, [0, 0.98, 0], { turn: [0, -90, 0] });
      });
    case "staff":
    case "crystal-staff":
      return upright(() => {
        kit.tube("wood", PAINT.walnut, [[0, 0, 0], [0.012, 0.4, 0], [-0.01, 0.75, 0], [0.008, 0.98, 0]], [0.012, 0.018], { steps: 12 });
        if (what === "staff") return kit.tube("wood", PAINT.walnut, [[0.008, 0.97, 0], [0.06, 1.04, 0], [0.03, 1.12, 0], [-0.03, 1.08, 0], [-0.005, 1.03, 0]], [0.017, 0.006]);
        both((way) => kit.tube("wood", PAINT.walnut, [[0.005, 0.95, 0], [way * 0.05, 1.03, 0], [way * 0.03, 1.12, 0]], [0.012, 0.005]));
        shard(kit, color, 0.028, 0.12, [0.005, 1, 0], [0, 0, 0]);
      }, 3);
    case "bow":
      return at([0, side * -30, side * 8], () => {
        kit.tube("wood", PAINT.walnut, [[0, -0.33, -0.05], [0, -0.2, 0.02], [0, 0, 0.045], [0, 0.2, 0.02], [0, 0.33, -0.05]], 0.0115, { steps: 18 });
        kit.tube("plain", PAINT.linen, [[0, -0.33, -0.05], [0, 0.33, -0.05]], 0.002, { sides: 3 });
        kit.rod("wood", PAINT.oak, 0.005, 0.4, [0, 0, -0.12], { turn: [90, 0, 0], sides: 5 });
      });
    case "crossbow":
      return at([0, side * -6, 0], () => {
        kit.box("wood", PAINT.walnut, [0.034, 0.036, 0.32], [0, -0.01, 0.08]);
        kit.tube("wood", PAINT.dark, [[-0.15, 0.02, 0.14], [-0.08, 0.02, 0.21], [0, 0.02, 0.225], [0.08, 0.02, 0.21], [0.15, 0.02, 0.14]], 0.01);
        kit.tube("plain", PAINT.linen, [[-0.15, 0.022, 0.14], [0, 0.03, 0.06], [0.15, 0.022, 0.14]], 0.0025, { sides: 3, steps: 2 });
      });
    case "shield":
      return shield(kit, [x * 1.02, y - 0.02, z + 0.05], [0, side * 16, 0], color, 0.14);
    case "tower-shield":
      return at([0, side * 14, 0], () => {
        const outline = [[-0.11, 0.17], [0.11, 0.17], [0.12, -0.03], [0, -0.23], [-0.12, -0.03]] as const;
        kit.slab("metal", PAINT.iron, outline, 0.022, [0, 0, 0]);
        kit.slab("cloth", color, outline.map(([a, c]) => [a * 0.86, c * 0.86] as const), 0.012, [0, 0, 0.012]);
        kit.box("metal", PAINT.gold, [0.018, 0.27, 0.01], [0, -0.13, 0.017]);
        kit.box("metal", PAINT.gold, [0.15, 0.018, 0.01], [0, 0.03, 0.017]);
      }, [x, y + 0.01, z + 0.06]);
    case "torch":
      return torchHead(kit, [x, y - 0.06, z], [16, 0, side * -14], 0.3, 0.15);
    case "lantern":
      kit.ring("metal", PAINT.dark, 0.03, 0.004, [x, y - 0.03, z], { turn: [90, 0, 0], sides: 12 });
      kit.rod("metal", PAINT.dark, [0.045, 0.02], 0.03, [x, y - 0.09, z], { sides: 8 });
      kit.rod("glass", "#ffd58a", 0.036, 0.075, [x, y - 0.165, z], { sides: 8 });
      kit.rod("metal", PAINT.dark, 0.045, 0.015, [x, y - 0.18, z], { sides: 8 });
      kit.ball("fire", "#ffc04a", [0.014, 0.026, 0.014], [x, y - 0.13, z], { sides: 6 });
      return kit.light([x, y - 0.13, z]);
    case "book":
      return at([-68, 0, side * 14], () => book(kit, [0, -0.02, 0], 0, color, [0.12, 0.03, 0.16]), [x * 0.95, y + 0.02, z]);
    case "open-book":
      return at([24, 0, 0], () => openBook(kit, [0, 0, 0], 0, color, 0.62), [x * 0.7, y + 0.02, z + 0.05]);
    case "scroll":
      kit.slab("cloth", PAINT.paper, [[-0.05, -0.08], [0.05, -0.08], [0.05, 0.08], [-0.05, 0.08]], 0.004, [x, y + 0.05, z + 0.02], { turn: [-16, 0, 0], bevel: 0 });
      for (const up of [-0.035, 0.13]) kit.bar("wood", PAINT.walnut, 0.009, 0.13, [x, y + up, z + 0.02], 0, { sides: 7 });
      return;
    case "mug":
      return at([0, 0, 0], () => mug(kit, [0, -0.02, 0], 60), [x, y, z + 0.03]);
    case "tray":
      kit.rod("wood", PAINT.oak, 0.12, 0.012, [x, y + 0.03, z + 0.02], { sides: 18 });
      mug(kit, [x - 0.045, y + 0.042, z], 30);
      mug(kit, [x + 0.05, y + 0.042, z + 0.03], 200);
      return bottle(kit, [x, y + 0.042, z - 0.05], undefined, 0.7);
    case "bottle":
    case "flute":
    case "wand":
      if (what === "bottle") return bottle(kit, [x, y - 0.02, z + 0.02], undefined, 0.8);
      if (what === "flute") return kit.bar("wood", PAINT.pine, 0.009, 0.28, [x * 0.4, y, z + 0.02], 0, { sides: 7 });
      return at([52, 0, side * -10], () => {
        kit.rod("wood", PAINT.ebony, [0.009, 0.005], 0.2, [0, -0.03, 0], { sides: 6 });
        kit.ball("fire", mix(color, "#ffffff", 0.45), 0.014, [0, 0.175, 0], { sides: 7 });
      });
    case "broom":
      return upright(() => {
        kit.rod("wood", PAINT.pine, 0.011, 0.78, [0, 0.18, 0], { sides: 7 });
        kit.turned("cloth", PAINT.straw, [[0, 0], [0.07, 0], [0.062, 0.06], [0.022, 0.2], [0, 0.21]], [0, 0, 0], { sides: 11 });
      }, 10);
    case "lute":
      return at([10, 0, -52], () => {
        kit.ball("wood", PAINT.oak, [0.085, 0.115, 0.045], [0, 0, 0], { sides: 14 });
        kit.box("wood", PAINT.walnut, [0.028, 0.27, 0.018], [0, 0.08, 0.02]);
        kit.box("wood", PAINT.walnut, [0.05, 0.06, 0.016], [0, 0.34, 0.008], { turn: [-24, 0, 0] });
        kit.rod("plain", "#2a1c14", 0.024, 0.003, [0, 0.02, 0.043], { turn: [90, 0, 0], sides: 12 });
        for (const a of [-0.008, 0, 0.008]) kit.tube("plain", PAINT.linen, [[a, -0.07, 0.044], [a, 0.35, 0.03]], 0.0014, { sides: 3 });
      }, [0.02, 0.6, 0.17]);
    case "drum":
      kit.rod("wood", PAINT.red, 0.085, 0.13, [0.02, 0.47, 0.19], { sides: 16 });
      for (const up of [0.47, 0.595]) kit.ring("cloth", PAINT.linen, 0.085, 0.01, [0.02, up, 0.19], { sides: 16 });
      return kit.rod("cloth", PAINT.linen, 0.082, 0.006, [0.02, 0.6, 0.19], { sides: 16 });
    case "bread":
      return bread(kit, [x, y, z + 0.03], 40, 0.6);
    case "sack":
      return sack(kit, [x * 1.1, y - 0.2, z], 0.52);
    case "coins":
      kit.ball("plain", PAINT.leather, [0.035, 0.03, 0.035], [x, y, z + 0.02], { sides: 9 });
      return coinStack(kit, [x, y + 0.025, z + 0.03], 5);
    case "club":
      return at([36, 0, side * -14], () => {
        kit.rod("wood", PAINT.bark, [0.016, 0.044], 0.42, [0, -0.09, 0], { sides: 9 });
        kit.ball("wood", PAINT.bark, [0.045, 0.03, 0.045], [0, 0.33, 0], { sides: 9 });
        for (let index = 0; index < 6; index++) kit.rod("metal", PAINT.dark, [0.009, 0.001], 0.035, [Math.sin(index * 2.1) * 0.036, 0.2 + index * 0.018, Math.cos(index * 2.1) * 0.036], { sides: 4, turn: [Math.cos(index * 2.1) * 90, 0, -Math.sin(index * 2.1) * 90] });
      });
    case "whip":
    case "chain":
      if (what === "chain") return chain(kit, [x, y, z], [x * 1.25, 0.06, z + 0.12], 0.034, PAINT.dark);
      return kit.tube(color === "fire" ? "fire" : "plain", color === "fire" ? "#ff7a1f" : "#4a2f1e", [[x, y, z], [x + side * 0.08, y + 0.2, z + 0.1], [x + side * 0.16, y + 0.08, z + 0.22], [x + side * 0.05, 0.08, z + 0.28], [x - side * 0.12, 0.03, z + 0.2]], [0.013, 0.004], { steps: 22 });
    case "flame":
      return kit.flame([x, y + 0.02, z], 0.14, color === "blue" ? FLAMES.blue : color === "green" ? FLAMES.green : color === "violet" ? FLAMES.violet : FLAMES.fire);
    case "orb":
      kit.ball("glass", color, 0.045, [x, y + 0.06, z], { sides: 14 });
      return kit.ball("fire", mix(color, "#ffffff", 0.35), 0.024, [x, y + 0.06, z], { sides: 9 });
    case "lightning":
      for (const way of [1, -1]) kit.slab("fire", "#dff1ff", [[0, 0], [0.03, 0.09], [0.008, 0.09], [0.034, 0.21], [-0.028, 0.075], [-0.004, 0.075]].map(([a = 0, c = 0]) => [a * way, c * way] as const), 0.012, [x, y, z + 0.01], { bevel: 0, turn: [0, 0, side * -24], vary: 0 });
      return;
    case "frost":
      shard(kit, "#a8e4f6", 0.022, 0.15, [x, y, z], [0, 0, side * -10]);
      return shard(kit, "#a8e4f6", 0.015, 0.09, [x + 0.02, y, z], [0, 0, side * -44]);
    case "skull":
      kit.ball("plain", PAINT.bone, [0.036, 0.038, 0.042], [x, y + 0.035, z + 0.01], { sides: 10 });
      return;
    case "flowers":
      for (let index = 0; index < 7; index++) {
        const [a, c] = [kit.any(-0.04, 0.04), kit.any(-0.04, 0.04)];
        kit.tube("leaf", PAINT.leaf, [[x, y - 0.05, z], [x + a, y + 0.09, z + c]], 0.003, { sides: 4 });
        kit.ball("plain", kit.oneOf(["#d9534f", "#f0c84b", "#e9e4f5", "#a06bd0"]), 0.017, [x + a, y + 0.1 + kit.any(-0.02, 0.02), z + c], { sides: 7 });
      }
      return;
    case "basket":
      kit.turned("cloth", PAINT.straw, [[0, 0], [0.065, 0], [0.085, 0.07], [0.078, 0.07], [0.06, 0.02], [0, 0.02]], [x, y - 0.13, z], { sides: 14 });
      kit.ring("cloth", shade(PAINT.straw, 0.8), 0.066, 0.006, [x, y - 0.066, z], { turn: [90, 0, 0], sides: 14, arc: 180 });
      for (let index = 0; index < 6; index++) kit.ball("plain", kit.oneOf(["#c23a2c", "#7fa63f", "#e0a63a"]), 0.024, [x + Math.sin(index) * 0.04, y - 0.055, z + Math.cos(index) * 0.04], { sides: 8 });
      return;
    case "fish-rod":
      return at([34, 0, side * -10], () => {
        kit.rod("wood", PAINT.pine, [0.011, 0.004], 0.85, [0, -0.08, 0], { sides: 6 });
        kit.tube("plain", PAINT.linen, [[0, 0.77, 0], [0, 0.5, 0.3]], 0.0018, { sides: 3 });
      });
    case "cane":
      return upright(() => {
        kit.rod("wood", PAINT.ebony, 0.01, 0.46, [0, 0, 0], { sides: 7 });
        kit.ball("metal", PAINT.gold, 0.02, [0, 0.47, 0], { sides: 8 });
      }, 2);
    case "holy":
      kit.tube("metal", PAINT.gold, [[x, y + 0.02, z], [x, y + 0.1, z]], 0.005);
      kit.ring("metal", PAINT.gold, 0.036, 0.007, [x, y + 0.14, z], { turn: [90, 0, 0], sides: 16 });
      kit.ball("fire", "#fff0b0", 0.016, [x, y + 0.14, z], { sides: 8 });
      return kit.around(8, 0, (_, angle) => kit.at([x, y + 0.14, z], [0, 0, angle], () => kit.rod("metal", PAINT.gold, [0.006, 0.001], 0.03, [0, 0.042, 0], { sides: 4 })));
    case "pickaxe":
      return at([30, 90, side * -8], () => {
        kit.rod("wood", PAINT.oak, 0.013, 0.46, [0, -0.1, 0], { sides: 8 });
        kit.loft("metal", PAINT.iron, taper([[-0.16, 0.28, 0], [0, 0.345, 0], [0.16, 0.28, 0]], 0.008, 0.008, 2.6), { sides: 6 });
      });
    case "ladle":
      return at([50, 0, 0], () => {
        kit.rod("metal", PAINT.iron, 0.006, 0.22, [0, -0.02, 0], { sides: 6 });
        kit.ball("metal", PAINT.iron, [0.034, 0.022, 0.034], [0, 0.21, 0.012], { sides: 9 });
      });
    case "net":
      for (let index = 0; index < 5; index++) {
        const a = (index - 2) * 0.05;
        kit.tube("cloth", PAINT.rope, [[x, y, z], [x + a, y - 0.2, z + 0.06], [x + a * 1.5, 0.05, z + 0.08]], 0.004, { sides: 4 });
        if (index) kit.tube("cloth", PAINT.rope, [[x - 0.03 * index, y - index * 0.09, z + 0.03 * index], [x + 0.03 * index, y - index * 0.09, z + 0.03 * index]], 0.004, { sides: 4 });
      }
      return;
    case "hook":
      return kit.ring("metal", PAINT.steel, 0.036, 0.008, [x, y - 0.04, z + 0.02], { arc: 250, turn: [90, 0, 60], sides: 14 });
    case "rock":
      return kit.rock("stone", PAINT.stone, [0.2, 0.18, 0.2], [x, y - 0.02, z + 0.04], { detail: 1 });
    case "banner":
      return upright(() => {
        pole(1.18);
        kit.drape("cloth", color, [0, 1, 2, 3].map((row) => Array.from({ length: 6 }, (_, index) => [side * 0.05 * index, 1.14 - row * 0.12 - (row === 3 && index % 2 ? 0.05 : 0), Math.sin(index * 1.4 + row) * 0.016] as const)));
        kit.rod("metal", PAINT.gold, [0.02, 0.002], 0.07, [0, 1.17, 0], { sides: 6 });
      }, 2);
    case "bell":
      return kit.turned("metal", PAINT.brass, [[0.045, 0], [0.034, 0.02], [0.026, 0.06], [0, 0.075]], [x, y - 0.08, z], { sides: 12 });
    case "doll":
      kit.ball("cloth", PAINT.linen, 0.026, [x, y + 0.02, z + 0.02], { sides: 8 });
      return kit.loft("cloth", color, [[x, y, z + 0.02, 0.018], [x, y - 0.07, z + 0.02, 0.034]], { sides: 8 });
    case "fan":
      return kit.slab("cloth", color, Array.from({ length: 11 }, (_, index) => (index === 0 ? [0, 0] : [Math.sin((index - 5.5) * 0.24) * 0.13, Math.cos((index - 5.5) * 0.24) * 0.13]) as [number, number]), 0.005, [x, y, z + 0.02], { bevel: 0 });
  }
}
