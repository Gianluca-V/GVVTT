import { tokenOfProp } from "@gvvtt/rules";
import type { Prop } from "@gvvtt/rules/workshop";
import { Castle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Shot } from "../map/photo";
import type { SeenToken } from "../table/model";
import { EMBLEMS, Emblem, ITEM_ICONS } from "../ui/emblems";
import type { Placeable } from "./carry";

type Subject = { prop: Prop } | { place: Placeable; look: string };

const ORIGIN = { x: 0, y: 0 };

/** What a list shows of something that is still nowhere, so nothing in it is hidden. */
const shown = (data: Omit<ReturnType<typeof tokenOfProp>, "hidden">, id: string): SeenToken => ({
  ...{ id, sceneId: "", conditions: [], position: { ...ORIGIN, elevation: 0 } },
  ...data,
  hidden: false,
});

function shotOf(subject: Subject): Shot {
  if ("prop" in subject) {
    const { prop } = subject;
    const tokens = () => [shown(tokenOfProp(prop), prop.id)];
    return { key: prop.id, tokens, width: 176, height: 176 };
  }
  const { place, look } = subject;
  const tokens = () =>
    place.build("", ORIGIN).tokens.map((token, index) => shown(token, String(index)));
  return { key: look, tokens, width: 352, height: 264, isPlace: true };
}

/** The model of a prop or of a whole place, taken when it comes into view. */
export function Picture(subject: Subject) {
  const frame = useRef<HTMLSpanElement>(null);
  const [isSeen, setSeen] = useState(false);
  const [picture, setPicture] = useState<string>();
  const latest = useRef(subject);
  latest.current = subject;
  const key = "prop" in subject ? subject.prop.id : subject.look;

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) setSeen(true);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // The key stands for the whole subject.
  useEffect(() => {
    if (!isSeen) return;
    let forget: (() => void) | undefined;
    let isGone = false;
    void import("../map/photo").then(
      ({ takePicture }) => {
        if (!isGone) forget = takePicture(shotOf(latest.current), setPicture);
      },
      () => undefined,
    );
    return () => {
      isGone = true;
      forget?.();
    };
  }, [isSeen, key]);

  return (
    <span ref={frame} className="model-picture">
      {picture ? (
        <img src={picture} alt="" draggable={false} />
      ) : "prop" in subject ? (
        <Emblem icon={EMBLEMS[subject.prop.emblem] ?? ITEM_ICONS.gear} color={subject.prop.color} />
      ) : (
        <Emblem icon={Castle} color="#d9a441" />
      )}
    </span>
  );
}
