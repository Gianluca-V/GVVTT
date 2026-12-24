import { Anchor, BoxSelect, Unlink } from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import type { SeenToken } from "../table/model";
import { useTable } from "../table/session";
import { Button, IconButton } from "../ui/controls";
import { cargoOf } from "./cargo";

/** Whether the GM has the options to attach things at hand. */
export function useCargo() {
  const [isOpen, setOpen] = useState(false);
  const button = (
    <IconButton
      label={t.cargo.title}
      kind="gm"
      aria-expanded={isOpen}
      aria-pressed={isOpen}
      onClick={() => setOpen(!isOpen)}
    >
      <Anchor aria-hidden />
    </IconButton>
  );
  return { isOpen, close: () => setOpen(false), button };
}

/** What goes along with a token, and what some tokens go along with. */
export function CargoBar({ tokens, onClose }: { tokens: readonly SeenToken[]; onClose(): void }) {
  const { entries, run, warn, target, targets, scene, setBoxing, tokens: all } = useTable();
  const [alone] = tokens.length === 1 ? tokens : [];
  const carried = alone ? cargoOf(entries, alone.id) : 0;
  const carriers = new Set(tokens.flatMap(({ attachedTo }) => attachedTo ?? []));
  const names = all.filter(({ id }) => carriers.has(id)).map(({ name }) => name);
  const ahead = targets.length === 1 && target?.sceneId === scene?.id ? target : undefined;
  const things = tokens
    .filter(({ id, attachedTo }) => id !== ahead?.id && attachedTo !== ahead?.id)
    .map(({ id }) => ({ kind: "token" as const, id }));
  const attach = async (carrierId: string, more: { things?: typeof things } = {}) => {
    const done = await run<{ count: number }>({ type: "token.attach", carrierId, ...more });
    if (done?.count === 0) warn(t.cargo.nothing);
    else if (done) onClose();
  };
  return (
    <div className="cargo" role="group" aria-label={t.cargo.title}>
      <p>
        {[
          carried > 0 ? t.cargo.carries(carried) : undefined,
          names.length > 0 ? t.cargo.goesWith(names.join(", ")) : undefined,
        ]
          .filter(Boolean)
          .join(" · ") || t.cargo.hint}
      </p>
      <div className="cargo-actions">
        {alone ? (
          <>
            <Button onClick={() => attach(alone.id)}>
              <Anchor aria-hidden />
              {t.cargo.onTop}
            </Button>
            <Button
              onClick={() => {
                setBoxing({ for: "cargo", carrierId: alone.id });
                onClose();
              }}
            >
              <BoxSelect aria-hidden />
              {t.cargo.inBox}
            </Button>
          </>
        ) : null}
        {ahead && things.length > 0 ? (
          <Button onClick={() => attach(ahead.id, { things })}>
            <Anchor aria-hidden />
            {t.cargo.to(ahead.name)}
          </Button>
        ) : null}
        {alone && carried > 0 ? (
          <Button onClick={() => run({ type: "token.detach", carrierId: alone.id })}>
            <Unlink aria-hidden />
            {t.cargo.release}
          </Button>
        ) : null}
        {names.length > 0 ? (
          <Button
            onClick={() =>
              run({ type: "token.detach", things: tokens.map(({ id }) => ({ kind: "token", id })) })
            }
          >
            <Unlink aria-hidden />
            {t.cargo.leave(names.join(", "))}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
