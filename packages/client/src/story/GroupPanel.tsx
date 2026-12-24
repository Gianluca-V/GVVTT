import { levelForExperience } from "@gvvtt/rules";
import type { EntityOf } from "@gvvtt/server";
import { BedDouble, Dices, EyeOff, Pencil, Sparkles } from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import { ModulePanels } from "../platform/Modules";
import { Section } from "../sheet/parts";
import { byName, type Campaign, listOf } from "../table/model";
import { PeopleSection } from "../table/People";
import { useTable } from "../table/session";
import { Button, CheckField, choicesOf, IconButton, NumberField, SelectField, ToggleSet } from "../ui/controls";
import { Folders } from "../ui/folders";
import { FormDialog } from "../ui/FormDialog";
import { CalendarSection } from "./CalendarSection";
import { Clocks } from "./Clocks";
import { ContainerView, type SeenContainer } from "./ContainerView";
import { DeckView, type SeenDeck } from "./DeckView";
import { Records } from "./Records";
import { OpenToggle } from "./OpenToggle";
import { type Member, useParty } from "./party";

type RandomTable = Pick<EntityOf<"random-table">, "id" | "name"> & Partial<EntityOf<"random-table">>;

/** What everybody shares: the days, who they are, what they carry and the cards on the table. */
export function GroupPanel() {
  const { isGm } = useTable();
  return (
    <div className="prepare">
      <PeopleSection />
      <CalendarSection />
      <Clocks />
      <Members />
      <Containers />
      <Tables />
      <Decks />
      <Records />
      <ModulePanels />
      {isGm ? null : <p className="field-hint">{t.story.groupHint}</p>}
    </div>
  );
}

