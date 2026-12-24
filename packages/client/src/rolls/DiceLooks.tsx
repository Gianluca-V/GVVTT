import { useState } from "react";
import { t } from "../i18n";
import { type DiceLook, profileOf } from "../table/profile";
import { useTable } from "../table/session";
import { Button } from "../ui/controls";

const PLAIN: DiceLook = { body: "#c9500f", ink: "#fff1dc" };

/** Everybody sees the dice of whoever rolls in these colors. */
export function DiceLooks() {
  const { entries, isGm, run } = useTable();
  const { dice } = profileOf(entries, isGm);
  // A color picker tells every color on the way, and only the last one is worth saving.
  const [draft, setDraft] = useState<DiceLook>();
  const shown = draft ?? dice ?? PLAIN;
  const pick = (part: keyof DiceLook, label: string) => (
    <label className="field">
      {label}
      <input
        type="color"
        value={shown[part]}
        onChange={({ target }) => setDraft({ ...shown, [part]: target.value })}
      />
    </label>
  );
  return (
    <details className="entry">
      <summary>{t.diceLook.title}</summary>
      <div className="fields">
        {pick("body", t.diceLook.body)}
        {pick("ink", t.diceLook.ink)}
        <span className="die-sample" style={{ background: shown.body, color: shown.ink }} aria-hidden>
          20
        </span>
      </div>
      <div className="button-row">
        <Button
          kind="primary"
          disabled={!draft}
          onClick={async () => {
            if (await run({ type: "profile.set", dice: shown })) setDraft(undefined);
          }}
        >
          {t.save}
        </Button>
        {dice ? (
          <Button
            onClick={() => {
              setDraft(undefined);
              void run({ type: "profile.set", dice: null });
            }}
          >
            {t.diceLook.plain}
          </Button>
        ) : null}
      </div>
    </details>
  );
}
