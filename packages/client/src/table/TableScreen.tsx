import { Eye, Pause, TriangleAlert, X } from "lucide-react";
import { Details } from "../catalog/Details";
import { Editor } from "../editors/Editor";
import { t } from "../i18n";
import { CombatStrip } from "../map/CombatStrip";
import { MapView } from "../map/MapView";
import { LegendaryBar } from "../map/LegendaryBar";
import { ApplyDialog } from "../rolls/ApplyDialog";
import { LatestRoll } from "../rolls/LatestRoll";
import { RealDiceDialog } from "../rolls/RealDice";
import { Requests } from "../rolls/Requests";
import { IconButton } from "../ui/controls";
import { Guard } from "../ui/Guard";
import { Shown } from "../story/ShowDialog";
import { Sounds } from "../sound/Sounds";
import { Faces } from "../voice/Faces";
import { Confirmation } from "./Confirmation";
import { Finders } from "./FindDialog";
import { OwnTurn } from "./OwnTurn";
import { Panel } from "./Panel";
import { PeopleNotices } from "./People";
import { QuickBar } from "./QuickBar";
import { listOf, type SeenPlayer } from "./model";
import { useTable } from "./session";
import { useShortcuts } from "./shortcuts";
import { Welcome } from "./Welcome";

export function TableScreen({ only }: { only?: string | undefined }) {
  const { status, failure, clearFailure, editing, edit, inspected, inspect, entries, isWatching, isPaused } =
    useTable();
  useShortcuts();
  if (status === "unauthorized") return <Welcome rejected />;
  if (status === "connecting") {
    return (
      <main className="welcome">
        <p className="plate welcome-wait" role="status">
          {t.welcome.connecting}
        </p>
      </main>
    );
  }
  const hasMap = only === undefined || only === "map";
  return (
    <div className={only === undefined ? "screen" : "screen screen-part"}>
      {hasMap ? (
      <main className="stage">
        <Guard>
          <CombatStrip />
        </Guard>
        <div className="board">
          <Guard>
            <MapView />
          </Guard>
          <Guard>
            <LegendaryBar />
          </Guard>
          <Guard>
            <Requests />
          </Guard>
          <Faces />
          <Guard>
            <LatestRoll />
          </Guard>
        </div>
        <Guard>
          <QuickBar />
        </Guard>
        <div className="notices">
          {/* The other windows of the same person would repeat it. */}
          {only === undefined && !isWatching ? <Sounds /> : null}
          {isWatching ? (
            <p className="notice" role="status">
              <Eye aria-hidden />
              {t.watching(listOf<SeenPlayer>(entries, "player").find(({ self }) => self)?.name ?? "")}
            </p>
          ) : null}
          <PeopleNotices />
          {only === undefined ? <OwnTurn /> : null}
          {isPaused ? (
            <p className="notice" role="status">
              <Pause aria-hidden />
              {t.pause.on}
            </p>
          ) : null}
          {status === "reconnecting" ? (
            <p className="notice" role="status">
              {t.connection.reconnecting}
            </p>
          ) : null}
          {failure ? (
            <div className="notice notice-failure" role="alert">
              <TriangleAlert aria-hidden />
              <p>{failure}</p>
              <IconButton label={t.close} onClick={clearFailure}>
                <X aria-hidden />
              </IconButton>
            </div>
          ) : null}
        </div>
      </main>
      ) : null}
      {only === "map" ? null : <Panel only={only} />}
      <Guard key={`details:${inspected?.kind}`} onRetry={() => inspect(undefined)}>
        <Details />
      </Guard>
      <Guard key={`${editing?.kind}:${editing?.id}`} onRetry={() => edit(undefined)}>
        <Editor />
      </Guard>
      <ApplyDialog />
      {only === undefined && !isWatching ? <Shown /> : null}
      <Confirmation />
      <RealDiceDialog />
      <Finders />
    </div>
  );
}
