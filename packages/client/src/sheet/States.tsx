import type { Condition } from "@gvvtt/rules";
import type { ActorRef } from "@gvvtt/server";
import { useState } from "react";
import { t } from "../i18n";
import { useTable } from "../table/session";
import { Button, choicesOf, TextField, ToggleSet } from "../ui/controls";
import { Tally } from "./parts";

export interface OwnStates {
  /** Those that somebody chose, without the ones they imply. */
  conditions: readonly Condition[];
  statuses?: readonly string[] | undefined;
  exhaustion: number;
}

/** Everything that affects someone right now. Each touch changes only what it touches. */
export function StatePicker({ actor, states }: { actor: ActorRef; states: OwnStates }) {
  const { run } = useTable();
  const [own, setOwn] = useState<string>();
  const { conditions, statuses = [], exhaustion } = states;
  const without = <T,>(all: readonly T[], some: readonly T[]) =>
    all.filter((one) => !some.includes(one));

  return (
    <div className="states">
      <ToggleSet
        label={t.sheet.conditions}
        choices={choicesOf(t.conditions)}
        chosen={conditions}
        onChange={(next) =>
          run({
            type: "condition.set",
            actor,
            add: without(next, conditions),
            remove: without(conditions, next),
          })
        }
      />
      {statuses.length ? (
        <ToggleSet
          label={t.states.own}
          choices={statuses.map((status) => [status, status] as const)}
          chosen={statuses}
          onChange={(next) =>
            run({ type: "condition.set", actor, removeStatuses: without(statuses, next) })
          }
        />
      ) : null}
      <form
        className="inline-form"
        onSubmit={async (event) => {
          event.preventDefault();
          const status = own?.trim();
          if (!status) return;
          if (await run({ type: "condition.set", actor, addStatuses: [status] })) setOwn(undefined);
        }}
      >
        <TextField label={t.states.other} value={own} onChange={setOwn} maxLength={60} />
        <Button type="submit" disabled={!own?.trim()}>
          {t.add}
        </Button>
      </form>
      <Tally
        label={t.sheet.exhaustion}
        max={6}
        used={exhaustion}
        onChange={(next) => run({ type: "condition.set", actor, exhaustion: next })}
      />
    </div>
  );
}
