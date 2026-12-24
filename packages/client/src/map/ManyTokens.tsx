import { TOKEN_FACTS } from "@gvvtt/rules";
import { ListPlus, SlidersHorizontal } from "lucide-react";
import { type ReactNode, useState } from "react";
import { LightFields } from "../editors/LightFields";
import { t } from "../i18n";
import { alike, type ManyChange, updatesFor } from "../prep/many";
import type { SeenToken } from "../table/model";
import { useTable } from "../table/session";
import { CheckField, choicesOf, ColorField, IconButton, NumberField, SelectField, ToggleSet } from "../ui/controls";
import { FormDialog } from "../ui/FormDialog";

const FACTS = TOKEN_FACTS.map((fact) => [fact, t.details.facts[fact]] as const);
export const YES_NO = [
  ["yes", t.yes],
  ["no", t.many.no],
] as const;
export const answerOf = (value: boolean | undefined) => (value === undefined ? undefined : value ? "yes" : "no");
export const valueOf = (answer: "yes" | "no" | undefined) => (answer === undefined ? undefined : answer === "yes");

/** Chooses every token like these ones. Nothing when there is none. */
export function AlikeButton({ tokens }: { tokens: readonly SeenToken[] }) {
  const { tokens: all, entries, choose } = useTable();
  const found = alike(tokens, all, entries);
  if (found.length <= tokens.length) return null;
  return (
    <IconButton
      label={t.many.alike(found.length)}
      kind="gm"
      onClick={() => choose(found.map(({ id }) => id))}
    >
      <ListPlus aria-hidden />
    </IconButton>
  );
}

/** Changes the same thing in all of them, and leaves the rest as each one has it. */
export function ManyTokensButton({ tokens }: { tokens: readonly SeenToken[] }) {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <IconButton label={t.many.title} kind="gm" onClick={() => setOpen(true)}>
        <SlidersHorizontal aria-hidden />
      </IconButton>
      {isOpen ? <ManyTokens tokens={tokens} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function ManyTokens({ tokens, onClose }: { tokens: readonly SeenToken[]; onClose(): void }) {
  const { run } = useTable();
  const [change, setChange] = useState<ManyChange>({});
  const set = (next: ManyChange) => setChange({ ...change, ...next });
  const updates = updatesFor(tokens, change);
  const [first] = tokens;
  const { light, color, shows } = change;
  return (
    <FormDialog
      title={t.many.titleOf(tokens.length)}
      action={t.many.apply(updates.length)}
      isReady={updates.length > 0}
      onSubmit={() => run({ type: "entity.update-many", updates })}
      onClose={onClose}
    >
      <p className="field-hint">{t.many.hint}</p>
      <div className="fields">
        <SelectField
          label={t.token.hidden}
          value={answerOf(change.hidden)}
          choices={YES_NO}
          empty={t.many.same}
          onChange={(hidden) => set({ hidden: valueOf(hidden) })}
        />
        <SelectField
          label={t.token.size}
          value={change.size}
          choices={choicesOf(t.sizes)}
          empty={t.many.same}
          onChange={(size) => set({ size })}
        />
        <NumberField
          label={t.token.elevation}
          value={change.elevation}
          min={-1000}
          max={1000}
          onChange={(elevation) => set({ elevation })}
        />
        {tokens.some(({ actor }) => actor) ? (
          <SelectField
            label={t.bars.one}
            value={change.bar}
            choices={[["same", t.bars.same] as const, ...choicesOf(t.bars.when)]}
            empty={t.many.same}
            onChange={(bar) => set({ bar })}
          />
        ) : null}
        {tokens.some(({ model, figure }) => model || figure) ? (
          <SelectField
            label={t.many.fixed}
            value={answerOf(change.fixed)}
            choices={YES_NO}
            empty={t.many.same}
            onChange={(fixed) => set({ fixed: valueOf(fixed) })}
          />
        ) : null}
      </div>
      <Changed
        label={t.many.color}
        isOn={color !== undefined}
        onToggle={(on) => set({ color: on ? (first?.color ?? "#888888") : undefined })}
      >
        <ColorField label={t.token.color} value={color ?? "#888888"} onChange={(next) => set({ color: next })} />
      </Changed>
      <Changed
        label={t.many.light}
        isOn={light !== undefined}
        onToggle={(on) => set({ light: on ? (first?.light ?? null) : undefined })}
      >
        <LightFields light={light ?? undefined} onChange={(next) => set({ light: next ?? null })} />
      </Changed>
      <Changed
        label={t.many.shows}
        isOn={shows !== undefined}
        onToggle={(on) => set({ shows: on ? [...(first?.shows ?? [])] : undefined })}
      >
        <ToggleSet label={t.details.shows} choices={FACTS} chosen={shows ?? []} onChange={(next) => set({ shows: next })} />
      </Changed>
    </FormDialog>
  );
}

/** Something that only changes when it is ticked. */
function Changed({
  label,
  isOn,
  onToggle,
  children,
}: {
  label: string;
  isOn: boolean;
  onToggle(on: boolean): void;
  children: ReactNode;
}) {
  return (
    <div className="many-part">
      <CheckField label={label} checked={isOn} onChange={onToggle} />
      {isOn ? <div className="many-fields">{children}</div> : null}
    </div>
  );
}
