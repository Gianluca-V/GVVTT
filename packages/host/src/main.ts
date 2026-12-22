import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { listenMcp } from "@gvvtt/mcp";
import { startLiveServer, Store, Table } from "@gvvtt/server";

function portFrom(name: string, fallback: number): number {
  const port = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`${name} must be a port number`);
  }
  return port;
}

const folder = resolve(process.env.GVVTT_DATA ?? "data");
mkdirSync(folder, { recursive: true });
const store = new Store(join(folder, "campaign.sqlite"));
const table = new Table(store);

// A new key on every start: it is never written to disk.
const gmKey = randomBytes(24).toString("base64url");
const live = await startLiveServer(table, {
  gmKey,
  port: portFrom("GVVTT_PORT", 4000),
  host: process.env.GVVTT_HOST ?? "127.0.0.1",
});
const mcp = await listenMcp(table, portFrom("GVVTT_MCP_PORT", 4001));

console.log(`Campaña:    ${folder}`);
// The key goes after the hash so that browsers do not send it in requests or logs.
console.log(`Enlace GM:  http://localhost:${live.port}/#key=${gmKey}`);
console.log(`MCP:        http://127.0.0.1:${mcp.port}/mcp`);

let stopping = false;
async function stop(): Promise<void> {
  if (stopping) return;
  stopping = true;
  await Promise.all([live.close(), mcp.close()]);
  store.close();
}
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());
