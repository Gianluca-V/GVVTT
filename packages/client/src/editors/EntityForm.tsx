import { type ReactNode, useState } from "react";
import { t } from "../i18n";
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
  onCreated,
}: {
  kind: Editing["kind"];
  id: string | undefined;
  title: string;
  changes(): Changes | undefined;
  children: ReactNode;
  narrow?: boolean;
  onCreated?(id: string): void;
}) {
  const { run, edit, isGm, failure, editing, entries } = useTable();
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
    const update = (entityId: string, data: Record<string, unknown>) =>
      run({
        type: "entity.update",
        kind,
        id: entityId,
        patch: data,
        ...(unset.length ? { unset } : {}),
      });
    const data: Record<string, unknown> = { ...template, ...patch };
    for (const field of unset) delete data[field];
    // An entry of the manual keeps its id, which the trash may still hold from another time.
    const deleted = template?.id && entries.has(`trash:${kind}:${template.id}`) ? template.id : undefined;
    let result: unknown;
    if (id) result = await update(id, patch);
    else if (typeof deleted === "string") {
      const restored = await run({ type: "entity.restore", kind, id: deleted });
      result = restored && (await update(deleted, data)) && { id: deleted };
    } else result = await run<{ id: string }>({ type: "entity.create", kind, data });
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
            {id && isGm && kind !== "campaign" ? (
              <Button
                kind="gm"
                className="form-delete"
                onClick={async () => {
                  // Everything deleted stays in the trash, so there is nothing to confirm.
                  if (await run({ type: "entity.delete", kind, id })) close();
                }}
              >
                {t.delete}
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
