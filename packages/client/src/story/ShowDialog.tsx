import type { Signal } from "@gvvtt/server";
import { useEffect, useState } from "react";
import { t } from "../i18n";
import { listOf, type SeenPlayer } from "../table/model";
import { useTable } from "../table/session";
import { assetUrl, ToggleSet } from "../ui/controls";
import { Dialog } from "../ui/Dialog";
import { FormDialog } from "../ui/FormDialog";
import { Prose } from "./Prose";

export interface Showable {
  title: string;
  text?: string | undefined;
  assetId?: string | undefined;
}

/** For the GM: holds something up for the players, or for some of them. */
export function ShowDialog({ what, onClose }: { what: Showable; onClose(): void }) {
  const { entries, run } = useTable();
  const players = listOf<SeenPlayer>(entries, "player");
  const [chosen, setChosen] = useState(players.map(({ id }) => id));
  const { title, text, assetId } = what;
  return (
    <FormDialog
      title={t.story.showTitle}
      action={t.story.show}
      isReady={chosen.length > 0}
      onSubmit={() =>
        run({
          type: "signal.show",
          title,
          ...(text ? { text } : {}),
          ...(assetId ? { assetId } : {}),
          ...(chosen.length < players.length ? { to: chosen } : {}),
        })
      }
      onClose={onClose}
    >
      <p>
        <strong>{title}</strong>
      </p>
      {assetId ? <img className="text-image" src={assetUrl(assetId)} alt="" /> : null}
      {players.length ? (
        <ToggleSet
          label={t.story.showTo}
          choices={players.map(({ id, name }) => [id, name] as const)}
          chosen={chosen}
          onChange={setChosen}
        />
      ) : (
        <p className="empty">{t.prepare.noPlayers}</p>
      )}
      <p className="field-hint">{t.story.showHint}</p>
    </FormDialog>
  );
}

/** What the GM holds up, until this person closes it. */
export function Shown() {
  const { onSignal, isGm } = useTable();
  const [shown, setShown] = useState<Extract<Signal, { kind: "show" }>>();
  useEffect(
    () => onSignal((signal) => (signal.kind === "show" ? setShown(signal) : undefined)),
    [onSignal],
  );
  if (!shown || isGm) return null;
  const { title, text, assetId } = shown;
  return (
    <Dialog title={title} onClose={() => setShown(undefined)}>
      <div className="form-body details">
        {assetId ? <img className="text-image" src={assetUrl(assetId)} alt={title} /> : null}
        {text ? <Prose text={text} /> : null}
      </div>
    </Dialog>
  );
}
