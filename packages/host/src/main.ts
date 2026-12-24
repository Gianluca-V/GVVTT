import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { listenMcp } from "@gvvtt/mcp";
import { Campaigns, PACE, startLiveServer } from "@gvvtt/server";

function portFrom(name: string, fallback: number): number {
  const port = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`${name} must be a port number`);
  }
  return port;
}

const ports = { live: portFrom("GVVTT_PORT", 4000), mcp: portFrom("GVVTT_MCP_PORT", 4001) };
const folder = resolve(process.env.GVVTT_DATA ?? "data");
const campaigns = new Campaigns(folder, { pace: PACE });

// `npm start` builds the page first.
const page = fileURLToPath(new URL("../../client/dist", import.meta.url));

// A new key on every start: it is never written to disk.
const gmKey = randomBytes(24).toString("base64url");
const live = await startLiveServer(campaigns, {
  gmKey,
  port: ports.live,
  host: process.env.GVVTT_HOST ?? "127.0.0.1",
  clientFolder: existsSync(join(page, "index.html")) ? page : undefined,
  assetsFolder: join(folder, "assets"),
  stun: (process.env.GVVTT_STUN ?? "").split(",").flatMap((one) => one.trim() || []),
});
const mcp = await listenMcp(campaigns, ports.mcp);

console.log(`Campañas:   ${folder}`);
// The key goes after the hash so that browsers do not send it in requests or logs.
console.log(`Enlace GM:  http://localhost:${live.port}/#key=${gmKey}`);
console.log(`MCP:        http://127.0.0.1:${mcp.port}/mcp`);

let stopping = false;
async function stop(): Promise<void> {
  // A second Ctrl+C does not wait. Every change is already saved.
  if (stopping) process.exit(1);
  stopping = true;
  try {
    await Promise.all([live.close(), mcp.close()]);
  } finally {
    campaigns.close();
  }
}
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());
