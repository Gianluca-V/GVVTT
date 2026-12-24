import { createReadStream, existsSync, readdirSync, rmSync } from "node:fs";
import { stat } from "node:fs/promises";
import type { IncomingMessage, RequestListener, ServerResponse } from "node:http";
import { extname, join, relative, sep } from "node:path";
import { pipeline } from "node:stream";
import { createGzip } from "node:zlib";
import { ASSET_PATH, formatOf, nameOf, storeAsset, typeOf } from "./assets";
import { isGlb } from "./glb";
import type { Platform } from "./platform";
import type { Actor } from "./table";

const MEGABYTE = 1024 * 1024;
/** Milliseconds that a refused upload may keep sending. */
const REFUSED_GRACE = 2000;
const UPLOAD_LIMIT = {
  gm: { image: 100 * MEGABYTE, model: 100 * MEGABYTE },
  player: { image: 5 * MEGABYTE, model: 20 * MEGABYTE },
};
const PLAYER_QUOTA = 50 * MEGABYTE;

const PAGE_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".wasm": "application/wasm",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
};

/** The rest are already compressed. */
const COMPRESSIBLE = new Set([".html", ".js", ".css", ".svg"]);
/** The build puts here the files whose name changes with their content. */
const NAMED_BY_CONTENT = /^\/assets\/.+-[\w-]{8}\.\w+$/;

const FOREVER = "private, max-age=31536000, immutable";

