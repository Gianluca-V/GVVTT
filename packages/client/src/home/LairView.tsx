import { useEffect, useRef, useState } from "react";
import type { Lair } from "./Lair";

const CALM = "(prefers-reduced-motion: reduce)";

/** The lair behind the campaigns. Only decoration: without it, the page keeps its embers. */
export function LairView({ lit, chosen }: { lit: readonly boolean[]; chosen: number }) {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [lair, setLair] = useState<Lair>();

  useEffect(() => {
    let made: Lair | undefined;
    let isGone = false;
    // The drawing library is big, and the campaigns do not have to wait for it.
    void import("./Lair")
      .then(({ Lair }) => {
        if (isGone || !canvas.current) return;
        made = new Lair(canvas.current, matchMedia(CALM).matches);
        setLair(made);
      })
      .catch(() => undefined);
    return () => {
      isGone = true;
      made?.dispose();
      setLair(undefined);
    };
  }, []);

  useEffect(() => {
    const element = frame.current;
    const free = element?.parentElement?.querySelector(".home-view");
    if (!lair || !element || !free) return;
    const fit = () => {
      const { width, height, left, top } = element.getBoundingClientRect();
      const box = free.getBoundingClientRect();
      lair.resize(width, height, { x: box.left - left, y: box.top - top, width: box.width, height: box.height });
    };
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    observer.observe(free);
    const move = ({ clientX, clientY }: PointerEvent) =>
      lair.lookAt((clientX / innerWidth) * 2 - 1, (clientY / innerHeight) * 2 - 1);
    const rest = () => (document.hidden ? lair.stop() : lair.start());
    rest();
    addEventListener("pointermove", move);
    document.addEventListener("visibilitychange", rest);
    return () => {
      observer.disconnect();
      removeEventListener("pointermove", move);
      document.removeEventListener("visibilitychange", rest);
    };
  }, [lair]);

  const fires = lit.map(Number).join("");
  useEffect(() => lair?.setFires([...fires].map((one) => one === "1")), [lair, fires]);
  useEffect(() => lair?.point(chosen), [lair, chosen]);

  return (
    <div ref={frame} className={lair ? "lair lair-ready" : "lair"} aria-hidden>
      <canvas ref={canvas} />
    </div>
  );
}
