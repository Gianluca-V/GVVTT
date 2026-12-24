import { AudioLines } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t } from "../i18n";
import { IconButton } from "../ui/controls";
import { useCall } from "../voice/VoiceControls";
import { SoundPanel } from "./SoundPanel";

/** Opens what sounds, over the map. */
export function SoundButton() {
  const [open, setOpen] = useState(false);
  const { isIn } = useCall();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const leave = (event: PointerEvent) => {
      const target = event.target as Element;
      // A form opened from here is still part of it.
      if (!box.current?.contains(target) && !target.closest("dialog")) setOpen(false);
    };
    document.addEventListener("pointerdown", leave);
    return () => document.removeEventListener("pointerdown", leave);
  }, [open]);
  return (
    <div
      ref={box}
      className="sound-button"
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      <IconButton
        kind="plain"
        className={isIn ? "is-talking" : ""}
        label={t.sound.title}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <AudioLines aria-hidden />
      </IconButton>
      {open ? <SoundPanel /> : null}
    </div>
  );
}
