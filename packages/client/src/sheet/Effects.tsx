import { type Character, CONDITIONS, DAMAGE_TYPES, type DamageType, isFormula } from "@gvvtt/rules";
import type { ActorRef } from "@gvvtt/server";
import { Hourglass, X } from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import { useTable } from "../table/session";
import {
  Button,
  choicesOf,
  IconButton,
  NumberField,
  SelectField,
  TextField,
  ToggleSet,
} from "../ui/controls";
import { FormDialog } from "../ui/FormDialog";
import { Section } from "./parts";

/** What lasts on somebody, and the spell that they keep going. */
export function Effects({
  actor,
  states: { activeEffects = [], concentration },
}: {
  actor: ActorRef;
  states: Partial<Pick<Character, "activeEffects" | "concentration">>;
}) {
  const { run } = useTable();
  const [adding, setAdding] = useState(false);
  return (
    <Section title={t.effects.title} extra={activeEffects.map(({ name }) => name).join(", ")} closed>
      {concentration ? (
        <p className="effect effect-kept">
          <span>{t.effects.concentrating(concentration.name)}</span>
          <Button onClick={() => run({ type: "concentration.set", actor })}>{t.effects.stop}</Button>
        </p>
      ) : null}
      <ul className="effects">
        {activeEffects.map(({ id, name, rounds, turnDamage, conditions = [] }) => (
          <li key={id} className="effect">
            <span>
              <strong>{name}</strong>
              <small>
                {[
                  ...conditions.map((condition) => t.conditions[condition]),
                  turnDamage && `${turnDamage.formula} ${t.damageTypes[turnDamage.type]}`,
                  rounds === undefined ? t.effects.untilRemoved : t.effects.rounds(rounds),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </span>
            <IconButton
              label={t.effects.remove(name)}
              onClick={() => run({ type: "effect.remove", actor, effectId: id })}
            >
              <X aria-hidden />
            </IconButton>
          </li>
        ))}
      </ul>
      <Button onClick={() => setAdding(true)}>
        <Hourglass aria-hidden />
        {t.effects.add}
      </Button>
      {adding ? <EffectDialog actors={[actor]} onClose={() => setAdding(false)} /> : null}
    </Section>
  );
}

const BONUSES = ["attack", "damage", "ac", "save", "check", "speed"] as const;

/** Something of the own making of whoever plays, such as a curse or a potion. */
export function EffectDialog({
  actors = [],
  tokenIds = [],
  onClose,
}: {
  actors?: ActorRef[];
  tokenIds?: string[];
  onClose(): void;
}) {
  const { run } = useTable();
  const [name, setName] = useState<string>();
  const [rounds, setRounds] = useState<number | undefined>(10);
  const [conditions, setConditions] = useState<(typeof CONDITIONS)[number][]>([]);
  const [bonuses, setBonuses] = useState<Partial<Record<(typeof BONUSES)[number], string>>>({});
  const [burn, setBurn] = useState<string>();
  const [type, setType] = useState<DamageType>("fire");
  const isGood = (text: string | undefined) => !text || isFormula(text.replace(/^[+-]/, ""));
  const isReady = Boolean(name?.trim()) && isGood(burn) && Object.values(bonuses).every(isGood);
  return (
    <FormDialog
      title={t.effects.add}
      action={t.add}
      isReady={isReady}
      narrow={false}
      onSubmit={() =>
        run({
          type: "effect.apply",
          actors,
          tokenIds,
          effect: {
            name: name?.trim() ?? "",
            effects: BONUSES.flatMap((target) => {
              const bonus = bonuses[target]?.trim().replace(/^\+/, "");
              return bonus ? [{ target, bonus }] : [];
            }),
            ...(conditions.length ? { conditions } : {}),
            ...(rounds ? { rounds } : {}),
            ...(burn ? { turnDamage: { formula: burn.trim(), type, at: "start" as const } } : {}),
          },
        })
      }
      onClose={onClose}
    >
      <TextField label={t.effects.name} value={name} onChange={setName} maxLength={120} required />
      <NumberField
        label={t.effects.lasts}
        hint={t.effects.lastsHint}
        value={rounds}
        min={1}
        onChange={setRounds}
      />
      <fieldset className="effect-fields">
        <legend>{t.effects.bonuses}</legend>
        {BONUSES.map((target) => (
          <TextField
            key={target}
            label={t.effects.targets[target]}
            value={bonuses[target]}
            placeholder={t.options.bonusHint}
            maxLength={30}
            onChange={(value) => setBonuses({ ...bonuses, [target]: value })}
          />
        ))}
      </fieldset>
      <fieldset className="effect-fields">
        <legend>{t.effects.turnDamage}</legend>
        <TextField label={t.rolls.formula} value={burn} placeholder="1d4" onChange={setBurn} maxLength={30} />
        <SelectField
          label={t.effects.damageType}
          value={type}
          required
          choices={DAMAGE_TYPES.map((one) => [one, t.damageTypes[one]] as const)}
          onChange={(next) => next && setType(next)}
        />
      </fieldset>
      <ToggleSet
        label={t.sheet.conditions}
        choices={choicesOf(t.conditions)}
        chosen={conditions}
        onChange={setConditions}
      />
    </FormDialog>
  );
}
