import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";

/** Something that draws on a canvas of its own. */
interface Drawing {
  readonly canvas: HTMLCanvasElement;
  dispose(): void;
}

/**
 * Holds a drawing that takes long to prepare, for as long as the page is open. A view that closes
 * only takes its canvas off the page, so the next one opens at once.
 */
export class Keeper<T extends Drawing> {
  private kept: T | undefined;
  /** Whoever shows the drawing, to know that it was lost. */
  onLost: (() => void) | undefined;

  /** One that takes long to make waits until the page shows the rest. */
  constructor(
    private readonly make: () => T,
    private readonly isSlow = false,
  ) {}

  get hasToWait(): boolean {
    return this.isSlow && !this.kept;
  }

  take(): T {
    if (this.kept) return this.kept;
    const made = this.make();
    made.canvas.addEventListener("webglcontextlost", () => {
      if (this.kept !== made) return;
      this.kept = undefined;
      made.dispose();
      this.onLost?.();
    });
    return (this.kept = made);
  }
}

/**
 * Puts a kept drawing on the page while the view is open. It arrives before the browser paints, so
 * whoever draws on it in a layout effect never shows what was there before.
 */
export function useKept<T extends Drawing>(
  keeper: Keeper<T>,
  host: RefObject<HTMLElement | null>,
  { isNeeded = true, onFail }: { isNeeded?: boolean; onFail(problem?: unknown): void },
): T | undefined {
  const [drawing, setDrawing] = useState<T>();
  const fail = useRef(onFail);
  useEffect(() => {
    fail.current = onFail;
  });
  useLayoutEffect(() => {
    const place = host.current;
    if (!place || !isNeeded) return;
    let taken: T | undefined;
    const lost = () => {
      setDrawing(undefined);
      fail.current();
    };
    const show = () => {
      try {
        taken = keeper.take();
      } catch (problem) {
        return fail.current(problem);
      }
      keeper.onLost = lost;
      place.append(taken.canvas);
      setDrawing(taken);
    };
    const wait = keeper.hasToWait ? setTimeout(show) : undefined;
    if (!wait) show();
    return () => {
      clearTimeout(wait);
      if (keeper.onLost === lost) keeper.onLost = undefined;
      taken?.canvas.remove();
      setDrawing(undefined);
    };
  }, [keeper, host, isNeeded]);
  return drawing;
}

/** A drawing that is prepared while the page goes on. */
interface Prepared {
  readonly isReady: boolean;
  prepare(): Promise<void>;
}

/** Whether the drawing can already be seen. The first time, preparing it takes a while. */
export function useReady<T extends Prepared>(drawing: T | undefined): boolean {
  const [ready, setReady] = useState<T>();
  useEffect(() => {
    if (!drawing) return;
    let isHere = true;
    void drawing.prepare().then(() => isHere && setReady(drawing));
    return () => {
      isHere = false;
    };
  }, [drawing]);
  return drawing !== undefined && (drawing.isReady || ready === drawing);
}
