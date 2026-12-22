import type { Rng } from "../src/index";

/** Returns the given faces in order and fails when the code rolls more dice than expected. */
export function fixedRng(...faces: number[]): Rng {
  let index = 0;
  return (sides) => {
    const face = faces[index++];
    if (face === undefined) throw new Error(`Unexpected die roll: d${sides}`);
    if (face > sides) throw new Error(`Face ${face} does not fit a d${sides}`);
    return face;
  };
}
