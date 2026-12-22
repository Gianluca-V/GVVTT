import { request } from "node:http";
import { Store, Table } from "@gvvtt/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { listenMcp, type McpListener } from "../src/index";

describe("MCP listener", () => {
  let listener: McpListener;
  beforeEach(async () => {
    listener = await listenMcp(new Table(new Store(":memory:")), 0);
  });
  afterEach(() => listener.close());

  const post = (headers: Record<string, string>, path = "/mcp") =>
    new Promise<number | undefined>((resolve, reject) => {
      const call = request(
        {
          host: "127.0.0.1",
          port: listener.port,
          path,
          method: "POST",
          headers: {
            "content-type": "application/json",
            accept: "application/json, text/event-stream",
            ...headers,
          },
        },
        (response) => {
          response.resume();
          resolve(response.statusCode);
        },
      );
      call.on("error", reject);
      call.end(
        JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "initialize",
          params: {
            protocolVersion: "2025-06-18",
            capabilities: {},
            clientInfo: { name: "test", version: "1" },
          },
        }),
      );
    });

  it("accepts local agents and rejects other hosts and web pages", async () => {
    expect(await post({})).toBe(200);
    expect(await post({ host: "evil.example" })).toBe(403);
    expect(await post({ origin: "https://evil.example" })).toBe(403);
    expect(await post({}, "/other")).toBe(404);
  });
});
