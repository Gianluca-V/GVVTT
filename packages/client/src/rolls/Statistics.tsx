import type { DiceStatistics } from "@gvvtt/server";
import { useEffect, useState } from "react";
import { t } from "../i18n";
import { listOf, type SeenPlayer } from "../table/model";
import { useTable } from "../table/session";
import { Dialog } from "../ui/Dialog";

/** What the faces of a d20 say together. */
export function readFaces(faces: readonly number[]) {
  const count = faces.reduce((sum, times) => sum + times, 0);
  const sum = faces.reduce((total, times, index) => total + times * (index + 1), 0);
  return { count, average: count ? sum / count : 0, most: Math.max(1, ...faces) };
}

/** How the d20s of each one have fallen, for when somebody swears that theirs are cursed. */
export function StatisticsDialog({ onClose }: { onClose(): void }) {
  const { entries, run } = useTable();
  const [people, setPeople] = useState<DiceStatistics[]>();
  useEffect(() => {
    let isHere = true;
    void run<{ people: DiceStatistics[] }>({ type: "dice.statistics" }).then((result) => {
      if (isHere) setPeople(result?.people ?? []);
    });
    return () => {
      isHere = false;
    };
  }, [run]);
  const names = new Map(listOf<SeenPlayer>(entries, "player").map(({ id, name }) => [id, name]));
  return (
    <Dialog title={t.statistics.title} onClose={onClose} narrow>
      <div className="form-body">
        {people?.length === 0 ? <p className="empty">{t.statistics.none}</p> : null}
        {people?.map(({ playerId, faces }) => {
          const { count, average, most } = readFaces(faces);
          const name = playerId === undefined ? "GM" : (names.get(playerId) ?? t.statistics.gone);
          return (
            <section key={playerId ?? ":gm"} className="tally-of-dice">
              <h3>{name}</h3>
              <p className="facts">
                {t.statistics.line(count, average.toFixed(1), faces[19] ?? 0, faces[0] ?? 0)}
              </p>
              <ol className="die-faces" aria-label={t.statistics.faces}>
                {faces.map((times, index) => (
                  <li key={index} title={t.statistics.times(index + 1, times)}>
                    <i style={{ height: `${(times / most) * 100}%` }} />
                    <span>{index + 1}</span>
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>
    </Dialog>
  );
}
