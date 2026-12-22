import type { Monster } from "@gvvtt/rules/bestiary";
import { useState } from "react";
import { useWorkshop } from "../catalog/Details";
import { t } from "../i18n";
import { challengeText } from "../sheet/NpcView";
import { byName } from "../table/model";
import { useTable } from "../table/session";
import { Button, Finder, SelectField } from "../ui/controls";

type Book = typeof import("@gvvtt/rules/bestiary");

/** The creatures of the manual. They travel to the browser only when the GM opens them. */
export function Bestiary() {
  const [book, setBook] = useState<Book | "loading" | "failed">();
  const { inspect } = useTable();
  const workshop = useWorkshop(typeof book === "object");
    const [challenge, setChallenge] = useState<string>();

  if (!book || typeof book === "string") {
    return (
      <>
        <Button
          disabled={book === "loading"}
          onClick={() => {
            setBook("loading");
            import("@gvvtt/rules/bestiary").then(setBook, () => setBook("failed"));
          }}
        >
          {t.prepare.bestiary}
        </Button>
        {book === "failed" ? <p className="warning">{t.prepare.bestiaryFailed}</p> : null}
      </>
    );
  }

  const monsters = [...book.SPANISH_BESTIARY, ...(workshop?.ORIGINAL_CREATURES ?? [])].sort(byName);
  const ratings = [...new Set(monsters.map(({ challengeRating }) => challengeRating))];
  // Its card offers the variants and puts it on the map.
  const add = (creature: Monster) => inspect({ kind: "creature", creature });

  return (
    <div className="bestiary">
      <SelectField
        label={t.npc.challenge}
        value={challenge}
        onChange={setChallenge}
        choices={ratings
          .sort((a, b) => a - b)
          .map((rating) => [String(rating), challengeText(rating)] as const)}
        empty={t.prepare.anyChallenge}
      />
      <Finder
        label={t.prepare.findMonster}
        open={challenge !== undefined}
        choices={monsters
          .filter(({ challengeRating }) => !challenge || String(challengeRating) === challenge)
          .map(
            ({ id, name, creatureType, challengeRating }) =>
              [
                id,
                name,
                `${creatureType} · ${t.sheet.challenge(challengeText(challengeRating))}`,
              ] as const,
          )}
        onPick={(id) => {
          const monster = monsters.find((other) => other.id === id);
          if (monster) add(monster);
        }}
      />
    </div>
  );
}
