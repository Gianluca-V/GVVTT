import { MapPin, Pencil, Sparkles } from "lucide-react";
import { useState } from "react";
import { t } from "../i18n";
import { Section } from "../sheet/parts";
import { byName, listOf } from "../table/model";
import { useTable } from "../table/session";
import { Button, IconButton } from "../ui/controls";
import { Folders } from "../ui/folders";
import { type Encounter, encounterCommand, xpOf } from "./encounter";
import { ExperienceDialog } from "./GroupPanel";
import { DifficultyLine } from "./StoryEditors";

export function Encounters() {
  const { entries, scene, tokens, center, run, choose, edit } = useTable();
  const [giving, setGiving] = useState<number>();
  const encounters = listOf<Encounter>(entries, "encounter").sort(byName);
  const place = async ({ groups }: Encounter) => {
    if (!scene) return;
    const { command, tokenIds } = encounterCommand(entries, scene, tokens, groups, center.current);
    // Chosen together, so that the next thing can be to roll their initiative.
    if (command.entities.length && (await run(command))) choose(tokenIds);
  };
  return (
    <Section title={t.story.encounters} closed>
      {encounters.length ? (
        <Folders items={encounters}>
          {(some) =>
            some.map((encounter) => {
              const { id, name, groups, notes } = encounter;
              return (
                <article key={id} className="deck">
                  <div className="section-head">
                    <h3>{name}</h3>
                    <IconButton
                      label={`${t.prepare.place}: ${name}`}
                      disabled={!scene || !groups.length}
                      onClick={() => place(encounter)}
                    >
                      <MapPin aria-hidden />
                    </IconButton>
                    <IconButton
                      label={`${t.story.giveXp}: ${name}`}
                      disabled={!groups.length}
                      onClick={() => setGiving(xpOf(groups, entries))}
                    >
                      <Sparkles aria-hidden />
                    </IconButton>
                    <IconButton label={`${t.edit}: ${name}`} onClick={() => edit({ kind: "encounter", id })}>
                      <Pencil aria-hidden />
                    </IconButton>
                  </div>
                  <DifficultyLine groups={groups} />
                  {notes ? <p className="prose">{notes}</p> : null}
                </article>
              );
            })
          }
        </Folders>
      ) : (
        <p className="empty">{t.story.noEncounters}</p>
      )}
      <Button onClick={() => edit({ kind: "encounter" })}>{t.story.newEncounter}</Button>
      {giving === undefined ? null : (
        <ExperienceDialog total={giving} onClose={() => setGiving(undefined)} />
      )}
    </Section>
  );
}
