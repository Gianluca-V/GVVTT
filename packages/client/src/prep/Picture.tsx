import type { LucideIcon } from "lucide-react";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { t } from "../i18n";
import type { Shot, turntable } from "../map/photo";
import { Emblem } from "../ui/emblems";
import { type Look, shotOfLook } from "./shots";

/** The picture of a shot, once it is taken. The key of the shot stands for all of it. */
export function usePicture(shot: Shot | undefined, isWanted = true): string | undefined {
  const [picture, setPicture] = useState<{ key: string; image: string | undefined }>();
  const latest = useRef(shot);
  latest.current = shot;
  const key = shot?.key;

  useEffect(() => {
    if (!isWanted || key === undefined) return;
    let forget: (() => void) | undefined;
    let isGone = false;
    void import("../map/photo").then(
      ({ takePicture }) => {
        if (isGone || !latest.current) return;
        forget = takePicture(latest.current, (image) => setPicture({ key, image }));
      },
      () => undefined,
    );
    return () => {
      isGone = true;
      forget?.();
    };
  }, [isWanted, key]);

  return picture?.key === key ? picture?.image : undefined;
}

/** The model of something, taken when it comes into view. */
export function Picture({
  shot,
  icon,
  color,
}: {
  shot: Shot;
  /** What is there until the picture is taken, or instead of it. */
  icon: LucideIcon;
  color?: string | undefined;
}) {
  const frame = useRef<HTMLSpanElement>(null);
  const [isSeen, setSeen] = useState(false);
  const picture = usePicture(shot, isSeen);

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) setSeen(true);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <span ref={frame} className="model-picture">
      {picture ? (
        <img src={picture} alt="" draggable={false} />
      ) : (
        <Emblem icon={icon} color={color} />
      )}
    </span>
  );
}

/** An effect as it moves, while it is in view. */
export function Film({ id, icon, color }: { id: string; icon: LucideIcon; color?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let stop: (() => void) | undefined;
    let isSeen = false;
    const observer = new IntersectionObserver(([entry]) => {
      isSeen = entry?.isIntersecting ?? false;
      stop?.();
      stop = undefined;
      if (!isSeen) return;
      Promise.all([import("../map/photo"), import("../effects/props")]).then(
        ([{ film }, { PROP_EFFECTS }]) => {
          const effect = PROP_EFFECTS[id];
          if (isSeen && effect && !stop) stop = film(effect, element);
        },
        () => setFailed(true),
      );
    });
    observer.observe(element);
    return () => {
      isSeen = false;
      observer.disconnect();
      stop?.();
    };
  }, [id]);
  return (
    <span className="model-picture">
      {failed ? (
        <Emblem icon={icon} color={color} />
      ) : (
        <canvas ref={canvas} width={176} height={176} aria-hidden />
      )}
    </span>
  );
}

/** Somebody seen from every side. Dragging it, or the arrows, turn it. */
export function Turntable({ look }: { look: Look }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const table = useRef<ReturnType<typeof turntable>>(undefined);
  const grabbed = useRef<number>(undefined);
  const shot = shotOfLook(look, 360);
  const latest = useRef(shot);
  latest.current = shot;
  const key = shot?.key;

  useEffect(() => {
    if (key === undefined) return;
    let isGone = false;
    void import("../map/photo").then(
      (photo) => {
        if (isGone || !canvas.current || !latest.current) return;
        table.current = photo.turntable(latest.current, canvas.current);
      },
      () => undefined,
    );
    return () => {
      isGone = true;
      table.current?.stop();
      table.current = undefined;
    };
  }, [key]);

  if (!shot) return null;
  return (
    <canvas
      ref={canvas}
      className="turntable"
      role="img"
      tabIndex={0}
      aria-label={t.look.turntable}
      title={t.look.turntable}
      onPointerDown={(event: PointerEvent<HTMLCanvasElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        grabbed.current = event.clientX;
      }}
      onPointerMove={(event) => {
        if (grabbed.current === undefined) return;
        table.current?.turn((grabbed.current - event.clientX) * 0.012);
        grabbed.current = event.clientX;
      }}
      onPointerUp={() => {
        grabbed.current = undefined;
      }}
      onPointerCancel={() => {
        grabbed.current = undefined;
      }}
      onKeyDown={(event) => {
        const by = { ArrowLeft: -0.3, ArrowRight: 0.3 }[event.key];
        if (by === undefined) return;
        event.preventDefault();
        table.current?.turn(by);
      }}
    />
  );
}
