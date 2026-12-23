import { useEffect, useState } from "react";
import { LiveConnection } from "./live/connection";
import { linkCampaign, linkKey, linkPart, linkViewer } from "./table/link";
import { TableProvider } from "./table/session";
import { TableScreen } from "./table/TableScreen";
import { Welcome } from "./table/Welcome";

export function App() {
  const [key, setKey] = useState(() => linkKey(location.href));
  const [viewer, setViewer] = useState(() => linkViewer(location.href));
  const [campaign, setCampaign] = useState(() => linkCampaign(location.href));
  const [connection, setConnection] = useState<LiveConnection>();

  useEffect(() => {
    // Opening another link in the same tab only changes the part after the #.
    const update = () => {
      setKey(linkKey(location.href));
      setViewer(linkViewer(location.href));
      setCampaign(linkCampaign(location.href));
    };
    addEventListener("hashchange", update);
    return () => removeEventListener("hashchange", update);
  }, []);

  useEffect(() => {
    if (!key) return;
    const url = new URL("/live", location.href);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.hash = "";
    const opened = new LiveConnection({ url: url.href, key, as: viewer, campaign });
    setConnection(opened);
    return () => {
      setConnection(undefined);
      opened.close();
    };
  }, [key, viewer, campaign]);

  if (!key) return <Welcome />;
  if (!connection) return null;
  return (
    <TableProvider key={`${key}:${viewer}:${campaign}`} connection={connection} accessKey={key} viewer={viewer}>
      <TableScreen only={linkPart(location.href)} />
    </TableProvider>
  );
}
