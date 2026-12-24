import { sidesOf } from "@gvvtt/rules";
import type { SceneVision } from "@gvvtt/server";
import { useEffect, useState } from "react";
import type { SeenScene, SeenToken } from "../table/model";
import { useTable } from "../table/session";

/** Whether a creature sees any part of a token. What is part of the place stays, as for players. */
export function isBefore(
  { sight }: Pick<SceneVision, "sight">,
  eyes: SeenToken,
  token: SeenToken,
): boolean {
  if (token.id === eyes.id) return true;
  // Characters do not know what the GM still hides.
  if (token.hidden && eyes.actor?.kind === "character") return false;
  if (token.fixed) return true;
  const { x, y } = token.position;
  const { columns, rows } = sidesOf(token);
  for (let row = Math.floor(y); row < Math.ceil(y + rows); row++) {
    for (let column = Math.floor(x); column < Math.ceil(x + columns); column++) {
      if ((sight[row]?.[column] ?? "0") !== "0") return true;
    }
  }
  return false;
}

/** What the GM sees while they look through a token of this scene, always up to date. */
export function useEyes(scene: SeenScene): { token: SeenToken; vision: SceneVision } | undefined {
  const { eyesOf, tokens, entries, run, isGm } = useTable();
  const [vision, setVision] = useState<{ tokenId: string; seen: SceneVision }>();
  const canLook = isGm && scene.fog && scene.autoVision;
  const token = canLook ? tokens.find(({ id }) => id === eyesOf) : undefined;
  const id = token?.id;
  useEffect(() => {
    if (id === undefined) return setVision(undefined);
    let isLast = true;
    void run<SceneVision>({ type: "token.look", tokenId: id }).then((seen) => {
      if (isLast && seen) setVision({ tokenId: id, seen });
    });
    return () => {
      isLast = false;
    };
    // Anything that changes can open a door or put out a lamp.
  }, [id, entries, run]);
  return token && vision?.tokenId === token.id ? { token, vision: vision.seen } : undefined;
}
