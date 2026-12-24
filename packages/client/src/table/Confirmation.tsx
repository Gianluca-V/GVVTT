import { useState } from "react";
import { t } from "../i18n";
import { Button, CheckField } from "../ui/controls";
import { Dialog } from "../ui/Dialog";
import { type Question, useTable } from "./session";

/** Asks before something is removed, over whatever is open. */
export function Confirmation() {
  const { question } = useTable();
  return question ? <Asking key={question.title} {...question} /> : null;
}

function Asking({ title, text, action, also }: Question) {
  const { answer } = useTable();
  const [chosen, setChosen] = useState(also !== undefined);
  return (
    <Dialog title={title} onClose={() => answer(undefined)} narrow>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          answer({ also: chosen });
        }}
      >
        <div className="form-body">
          {text ? <p>{text}</p> : null}
          {also ? <CheckField label={also} checked={chosen} onChange={setChosen} /> : null}
        </div>
        <footer className="form-foot">
          <Button data-first onClick={() => answer(undefined)}>
            {t.cancel}
          </Button>
          <Button type="submit" kind="gm">
            {action}
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}
