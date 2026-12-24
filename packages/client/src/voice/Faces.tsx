import { useEffect, useRef } from "react";
import { t } from "../i18n";
import { useOwnVolume } from "../sound/volume";
import { useCall } from "./VoiceControls";

/** Whoever is talking: their voice, and their picture when their camera is on. */
export function Faces() {
  const { members, streams, own, isIn } = useCall();
  if (!isIn) return null;
  return (
    <ul className="faces" aria-label={t.voice.title}>
      {members.map(({ id, name, self }) => (
        <Face key={id} name={name} stream={self ? own : streams.get(id)} isOwn={self === true} />
      ))}
    </ul>
  );
}

function Face({
  name,
  stream,
  isOwn,
}: {
  name: string;
  stream: MediaStream | undefined;
  isOwn: boolean;
}) {
  const [volume] = useOwnVolume();
  const video = useRef<HTMLVideoElement>(null);
  const hasPicture = stream?.getVideoTracks().some(({ muted }) => !muted) ?? false;
  useEffect(() => {
    if (!video.current) return;
    video.current.srcObject = stream ?? null;
    // Voices do not go down with the music, but silence is silence.
    video.current.muted = isOwn || volume === 0;
  }, [stream, isOwn, volume, hasPicture]);
  return (
    <li className={hasPicture ? "face" : "face face-voice"}>
      <video ref={video} autoPlay playsInline />
      <span>{name}</span>
    </li>
  );
}
