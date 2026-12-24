import { ArrowDown, ArrowUp, Play, UserMinus, ZapOff } from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import { combatOf } from "../table/model";
import { reactedIn } from "../rolls/Reactions";
import { useTable } from "../table/session";
import { Button, CheckField, IconButton } from "../ui/controls";
import { Dialog } from "../ui/Dialog";

/** The GM puts the turns in any order, and lets people in and out of the fight. */
export function TurnOrder({ onClose }: { onClose(): void }) {
  const { scene, tokens, entries, run } = useTable();
  const [joining, setJoining] = useState<string[]>([]);
  const combat = scene && combatOf(entries, scene.id);
  if (!scene || !combat) return null;
  const sceneId = scene.id;
  const reacted = reactedIn(entries, sceneId);
  const nameOf = (id: string) => tokens.find((token) => token.id === id)?.name ?? id;
  const isIn = (id: string) => combat.entries.some(({ tokenId }) => tokenId === id);
  const others = tokens.filter(({ id, actor }) => actor && !isIn(id));

  return (
    <Dialog title={t.combat.order} onClose={onClose} narrow>
      <div className="form-body">
        <p className="field-hint">{t.combat.orderHint}</p>
        <ol className="rows order">
          {combat.entries.map(({ tokenId, total }, index) => {
            const name = nameOf(tokenId);
            const place = (to: number) =>
              run({ type: "combat.place", sceneId, tokenId, index: to });
            return (
              <li key={tokenId} aria-current={combat.currentTokenId === tokenId ? "step" : undefined}>
                <input
                  // Another result from the table replaces what is written here.
                  key={total}
                  className="cell"
                  type="number"
                  aria-label={t.combat.totalOf(name)}
                  defaultValue={total}
                  onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
                  onBlur={({ target }) => {
                    const next = Math.trunc(target.valueAsNumber);
                    if (Number.isNaN(next)) target.value = String(total);
                    else if (next !== total) void run({ type: "combat.place", sceneId, tokenId, total: next });
                  }}
                />
                <span className="row-name">{name}</span>
                <IconButton
                  label={reacted.includes(tokenId) ? t.reactions.back(name) : t.reactions.spent(name)}
                  aria-pressed={reacted.includes(tokenId)}
                  onClick={() =>
                    run({ type: "reaction.spend", sceneId, tokenId, spent: !reacted.includes(tokenId) })
                  }
                >
                  <ZapOff aria-hidden />
                </IconButton>
                <IconButton
                  label={t.combat.up(name)}
                  disabled={index === 0}
                  onClick={() => place(index - 1)}
                >
                  <ArrowUp aria-hidden />
                </IconButton>
                <IconButton
                  label={t.combat.down(name)}
                  disabled={index === combat.entries.length - 1}
                  onClick={() => place(index + 1)}
                >
                  <ArrowDown aria-hidden />
                </IconButton>
                <IconButton
                  label={t.combat.give(name)}
                  disabled={combat.currentTokenId === tokenId}
                  onClick={() => run({ type: "combat.turn", sceneId, tokenId })}
                >
                  <Play aria-hidden />
                </IconButton>
                <IconButton
                  label={t.combat.leave(name)}
                  onClick={() => run({ type: "combat.leave", sceneId, tokenId })}
                >
                  <UserMinus aria-hidden />
                </IconButton>
              </li>
            );
          })}
        </ol>
        {others.length ? (
          <fieldset className="check-list">
            <legend>{t.combat.join}</legend>
            {others.map(({ id, name, hidden }) => (
              <CheckField
                key={id}
                label={hidden ? `${name} (${t.map.hidden})` : name}
                checked={joining.includes(id)}
                onChange={(on) =>
                  setJoining(on ? [...joining, id] : joining.filter((other) => other !== id))
                }
              />
            ))}
            <Button
              kind="gm"
              disabled={joining.length === 0}
              onClick={async () => {
                if (await run({ type: "combat.join", sceneId, tokenIds: joining, together: true })) setJoining([]);
              }}
            >
              {t.combat.joinRoll}
            </Button>
          </fieldset>
        ) : null}
      </div>
    </Dialog>
  );
}
