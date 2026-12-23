import type { Kit } from "../../kit";
import { type Beast, beast } from "../beast";
import { type Person, person } from "../person";

export type Build = (kit: Kit) => void;

/** Somebody on two legs: about their own height, unless what they carry does not fit in their place. */
export const human =
  (look: Person): Build =>
  (kit) => {
    person(kit, look);
    kit.fit(1, 1.42, look.float ?? 0, 1);
  };

/** An animal that fills its place. */
export const quad =
  (look: Beast, { over = 0, high = 1.25, wide = 0.96 } = {}): Build =>
  (kit) => {
    beast(kit, look);
    kit.fit(wide, high, over);
  };

export const fitted =
  (build: Build, { over = 0, high = 1.25, wide = 0.96 } = {}): Build =>
  (kit) => {
    build(kit);
    kit.fit(wide, high, over);
  };

/** The colors that people and what looks like them have. */
export const SKIN = {
  fair: "#e8bd98",
  tan: "#d09a6e",
  brown: "#a26a45",
  dark: "#6f4630",
  pale: "#e9d6c4",
  green: "#7f9a4e",
  orc: "#7b8c5a",
  gray: "#9a9a92",
  dead: "#a3ab8c",
  red: "#b03a2c",
  blue: "#6f93b5",
  bone: "#e6dabd",
} as const;

export const HAIR = {
  black: "#2a211e",
  brown: "#5a3a26",
  chestnut: "#7d4a2a",
  blond: "#d2a551",
  red: "#a8492a",
  gray: "#9b958c",
  white: "#e6e1d6",
} as const;
