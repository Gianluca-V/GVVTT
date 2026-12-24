import { DAMAGE_PARTS, type DamagePart } from "@gvvtt/rules";
import { X } from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import type { SeenRoll, SeenToken } from "../table/model";
import { useTable } from "../table/session";
import { Button, IconButton, SelectField } from "../ui/controls";
import { FormDialog } from "../ui/FormDialog";
import { applicableOf, lossOf, reachOf } from "./apply";
import { summarize } from "./RollEntry";

/** Whoever has hit points that this person can change. */
export function useHurtable(): SeenToken[] {
  const { tokens, controls } = useTable();
  return tokens.filter(({ actor }) => actor && controls(actor));
}

/** Takes a roll to the hit points of whoever it reaches, once somebody agrees. */
export function ApplyButton({ roll }: { roll: SeenRoll }) {
  const { apply } = useTable();
  const hurtable = useHurtable();
  if (!applicableOf(roll) || hurtable.length === 0) return null;
  return <Button onClick={() => apply(roll.id)}>{t.apply.open}</Button>;
}

export function ApplyDialog() {
  const { applying, apply, entries } = useTable();
  const roll = applying === undefined ? undefined : (entries.get(`roll:${applying}`) as SeenRoll | undefined);
  return roll ? <Form key={roll.id} roll={roll} onClose={() => apply(undefined)} /> : null;
}

function Form({ roll, onClose }: { roll: SeenRoll; onClose(): void }) {
  const { entries, targets, tokens, run } = useTable();
  const hurtable = useHurtable();
  const { damage, healing } = applicableOf(roll) ?? { damage: [], healing: 0 };
  const [parts, setParts] = useState(() => {
    const reached = reachOf(roll, entries, targets);
    return new Map([...reached].filter(([id]) => hurtable.some((token) => token.id === id)));
  });
  const chosen = [...parts].flatMap(([id, part]) => {
    const token = tokens.find((one) => one.id === id);
    return token ? [{ token, part }] : [];
  });
  const others = hurtable.filter(({ id }) => !parts.has(id));
  const set = (id: string, part: DamagePart | undefined) => {
    const next = new Map(parts);
    if (part) next.set(id, part);
    else next.delete(id);
    setParts(next);
  };
  const { title, total } = summarize(roll);

  return (
    <FormDialog
      title={healing ? t.apply.healing : t.apply.damage}
      action={t.apply.confirm(chosen.length)}
      isReady={chosen.length > 0}
      onSubmit={() =>
        run({
          type: "hp.apply",
          targets: chosen.map(({ token, part }) => ({ tokenId: token.id, part })),
          damage,
          ...(healing ? { healing } : {}),
        })
      }
      onClose={onClose}
    >
      <p>
        {title}: <strong>{total}</strong>
      </p>
      <ul className="apply-list">
        {chosen.map(({ token, part }) => {
          const loss = healing ? undefined : lossOf(entries, token, damage, part);
          return (
            <li key={token.id}>
              <strong>{token.name}</strong>
              {healing ? null : (
                <SelectField
                  label={t.apply.part}
                  value={part}
                  required
                  choices={DAMAGE_PARTS.map((one) => [one, t.apply.parts[one]] as const)}
                  onChange={(next) => next && set(token.id, next)}
                />
              )}
              {loss ? (
                <span className="apply-loss">
                  −{loss.total}
                  <small>
                    {[
                      ...loss.reasons.map((reason) => t.apply.reasons[reason]),
                      t.apply.left(Math.max(0, loss.current + loss.temporary - loss.total)),
                    ].join(" · ")}
                  </small>
                </span>
              ) : (
                <span className="apply-loss">+{healing}</span>
              )}
              <IconButton label={t.apply.leaveOut(token.name)} onClick={() => set(token.id, undefined)}>
                <X aria-hidden />
              </IconButton>
            </li>
          );
        })}
      </ul>
      {chosen.length ? null : <p className="empty">{t.apply.nobody}</p>}
      {others.length ? (
        <SelectField
          label={t.apply.add}
          value={undefined}
          empty={t.apply.choose}
          choices={others.map(({ id, name }) => [id, name] as const)}
          onChange={(id) => id && set(id, "full")}
        />
      ) : null}
    </FormDialog>
  );
}