const PAGE_POLICY = [
  "default-src 'self'",
  "img-src 'self' blob: data:",
  "style-src 'self' 'unsafe-inline'",
  // The loader of 3D models reads the textures that come inside them as blobs.
  "connect-src 'self' ws: wss: blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

export interface WebOptions {
  /** The built page. Without it, only the live connection is available. */
  clientFolder?: string | undefined;
  /** Where uploaded images are kept. Without it, uploads are not available. */
  assetsFolder?: string | undefined;
  /** Bytes of new images and models that each player can store until the server restarts. */
  playerQuota?: number | undefined;
}

export function createWebHandler(
  { clientFolder, assetsFolder, playerQuota = PLAYER_QUOTA }: WebOptions,
  authenticate: (key: string) => Actor | undefined,
  platform?: Platform,
): RequestListener {
  // Requests only choose among these files, so no path can reach anything else.
  const pages = clientFolder ? listFiles(clientFolder) : new Map<string, string>();
  const stored = new Map<string, number>();
  const reserve = (playerId: string, bytes: number): boolean => {
    const total = (stored.get(playerId) ?? 0) + bytes;
    if (total > playerQuota) return false;
    stored.set(playerId, total);
    return true;
  };
  if (assetsFolder && existsSync(assetsFolder)) {
    for (const name of readdirSync(assetsFolder)) {
      if (name.endsWith(".partial")) rmSync(join(assetsFolder, name), { force: true });
    }
  }

  return (request, response) => {
    response.setHeader("x-content-type-options", "nosniff");
    response.setHeader("referrer-policy", "no-referrer");
    const path = request.url?.split("?", 1)[0] ?? "/";
    const reading = request.method === "GET" || request.method === "HEAD";

    if (reading && path === "/health") return finish(response, 200, "ok");
    if (request.method === "POST" && path === "/assets" && assetsFolder) {
      upload(request, response, assetsFolder, authenticate, reserve).catch((error: unknown) => {
        // The person left or lost the connection; there is nobody to answer.
        if (request.destroyed && !request.complete) return;
        console.error("An upload failed", error);
        if (!response.headersSent) finish(response, 500, "upload failed");
      });
      return;
    }
    if (path.startsWith("/api/") && platform) return platform.answer(request, response);
    const own = path.startsWith("/modules/") ? platform?.moduleFile(path) : undefined;
    if (reading && own) {
      response.setHeader("content-security-policy", "default-src 'none'");
      response.setHeader("cache-control", "no-cache");
      const extension = extname(own);
      return sendFile(request, response, own, PAGE_TYPES[extension] ?? typeOf(extension.slice(1)));
    }
    const asset = ASSET_PATH.exec(path);
    if (reading && asset?.[1] && assetsFolder) {
      response.setHeader("content-security-policy", "default-src 'none'");
      // The name is the hash of the content, so it can never change.
      response.setHeader("cache-control", FOREVER);
      return sendAsset(request, response, join(assetsFolder, asset[1]), typeOf(asset[2]));
    }
    const page = pages.get(path === "/" ? "/index.html" : path);
    if (reading && page) {
      response.setHeader("content-security-policy", PAGE_POLICY);
      response.setHeader("cache-control", NAMED_BY_CONTENT.test(path) ? FOREVER : "no-cache");
      const extension = extname(page);
      const compressible = COMPRESSIBLE.has(extension);
      if (compressible) response.setHeader("vary", "accept-encoding");
      const compress =
        compressible && /\bgzip\b/.test(String(request.headers["accept-encoding"] ?? ""));
      return sendFile(request, response, page, PAGE_TYPES[extension], compress);
    }
    return finish(response, 404, "not found");
  };
}

async function upload(
  request: IncomingMessage,
  response: ServerResponse,
  folder: string,
  authenticate: (key: string) => Actor | undefined,
  reserve: (playerId: string, bytes: number) => boolean,
): Promise<void> {
  const key = /^Bearer (.+)$/.exec(request.headers.authorization ?? "")?.[1];
  const actor = key ? authenticate(key) : undefined;
  if (!actor) return refuse(request, response, 401, "unauthorized");

  const limits = UPLOAD_LIMIT[actor.role];
  let limit = Math.max(limits.image, limits.model);
  if (Number(request.headers["content-length"] ?? 0) > limit) {
    return refuse(request, response, 413, "too large");
  }
  const chunks: Buffer[] = [];
  let size = 0;
  const body = request.iterator({ destroyOnReturn: false }) as AsyncIterable<Buffer>;
  for await (const chunk of body) {
    size += chunk.length;
    // Its first bytes tell what it is, so an image is not read up to the size of a model.
    if (chunks.length === 0 && !isGlb(chunk)) limit = limits.image;
    if (size > limit) return refuse(request, response, 413, "too large");
    chunks.push(chunk);
  }

  const content = Buffer.concat(chunks);
  const format = formatOf(content);
  if (format === "unknown") return finish(response, 415, "not a file that the table can use");
  if (format === "damaged") return finish(response, 415, "damaged model");
  if (format === "unsupported") return finish(response, 422, "compressed or incomplete model");
  if (format.isFilm && actor.role === "player") {
    return finish(response, 403, "only the GM adds sounds and videos");
  }
  const assetId = nameOf(content, format.extension);
  if (actor.role === "player" && !existsSync(join(folder, assetId))) {
    // Counted before writing, so simultaneous uploads cannot pass the limit together.
    if (!reserve(actor.playerId, content.length)) return finish(response, 429, "too many files");
  }
  await storeAsset(folder, assetId, content);
  response.writeHead(201, { "content-type": "application/json" });
  response.end(JSON.stringify({ assetId }));
}

/**
 * Answers at once, but keeps the connection until the rest of the body has arrived or the grace is
 * over. Closing while the browser is still sending would lose the answer.
 */
function refuse(
  request: IncomingMessage,
  response: ServerResponse,
  status: number,
  text: string,
): void {
  response.writeHead(status, {
    "content-type": "text/plain",
    "content-length": Buffer.byteLength(text),
    connection: "close",
  });
  response.write(text);
  const timer = setTimeout(() => request.destroy(), REFUSED_GRACE);
  const end = () => {
    clearTimeout(timer);
    response.end();
  };
  request.once("end", end);
  request.once("close", end);
  request.resume();
}

export function finish(response: ServerResponse, status: number, text: string): void {
  response.writeHead(status, { "content-type": "text/plain" });
  response.end(text);
}

/** Players of sound and video ask for parts of a file, for example to begin in the middle. */
function sendAsset(
  request: IncomingMessage,
  response: ServerResponse,
  file: string,
  type: string | undefined,
): void {
  stat(file).then(
    ({ size }) => {
      const [, first = "", last = ""] =
        /^bytes=(\d*)-(\d*)$/.exec(String(request.headers.range ?? "")) ?? [];
      response.setHeader("accept-ranges", "bytes");
      if (!first && !last) {
        response.setHeader("content-length", size);
        return sendFile(request, response, file, type);
      }
      const start = first ? Number(first) : Math.max(0, size - Number(last));
      const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
      if (start > end) {
        response.setHeader("content-range", `bytes */${size}`);
        response.removeHeader("cache-control");
        return finish(response, 416, "not in the file");
      }
      response.setHeader("content-range", `bytes ${start}-${end}/${size}`);
      response.setHeader("content-length", end - start + 1);
      sendFile(request, response, file, type, false, { start, end });
    },
    () => {
      response.removeHeader("cache-control");
      finish(response, 404, "not found");
    },
  );
}

function sendFile(
  request: IncomingMessage,
  response: ServerResponse,
  file: string,
  type = "application/octet-stream",
  compress = false,
  part?: { start: number; end: number },
): void {
  const stream = createReadStream(file, part);
  stream.once("error", () => {
    if (response.headersSent) {
      response.destroy();
      return;
    }
    response.removeHeader("cache-control");
    finish(response, 404, "not found");
  });
  stream.once("open", () => {
    response.writeHead(part ? 206 : 200, {
      "content-type": type,
      ...(compress ? { "content-encoding": "gzip" } : {}),
    });
    if (request.method === "HEAD") {
      stream.destroy();
      response.end();
    } else if (compress) {
      pipeline(stream, createGzip(), response, () => {});
    } else {
      stream.pipe(response);
    }
  });
  response.once("close", () => stream.destroy());
}

function listFiles(folder: string): Map<string, string> {
  return new Map(
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => {
        const file = join(entry.parentPath, entry.name);
        return [`/${relative(folder, file).split(sep).join("/")}`, file];
      }),
  );
}
