import { type Character, spellLimits, spellsOfClass } from "@gvvtt/rules";
import { useState } from "react";
import { t } from "../i18n";
import { useTable } from "../table/session";
import { Button, CheckField, SelectField } from "../ui/controls";
import { Dialog } from "../ui/Dialog";
import { useActorPatch } from "./parts";
import { Count, SpellPicker } from "./SpellPicker";

/** Every spell of a character: which ones it knows and which it has ready. */
export function Spellbook({ character, onClose }: { character: Character; onClose(): void }) {
  const { content, ask, failure } = useTable();
  const patch = useActorPatch({ kind: "character", id: character.id });
  const casters = character.classes.flatMap(({ classId, level }) => {
    const definition = content.classes.get(classId);
    const limits = definition && spellLimits(definition, level);
    return definition && limits ? [{ definition, limits }] : [];
  });
  const [classId, setClassId] = useState(casters[0]?.definition.id);
  const [everything, setEverything] = useState(casters.length === 0);
  const [spells, setSpells] = useState(character.spells);
  const caster = casters.find(({ definition }) => definition.id === classId);
  const { limits } = caster ?? {};

  const offered = [...content.spells.values()].filter(
    ({ id, classes, level }) =>
      everything ||
      spells.some(({ spellId }) => spellId === id) ||
      (limits && level <= limits.maxLevel && classes.some((one) => limits.lists.includes(one))),
  );
  const own = classId ? spellsOfClass({ ...character, spells }, content, classId) : [];
  const leveled = own.filter(({ level }) => level > 0);
  const isReady = (id: string) => spells.some(({ spellId, prepared }) => spellId === id && prepared);
  const ready = leveled.filter(({ id }) => isReady(id)).length;

  const isTouched = JSON.stringify(spells) !== JSON.stringify(character.spells);
  const close = async () => {
    if (!isTouched || (await ask({ title: t.unsaved, action: t.discard }))) onClose();
  };
  const lost = character.spells.filter(
    (before) => !spells.some(({ spellId }) => spellId === before.spellId),
  );
  const save = async () => {
    if (!isTouched) return onClose();
    const names = lost.map(({ spellId }) => content.spells.get(spellId)?.name ?? spellId);
    const isSure =
      !lost.length || (await ask({ title: t.removal.take(names.join(", ")), action: t.save }));
    if (isSure && (await patch({ spells }))) onClose();
  };

  return (
    <Dialog title={t.spellbook.title(character.name)} onClose={close}>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div className="form-body">
          {casters.length > 1 ? (
            <SelectField
              label={t.character.class}
              value={classId}
              onChange={(next) => next && setClassId(next)}
              choices={casters.map(({ definition: { id, name } }) => [id, name] as const)}
            />
          ) : null}
          {limits ? (
            <p className="counts" role="status">
              <Count label={t.sheet.cantrips} count={own.length - leveled.length} of={limits.cantrips} />
              {limits.hasBook ? <Count label={t.spellbook.inBook} count={leveled.length} /> : null}
              <Count label={t.spellbook.prepared} count={ready} of={limits.prepared} />
            </p>
          ) : null}
          <p className="field-hint">{limits?.hasBook ? t.spellbook.bookHint : t.spellbook.hint}</p>
          <SpellPicker
            spells={offered}
            isChosen={(id) => spells.some(({ spellId }) => spellId === id)}
            onToggle={({ id, level }, on) => {
              if (!on) return setSpells(spells.filter(({ spellId }) => spellId !== id));
              // Taking it out and back again must not change anything else about it.
              const before = character.spells.find(({ spellId }) => spellId === id);
              const prepared = level === 0 || !limits?.hasBook || ready < (limits.prepared ?? 0);
              setSpells([
                ...spells,
                before ?? { spellId: id, prepared, ...(classId ? { classId } : {}) },
              ]);
            }}
            {...(limits?.hasBook
              ? {
                  extra: ({ id, level }: { id: string; level: number }) =>
                    level === 0 ? null : (
                      <CheckField
                        label={t.sheet.prepared}
                        checked={isReady(id)}
                        onChange={(prepared) =>
                          setSpells(
                            spells.map((one) => (one.spellId === id ? { ...one, prepared } : one)),
                          )
                        }
                      />
                    ),
                }
              : {})}
          />
          <CheckField label={t.spellbook.everything} checked={everything} onChange={setEverything} />
        </div>
        {failure ? (
          <p className="form-failure" role="alert">
            {failure}
          </p>
        ) : null}
        <footer className="form-foot">
          <Button onClick={close}>{t.cancel}</Button>
          <Button type="submit" kind="primary">
            {t.save}
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}
