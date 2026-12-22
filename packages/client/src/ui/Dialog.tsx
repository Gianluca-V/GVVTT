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
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={narrow ? "dialog dialog-narrow" : "dialog"}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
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
