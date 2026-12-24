import type { Command } from "@gvvtt/server";
import { keptSwitch } from "../table/kept";
import { CommandFailure } from "../live/connection";

/** Whether this person throws real dice and types what they show. */
export const realDice = keptSwitch("gvvtt:real-dice");

const ROLLED = /^(roll\.(test|attack|damage|healing|formula|again)|request\.roll)$/;

/** Those that a person can answer with their own dice. */
export const canUseRealDice = (command: Command): boolean =>
  ROLLED.test(command.type) && (command.type !== "request.roll" || command.tokenId !== undefined);

/**
 * Runs a roll, asking for the faces of its dice as many times as it needs them: one that explodes
 * brings others. Resolves to undefined when the person gives up.
 */
export async function rollByHand(
  command: Command,
  execute: (command: Command) => Promise<unknown>,
  ask: (sides: number[]) => Promise<number[] | undefined>,
): Promise<unknown> {
  let dice: number[] = [];
  for (;;) {
    try {
      return await execute({ ...command, dice } as Command);
    } catch (error) {
      if (!(error instanceof CommandFailure) || error.code !== "dice") throw error;
      const needed = error.message.split(" ").map(Number).slice(dice.length);
      const faces = await ask(needed);
      if (!faces) return undefined;
      dice = [...dice, ...faces];
    }
  }
}
