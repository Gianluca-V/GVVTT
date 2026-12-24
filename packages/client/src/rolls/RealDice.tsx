import { useState } from "react";
import { t } from "../i18n";
import { useTable } from "../table/session";
import { Button } from "../ui/controls";
import { Dialog } from "../ui/Dialog";

/** Asks what the real dice show, one box for each. */
export function RealDiceDialog() {
  const { wantedDice, giveDice } = useTable();
  if (!wantedDice) return null;
  return <Faces key={wantedDice.time} sides={wantedDice.sides} onDone={giveDice} />;
}

function Faces({ sides, onDone }: { sides: number[]; onDone(faces: number[] | undefined): void }) {
  const [texts, setTexts] = useState(() => sides.map(() => ""));
  const faces = texts.map(Number);
  const isReady = faces.every((face, index) => {
    return Number.isInteger(face) && face >= 1 && face <= (sides[index] ?? 0);
  });
  return (
    <Dialog title={t.realDice.title} onClose={() => onDone(undefined)} narrow>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          if (isReady) onDone(faces);
        }}
      >
        <div className="form-body">
          <p className="field-hint">{t.realDice.hint}</p>
          <div className="real-dice">
            {sides.map((most, index) => (
              <label key={index} className="field">
                d{most}
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={most}
                  required
                  data-first={index === 0 || undefined}
                  value={texts[index]}
                  onChange={({ target }) =>
                    setTexts(texts.map((text, place) => (place === index ? target.value : text)))
                  }
                />
              </label>
            ))}
          </div>
        </div>
        <footer className="form-foot">
          <Button onClick={() => onDone(undefined)}>{t.cancel}</Button>
          <Button type="submit" kind="primary" disabled={!isReady}>
            {t.rolls.roll}
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}
