import { type ReactNode, useState } from "react";
import { t } from "../i18n";
import { isPortable } from "../platform/api";
import { useRemoval } from "../table/removal";
import { type Editing, useTable } from "../table/session";
import { Button } from "../ui/controls";
import { Dialog } from "../ui/Dialog";
import type { Changes } from "../ui/draft";

export interface EditorProps<Entity> {
  id: string | undefined;
  /** Empty for something new. */
  saved: Partial<Entity>;
}

/** The frame that every form shares: it creates, saves only what changed, or deletes. */
export function EntityForm({
  kind,
  id,
  title,
  changes,
  children,
  narrow = false,
  canDelete = false,
  onCreated,
}: {
  kind: Editing["kind"];
  id: string | undefined;
  title: string;
  changes(): Changes | undefined;
  children: ReactNode;
  narrow?: boolean;
  /** For players, who only delete what they made. */
  canDelete?: boolean | undefined;
  onCreated?(id: string): void;
}) {
  const { run, edit, isGm, failure, editing, api, campaign, entries } = useTable();
  const { remove } = useRemoval();
  const template = id ? undefined : (editing?.template as Record<string, unknown> | undefined);
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const close = () => edit(undefined);
  const touched = (change = changes()) => change && !change.untouched;
  const leave = () => (touched() ? setLeaving(true) : close());

  const save = async () => {
    const change = changes();
    if (id && !touched(change)) return close();
    setSaving(true);
    const { patch = {}, unset = [] } = change ?? {};
    const data: Record<string, unknown> = { ...template, ...patch };
    for (const field of unset) delete data[field];
    // An entry of the manual keeps its id, which the trash may still hold from another time.
    const replaceDeleted = isGm && template?.id !== undefined;
    const result = id
      ? await run({
          type: "entity.update",
          kind,
          id,
          patch,
          ...(unset.length ? { unset } : {}),
        })
      : await run<{ id: string }>({
          type: "entity.create",
          kind,
          data,
          ...(replaceDeleted ? { replaceDeleted } : {}),
        });
    setSaving(false);
    if (!result) return;
    close();
    if (!id) onCreated?.((result as { id: string }).id);
  };

  return (
    <Dialog title={title} onClose={leave} narrow={narrow}>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div className="form-body">{children}</div>
        {failure ? (
          <p className="form-failure" role="alert">
            {failure}
          </p>
        ) : null}
        {leaving ? (
          <footer className="form-foot form-leaving" role="alert">
            <p>{t.unsaved}</p>
            <Button onClick={close}>{t.discard}</Button>
            <Button kind="primary" autoFocus onClick={() => setLeaving(false)}>
              {t.keepEditing}
            </Button>
          </footer>
        ) : (
          <footer className="form-foot">
            {id && (isGm || canDelete) && kind !== "campaign" ? (
              <Button
                kind="gm"
                className="form-delete"
                onClick={async () => {
                  if (await remove(kind, id)) close();
                }}
              >
                {t.delete}
              </Button>
            ) : null}
            {id && isPortable(kind) && (isGm || kind === "character") ? (
              <Button
                title={t.platform.saveOneHint}
                onClick={() => {
                  const entity = entries.get(`${kind}:${id}`) as { name?: string; title?: string };
                  void api.save(campaign, entity?.name ?? entity?.title ?? id, { kind, id });
                }}
              >
                {t.platform.saveOne}
              </Button>
            ) : null}
            <Button onClick={leave}>{t.cancel}</Button>
            <Button type="submit" kind="primary" disabled={saving}>
              {id ? t.save : t.create}
            </Button>
          </footer>
        )}
      </form>
    </Dialog>
  );
}
