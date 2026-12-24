import { type ReactNode, useId, useState } from "react";
import { t } from "../i18n";

/** Asks for a file, and waits until something was done with it. */
export function FileButton({
  children,
  accept,
  hint,
  onFile,
}: {
  children: ReactNode;
  accept: string;
  hint?: string;
  onFile(file: File): Promise<unknown>;
}) {
  const id = useId();
  const [isBusy, setBusy] = useState(false);
  return (
    <>
      <label className="button button-plain" htmlFor={id} aria-disabled={isBusy} title={hint}>
        {isBusy ? t.upload.busy : children}
      </label>
      <input
        id={id}
        className="visually-hidden"
        type="file"
        accept={accept}
        disabled={isBusy}
        onChange={async ({ target }) => {
          const [file] = target.files ?? [];
          target.value = "";
          if (!file) return;
          setBusy(true);
          await onFile(file).finally(() => setBusy(false));
        }}
      />
    </>
  );
}
