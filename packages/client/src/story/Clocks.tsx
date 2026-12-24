import type { EntityOf } from "@gvvtt/server";
import { Minus, Pencil, Plus } from "lucide-react";
import { type EditorProps, EntityForm } from "../editors/EntityForm";
import { t } from "../i18n";
import { Section } from "../sheet/parts";
import { byName, listOf } from "../table/model";
import { useTable } from "../table/session";
import { Button, CheckField, IconButton, NumberField, TextField } from "../ui/controls";
import { useDraft } from "../ui/draft";
import { FolderField, Folders } from "../ui/folders";
import { OpenToggle } from "./OpenToggle";

type Clock = EntityOf<"clock">;

/** The outline of one part of a circle of radius 1, clockwise from the top. */
export function sliceOf(index: number, segments: number): string {
  const at = (step: number) => {
    const angle = (step / segments) * 2 * Math.PI;
    return `${Math.sin(angle).toFixed(4)} ${(-Math.cos(angle)).toFixed(4)}`;
  };
  return `M0 0L${at(index)}A1 1 0 0 1 ${at(index + 1)}Z`;
}

/** Circles that fill step by step, for what comes closer while the party does other things. */
export function Clocks() {
  const { entries, isGm, edit, run } = useTable();
  const clocks = listOf<Clock>(entries, "clock").sort(byName);
  if (!isGm && !clocks.length) return null;
  const fill = (id: string, filled: number) =>
    run({ type: "entity.update", kind: "clock", id, patch: { filled } });
  return (
    <Section title={t.story.clocks}>
      {clocks.length ? (
        <Folders items={clocks}>
          {(some) => (
            <ul className="clocks">
              {some.map(({ id, name, segments, filled, open }) => (
                <li key={id}>
                  <svg
                    className="clock"
                    viewBox="-1.06 -1.06 2.12 2.12"
                    role="img"
                    aria-label={t.story.clockAt(name, Math.min(filled, segments), segments)}
                  >
                    {Array.from({ length: segments }, (_, index) => (
                      <path key={index} d={sliceOf(index, segments)} data-full={index < filled || undefined} />
                    ))}
                  </svg>
                  <span className="clock-name">
                    {name}
                    <small>
                      {Math.min(filled, segments)} / {segments}
                    </small>
                  </span>
                  {isGm ? (
                    <>
                      <IconButton
                        label={`${t.story.clockBack}: ${name}`}
                        disabled={filled <= 0}
                        onClick={() => fill(id, Math.min(filled, segments) - 1)}
                      >
                        <Minus aria-hidden />
                      </IconButton>
                      <IconButton
                        label={`${t.story.clockForward}: ${name}`}
                        disabled={filled >= segments}
                        onClick={() => fill(id, filled + 1)}
                      >
                        <Plus aria-hidden />
                      </IconButton>
                      <OpenToggle kind="clock" id={id} name={name} open={open} />
                      <IconButton label={`${t.edit}: ${name}`} onClick={() => edit({ kind: "clock", id })}>
                        <Pencil aria-hidden />
                      </IconButton>
                    </>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Folders>
      ) : (
        <p className="empty">{t.story.noClocks}</p>
      )}
      {isGm ? <Button onClick={() => edit({ kind: "clock" })}>{t.story.newClock}</Button> : null}
    </Section>
  );
}

export function ClockEditor({ id, saved }: EditorProps<Clock>) {
  const { draft, set, changes } = useDraft<Clock>(saved, { segments: 6 });
  return (
    <EntityForm kind="clock" id={id} title={id ? t.story.clock : t.story.newClock} changes={changes}>
      <TextField label={t.name} value={draft.name} onChange={(name) => set({ name })} maxLength={120} required />
      <div className="fields">
        <NumberField
          label={t.story.segments}
          value={draft.segments}
          onChange={(segments) => set({ segments })}
          min={2}
          max={24}
          required
        />
        <NumberField
          label={t.story.filled}
          value={draft.filled ?? 0}
          onChange={(filled) => set({ filled: filled ?? 0 })}
          min={0}
          max={draft.segments ?? 24}
        />
      </div>
      <FolderField kind="clock" value={draft.folder} onChange={(folder) => set({ folder })} />
      <CheckField label={t.story.openClock} checked={draft.open ?? false} onChange={(open) => set({ open })} />
    </EntityForm>
  );
}
