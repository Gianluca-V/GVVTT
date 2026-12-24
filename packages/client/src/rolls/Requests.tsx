import { ABILITIES, SKILLS, type Test } from "@gvvtt/rules";
import type { SeenRequest } from "@gvvtt/server";
import { Check, Dices, X } from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import { useBuff } from "../sheet/buffs";
import { listOf } from "../table/model";
import { useTable } from "../table/session";
import { Button, CheckField, IconButton, NumberField, SelectField, TextField } from "../ui/controls";
import { FormDialog } from "../ui/FormDialog";
import { testName } from "./explain";
import { noticesIn, ReactionCard } from "./Reactions";

/** What the table waits for: who has to roll, and how it goes. */
export function Requests() {
  const { entries, scene } = useTable();
  const open = listOf<SeenRequest>(entries, "request").filter(({ sceneId }) => sceneId === scene?.id);
  const notices = noticesIn(entries, scene?.id);
  if (open.length === 0 && notices.length === 0) return null;
  return (
    <div className="requests">
      {notices.map((notice) => (
        <ReactionCard key={notice.id} notice={notice} />
      ))}
      {open.map((request) => (
        <Card key={request.id} request={request} />
      ))}
    </div>
  );
}

function Card({ request }: { request: SeenRequest }) {
  const { tokens, controls, isGm, run, roll, rollOptions, setRollOptions } = useTable();
  const give = useBuff();
  const { id, label, test, dc, attack, effect, own, concentration, blind, entries } = request;
  const rows = entries.flatMap((entry) => {
    const token = tokens.find((one) => one.id === entry.tokenId);
    return token ? [{ ...entry, token }] : [];
  });
  const isWaiting = rows.some(({ total, rolled }) => total === undefined && !rolled);
  const failed = rows.filter(({ success }) => success === false).map(({ tokenId }) => tokenId);
  const answer = async (tokenId?: string) => {
    const { mode, bonus } = rollOptions;
    const options = {
      ...(mode === "normal" ? {} : { [mode]: true }),
      ...(bonus.trim() ? { bonus: bonus.trim() } : {}),
      ...(rollOptions.cover ? { cover: rollOptions.cover } : {}),
    };
    const done = await run({
      type: "request.roll",
      requestId: id,
      ...(tokenId ? { tokenId } : {}),
      ...(Object.keys(options).length ? { options } : {}),
    });
    if (done) setRollOptions({ mode: "normal", bonus: "", cover: undefined });
  };
  const isOwner = isGm || own === true;

  return (
    <section className="request plate" aria-label={label || testName(test)}>
      <header>
        <div>
          <strong>{concentration ? t.requests.concentration(label) : label || testName(test)}</strong>
          <span>
            {testName(test)}
            {dc === undefined ? null : ` · ${t.requests.dc(dc)}`}
            {blind ? ` · ${t.rolls.blind}` : null}
          </span>
        </div>
        {isOwner ? (
          <IconButton
            label={t.requests.close}
            onClick={() => run({ type: "request.close", requestId: id })}
          >
            <X aria-hidden />
          </IconButton>
        ) : null}
      </header>
      <ul>
        {rows.map(({ tokenId, token, total, rolled, success }) => (
          <li key={tokenId}>
            <span>{token.name}</span>
            {total !== undefined ? (
              <b className={success === undefined ? "" : success ? "request-good" : "request-bad"}>
                {total}
                {success === undefined ? null : success ? (
                  <Check aria-label={t.requests.success} />
                ) : (
                  <X aria-label={t.requests.failure} />
                )}
              </b>
            ) : rolled ? (
              <b>{t.requests.rolled}</b>
            ) : token.actor && controls(token.actor) ? (
              <Button aria-label={t.requests.rollFor(token.name)} onClick={() => answer(tokenId)}>
                <Dices aria-hidden />
                {t.rolls.roll}
              </Button>
            ) : (
              <small>{t.requests.waiting}</small>
            )}
          </li>
        ))}
      </ul>
      <div className="request-actions">
        {isGm && isWaiting && rows.length > 1 ? (
          <Button onClick={() => answer()}>{t.requests.rollAll}</Button>
        ) : null}
        {attack && isOwner ? (
          <Button
            kind={isWaiting ? "plain" : "primary"}
            onClick={() => roll({ type: "roll.damage", ...attack, critical: false, requestId: id })}
          >
            {t.requests.damage}
          </Button>
        ) : null}
        {effect && isOwner && failed.length ? (
          <Button
            onClick={() => give({ actor: effect.actor, spellId: effect.spellId, tokenIds: failed })}
          >
            {t.requests.effect}
          </Button>
        ) : null}
        {concentration && failed.length && rows[0]?.token.actor && controls(rows[0].token.actor) ? (
          <Button
            kind="primary"
            onClick={() =>
              rows[0]?.token.actor && run({ type: "concentration.set", actor: rows[0].token.actor })
            }
          >
            {t.requests.lose}
          </Button>
        ) : null}
      </div>
    </section>
  );
}

export const TESTS: readonly (readonly [string, Test])[] = [
  ...ABILITIES.map((ability) => [`save:${ability}`, { kind: "save", ability } as const] as const),
  ...SKILLS.map((skill) => [`skill:${skill}`, { kind: "skill", skill } as const] as const),
  ...ABILITIES.map((ability) => [`ability:${ability}`, { kind: "ability", ability } as const] as const),
];

/** The GM asks some creatures for the same roll. */
export function AskDialog({ tokenIds, onClose }: { tokenIds: readonly string[]; onClose(): void }) {
  const { run, scene, tokens } = useTable();
  const [chosen, setChosen] = useState("save:dex");
  const [dc, setDc] = useState<number>();
  const [label, setLabel] = useState<string>();
  const [showsDc, setShowsDc] = useState(false);
  const [isBlind, setBlind] = useState(false);
  const test = TESTS.find(([id]) => id === chosen)?.[1];
  const names = tokens.filter(({ id }) => tokenIds.includes(id)).map(({ name }) => name);
  return (
    <FormDialog
      title={t.requests.title}
      action={t.requests.ask}
      onSubmit={() =>
        scene &&
        test &&
        run({
          type: "request.open",
          sceneId: scene.id,
          tokenIds: [...tokenIds],
          test,
          label: label?.trim() ?? "",
          showsDc,
          ...(isBlind ? { blind: true } : {}),
          ...(dc ? { dc } : {}),
        })
      }
      onClose={onClose}
    >
      <p>{names.join(", ")}</p>
      <SelectField
        label={t.requests.test}
        value={chosen}
        required
        choices={TESTS.map(([id, one]) => [id, testName(one)] as const)}
        onChange={(next) => next && setChosen(next)}
      />
      <NumberField label={t.requests.dcLabel} value={dc} min={1} max={40} onChange={setDc} />
      <TextField label={t.requests.why} value={label} onChange={setLabel} maxLength={120} />
      <CheckField label={t.requests.showDc} checked={showsDc} onChange={setShowsDc} />
      <CheckField label={t.requests.blind} checked={isBlind} onChange={setBlind} />
    </FormDialog>
  );
}
