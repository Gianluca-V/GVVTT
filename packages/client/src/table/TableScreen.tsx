import { Eye, FlameKindling, Pause, TriangleAlert, X } from "lucide-react";
import { useState } from "react";
import { Details } from "../catalog/Details";
import { Editor } from "../editors/Editor";
import { Home } from "../home/Home";
import { t } from "../i18n";
import { CombatStrip } from "../map/CombatStrip";
import { MapView } from "../map/MapView";
import { LegendaryBar } from "../map/LegendaryBar";
import { ApplyDialog } from "../rolls/ApplyDialog";
import { LatestRoll } from "../rolls/LatestRoll";
import { RealDiceDialog } from "../rolls/RealDice";
import { Requests } from "../rolls/Requests";
import { Button, IconButton } from "../ui/controls";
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

export function TableScreen({ only }: { only?: string | undefined }) {
  const { status, failure, clearFailure, editing, edit, inspected, inspect, entries, isWatching, isPaused, accessKey } =
    useTable();
  useShortcuts();
  if (status === "unauthorized") return <Home refused={accessKey} />;
  // The connection keeps trying, so the table takes its place as soon as the campaign opens.
  if (status === "offline") return <Home waiting={accessKey} />;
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
          {only === undefined ? <ClosedNotice /> : null}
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

/** For the GM of a campaign that nobody else can come into, because it is easy to forget. */
function ClosedNotice() {
  const { isHosted, api, campaign } = useTable();
  const [isHidden, setHidden] = useState(false);
  if (isHosted !== false || isHidden) return null;
  return (
    <div className="notice" role="status">
      <FlameKindling aria-hidden />
      <p>{t.home.closed}</p>
      <Button kind="primary" onClick={() => api.host(campaign, true)}>
        {t.home.host}
      </Button>
      <IconButton label={t.close} onClick={() => setHidden(true)}>
        <X aria-hidden />
      </IconButton>
    </div>
  );
}
