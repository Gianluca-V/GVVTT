import type { Condition, Item, Spell } from "@gvvtt/rules";
import {
  Archive,
  Armchair,
  ArrowDownToLine,
  Ban,
  Barrel,
  Bed,
  Biohazard,
  Bomb,
  Bone,
  BookMarked,
  BookOpen,
  Caravan,
  ChartNoAxesColumnIncreasing,
  ChessRook,
  Cloud,
  CircleDot,
  Coins,
  Crown,
  Droplet,
  Droplets,
  EarOff,
  Eye,
  EyeOff,
  Flag,
  Flame,
  FlameKindling,
  Flashlight,
  FlaskConical,
  Gem,
  Ghost,
  Hammer,
  HandGrab,
  Heart,
  Key,
  Lamp,
  Landmark,
  Library,
  Link,
  type LucideIcon,
  Moon,
  Mountain,
  Orbit,
  Package,
  PersonStanding,
  Scroll,
  Shield,
  Shrub,
  Skull,
  Snail,
  Sparkles,
  Sprout,
  Star,
  Swords,
  Table,
  Tent,
  ToggleLeft,
  TreePine,
  TriangleAlert,
  UserRound,
  VenetianMask,
  WandSparkles,
  Wrench,
  Zap,
} from "lucide-react";
import { assetUrl } from "./controls";

/** Drawings for tokens and entries without an image. A token keeps the name of its own. */
export const EMBLEMS: Readonly<Record<string, LucideIcon>> = {
  table: Table,
  chair: Armchair,
  bed: Bed,
  books: Library,
  barrel: Barrel,
  crate: Package,
  banner: Flag,
  cart: Caravan,
  flame: FlameKindling,
  torch: Flashlight,
  candle: Flame,
  lantern: Lamp,
  crystal: Sparkles,
  tree: TreePine,
  bush: Shrub,
  rock: Mountain,
  mushroom: Sprout,
  water: Droplets,
  chest: Archive,
  coins: Coins,
  gem: Gem,
  scroll: Scroll,
  key: Key,
  danger: TriangleAlert,
  skull: Skull,
  rune: CircleDot,
  altar: Landmark,
  statue: ChessRook,
  portal: Orbit,
  stairs: ChartNoAxesColumnIncreasing,
  tent: Tent,
  lever: ToggleLeft,
  sword: Swords,
  shield: Shield,
  potion: FlaskConical,
  person: UserRound,
  hammer: Hammer,
  crown: Crown,
  book: BookOpen,
  mask: VenetianMask,
  cloud: Cloud,
  drop: Droplet,
  bolt: Zap,
  burst: Bomb,
  sparkle: Sparkles,
};

export const CONDITION_ICONS: Record<Condition, LucideIcon> = {
  blinded: EyeOff,
  burning: Flame,
  charmed: Heart,
  deafened: EarOff,
  frightened: Ghost,
  grappled: HandGrab,
  incapacitated: Ban,
  invisible: Eye,
  paralyzed: Zap,
  petrified: Mountain,
  poisoned: Biohazard,
  prone: ArrowDownToLine,
  restrained: Link,
  stunned: Star,
  unconscious: Moon,
};

export const ITEM_ICONS: Record<Item["kind"], LucideIcon> = {
  weapon: Swords,
  armor: Shield,
  gear: Package,
  consumable: FlaskConical,
  tool: Wrench,
  treasure: Gem,
};

export const SCHOOL_ICONS: Record<Spell["school"], LucideIcon> = {
  abjuration: Shield,
  conjuration: Orbit,
  divination: Eye,
  enchantment: Heart,
  evocation: Flame,
  illusion: Ghost,
  necromancy: Skull,
  transmutation: Snail,
};

export const FEAT_ICON = Star;
export const TRAIT_ICON = BookMarked;
export const SKILL_ICON = PersonStanding;
export const CREATURE_ICON = Bone;
export const MAGIC_ICON = WandSparkles;

/** The picture of an entry, or its emblem. */
export function Emblem({
  icon: Icon,
  image,
  color,
}: {
  icon: LucideIcon;
  image?: string | undefined;
  color?: string | undefined;
}) {
  return (
    <span className="emblem" style={color ? { color } : undefined} aria-hidden>
      {image ? <img src={assetUrl(image)} alt="" /> : <Icon />}
    </span>
  );
}
