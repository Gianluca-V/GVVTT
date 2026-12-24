import { Hand, OctagonPause, X } from "lucide-react";
import { useEffect, useState } from "react";
import { t } from "../i18n";
import { Section } from "../sheet/parts";
import { Button, IconButton } from "../ui/controls";
import { useTable } from "./session";

/** Who has their page open, and how to ask for the word or for a stop. */
export function PeopleSection() {
  const { people, isWatching, raiseHand, stopGame } = useTable();
  const own = people.find(({ self }) => self);
  return (
    <Section title={t.people.title}>
      <ul className="people">
        {people.map(({ id, name, hand, self }) => (
          <li key={id} className={hand ? "person person-hand" : "person"}>
            {hand ? <Hand aria-label={t.people.hasHand} /> : null}
            {name}
            {self ? <small>{t.people.you}</small> : null}
          </li>
        ))}
      </ul>
      {isWatching ? null : (
        <>
          <div className="button-row">
            <Button aria-pressed={own?.hand === true} onClick={() => raiseHand(!own?.hand)}>
              <Hand aria-hidden />
              {own?.hand ? t.people.lower : t.people.raise}
            </Button>
            <Button onClick={stopGame}>
              <OctagonPause aria-hidden />
              {t.people.stop}
            </Button>
          </div>
          <p className="field-hint">{t.people.stopHint}</p>
        </>
      )}
    </Section>
  );
}

/** Hands and stops, over the map for everybody. */
export function PeopleNotices() {
  const { people, onSignal, isGm, isPaused, run, raiseHand } = useTable();
  const [isStopped, setStopped] = useState(false);
  useEffect(
    () => onSignal((signal) => (signal.kind === "stop" ? setStopped(true) : undefined)),
    [onSignal],
  );
  const hands = people.filter(({ hand }) => hand);
  return (
    <>
      {isStopped ? (
        <div className="notice notice-stop" role="alert">
          <OctagonPause aria-hidden />
          <p>{t.people.stopped}</p>
          {isGm && !isPaused ? (
            <Button
              kind="gm"
              onClick={() =>
                run({ type: "entity.update", kind: "campaign", id: "main", patch: { paused: true } })
              }
            >
              {t.pause.start}
            </Button>
          ) : null}
          <IconButton label={t.close} onClick={() => setStopped(false)}>
            <X aria-hidden />
          </IconButton>
        </div>
      ) : null}
      {hands.length ? (
        <div className="notice" role="status">
          <Hand aria-hidden />
          <p>{t.people.hands(hands.map(({ name }) => name).join(", "))}</p>
          {hands.some(({ self }) => self) ? (
            <IconButton label={t.people.lower} onClick={() => raiseHand(false)}>
              <X aria-hidden />
            </IconButton>
          ) : isGm ? (
            <IconButton
              label={t.people.lowerOf(hands[0]?.name ?? "")}
              onClick={() => raiseHand(false, hands[0]?.id)}
            >
              <X aria-hidden />
            </IconButton>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
