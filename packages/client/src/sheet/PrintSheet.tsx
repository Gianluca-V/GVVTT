import {
  ABILITIES,
  type Character,
  type CharacterSheet,
  SKILL_ABILITY,
  SKILLS,
  unarmedAttack,
  weaponAttack,
} from "@gvvtt/rules";
import { type ReactNode, useEffect } from "react";
import { createPortal } from "react-dom";
import { t } from "../i18n";
import { explainStat, signed } from "../rolls/explain";
import { useTable } from "../table/session";
import { assetUrl } from "../ui/controls";
import { damageText } from "./parts";

/** Opens the print dialog of the browser with a sheet on paper, and leaves when it closes. */
export function PrintSheet({ onClose, ...props }: PaperProps & { onClose(): void }) {
  useEffect(() => {
    addEventListener("afterprint", onClose);
    // Later, so that the paper is already in the page.
    const timer = setTimeout(() => print(), 50);
    return () => {
      clearTimeout(timer);
      removeEventListener("afterprint", onClose);
    };
  }, [onClose]);
  return createPortal(<Paper {...props} />, document.body);
}

interface PaperProps {
  character: Character;
  sheet: CharacterSheet;
  lines: readonly string[];
}

const COINS = ["pp", "gp", "ep", "sp", "cp"] as const;

export function Paper({ character, sheet, lines }: PaperProps) {
  const { content } = useTable();
  const feats = character.feats.flatMap((id) => content.feats.get(id) ?? []);
  const attacks = [
    ...sheet.weapons.map(({ entryId, item }) => ({ name: item.name, attack: weaponAttack(sheet, entryId) })),
    { name: t.sheet.unarmed, attack: unarmedAttack(sheet) },
  ];
  const levels = [...new Set(sheet.spells.map(({ spell }) => spell.level))].sort((a, b) => a - b);
  const boxes = [
    [t.sheet.ac, sheet.ac.total],
    [t.sheet.hp, `____ / ${sheet.maxHp.total}`],
    [t.sheet.initiative, explainStat(sheet.initiative).text],
    [t.sheet.speed, t.feet(sheet.speed)],
    [t.sheet.proficiency, signed(sheet.proficiencyBonus)],
    [t.sheet.passive, sheet.passivePerception],
    ...(sheet.darkvision ? [[t.sheet.darkvision, t.feet(sheet.darkvision)] as const] : []),
    [
      t.sheet.hitDice,
      character.classes.map(({ classId, level }) => `${level}d${content.classes.get(classId)?.hitDie ?? "?"}`).join(" + "),
    ],
  ] as const;
  // What only the GM knows never goes on paper.
  const story = [
    [t.character.languages, character.languages.join(", ")],
    [t.character.tools, character.tools.join(", ")],
    [t.character.alignment, character.alignment],
    [t.character.age, character.age],
    [t.character.appearance, character.appearance],
    [t.character.personality, character.personality],
    [t.character.ideals, character.ideals],
    [t.character.bonds, character.bonds],
    [t.character.flaws, character.flaws],
    [t.character.backstory, character.backstory],
    [t.character.notes, character.notes],
  ].filter(([, text]) => text);

  return (
    <article className="print-sheet">
      <header>
        {character.portrait ? <img src={assetUrl(character.portrait)} alt="" /> : null}
        <div>
          <h1>{character.name}</h1>
          {lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      </header>
      <dl className="print-boxes">
        {boxes.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value || "—"}</dd>
          </div>
        ))}
      </dl>
      <div className="print-columns">
        <Part title={t.sheet.abilities}>
          <table>
            <thead>
              <tr>
                <th />
                <th />
                <th>{t.sheet.check}</th>
                <th>{t.sheet.save}</th>
              </tr>
            </thead>
            <tbody>
              {ABILITIES.map((ability) => (
                <tr key={ability}>
                  <th scope="row">{t.abilities[ability]}</th>
                  <td>{sheet.abilities[ability].score}</td>
                  <td>{explainStat(sheet.checks[ability]).text}</td>
                  <td>{explainStat(sheet.saves[ability]).text}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Part>
        <Part title={t.sheet.skills}>
          <table>
            <tbody>
              {[...SKILLS]
                .sort((a, b) => t.skills[a].localeCompare(t.skills[b]))
                .map((skill) => (
                  <tr key={skill}>
                    <th scope="row">
                      {t.skills[skill]} <small>{t.abilityCodes[SKILL_ABILITY[skill]]}</small>
                    </th>
                    <td>{explainStat(sheet.skills[skill]).text}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </Part>
        <Part title={t.sheet.attacks}>
          <table>
            <tbody>
              {attacks.map(({ name, attack }, index) => (
                <tr key={index}>
                  <th scope="row">{name}</th>
                  <td>{explainStat(attack.toHit).text}</td>
                  <td>{damageText(attack.damage)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Part>
        {character.resources.length ? (
          <Part title={t.sheet.resources}>
            <ul>
              {character.resources.map(({ id, name, max }) => (
                <li key={id}>
                  {name}: {max > 12 ? `____ / ${max}` : "☐".repeat(max)}
                </li>
              ))}
            </ul>
          </Part>
        ) : null}
        {sheet.spells.length || sheet.spellcasting.length ? (
          <Part title={t.sheet.spells}>
            {sheet.spellcasting.map(({ classId, saveDc, attack }) => (
              <p key={classId}>
                {content.classes.get(classId)?.name ?? classId}: {t.sheet.spellDc} {saveDc.total},{" "}
                {t.sheet.spellAttack} {explainStat(attack).text}
              </p>
            ))}
            {levels.map((level) => (
              <p key={level}>
                <strong>
                  {level ? t.sheet.spellLevel(level) : t.sheet.cantrips}
                  {level ? ` ${"☐".repeat(sheet.spellSlots[level - 1] ?? 0)}` : ""}
                </strong>{" "}
                {sheet.spells
                  .filter(({ spell }) => spell.level === level)
                  .map(({ spell, prepared }) => (level && !prepared ? `(${spell.name})` : spell.name))
                  .sort((a, b) => a.localeCompare(b))
                  .join(", ")}
              </p>
            ))}
            {sheet.pactMagic ? (
              <p>
                <strong>{t.sheet.pactSlots(sheet.pactMagic.level)}</strong> {"☐".repeat(sheet.pactMagic.slots)}
              </p>
            ) : null}
          </Part>
        ) : null}
        <Part title={t.sheet.inventory}>
          <ul>
            {character.inventory.map(({ id, itemId, quantity }) => (
              <li key={id}>
                {quantity === 1 ? "" : `${quantity} × `}
                {content.items.get(itemId)?.name ?? itemId}
              </li>
            ))}
          </ul>
          <p>{COINS.map((coin) => `${character.currency[coin]} ${t.sheet.currency[coin]}`).join(" · ")}</p>
        </Part>
        {sheet.features.length || feats.length ? (
          <Part title={t.sheet.features}>
            {[...sheet.features, ...feats].map(({ id, name, description }, index) => (
              <section key={`${id}-${index}`} className="print-text">
                <h3>{name}</h3>
                <p>{description}</p>
              </section>
            ))}
          </Part>
        ) : null}
        {story.length ? (
          <Part title={t.sheet.story}>
            {story.map(([label, text]) => (
              <section key={label} className="print-text">
                <h3>{label}</h3>
                <p>{text}</p>
              </section>
            ))}
          </Part>
        ) : null}
      </div>
    </article>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
