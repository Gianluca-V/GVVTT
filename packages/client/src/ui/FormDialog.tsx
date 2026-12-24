import { type ReactNode, useState } from "react";
import { t } from "../i18n";
import { useTable } from "../table/session";
import { Button } from "./controls";
import { Dialog } from "./Dialog";

/** A short form in a window. It closes once what it does has worked. */
export function FormDialog({
  title,
  action,
  isReady = true,
  narrow = true,
  onSubmit,
  onClose,
  children,
}: {
  title: string;
  /** The button that sends it. */
  action: string;
  isReady?: boolean;
  narrow?: boolean;
  /** Whether it worked. */
  onSubmit(): Promise<unknown> | unknown;
  onClose(): void;
  children: ReactNode;
}) {
  const { failure } = useTable();
  const [hasFailed, setFailed] = useState(false);
  return (
    <Dialog title={title} onClose={onClose} narrow={narrow}>
      <form
        className="form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!isReady) return;
          if (await onSubmit()) onClose();
          else setFailed(true);
        }}
      >
        <div className="form-body">{children}</div>
        {hasFailed && failure ? (
          <p className="form-failure" role="alert">
            {failure}
          </p>
        ) : null}
        <footer className="form-foot">
          <Button onClick={onClose}>{t.cancel}</Button>
          <Button type="submit" kind="primary" disabled={!isReady}>
            {action}
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}