function Members() {
  const { isGm, openSheet, controls } = useTable();
  const party = useParty();
  const [dialog, setDialog] = useState<"xp" | "rest">();
  const close = () => setDialog(undefined);
  const languages = [...new Set(party.flatMap((member) => member.languages))].sort((a, b) =>
    a.localeCompare(b),
  );
  return (
    <Section title={t.story.party}>
      {party.length ? (
        <div className="text-table">
          <table className="party">
            <thead>
              <tr>
                <th>{t.name}</th>
                <th title={t.skills.perception}>{t.story.passives.perception}</th>
                <th title={t.skills.insight}>{t.story.passives.insight}</th>
                <th title={t.skills.investigation}>{t.story.passives.investigation}</th>
              </tr>
            </thead>
            <tbody>
              {party.map((member) => (
                <tr key={member.id}>
                  <td>
                    {controls({ kind: "character", id: member.id }) ? (
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => openSheet({ kind: "character", id: member.id })}
                      >
                        {member.name}
                      </button>
                    ) : (
                      member.name
                    )}
                    <small> {levelText(member)}</small>
                  </td>
                  <td>{member.passives.perception}</td>
                  <td>{member.passives.insight}</td>
                  <td>{member.passives.investigation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">{t.story.noMembers}</p>
      )}
      {languages.length ? <p className="facts">{t.story.languages(languages.join(", "))}</p> : null}
      {isGm && party.length ? (
        <div className="button-row">
          <Button onClick={() => setDialog("xp")}>
            <Sparkles aria-hidden />
            {t.story.giveXp}
          </Button>
          <Button onClick={() => setDialog("rest")}>
            <BedDouble aria-hidden />
            {t.story.partyRest}
          </Button>
        </div>
      ) : null}
      {dialog === "xp" ? <ExperienceDialog onClose={close} /> : null}
      {dialog === "rest" ? <RestDialog onClose={close} /> : null}
    </Section>
  );
}

const levelText = ({ level, experience }: Member): string =>
  experience === undefined
    ? t.sheet.level(level)
    : `${t.sheet.level(level)} · ${t.story.xp(experience)}`;

/** The whole group rests at once, and the hours of the campaign go by. */
function RestDialog({ onClose }: { onClose(): void }) {
  const { entries, run } = useTable();
  const party = useParty();
  const [rest, setRest] = useState<"short" | "long">("long");
  const [chosen, setChosen] = useState(party.map(({ id }) => id));
  const counts = (entries.get("campaign:main") as Campaign | undefined)?.time !== undefined;
  const [takesTime, setTakesTime] = useState(counts);
  return (
    <FormDialog
      title={t.story.partyRest}
      action={t.story.restNow}
      isReady={chosen.length > 0}
      onSubmit={() => run({ type: "party.rest", characterIds: chosen, rest, takesTime })}
      onClose={onClose}
    >
      <SelectField
        label={t.story.restKind}
        value={rest}
        choices={choicesOf({ short: t.sheet.shortRest, long: t.sheet.longRest })}
        onChange={(next) => next && setRest(next)}
        required
      />
      <ToggleSet
        label={t.story.party}
        choices={party.map(({ id, name }) => [id, name] as const)}
        chosen={chosen}
        onChange={setChosen}
      />
      {counts ? (
        <CheckField label={t.story.restTime[rest]} checked={takesTime} onChange={setTakesTime} />
      ) : null}
    </FormDialog>
  );
}

/** Shares some experience among the characters, and tells who can go up a level. */
export function ExperienceDialog({ total = 0, onClose }: { total?: number; onClose(): void }) {
  const { run } = useTable();
  const party = useParty();
  const [amount, setAmount] = useState<number | undefined>(total || undefined);
  const [chosen, setChosen] = useState(party.map(({ id }) => id));
  const each = Math.floor((amount ?? 0) / Math.max(1, chosen.length));
  const rising = party.filter(
    ({ id, level, experience = 0 }) =>
      chosen.includes(id) && level < 20 && levelForExperience(experience + each) > level,
  );
  return (
    <FormDialog
      title={t.story.giveXp}
      action={t.story.give}
      isReady={each > 0 && chosen.length > 0}
      onSubmit={() => run({ type: "party.experience", characterIds: chosen, experience: each })}
      onClose={onClose}
    >
      <NumberField label={t.story.totalXp} value={amount} onChange={setAmount} min={0} max={1_000_000} />
      <ToggleSet
        label={t.story.party}
        choices={party.map(({ id, name }) => [id, name] as const)}
        chosen={chosen}
        onChange={setChosen}
      />
      <p>{t.story.eachOne(each)}</p>
      {rising.length ? <p className="facts">{t.story.rising(rising.map(({ name }) => name).join(", "))}</p> : null}
    </FormDialog>
  );
}

function Containers() {
  const { entries, isGm, edit } = useTable();
  const containers = listOf<SeenContainer>(entries, "container").sort(byName);
  return (
    <Section title={t.story.containers}>
      {containers.length ? (
        <Folders items={containers}>
          {(some) =>
            some.map((container) => (
              <details key={container.id} className={isGm && !container.open ? "entry entry-gm" : "entry"}>
                <summary>
                  {container.name}
                  <small>{t.story.uses[container.use]}</small>
                </summary>
                <ContainerView container={container} />
              </details>
            ))
          }
        </Folders>
      ) : (
        <p className="empty">{isGm ? t.story.noContainers : t.story.nothingOpen}</p>
      )}
      {isGm ? <Button onClick={() => edit({ kind: "container" })}>{t.story.newContainer}</Button> : null}
    </Section>
  );
}

function Tables() {
  const { entries, isGm, edit, run, isWatching } = useTable();
  const tables = listOf<RandomTable>(entries, "random-table").sort(byName);
  if (!isGm && !tables.length) return null;
  const roll = (tableId: string, secret?: true) =>
    run({ type: "table.roll", tableId, ...(secret ? { secret } : {}) });
  return (
    <Section title={t.story.tables}>
      {tables.length ? (
        <Folders items={tables}>
          {(some) => (
            <ul className="rows">
              {some.map(({ id, name, open }) => (
                <li key={id}>
                  <button
                    type="button"
                    className="row-name"
                    disabled={isWatching}
                    title={t.story.rollTable}
                    onClick={() => roll(id)}
                  >
                    <Dices aria-hidden className="row-icon" /> {name}
                  </button>
                  {isGm ? (
                    <>
                      <IconButton label={`${t.story.rollSecretly}: ${name}`} onClick={() => roll(id, true)}>
                        <EyeOff aria-hidden />
                      </IconButton>
                      <OpenToggle kind="random-table" id={id} name={name} open={open} />
                      <IconButton
                        label={`${t.edit}: ${name}`}
                        onClick={() => edit({ kind: "random-table", id })}
                      >
                        <Pencil aria-hidden />
                      </IconButton>
                    </>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Folders>
      ) : (
        <p className="empty">{t.story.noTables}</p>
      )}
      {isGm ? <Button onClick={() => edit({ kind: "random-table" })}>{t.story.newTable}</Button> : null}
    </Section>
  );
}

function Decks() {
  const { entries, isGm, edit } = useTable();
  const decks = listOf<SeenDeck>(entries, "deck").sort(byName);
  if (!isGm && !decks.length) return null;
  return (
    <Section title={t.story.decks}>
      {decks.length ? null : <p className="empty">{t.story.noDecks}</p>}
      {decks.map((deck) => (
        <DeckView key={deck.id} deck={deck} />
      ))}
      {isGm ? <Button onClick={() => edit({ kind: "deck" })}>{t.story.newDeck}</Button> : null}
    </Section>
  );
}
