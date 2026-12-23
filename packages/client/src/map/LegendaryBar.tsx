import type { Npc, NpcSheet } from "@gvvtt/rules";
import { Crown, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import { combatOf, isUsable, sheetOf } from "../table/model";
import { useTable } from "../table/session";
import { Button, CheckField } from "../ui/controls";
import { Dialog } from "../ui/Dialog";

/** What legendary creatures can do between the turns of others. Only the GM has it. */
export function LegendaryBar() {
  const { scene, entries, tokens, isGm } = useTable();
  const [openId, setOpenId] = useState<string>();
  const combat = scene && combatOf(entries, scene.id);
  if (!isGm || !combat) return null;
  const fighting = new Set(combat.entries.map(({ tokenId }) => tokenId));
  const legends = tokens.flatMap(({ id, name, actor }) => {
    if (actor?.kind !== "npc" || !fighting.has(id)) return [];
    const sheet = sheetOf(entries, actor);
    if (!isUsable(sheet) || !("legendary" in sheet) || !sheet.legendary) return [];
    const { uses, spent, resistances, resistancesSpent } = sheet.legendary;
    const ready =
      spent < uses && combat.currentTokenId !== id && !combat.acted?.some((other) => other === id);
    const left = { uses: Math.max(0, uses - spent), saves: Math.max(0, resistances - resistancesSpent) };
    return [{ id, name, npcId: actor.id, ready, left, uses }];
  });
  if (!legends.length) return null;
  const open = legends.find(({ id }) => id === openId);

  return (
    <div className="legends" role="group" aria-label={t.legendary.title}>
      {legends.map(({ id, name, ready, left }) => (
        <Button
          key={id}
          kind="gm"
          className={ready ? "legend legend-ready" : "legend"}
          onClick={() => setOpenId(id)}
        >
          <Crown aria-hidden />
          {name}
          <small>{t.legendary.left(left.uses)}</small>
        </Button>
      ))}
      {open ? (
        <Dialog title={open.name} onClose={() => setOpenId(undefined)} narrow>
          <div className="form-body">
            <LegendaryActions npcId={open.npcId} ready={open.ready} />
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}

/** Its uses, what each action spends, and its resistances. */
export function LegendaryActions({ npcId, ready = true }: { npcId: string; ready?: boolean }) {
  const { scene, entries, tokens, target, run, failure } = useTable();
  const aimed = target ? { targetTokenId: target.id } : {};
  const npc = entries.get(`npc:${npcId}`) as Npc | undefined;
  const sheet = sheetOf(entries, { kind: "npc", id: npcId });
  if (!npc || !isUsable(sheet)) return null;
  const { legendary, actions, traits } = sheet as NpcSheet;
  if (!legendary) return null;
  const { uses, spent, resistances, resistancesSpent } = legendary;
  // It can also be fighting in another scene, whose turns do not matter in this one.
  const its = new Set(
    tokens.filter(({ actor }) => actor?.kind === "npc" && actor.id === npcId).map(({ id }) => id),
  );
  const fight = scene && combatOf(entries, scene.id);
  const here = fight?.entries.some(({ tokenId }) => its.has(tokenId)) ? { sceneId: scene?.id } : {};
  const left = Math.max(0, uses - spent);
  const own = actions.filter(({ kind }) => kind === "legendary");
  // The manual writes them all in one trait instead of one by one.
  const written = own.length ? undefined : traits.find(({ id }) => id === "acciones-legendarias");

  return (
    <div className="legendary">
      {uses ? (
        <p className="legendary-count">
          <strong>{t.legendary.left(left)}</strong> {t.legendary.of(uses)}
        </p>
      ) : null}
      {uses && !ready && left ? <p className="field-hint">{t.legendary.wait}</p> : null}
      {own.map(({ id, name, description, cost = 1 }) => (
        <article key={id} className="legendary-action">
          <div>
            <h4>{name}</h4>
            {description ? <p className="prose">{description}</p> : null}
          </div>
          <Button
            kind="gm"
            disabled={!ready || cost > left}
            onClick={() => run({ type: "legendary.spend", npcId, actionId: id, ...here, ...aimed })}
          >
            {t.legendary.use(cost)}
          </Button>
        </article>
      ))}
      {uses && !own.length ? (
        <>
          {written ? <p className="prose">{written.description}</p> : null}
          <Button
            kind="gm"
            disabled={!ready || !left}
            onClick={() => run({ type: "legendary.spend", npcId, ...here, ...aimed })}
          >
            {t.legendary.use(1)}
          </Button>
        </>
      ) : null}
      {resistances ? (
        <div className="legendary-action">
          <p>
            <strong>{t.legendary.resistance}</strong>{" "}
            {t.legendary.saves(Math.max(0, resistances - resistancesSpent), resistances)}
          </p>
          <Button
            kind="gm"
            disabled={resistancesSpent >= resistances}
            onClick={() => run({ type: "legendary.resist", npcId })}
          >
            <ShieldCheck aria-hidden />
            {t.legendary.resist}
          </Button>
        </div>
      ) : null}
      <div className="button-row">
        <CheckField
          label={t.legendary.lair}
          checked={npc.inLair ?? false}
          onChange={(inLair) => run({ type: "entity.update", kind: "npc", id: npcId, patch: { inLair } })}
        />
        {spent || resistancesSpent ? (
          <Button
            kind="quiet"
            onClick={() =>
              run({
                type: "entity.update",
                kind: "npc",
                id: npcId,
                patch: { legendarySpent: 0, resistancesSpent: 0 },
              })
            }
          >
            {t.legendary.reset}
          </Button>
        ) : null}
      </div>
      {failure ? (
        <p className="form-failure" role="alert">
          {failure}
        </p>
      ) : null}
    </div>
  );
}
