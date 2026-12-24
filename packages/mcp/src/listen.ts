import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { Campaigns, Table } from "@gvvtt/server";
import {
  localhostHostValidation,
  localhostOriginValidation,
  toNodeHandler,
} from "@modelcontextprotocol/node";
import { createCampaignMcpHandler } from "./campaign";

export interface McpListener {
  port: number;
  close(): Promise<void>;
}

/**
 * Serves MCP on its own port, bound to this computer. It must never share the port that players
 * reach, because the agent has the permissions of the GM. Host and origin checks stop web pages
 * from reaching it through the browser of the GM.
 */
export async function listenMcp(where: Table | Campaigns, port: number): Promise<McpListener> {
  const handle = toNodeHandler(createCampaignMcpHandler(where));
  const validateHost = localhostHostValidation();
  const validateOrigin = localhostOriginValidation();
  const http = createServer((request, response) => {
    if (!validateHost(request, response) || !validateOrigin(request, response)) return;
    if (request.url !== "/mcp") {
      response.writeHead(404).end();
      return;
    }
    // Node always sets the method and URL of a server request, although its types allow undefined.
    handle(request as Parameters<typeof handle>[0], response).catch((error: unknown) => {
      // The players share this process, so a failure here must not stop it.
      console.error("An MCP request failed", error);
      if (!response.headersSent) response.writeHead(500);
      response.end();
    });
  });
  await new Promise<void>((resolve, reject) => {
    http.once("error", reject);
    http.listen(port, "127.0.0.1", resolve);
  });
  return {
    port: (http.address() as AddressInfo).port,
    close: () =>
      new Promise((resolve) => {
        http.closeAllConnections();
        http.close(() => resolve());
      }),
  };
}
