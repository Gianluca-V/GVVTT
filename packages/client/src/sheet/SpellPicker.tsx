import { matchesSearch, type Spell } from "@gvvtt/rules";
import { type ReactNode, useState } from "react";
import { spellFacts } from "../catalog/facts";
import { t } from "../i18n";
import { Button, CheckField, SelectField, TextField } from "../ui/controls";

const PAGE = 40;

/** Spells to choose from, with the text of each one at hand. */
export function SpellPicker({
  spells,
  isChosen,
  onToggle,
  extra,
}: {
  spells: readonly Spell[];
  isChosen(id: string): boolean;
  onToggle(spell: Spell, on: boolean): void;
  /** Something more to choose about a chosen spell. */
  extra?(spell: Spell): ReactNode;
}) {
  const [search, setSearch] = useState<string>();
  const [level, setLevel] = useState<string>();
  const [shown, setShown] = useState(PAGE);
  const levels = [...new Set(spells.map((spell) => spell.level))].sort((a, b) => a - b);
  const found = spells
    .filter((spell) => level === undefined || String(spell.level) === level)
    .filter((spell) => matchesSearch(`${spell.name} ${t.schools[spell.school]}`, search ?? ""))
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  return (
    <div className="spell-picker">
      <div className="fields">
        <TextField label={t.catalog.search} value={search} onChange={setSearch} placeholder={t.search} />
        {levels.length > 1 ? (
          <SelectField
            label={t.character.level}
            value={level}
            onChange={setLevel}
            choices={levels.map((one) => [String(one), nameOfLevel(one)] as const)}
            empty={t.catalog.any}
          />
        ) : null}
      </div>
      <p className="field-hint" role="status">
        {t.found(found.length, shown)}
      </p>
      <ul className="spell-choices">
        {found.slice(0, shown).map((spell) => {
          const chosen = isChosen(spell.id);
          return (
            <li key={spell.id} className={chosen ? "spell-chosen" : ""}>
              <CheckField
                label={spell.name}
                checked={chosen}
                onChange={(on) => onToggle(spell, on)}
              />
              {chosen ? extra?.(spell) : null}
              <details>
                <summary>{spellFacts({ ...spell, components: "", duration: "" })}</summary>
                <p className="facts">{[spell.components, spell.duration].filter(Boolean).join(" · ")}</p>
                <p className="prose">{spell.description}</p>
              </details>
            </li>
          );
        })}
      </ul>
      {found.length > shown ? (
        <Button onClick={() => setShown(shown + PAGE)}>{t.log.more}</Button>
      ) : null}
    </div>
  );
}

export const nameOfLevel = (level: number) =>
  level === 0 ? t.sheet.cantrips : t.sheet.spellLevel(level);

/** How many are chosen out of those that there should be. */
export function Count({ label, count, of }: { label: string; count: number; of?: number | undefined }) {
  const state = of === undefined || count === of ? "" : count > of ? "count-over" : "count-short";
  return (
    <span className={`count ${state}`}>
      {label} <b>{of === undefined ? count : t.level.count(count, of)}</b>
    </span>
  );
}
