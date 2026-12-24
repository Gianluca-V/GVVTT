import { type Character, type CharacterSheet, matchesSearch, type Npc } from "@gvvtt/rules";
import type { ActorRef, Command } from "@gvvtt/server";
import { PawPrint, Sparkles, Undo2 } from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import { shelfOf, useCreatures } from "../prep/creatures";
import { byName, listOf } from "../table/model";
import { useTable } from "../table/session";
import { Button, CheckField, NumberField, SelectField, TextField } from "../ui/controls";
import { FormDialog } from "../ui/FormDialog";
import { challengeText } from "./challenge";

const MOST_SHOWN = 40;
type Kind = Extract<Command, { type: "form.take" }>["kind"];
type Creature = { creatureId: string } | { npcId: string };

/** The highest challenge of the beasts that a druid of that level turns into. */
export const wildLimit = (druid: number): number => (druid >= 8 ? 1 : druid >= 4 ? 0.5 : 0.25);

/** What a character has turned into, or the way to turn into something. */
export function Body({ actor, sheet }: { actor: ActorRef; sheet: CharacterSheet }) {
  const { run, isGm } = useTable();
  const [open, setOpen] = useState<"form" | "summon">();
  const { form } = sheet;
  return (
    <div className="section">
      {form ? (
        <p className="body-now">
          <PawPrint aria-hidden />
          <span>
            {t.bodies.now(form.name)} <small>{t.bodies.kinds[form.kind]}</small>
          </span>
          <Button onClick={() => run({ type: "form.leave", characterId: actor.id })}>
            <Undo2 aria-hidden />
            {t.bodies.leave}
          </Button>
        </p>
      ) : null}
      <div className="button-row">
        <Button onClick={() => setOpen("form")}>
          <PawPrint aria-hidden />
          {t.bodies.take}
        </Button>
        {isGm ? <SummonButton onClick={() => setOpen("summon")} /> : null}
      </div>
      {open === "form" ? <FormTaker characterId={actor.id} onClose={() => setOpen(undefined)} /> : null}
      {open === "summon" ? <Summoner by={actor} onClose={() => setOpen(undefined)} /> : null}
    </div>
  );
}

export function SummonButton({ onClick }: { onClick(): void }) {
  return (
    <Button kind="gm" onClick={onClick}>
      <Sparkles aria-hidden />
      {t.bodies.summon}
    </Button>
  );
}

function FormTaker({ characterId, onClose }: { characterId: string; onClose(): void }) {
  const { entries, isGm, run } = useTable();
  const { classes } = entries.get(`character:${characterId}`) as Character;
  const druid = classes.find(({ classId }) => classId === "druid")?.level ?? 0;
  const [kind, setKind] = useState<Kind>(druid >= 2 ? "wild-shape" : "polymorph");
  const [creature, setCreature] = useState<Creature>();
  const [keeper, setKeeper] = useState<string>();
  const [showsAll, setShowsAll] = useState(false);
  const keepers = isGm ? concentrating(entries) : [];
  const [ref] = keepers.filter(({ value }) => value === keeper);
  const isWild = kind === "wild-shape" && !showsAll;
  return (
    <FormDialog
      title={t.bodies.title}
      action={t.bodies.turn}
      isReady={creature !== undefined}
      onSubmit={() =>
        creature &&
        run({
          type: "form.take",
          characterId,
          kind,
          ...creature,
          ...(kind === "polymorph" && ref ? { keptBy: ref.actor } : {}),
        })
      }
      onClose={onClose}
    >
      <SelectField
        label={t.bodies.how}
        value={kind}
        required
        choices={(["wild-shape", "polymorph"] as const).map((one) => [one, t.bodies.kinds[one]] as const)}
        onChange={(next) => next && setKind(next)}
      />
      <p className="field-hint">{t.bodies.hints[kind]}</p>
      {kind === "polymorph" && keepers.length ? (
        <SelectField
          label={t.bodies.keptBy}
          value={keeper}
          empty={t.bodies.nobody}
          choices={keepers.map(({ value, name }) => [value, name] as const)}
          onChange={setKeeper}
        />
      ) : null}
      {kind === "wild-shape" ? (
        <CheckField
          label={t.bodies.all(challengeText(wildLimit(druid)))}
          checked={showsAll}
          onChange={setShowsAll}
        />
      ) : null}
      <CreaturePicker
        chosen={creature}
        onChoose={setCreature}
        beasts={kind === "wild-shape" || !isGm}
        {...(isWild ? { most: wildLimit(druid) } : {})}
      />
    </FormDialog>
  );
}

