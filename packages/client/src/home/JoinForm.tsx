import { type FormEvent, useEffect, useRef, useState } from "react";
import type { Door } from "@gvvtt/server";
import { t } from "../i18n";
import { Button, TextField } from "../ui/controls";
import { Lookout, type Sight } from "./lookout";
import { readInvitation, type Saved } from "./saved";

export type Joined =
  | { kind: "player"; table: Saved }
  /** The key of a GM, which opens all the campaigns of its server. */
  | { kind: "owner"; origin: string; key: string };

/** What an invitation turned out to be, or why it is of no use. */
export function joinedBy(
  { origin, key, isOwner }: { origin: string; key: string; isOwner: boolean },
  sight: Exclude<Sight, { state: "looking" }>,
  unnamed: string,
): Joined | "refused" | "away" {
  if (sight.state === "refused" || sight.state === "away") return sight.state;
  const door: Door | undefined = sight.state === "seen" ? sight.doors[0] : undefined;
  if (door?.role === "gm" || (!door && isOwner)) return { kind: "owner", origin, key };
  return {
    kind: "player",
    table: {
      ...{ origin, key, name: door?.name ?? unnamed, role: door?.role ?? "player" },
      ...(door?.as ? { as: door.as } : {}),
    },
  };
}

/** Asks for a key once. From then on its campaign is in the list. */
export function JoinForm({ onJoin, onClose }: { onJoin(joined: Joined): void; onClose?: (() => void) | undefined }) {
  const [text, setText] = useState<string>();
  const [error, setError] = useState<string>();
  const [isAsking, setAsking] = useState(false);
  const asking = useRef<Lookout>(undefined);
  useEffect(() => () => asking.current?.stop(), []);

  const join = (event: FormEvent) => {
    event.preventDefault();
    const invitation = readInvitation(text ?? "");
    if (!invitation) {
      setError(t.home.badKey);
      return;
    }
    setAsking(true);
    asking.current?.stop();
    asking.current = new Lookout(invitation.origin, invitation.key, (sight) => {
      if (sight.state === "looking") return;
      asking.current?.stop();
      setAsking(false);
      const joined = joinedBy(invitation, sight, t.home.unnamed);
      if (joined === "refused") setError(t.home.keyRefused);
      else if (joined === "away") setError(t.home.noServer);
      else onJoin(joined);
    });
  };

  return (
    <form className="home-form plate" onSubmit={join}>
      <TextField
        label={t.home.keyLabel}
        hint={t.home.keyHint}
        value={text}
        onChange={(value) => {
          setText(value);
          setError(undefined);
        }}
        required
        autoFocus={onClose !== undefined}
        {...(error ? { error } : {})}
      />
      <div className="home-form-foot">
        <Button type="submit" kind="primary" disabled={isAsking}>
          {isAsking ? t.home.asking : t.home.joinNow}
        </Button>
        {onClose ? (
          <Button kind="quiet" onClick={onClose}>
            {t.cancel}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
