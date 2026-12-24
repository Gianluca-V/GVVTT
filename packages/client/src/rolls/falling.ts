/** Milliseconds from the hand to the last bounce. */
export const FALL = 1100;
/** Milliseconds to read the dice before what they decide happens on the map. */
const READING = 450;
/** Milliseconds that the page needs to throw the dice of a roll that has just arrived. */
const HAND = 70;

let landing = 0;

export const throwDice = (now = performance.now()): void => {
  landing = now + FALL + READING;
};

/** Does something when the dice in the air have been read, or at once if there are none. */
export function whenDiceLand(act: () => void): () => void {
  let timer = setTimeout(() => {
    const left = landing - performance.now();
    if (left <= 0) act();
    else timer = setTimeout(act, left);
  }, HAND);
  return () => clearTimeout(timer);
}