export function Summoner({ by, onClose }: { by: ActorRef; onClose(): void }) {
  const { entries, scene, tokens, center, run } = useTable();
  const [creature, setCreature] = useState<Creature>();
  const [count, setCount] = useState<number>();
  const [name, setName] = useState<string>();
  const [lasts, setLasts] = useState(true);
  const caller = entries.get(`${by.kind}:${by.id}`) as Character | Npc | undefined;
  const token = tokens.find(({ actor }) => actor?.kind === by.kind && actor.id === by.id);
  const at = token?.position ?? center.current;
  return (
    <FormDialog
      title={t.bodies.summonFor(caller?.name ?? "")}
      action={t.bodies.summonNow}
      isReady={creature !== undefined && scene !== undefined}
      onSubmit={() =>
        scene &&
        creature &&
        run({
          type: "creature.summon",
          ...creature,
          by,
          count: count ?? 1,
          ...(name?.trim() ? { name: name.trim() } : {}),
          sceneId: scene.id,
          at: { x: Math.max(0, at.x), y: Math.max(0, at.y) },
          ...(lasts ? { concentration: true } : {}),
        })
      }
      onClose={onClose}
    >
      <p className="field-hint">{by.kind === "character" ? t.bodies.obeys : t.bodies.obeysGm}</p>
      <div className="fields fields-pair">
        <NumberField label={t.bodies.count} value={count ?? 1} min={1} max={20} onChange={setCount} />
        <TextField label={t.bodies.name} value={name} onChange={setName} maxLength={120} />
      </div>
      <CheckField label={t.bodies.lasts} checked={lasts} onChange={setLasts} />
      <CreaturePicker chosen={creature} onChoose={setCreature} />
    </FormDialog>
  );
}

/** Whoever keeps a spell going now. */
function concentrating(entries: ReturnType<typeof useTable>["entries"]) {
  return (["character", "npc"] as const).flatMap((kind) =>
    listOf<Character | Npc>(entries, kind)
      .filter(({ concentration }) => concentration)
      .map(({ id, name, concentration }) => ({
        value: `${kind}:${id}`,
        name: `${name} (${concentration?.name})`,
        actor: { kind, id } as ActorRef,
      })),
  );
}

/** Creatures of the manual, and those that the GM made. */
function CreaturePicker({
  chosen,
  onChoose,
  beasts = false,
  most = 30,
}: {
  chosen: Creature | undefined;
  onChoose(creature: Creature): void;
  beasts?: boolean;
  /** The highest challenge. */
  most?: number;
}) {
  const { entries, isGm } = useTable();
  const { creatures, failed } = useCreatures(true);
  const [search, setSearch] = useState<string>();
  if (failed) return <p className="warning">{t.prepare.bestiaryFailed}</p>;
  if (!creatures) return <p role="status">{t.catalog.loading}</p>;

  const isFit = (one: { name: string; creatureType?: string | undefined; challengeRating?: number | undefined }) =>
    (one.challengeRating ?? 0) <= most &&
    (!beasts || ["beasts", "dinosaurs"].includes(shelfOf(one))) &&
    matchesSearch(`${one.name} ${one.creatureType ?? ""}`, search ?? "");
  const own = isGm ? listOf<Npc>(entries, "npc").filter((npc) => !npc.master && !npc.keptBy && isFit(npc)).sort(byName) : [];
  const found = [
    ...own.map((npc) => ({ key: `npc:${npc.id}`, creature: { npcId: npc.id }, of: npc })),
    ...creatures
      .filter(isFit)
      .map((one) => ({ key: one.id, creature: { creatureId: one.id }, of: one })),
  ];
  const now = chosen && ("npcId" in chosen ? `npc:${chosen.npcId}` : chosen.creatureId);
  return (
    <>
      <TextField label={t.bestiary.search} value={search} onChange={setSearch} placeholder={t.search} />
      <p className="field-hint" role="status">
        {t.found(found.length, MOST_SHOWN)}
      </p>
      <ul className="creature-choices">
        {found.slice(0, MOST_SHOWN).map(({ key, creature, of }) => (
          <li key={key}>
            <button type="button" aria-pressed={now === key} onClick={() => onChoose(creature)}>
              <span>{of.name}</span>
              <small>
                {[of.creatureType, t.sheet.challenge(challengeText(of.challengeRating ?? 0))]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
