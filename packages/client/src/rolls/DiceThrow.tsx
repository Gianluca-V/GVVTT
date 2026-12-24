import { useEffect, useRef } from "react";
import type { Die } from "./dice";
import type { DiceBox } from "./DiceBox";
import { FALL, throwDice } from "./falling";

const REST = 1300;
const FADE = 350;

export interface Throw {
  /** The last of the rolls that are thrown together. */
  id: number;
  dice: readonly Die[];
}

/** It loads apart, and before the first roll, so that nobody waits for it. */
const load = () => import("./DiceBox");

/** Dice that fall over the page with what was rolled. The numbers are also written in the log. */
export function DiceThrow({ thrown, onLand }: { thrown: Throw | undefined; onLand(id: number): void }) {
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<DiceBox>(undefined);
  const land = useRef(onLand);
  useEffect(() => {
    land.current = onLand;
  });

  useEffect(() => {
    load().catch(() => undefined);
    return () => {
      box.current?.dispose();
      box.current = undefined;
    };
  }, []);

  useEffect(() => {
    if (!thrown) return;
    const { id, dice } = thrown;
    let isOver = false;
    let frame = 0;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const begin = async () => {
      if (!dice.length || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return land.current(id);
      }
      throwDice();
      try {
        const { DiceBox } = await load();
        if (isOver || !canvas.current || !layer.current) return;
        box.current ??= new DiceBox(canvas.current);
        const current = box.current;
        // Shown again to be over any dialog that has been opened since.
        layer.current.hidePopover();
        layer.current.showPopover();
        current.throw(dice, innerWidth, innerHeight);
        const start = performance.now();
        const draw = () => {
          const time = performance.now() - start;
          current.draw(time, Math.min(1, Math.max(0, (FALL + REST + FADE - time) / FADE)));
          frame = requestAnimationFrame(draw);
        };
        draw();
        // Timers, because a page in the background does not draw.
        timers.push(
          setTimeout(() => land.current(id), FALL),
          setTimeout(stop, FALL + REST + FADE),
        );
      } catch {
        // Without 3D there is no show, but the result still counts.
        land.current(id);
      }
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      box.current?.clear();
      if (layer.current?.matches(":popover-open")) layer.current.hidePopover();
    };
    void begin();
    return () => {
      isOver = true;
      for (const timer of timers) clearTimeout(timer);
      stop();
    };
  }, [thrown]);

  return (
    <div ref={layer} className="falling-dice" popover="manual" aria-hidden>
      <canvas ref={canvas} />
    </div>
  );
}
