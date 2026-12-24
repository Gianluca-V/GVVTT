import { ABILITIES, type NpcCasting } from "@gvvtt/rules";
import { t } from "../i18n";
import { SpellPicker } from "../sheet/SpellPicker";
import { useTable } from "../table/session";
import { choicesOf, NumberField, SelectField } from "../ui/controls";

const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/** The spells of a creature, when what its text says is not enough. */
export function CastingFields({
  value,
  onChange,
}: {
  value: NpcCasting | undefined;
  onChange(value: NpcCasting | undefined): void;
}) {
  const { content } = useTable();
  if (!value) {
    return (
      <SelectField
        label={t.casting.ability}
        value={undefined}
        empty={t.casting.fromText}
        choices={ABILITIES.map((ability) => [ability, t.abilities[ability]] as const)}
        onChange={(ability) => ability && onChange({ ability, slots: [], spells: [] })}
      />
    );
  }
  const { slots, spells } = value;
  const set = (change: Partial<NpcCasting>) => onChange({ ...value, ...change });
  const without = (field: "saveDc" | "attack", number: number | undefined) => {
    const { [field]: _, ...rest } = value;
    onChange(number === undefined ? rest : { ...rest, [field]: number });
  };
  const change = (id: string, next: Partial<NpcCasting["spells"][number]>) =>
    set({
      spells: spells.map((one) => {
        if (one.spellId !== id) return one;
        const entries = Object.entries({ ...one, ...next }).filter(([, field]) => field !== undefined);
        return Object.fromEntries(entries) as typeof one;
      }),
    });
  return (
    <>
      <div className="fields">
        <SelectField
          label={t.casting.ability}
          value={value.ability}
          empty={t.casting.fromText}
          choices={choicesOf(t.abilities)}
          onChange={(ability) => (ability ? set({ ability }) : onChange(undefined))}
        />
        <NumberField
          label={t.casting.dc}
          value={value.saveDc}
          onChange={(dc) => without("saveDc", dc)}
          min={1}
          max={40}
        />
        <NumberField
          label={t.casting.attack}
          value={value.attack}
          onChange={(attack) => without("attack", attack)}
          min={-20}
          max={40}
        />
      </div>
      <details>
        <summary>{t.casting.slotsTitle}</summary>
        <div className="fields fields-scores">
          {LEVELS.map((level) => (
            <NumberField
              key={level}
              label={t.sheet.spellLevel(level)}
              value={slots[level - 1]}
              onChange={(count) =>
                set({ slots: LEVELS.map((one) => (one === level ? (count ?? 0) : (slots[one - 1] ?? 0))) })
              }
              min={0}
              max={20}
            />
          ))}
        </div>
      </details>
      <SpellPicker
        spells={[...content.spells.values()]}
        isChosen={(id) => spells.some(({ spellId }) => spellId === id)}
        onToggle={({ id }, on) =>
          set({
            spells: on ? [...spells, { spellId: id }] : spells.filter(({ spellId }) => spellId !== id),
          })
        }
        extra={({ id, level }) => {
          const own = spells.find(({ spellId }) => spellId === id);
          return level === 0 ? null : (
            <div className="fields fields-pair">
              <NumberField
                label={t.casting.uses}
                value={own?.uses}
                onChange={(uses) => change(id, { uses })}
                min={1}
                max={20}
              />
              <NumberField
                label={t.casting.slotLevel}
                value={own?.slotLevel}
                onChange={(slotLevel) => change(id, { slotLevel })}
                min={level}
                max={9}
              />
            </div>
          );
        }}
      />
    </>
  );
}
