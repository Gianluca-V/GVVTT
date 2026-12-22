import { useEffect, useState } from "react";
import { LiveConnection } from "./live/connection";
import { linkKey } from "./table/link";
import { TableProvider } from "./table/session";
import { TableScreen } from "./table/TableScreen";
import { Welcome } from "./table/Welcome";

export function App() {
  const [key, setKey] = useState(() => linkKey(location.href));
  const [connection, setConnection] = useState<LiveConnection>();

  useEffect(() => {
    // Opening another link in the same tab only changes the part after the #.
    const update = () => setKey(linkKey(location.href));
    addEventListener("hashchange", update);
    return () => removeEventListener("hashchange", update);
  }, []);

  useEffect(() => {
    if (!key) return;
    const url = new URL("/live", location.href);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.hash = "";
    const opened = new LiveConnection({ url: url.href, key });
    setConnection(opened);
    return () => {
      setConnection(undefined);
      opened.close();
    };
  }, [key]);

  if (!key) return <Welcome />;
  if (!connection) return null;
  return (
    <TableProvider key={key} connection={connection} accessKey={key}>
      <TableScreen />
    </TableProvider>
  );
}
