import { FlagOff, House, ListOrdered, Pause, Play, StepBack, VenetianMask, ZapOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t } from "../i18n";
import { type Campaign, combatOf, speedOf } from "../table/model";
import { reactedIn } from "../rolls/Reactions";
import { useTable } from "../table/session";
import { Button, CheckField, IconButton } from "../ui/controls";
import { SoundButton } from "../sound/SoundButton";
import { Dialog } from "../ui/Dialog";
import { Embers } from "../ui/Embers";
import { Floors } from "./Floors";
import { TokenFace } from "./TokenFace";
import { TurnOrder } from "./TurnOrder";

/** The scene and, during a fight, one medallion for each turn. */
export function CombatStrip() {
  const { scenes, scene, openScene, entries, tokens, isGm, select, chosenIds, run, controls, isWatching, isPaused } =
    useTable();
  const [choosing, setChoosing] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const turns = useRef<HTMLOListElement>(null);
  const combat = scene && combatOf(entries, scene.id);
  const current = combat && `${combat.round}:${combat.currentTokenId}`;
  useEffect(() => {
    const list = turns.current;
    if (!current || !list) return;
    // It also runs once at the start, and again when the window changes.
    const observer = new ResizeObserver(() =>
      list
        .querySelector("[aria-current]")
        ?.scrollIntoView({ block: "nearest", inline: "center" }),
    );
    observer.observe(list);
    return () => observer.disconnect();
  }, [current]);
  if (!scene) {
    return (
      <header className="strip plate">
        <div className="strip-scene">
          <HomeButton />
          <h1>{(entries.get("campaign:main") as Campaign | undefined)?.name}</h1>
        </div>
      </header>
    );
  }
  const reacted = reactedIn(entries, scene.id);
  const byId = new Map(tokens.map((token) => [token.id, token]));
  const mover = byId.get(combat?.currentTokenId ?? "");
  const acting = mover?.actor;
  const speed = mover && speedOf(entries, mover);
  const walked = (mover && combat?.walked?.[mover.id]) ?? 0;
  const isOwnTurn = !isWatching && acting !== undefined && controls(acting);

  return (
    <header className={combat ? "strip strip-fight plate" : "strip plate"}>
      {combat ? <Embers /> : null}
      <div className="strip-scene">
        <HomeButton />
        {scenes.length > 1 ? (
          <select
            aria-label={t.scenes.label}
            value={scene.id}
            onChange={({ target }) => openScene(target.value)}
          >
            {scenes.map(({ id, name, visible }) => (
              <option key={id} value={id}>
                {name} {visible === false ? t.scenes.notVisible : ""}
              </option>
            ))}
          </select>
        ) : (
          <h1>{scene.name}</h1>
        )}
        <Floors />
      </div>
      {combat ? (
        <>
          <span className="strip-round">
            {t.combat.round(combat.round)}
            {speed === undefined ? null : (
              <small className={walked > speed ? "strip-ran" : ""} title={t.combat.walkedLong(walked, speed)}>
                {t.combat.walked(walked, speed)}
              </small>
            )}
          </span>
          <ol ref={turns} className="turns" aria-label={t.combat.label}>
            {combat.currentTokenId === null ? (
              <li>
                <span className="turn turn-now" aria-current="step">
                  <span className="medal">
                    <VenetianMask aria-hidden />
                  </span>
                  <span className="turn-name">{t.combat.hiddenTurn}</span>
                </span>
              </li>
            ) : null}
            {combat.entries.map(({ tokenId, total }) => {
              const token = byId.get(tokenId);
              if (!token) return null;
              const now = combat.currentTokenId === tokenId;
              const classes = [
                "turn",
                now ? "turn-now" : "",
                token.hidden ? "turn-hidden" : "",
                token.health === "down" ? "turn-down" : "",
                chosenIds.has(tokenId) ? "turn-selected" : "",
              ];
              return (
                <li key={tokenId}>
                  <button
                    type="button"
                    className={classes.join(" ")}
                    style={{ ["--token" as string]: token.color }}
                    title={token.name}
                    onClick={() => select(tokenId)}
                    {...(now ? { "aria-current": "step" as const } : {})}
                  >
                    <span className="medal">
                      <TokenFace token={token} />
                      <span className="turn-total">{total}</span>
                      {reacted.includes(tokenId) ? (
                        <ZapOff className="turn-reacted" aria-label={t.reactions.spent(token.name)} />
                      ) : null}
                    </span>
                    <span className="turn-name">{token.name}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </>
      ) : null}
      {isGm ? (
        <div className="strip-actions">
          {combat ? (
            <>
              <IconButton
                label={t.combat.previous}
                kind="gm"
                onClick={() => run({ type: "combat.previous", sceneId: scene.id })}
              >
                <StepBack aria-hidden />
              </IconButton>
              <IconButton label={t.combat.order} kind="gm" onClick={() => setOrdering(true)}>
                <ListOrdered aria-hidden />
              </IconButton>
              <Button
                kind="gm"
                onClick={() => run({ type: "combat.next", sceneId: scene.id })}
              >
                {t.combat.next}
              </Button>
              <Button
                kind="gm"
                className="button-quiet strip-end"
                aria-label={t.combat.end}
                title={t.combat.end}
                onClick={() => run({ type: "combat.end", sceneId: scene.id })}
              >
                <FlagOff aria-hidden />
                <span>{t.combat.end}</span>
              </Button>
            </>
          ) : tokens.some(({ actor }) => actor) ? (
            <Button kind="gm" onClick={() => setChoosing(true)}>
              {t.combat.start}
            </Button>
          ) : null}
          <IconButton
            label={isPaused ? t.pause.stop : t.pause.start}
            kind="gm"
            aria-pressed={isPaused}
            onClick={() =>
              run({ type: "entity.update", kind: "campaign", id: "main", patch: { paused: !isPaused } })
            }
          >
            {isPaused ? <Play aria-hidden /> : <Pause aria-hidden />}
          </IconButton>
        </div>
      ) : isOwnTurn ? (
        <div className="strip-actions">
          <Button kind="primary" onClick={() => run({ type: "combat.next", sceneId: scene.id })}>
            {t.combat.endTurn}
          </Button>
        </div>
      ) : null}
      <SoundButton />
      {ordering && combat ? <TurnOrder onClose={() => setOrdering(false)} /> : null}
      {choosing ? <StartCombat onClose={() => setChoosing(false)} /> : null}
    </header>
  );
}

function StartCombat({ onClose }: { onClose(): void }) {
  const { tokens, scene, run } = useTable();
  const fighters = tokens.filter(({ actor }) => actor);
  const [out, setOut] = useState<string[]>([]);
  const [skipsFallen, setSkipsFallen] = useState(true);
  const [together, setTogether] = useState(true);
  const chosen = fighters.filter(({ id }) => !out.includes(id));

  return (
    <Dialog title={t.combat.start} onClose={onClose} narrow>
      <form
        className="form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!scene) return;
          const tokenIds = chosen.map(({ id }) => id);
          if (await run({ type: "combat.start", sceneId: scene.id, tokenIds, skipsFallen, together })) onClose();
        }}
      >
        <div className="form-body check-list">
          {fighters.map(({ id, name, hidden }) => (
            <CheckField
              key={id}
              label={hidden ? `${name} (${t.map.hidden})` : name}
              checked={!out.includes(id)}
              onChange={(on) => setOut(on ? out.filter((other) => other !== id) : [...out, id])}
            />
          ))}
          <CheckField label={t.combat.together} checked={together} onChange={setTogether} />
          <CheckField label={t.combat.skipsFallen} checked={skipsFallen} onChange={setSkipsFallen} />
        </div>
        <footer className="form-foot">
          <Button onClick={onClose}>{t.cancel}</Button>
          <Button type="submit" kind="gm" disabled={chosen.length === 0}>
            {t.combat.start}
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}

function HomeButton() {
  return (
    <IconButton className="strip-home" label={t.home.back} onClick={() => (location.hash = "")}>
      <House aria-hidden />
    </IconButton>
  );
}
