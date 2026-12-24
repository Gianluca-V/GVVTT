import type { Command } from "@gvvtt/server";
import { useState } from "react";
import { t } from "../i18n";
import { useTable } from "../table/session";
import { CheckField, choicesOf, SelectField } from "../ui/controls";
import { FormDialog } from "../ui/FormDialog";
import type { Area } from "./fog";
import { answerOf, valueOf, YES_NO } from "./ManyTokens";

type Change = Omit<Extract<Command, { type: "wall.edit" }>, "type" | "sceneId" | "area">;

const DOORS = [
  ["open", t.many.open],
  ["closed", t.many.closed],
] as const;

/** Changes every wall and every door inside a box. */
export function ManyWalls({ sceneId, area, onClose }: { sceneId: string; area: Area; onClose(): void }) {
  const { run, warn } = useTable();
  const [change, setChange] = useState<Change>({});
  const { kind, door, locked, secret, erase } = change;
  const set = (next: { [Key in keyof Change]: Change[Key] | undefined }) => {
    const entries = Object.entries({ ...change, ...next }).filter(([, value]) => value !== undefined);
    setChange(Object.fromEntries(entries) as Change);
  };
  const submit = async () => {
    const done = await run<{ count: number }>({ type: "wall.edit", sceneId, area, ...change });
    if (done?.count === 0) warn(t.many.noWalls);
    return done;
  };
  return (
    <FormDialog
      title={t.many.walls}
      action={erase ? t.many.erase : t.save}
      isReady={Object.keys(change).length > 0}
      onSubmit={submit}
      onClose={onClose}
    >
      {erase ? null : (
        <div className="fields">
          <SelectField
            label={t.many.wallKind}
            value={kind}
            choices={choicesOf(t.walls.kinds)}
            empty={t.many.same}
            onChange={(next) => set({ kind: next })}
          />
          <SelectField
            label={t.many.doors}
            value={door}
            choices={DOORS}
            empty={t.many.same}
            onChange={(next) => set({ door: next })}
          />
          <SelectField
            label={t.many.locked}
            value={answerOf(locked)}
            choices={YES_NO}
            empty={t.many.same}
            onChange={(next) => set({ locked: valueOf(next) })}
          />
          <SelectField
            label={t.many.secret}
            value={answerOf(secret)}
            choices={YES_NO}
            empty={t.many.same}
            onChange={(next) => set({ secret: valueOf(next) })}
          />
        </div>
      )}
      <CheckField
        label={t.many.eraseAll}
        checked={erase ?? false}
        onChange={(on) => set({ erase: on ? true : undefined })}
      />
    </FormDialog>
  );
}
