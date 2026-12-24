import type { EntityOf, ModuleInfo } from "@gvvtt/server";
import { useEffect, useRef, useState } from "react";
import type { ConnectionStatus, LiveConnection } from "../live/connection";
import type { Entries } from "../table/model";
import type { Api } from "./api";
import { Workbench } from "./workbench";

/** Runs the modules that the campaign uses while this page is open. */
export function useWorkbench({
  connection,
  api,
  isGm,
  isWatching,
  entries,
  status,
}: {
  connection: LiveConnection;
  api: Api;
  isGm: boolean;
  isWatching: boolean;
  entries: Entries;
  status: ConnectionStatus;
}): Workbench {
  const role = useRef(isGm);
  role.current = isGm;
  const [workbench] = useState(
    () =>
      new Workbench({
        // The role is known before any module begins.
        get isGm() {
          return role.current;
        },
        entries: () => connection.getSnapshot().entries,
        onChange: connection.subscribe,
        onCue: connection.onCue,
        run: (command) => connection.execute(command),
      }),
  );
  const campaign = entries.get("campaign:main") as Partial<EntityOf<"campaign">> | undefined;
  const wanted = (!isWatching && campaign?.modules?.join(" ")) || "";
  const isReady = status === "online";
  useEffect(() => {
    if (!isReady) return;
    if (!wanted) return workbench.use([]);
    let isOver = false;
    void api.modules().then((all: ModuleInfo[] | undefined) => {
      if (all && !isOver) workbench.use(all.filter(({ id }) => wanted.split(" ").includes(id)));
    });
    return () => {
      isOver = true;
    };
  }, [api, isReady, wanted, workbench]);
  useEffect(() => () => workbench.close(), [workbench]);
  return workbench;
}
