import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { listenMcp } from "@gvvtt/mcp";
import { PACE, startLiveServer, Store, Table } from "@gvvtt/server";

function portFrom(name: string, fallback: number): number {
  const port = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`${name} must be a port number`);
  }
  return port;
}

const ports = { live: portFrom("GVVTT_PORT", 4000), mcp: portFrom("GVVTT_MCP_PORT", 4001) };
const folder = resolve(process.env.GVVTT_DATA ?? "data");
mkdirSync(folder, { recursive: true });
const store = new Store(join(folder, "campaign.sqlite"));
const table = new Table(store, { pace: PACE });

// `npm start` builds the page first.
const page = fileURLToPath(new URL("../../client/dist", import.meta.url));

// A new key on every start: it is never written to disk.
const gmKey = randomBytes(24).toString("base64url");
const live = await startLiveServer(table, {
  gmKey,
  port: ports.live,
  host: process.env.GVVTT_HOST ?? "127.0.0.1",
  clientFolder: existsSync(join(page, "index.html")) ? page : undefined,
  assetsFolder: join(folder, "assets"),
  stun: (process.env.GVVTT_STUN ?? "").split(",").flatMap((one) => one.trim() || []),
});
const mcp = await listenMcp(table, ports.mcp);

console.log(`Campaña:    ${folder}`);
// The key goes after the hash so that browsers do not send it in requests or logs.
console.log(`Enlace GM:  http://localhost:${live.port}/#key=${gmKey}`);
console.log(`MCP:        http://127.0.0.1:${mcp.port}/mcp`);

let stopping = false;
async function stop(): Promise<void> {
  // A second Ctrl+C does not wait. Every change is already saved.
  if (stopping) process.exit(1);
  stopping = true;
  table.walks.finish();
  try {
    await Promise.all([live.close(), mcp.close()]);
  } finally {
    store.close();
  }
}
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());
