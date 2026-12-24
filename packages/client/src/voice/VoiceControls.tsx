import { Mic, MicOff, PhoneCall, PhoneOff, Video, VideoOff } from "lucide-react";
import { useSyncExternalStore } from "react";
import { t } from "../i18n";
import { useTable } from "../table/session";
import { Button, IconButton } from "../ui/controls";

/** The same as in the server, which cannot be loaded in a browser. */
const MOST_TALKING = 10;

export function useCall() {
  const { call } = useTable();
  return { call, ...useSyncExternalStore(call.subscribe, call.getState) };
}

export function VoiceControls() {
  const { isWatching } = useTable();
  const { call, members, isIn, isMuted, hasCamera, problem } = useCall();
  const isFull = !isIn && members.length >= MOST_TALKING;
  if (isWatching) return null;
  return (
    <div className="mixer-voice">
      <h3>{t.voice.title}</h3>
      {members.length ? (
        <p>{members.map(({ name }) => name).join(", ")}</p>
      ) : (
        <p className="empty">{t.voice.nobody}</p>
      )}
      <div className="button-row">
        {isIn ? (
          <>
            <IconButton
              kind="plain"
              label={isMuted ? t.voice.unmute : t.voice.mute}
              aria-pressed={isMuted}
              onClick={() => call.mute(!isMuted)}
            >
              {isMuted ? <MicOff aria-hidden /> : <Mic aria-hidden />}
            </IconButton>
            <IconButton
              kind="plain"
              label={hasCamera ? t.voice.hide : t.voice.show}
              aria-pressed={hasCamera}
              onClick={() => call.show(!hasCamera)}
            >
              {hasCamera ? <Video aria-hidden /> : <VideoOff aria-hidden />}
            </IconButton>
            <Button onClick={() => call.leave()}>
              <PhoneOff aria-hidden />
              {t.voice.leave}
            </Button>
          </>
        ) : (
          <Button disabled={isFull} onClick={() => call.join()}>
            <PhoneCall aria-hidden />
            {isFull ? t.voice.full : t.voice.join}
          </Button>
        )}
      </div>
      {problem ? (
        <p className="next-error" role="alert">
          {t.voice.problems[problem]}
        </p>
      ) : null}
    </div>
  );
}
