import { isFloor, sidesOf } from "@gvvtt/rules";
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Copy,
  Crosshair,
  Dices,
  Eye,
  EyeOff,
  Flame,
  Info,
  NotebookPen,
  Footprints,
  Pencil,
  RotateCw,
  ScanEye,
  Swords,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import { AskDialog } from "../rolls/Requests";
import { type OwnStates, StatePicker } from "../sheet/States";
import { turnCommand } from "../prep/place";
import { ActionBar } from "./ActionBar";
import { CargoBar, useCargo } from "./CargoBar";
import { cargoOf } from "./cargo";
import { AlikeButton } from "./ManyTokens";
import { combatOf, type SeenToken } from "../table/model";
import { useRemoval } from "../table/removal";
import { useTable } from "../table/session";
import { Button, IconButton } from "../ui/controls";
import { CONDITION_ICONS } from "../ui/emblems";
import { HealthIcon } from "../ui/HealthIcon";

const CLIMB = 5;
const TORCH = { bright: 20, dim: 20 };

const sidesText = (token: SeenToken): [columns: number, rows: number] => {
  const { columns, rows } = sidesOf(token);
  return [columns, rows];
};

/** Who the chosen token is, as far as this person knows, and what can be done with it. */
export function SelectedToken() {
  const { scene, selected, targets, aimAt, controls, moves, isGm, run, openSheet, edit, inspect, entries, duplicate } =
    useTable();
  const { tokens, eyesOf, lookThrough } = useTable();
  const { remove } = useRemoval();
  const [statesOf, setStatesOf] = useState<string>();
  const [asking, setAsking] = useState(false);
  const cargo = useCargo();
  if (!selected) return null;
  const { id, name, position, actor, hidden, hp, health, light, conditions } = selected;
  const statuses = selected.statuses ?? [];
  const isTarget = targets.some((one) => one.id === id);
  const mine = actor && controls(actor) ? actor : undefined;
  const states = mine && (entries.get(`${mine.kind}:${mine.id}`) as OwnStates | undefined);
  const about = selected.details?.description ?? selected.description;
  const combat = scene && combatOf(entries, scene.id);
  const canJoin = combat && actor && !combat.entries.some(({ tokenId }) => tokenId === id);
  const leader = tokens.find((one) => one.id === selected.follows);
  const [ahead] = targets.length === 1 ? targets : [];
  const canFollow = ahead && ahead.id !== id && ahead.actor && ahead.sceneId === selected.sceneId;
  const isLooking = eyesOf === id;
  const carries = isGm && cargoOf(entries, id) > 0;
  const climb = (feet: number) =>
    run({
      type: "token.move",
      tokenId: id,
      path: [{ ...position, elevation: position.elevation + feet }],
    });

  return (
    <section className="selected plate" aria-label={name}>
      {mine && states && statesOf === id ? <StatePicker actor={mine} states={states} /> : null}
      {isGm && cargo.isOpen ? <CargoBar tokens={[selected]} onClose={cargo.close} /> : null}
      {about ? <p className="selected-about">{about}</p> : null}
      {conditions.length || statuses.length ? (
        <ul className="state-list" aria-label={t.sheet.conditions}>
          {conditions.map((condition) => {
            const Icon = CONDITION_ICONS[condition];
            return (
              <li key={condition}>
                <Icon aria-hidden />
                {t.conditions[condition]}
              </li>
            );
          })}
          {statuses.map((status) => (
            <li key={status}>{status}</li>
          ))}
        </ul>
      ) : null}
      {mine ? <ActionBar actor={mine} /> : null}
      <div className="selected-main">
        <div className="selected-who">
          <strong>{name}</strong>
          <span>
            {health ? <HealthIcon health={health} /> : null}
            {isFloor(selected.model) ? t.map.sides(...sidesText(selected)) : null}
            {hp ? `${hp.current}/${hp.max}` : health ? t.map.health[health] : null}
          </span>
        </div>
        <div className="selected-actions">
          {moves(selected) ? (
            <div className="stepper" role="group" aria-label={t.token.elevation}>
              <IconButton label={`${t.token.elevation} −${CLIMB}`} onClick={() => climb(-CLIMB)}>
                <ChevronDown aria-hidden />
              </IconButton>
              <output>{t.feet(position.elevation)}</output>
              <IconButton label={`${t.token.elevation} +${CLIMB}`} onClick={() => climb(CLIMB)}>
                <ChevronUp aria-hidden />
              </IconButton>
            </div>
          ) : null}
          <IconButton label={t.details.open} onClick={() => inspect({ kind: "token", id })}>
            <Info aria-hidden />
          </IconButton>
          {states ? (
            <IconButton
              label={t.states.change}
              aria-expanded={statesOf === id}
              aria-pressed={statesOf === id}
              onClick={() => setStatesOf(statesOf === id ? undefined : id)}
            >
              <Activity aria-hidden />
            </IconButton>
          ) : null}
          {scene?.autoVision && moves(selected) ? (
            <IconButton
              label={t.token.torch}
              aria-pressed={light !== undefined}
              onClick={() =>
                run({ type: "token.light", tokenId: id, ...(light ? {} : { light: TORCH }) })
              }
            >
              <Flame aria-hidden />
            </IconButton>
          ) : null}
          {moves(selected) && (leader || canFollow) ? (
            <IconButton
              label={leader ? t.token.unfollow(leader.name) : t.token.follow(ahead?.name ?? "")}
              aria-pressed={leader !== undefined}
              onClick={() =>
                run({
                  type: "token.follow",
                  tokenIds: [id],
                  ...(leader || !ahead ? {} : { leaderId: ahead.id }),
                })
              }
            >
              <Footprints aria-hidden />
            </IconButton>
          ) : null}
          {isGm && actor && scene?.fog && scene.autoVision ? (
            <IconButton
              label={isLooking ? t.token.lookAll : t.token.look(name)}
              kind="gm"
              aria-pressed={isLooking}
              onClick={() => lookThrough(isLooking ? undefined : id)}
            >
              <ScanEye aria-hidden />
            </IconButton>
          ) : null}
          <IconButton
            label={isTarget ? t.options.clearTarget : t.token.aim}
            aria-pressed={isTarget}
            onClick={(event) => {
              const others = event.ctrlKey || event.metaKey ? targets.map((one) => one.id) : [];
              aimAt([...others.filter((one) => one !== id), ...(isTarget ? [] : [id])]);
            }}
          >
            <Crosshair aria-hidden />
          </IconButton>
          {isGm ? (
            <>
              {selected.model || selected.figure || carries ? (
                <IconButton
                  label={`${t.token.turn} (${t.token.turnKey})`}
                  onClick={() => run(turnCommand(selected, carries))}
                >
                  <RotateCw aria-hidden />
                </IconButton>
              ) : null}
              <IconButton
                label={t.token.hidden}
                kind="gm"
                aria-pressed={hidden}
                onClick={() =>
                  run({ type: "entity.update", kind: "token", id, patch: { hidden: !hidden } })
                }
              >
                {hidden ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
              </IconButton>
              {actor ? (
                <IconButton label={t.requests.title} kind="gm" onClick={() => setAsking(true)}>
                  <Dices aria-hidden />
                </IconButton>
              ) : null}
              {canJoin ? (
                <IconButton
                  label={t.combat.join}
                  kind="gm"
                  onClick={() => run({ type: "combat.join", sceneId: scene.id, tokenIds: [id] })}
                >
                  <Swords aria-hidden />
                </IconButton>
              ) : null}
              <AlikeButton tokens={[selected]} />
              {cargo.button}
              <IconButton label={`${t.group.copy} (Ctrl+D)`} kind="gm" onClick={duplicate}>
                <Copy aria-hidden />
              </IconButton>
              <IconButton label={t.edit} kind="gm" onClick={() => edit({ kind: "token", id })}>
                <Pencil aria-hidden />
              </IconButton>
              <IconButton
                label={`${t.delete} (${t.token.deleteKey})`}
                kind="gm"
                onClick={() => remove("token", id)}
              >
                <Trash2 aria-hidden />
              </IconButton>
            </>
          ) : null}
          {mine ? (
            <Button onClick={() => openSheet(mine)}>
              <NotebookPen aria-hidden />
              {t.token.openSheet}
            </Button>
          ) : selected.record ? (
            <Button onClick={() => inspect({ kind: "token", id })}>
              <NotebookPen aria-hidden />
              {t.token.openSheet}
            </Button>
          ) : null}
        </div>
      </div>
      {asking ? <AskDialog tokenIds={[id]} onClose={() => setAsking(false)} /> : null}
    </section>
  );
}
