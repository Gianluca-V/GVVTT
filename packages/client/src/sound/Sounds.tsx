import type { SeenMusic, SeenNoise } from "@gvvtt/server";
import { Volume2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { t } from "../i18n";
import { listOf } from "../table/model";
import { useTable } from "../table/session";
import { noisesAround } from "./listen";
import { Mixer } from "./Mixer";
import { useOwnVolume } from "./volume";

/** Makes the table sound in this page. It only shows something when the browser does not let it. */
export function Sounds() {
  const { entries, isGm, scene, tokens, selected, onSignal, serverNow } = useTable();
  const [volume] = useOwnVolume();
  const [isBlocked, setBlocked] = useState(false);
  const mixer = useRef<Mixer>(undefined);
  const clock = useRef(serverNow);
  clock.current = serverNow;

  useEffect(() => {
    const made = new Mixer(() => clock.current(), setBlocked);
    mixer.current = made;
    const stop = onSignal((signal) => {
      if (signal.kind === "sound") made.effect(signal.assetId, signal.volume);
    });
    return () => {
      stop();
      made.close();
    };
  }, [onSignal]);

  const music = useMemo(() => listOf<SeenMusic>(entries, "music"), [entries]);
  const noises = useMemo(
    () =>
      isGm
        ? noisesAround(tokens, selected, scene)
        : listOf<SeenNoise>(entries, "noise").filter(({ sceneId }) => sceneId === scene?.id),
    [entries, isGm, scene, tokens, selected],
  );
  useEffect(() => mixer.current?.setVolume(volume), [volume, onSignal]);
  useEffect(() => mixer.current?.play(music, noises), [music, noises, onSignal]);

  return isBlocked ? (
    <p className="notice" role="status">
      <Volume2 aria-hidden />
      {t.sound.blocked}
    </p>
  ) : null;
}
