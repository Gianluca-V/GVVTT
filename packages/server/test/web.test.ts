import { connect } from "node:net";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type LiveServer, startLiveServer } from "../src/index";
import { createEncounter, glb } from "./helpers";

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from("rest of the image"),
]);

const LONG_SCRIPT = "start();\n".repeat(20_000);

describe("web server", () => {
  let folder: string;
  let server: LiveServer;
  let playerKey: string;
  const url = (path: string) => `http://127.0.0.1:${server.port}${path}`;
  const upload = (body: string | Buffer<ArrayBuffer>, key: string | undefined = "gm-key") =>
    fetch(url("/assets"), {
      method: "POST",
      body,
      ...(key === undefined ? {} : { headers: { authorization: `Bearer ${key}` } }),
    });

  beforeEach(async () => {
    folder = mkdtempSync(join(tmpdir(), "gvvtt-web-"));
    const client = mkdtempSync(join(folder, "client-"));
    writeFileSync(join(client, "index.html"), "<!doctype html><title>mesa</title>");
    writeFileSync(join(client, "app.js"), "start()");
    mkdirSync(join(client, "assets"));
    writeFileSync(join(client, "assets", "index-DGVuJqkW.js"), LONG_SCRIPT);
    writeFileSync(join(client, "assets", "font-DGVuJqkW.woff2"), LONG_SCRIPT);
    writeFileSync(join(folder, "campaign.sqlite"), "PRIVATE");
    const { table, invite } = createEncounter();
    playerKey = invite.key;
    server = await startLiveServer(table, {
      gmKey: "gm-key",
      port: 0,
      clientFolder: client,
      assetsFolder: join(folder, "assets"),
      playerQuota: 10_000,
    });
  });
  afterEach(async () => {
    await server.close();
    rmSync(folder, { recursive: true, force: true });
  });

  it("serves the page with headers that keep it closed to other sites", async () => {
    const page = await fetch(url("/"));
    expect(await page.text()).toContain("mesa");
    expect(page.headers.get("content-type")).toContain("text/html");
    expect(page.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(page.headers.get("referrer-policy")).toBe("no-referrer");
    const script = await fetch(url("/app.js"));
    expect(script.headers.get("content-type")).toContain("javascript");
    expect((await fetch(url("/missing.js"))).status).toBe(404);
  });

  it("compresses the long files of the page and lets browsers keep the named by content", async () => {
    const read = async (path: string, encoding: string) => {
      const answer = await fetch(url(path), { headers: { "accept-encoding": encoding } });
      expect(await answer.text()).toBe(LONG_SCRIPT);
      return answer.headers;
    };
    const script = await read("/assets/index-DGVuJqkW.js", "gzip, deflate, br");
    expect(script.get("content-encoding")).toBe("gzip");
    expect(script.get("vary")).toBe("accept-encoding");
    expect(script.get("cache-control")).toContain("immutable");
    expect((await read("/assets/index-DGVuJqkW.js", "identity")).get("content-encoding")).toBeNull();
    expect((await read("/assets/font-DGVuJqkW.woff2", "gzip")).get("content-encoding")).toBeNull();
    expect((await fetch(url("/"))).headers.get("cache-control")).toBe("no-cache");
  });

  it("keeps the videos of the GM", async () => {
    const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom0123")]);
    const webm = Buffer.from("1a45dfa30123", "hex");
    for (const [video, extension, type] of [
      [mp4, "mp4", "video/mp4"],
      [webm, "webm", "video/webm"],
    ] as const) {
      expect((await upload(video, playerKey)).status).toBe(403);
      const { assetId } = (await (await upload(video)).json()) as { assetId: string };
      expect(assetId.endsWith(`.${extension}`)).toBe(true);
      const answer = await fetch(url(`/assets/${assetId}`));
      expect(answer.headers.get("content-type")).toBe(type);
    }
  });

  it("keeps the sounds of the GM and serves any part of them", async () => {
    const sound = Buffer.concat([Buffer.from("ID3"), Buffer.from("0123456789")]);
    expect((await upload(sound, playerKey)).status).toBe(403);
    const { assetId } = (await (await upload(sound)).json()) as { assetId: string };
    expect(assetId).toMatch(/\.mp3$/);
    for (const [start, extension] of [
      ["OggS....", "ogg"],
      ["RIFF....WAVEfmt ", "wav"],
      ["....ftypM4A ", "m4a"],
    ] as const) {
      const other = (await (await upload(Buffer.from(start))).json()) as { assetId: string };
      expect(other.assetId.endsWith(`.${extension}`)).toBe(true);
    }
    const read = (range?: string) =>
      fetch(url(`/assets/${assetId}`), range ? { headers: { range } } : {});
    const whole = await read();
    expect(whole.headers.get("content-type")).toBe("audio/mpeg");
    expect(whole.headers.get("accept-ranges")).toBe("bytes");
    expect(whole.headers.get("content-length")).toBe("13");
    for (const [range, text, place] of [
      ["bytes=3-5", "012", "bytes 3-5/13"],
      ["bytes=10-", "789", "bytes 10-12/13"],
      ["bytes=-2", "89", "bytes 11-12/13"],
    ] as const) {
      const part = await read(range);
      expect([part.status, await part.text()]).toEqual([206, text]);
      expect(part.headers.get("content-range")).toBe(place);
    }
    const beyond = await read("bytes=50-");
    expect([beyond.status, beyond.headers.get("content-range")]).toEqual([416, "bytes */13"]);
    expect((await read("lines=1-2")).status).toBe(200);
  });

  it("never serves files outside the page and the images", async () => {
    const raw = (path: string) =>
      new Promise<{ status: number | undefined; body: string }>((resolve, reject) => {
        request({ port: server.port, host: "127.0.0.1", path }, (response) => {
          let body = "";
          response.on("data", (chunk) => (body += String(chunk)));
          response.on("end", () => resolve({ status: response.statusCode, body }));
        })
          .on("error", reject)
          .end();
      });
    for (const path of [
      "/../campaign.sqlite",
      "/%2e%2e/campaign.sqlite",
      "/..%5ccampaign.sqlite",
      "/assets/../campaign.sqlite",
      "/assets/..%2f..%2fcampaign.sqlite",
      "/assets/campaign.sqlite",
      "/assets/",
      "//",
      "/%",
    ]) {
      const { status, body } = await raw(path);
      expect([path, status]).toEqual([path, 404]);
      expect(body).not.toContain("PRIVATE");
    }
  });

  it("stores an image once and serves it back", async () => {
    const first = await upload(PNG);
    expect(first.status).toBe(201);
    const { assetId } = (await first.json()) as { assetId: string };
    expect(assetId).toMatch(/^[0-9a-f]{64}\.png$/);
    expect(((await (await upload(PNG)).json()) as { assetId: string }).assetId).toBe(assetId);
    expect(readdirSync(join(folder, "assets"))).toEqual([assetId]);

    const image = await fetch(url(`/assets/${assetId}`));
    expect(image.headers.get("content-type")).toBe("image/png");
    expect(image.headers.get("x-content-type-options")).toBe("nosniff");
    expect(Buffer.from(await image.arrayBuffer())).toEqual(PNG);
  });

  it("stores the same image once when several people send it at the same time", async () => {
    for (let round = 0; round < 10; round++) {
      const image = Buffer.concat([PNG, Buffer.from(`round ${round}`)]);
      const answers = await Promise.all(Array.from({ length: 8 }, () => upload(image)));
      expect(answers.map(({ status }) => status)).toEqual(Array(8).fill(201));
      expect(readdirSync(join(folder, "assets"))).toHaveLength(round + 1);
    }
  });

  it("limits how much a player uploads, without counting an image twice", async () => {
    const image = (id: number) => Buffer.concat([PNG, Buffer.alloc(1000 - PNG.length, id)]);
    const answers = await Promise.all(
      Array.from({ length: 11 }, async (_, id) => (await upload(image(id), playerKey)).status),
    );
    expect(answers.filter((status) => status === 201)).toHaveLength(10);
    const refused = answers.indexOf(429);
    expect((await upload(image(refused === 0 ? 1 : 0), playerKey)).status).toBe(201);
    expect((await upload(image(refused))).status).toBe(201);
  });

  it("repairs an image that a power cut left incomplete", async () => {
    const { assetId } = (await (await upload(PNG)).json()) as { assetId: string };
    writeFileSync(join(folder, "assets", assetId), "");
    expect((await upload(PNG)).status).toBe(201);
    const served = await fetch(url(`/assets/${assetId}`));
    expect(Buffer.from(await served.arrayBuffer())).toEqual(PNG);
  });

  it("removes at startup what an interrupted upload left behind", async () => {
    const { assetId } = (await (await upload(PNG)).json()) as { assetId: string };
    const assetsFolder = join(folder, "assets");
    writeFileSync(join(assetsFolder, "0a1b.partial"), "half");
    const again = await startLiveServer(createEncounter().table, {
      gmKey: "gm-key",
      port: 0,
      assetsFolder,
    });
    await again.close();
    expect(readdirSync(assetsFolder)).toEqual([assetId]);
  });

  it("stores a model that Blender exported and serves it back", async () => {
    const model = glb({ asset: { version: "2.0" }, scenes: [{}] });
    const stored = await upload(model);
    expect(stored.status).toBe(201);
    const { assetId } = (await stored.json()) as { assetId: string };
    expect(assetId).toMatch(/^[0-9a-f]{64}\.glb$/);
    const served = await fetch(url(`/assets/${assetId}`));
    expect(served.headers.get("content-type")).toBe("model/gltf-binary");
    expect(Buffer.from(await served.arrayBuffer())).toEqual(model);
  });

  it("rejects models that are damaged, too old or cannot be shown", async () => {
    const asset = { version: "2.0" };
    const good = glb({ asset });
    const damaged = Buffer.from(good);
    damaged.writeUInt32LE(9999, 12);
    const old = Buffer.from(good);
    old.writeUInt32LE(1, 4);
    const notJson = Buffer.from(good);
    notJson.write("}", 20, "latin1");
    for (const model of [good.subarray(0, 24), good.subarray(0, 8), damaged, old, notJson, glb(7)]) {
      expect((await upload(model)).status).toBe(415);
    }
    for (const model of [
      { asset, extensionsRequired: ["KHR_draco_mesh_compression"] },
      { asset, images: [{ uri: "https://example.com/wall.png" }] },
      { asset, buffers: [{ uri: "walls.bin", byteLength: 4 }] },
    ]) {
      expect((await upload(glb(model))).status).toBe(422);
    }
    // A file cannot say that it holds more numbers than it has bytes.
    expect((await upload(glb({ asset, accessors: [{ count: 1e9 }] }))).status).toBe(415);
    expect(readdirSync(folder)).not.toContain("assets");
  });

  it("keeps the model of a player, within what each player can store", async () => {
    const good = glb({ asset: { version: "2.0" }, scenes: [{}] });
    expect((await upload(good, playerKey)).status).toBe(201);
    const asset = { version: "2.0", generator: "x".repeat(20_000) };
    expect((await upload(glb({ asset }), playerKey)).status).toBe(429);
  });

  it("accepts images only from people at the table", async () => {
    expect((await upload(PNG, "")).status).toBe(401);
    expect((await upload(PNG, "wrong")).status).toBe(401);
    expect((await upload(PNG, playerKey)).status).toBe(201);
  });

  it("keeps the PDF that goes with an entry of the journal", async () => {
    const pdf = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF");
    const response = await upload(pdf);
    expect(response.status).toBe(201);
    const { assetId } = (await response.json()) as { assetId: string };
    expect(assetId).toMatch(/^[0-9a-f]{64}\.pdf$/);
    const file = await fetch(url(`/assets/${assetId}`));
    expect(file.headers.get("content-type")).toBe("application/pdf");
    expect(Buffer.from(await file.arrayBuffer())).toEqual(pdf);
  });

  it("rejects files that are not images and files that are too big", async () => {
    expect((await upload("<svg onload='x()'/>")).status).toBe(415);
    const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
    expect((await upload(big, playerKey)).status).toBe(413);
    expect((await upload(big)).status).toBe(201);
    // The size is also checked while reading, because the declared one can be missing or false.
    let sent = 0;
    const undeclared = new ReadableStream({
      pull(controller) {
        if (sent++ < 8) controller.enqueue(new Uint8Array(1024 * 1024));
        else controller.close();
      },
    });
    const { status } = await fetch(url("/assets"), {
      method: "POST",
      body: undeclared,
      duplex: "half",
      headers: { authorization: `Bearer ${playerKey}` },
    } as RequestInit);
    expect(status).toBe(413);
    expect(readdirSync(join(folder, "assets")).every((name) => name.endsWith(".png"))).toBe(true);
  });

  it("keeps listening after a refusal, so the answer is never lost", async () => {
    const size = 21 * 1024 * 1024;
    const { hostname, port } = new URL(url("/"));
    const { answer, sent } = await new Promise<{ answer: string; sent: boolean }>(
      (resolve, reject) => {
        const socket = connect(Number(port), hostname);
        let answer = "";
        let sent = false;
        socket.once("error", reject);
        socket.once("close", () => resolve({ answer, sent }));
        socket.on("data", (chunk) => {
          // The body starts only now, when the server has already answered.
          if (!answer) {
            setTimeout(() => socket.write(Buffer.alloc(size), (error) => (sent = !error)), 100);
          }
          answer += chunk.toString();
        });
        socket.write(
          `POST /assets HTTP/1.1\r\nhost: table\r\nauthorization: Bearer ${playerKey}\r\ncontent-length: ${size}\r\n\r\n`,
        );
      },
    );
    expect(answer).toMatch(/^HTTP\/1\.1 413 /);
    expect(sent).toBe(true);
  });

  it("closes even when an upload never ends", async () => {
    const socket = connect(server.port, "127.0.0.1");
    socket.on("error", () => {});
    socket.write(
      "POST /assets HTTP/1.1\r\nhost: table\r\nauthorization: Bearer gm-key\r\ncontent-length: 1000\r\n\r\nabc",
    );
    await new Promise((resolve) => setTimeout(resolve, 200));
    const late = new Promise((resolve) => setTimeout(() => resolve("late"), 3000));
    expect(await Promise.race([server.close().then(() => "closed"), late])).toBe("closed");
    socket.destroy();
  });
});
