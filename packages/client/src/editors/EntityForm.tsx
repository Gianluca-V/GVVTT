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
  const { run, edit, isGm, failure } = useTable();
  const [saving, setSaving] = useState(false);
  const close = () => edit(undefined);

  const save = async () => {
    const change = changes();
    if (id && !change) return close();
    setSaving(true);
    const { patch = {}, unset = [] } = change ?? {};
    const result = id
      ? await run({ type: "entity.update", kind, id, patch, ...(unset.length ? { unset } : {}) })
      : await run<{ id: string }>({ type: "entity.create", kind, data: patch });
    setSaving(false);
    if (!result) return;
    close();
    if (!id) onCreated?.((result as { id: string }).id);
  };

  return (
    <Dialog title={title} onClose={close} narrow={narrow}>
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
          <Button onClick={close}>{t.cancel}</Button>
          <Button type="submit" kind="primary" disabled={saving}>
            {id ? t.save : t.create}
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}
