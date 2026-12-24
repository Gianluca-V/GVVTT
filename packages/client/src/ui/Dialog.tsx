import { X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { t } from "../i18n";
import { IconButton } from "./controls";

/** A form that needs the whole attention. The browser keeps the focus inside. */
export function Dialog({
  title,
  onClose,
  children,
  narrow = false,
}: {
  title: string;
  onClose(): void;
  children: ReactNode;
  narrow?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    // Before that nothing inside could take the focus, and the browser gives it to the first button.
    element?.querySelector<HTMLElement>("[data-first]")?.focus();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={narrow ? "dialog dialog-narrow" : "dialog"}
      aria-labelledby={titleId}
      // The browser lets a page refuse only one close in a row, so Escape is handled before it.
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        onClose();
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={() => {
        const element = dialog.current;
        if (!element || element.open) return;
        // Closed by the browser, as the back gesture of a phone does: the form decides.
        element.showModal();
        onClose();
      }}
    >
      <header className="dialog-head">
        <h2 id={titleId}>{title}</h2>
        <IconButton label={t.close} onClick={onClose}>
          <X aria-hidden />
        </IconButton>
      </header>
      {children}
    </dialog>
  );
}
