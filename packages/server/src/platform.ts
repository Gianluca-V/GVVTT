import { randomUUID } from "node:crypto";
import { createWriteStream, existsSync } from "node:fs";
import { mkdir, readFile, rm } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { z } from "zod";
import { formatOf, nameOf, storeAsset } from "./assets";
import type { Campaigns } from "./campaigns";
import type { Kind } from "./entities";
import { TableError } from "./errors";
import { Modules } from "./modules";
import { collect, filesOf, type Parcel, PORTABLE_KINDS, readParcel, type Shelf } from "./parcel";
import type { Actor, Table } from "./table";
import { ZipError, ZipReader, ZipWriter } from "./zip";

const MEGABYTE = 1024 * 1024;
const MOST = { manifest: 256 * MEGABYTE, asset: 100 * MEGABYTE, body: 64 * 1024 };
const STATUS: Readonly<Record<string, number>> = { "not-found": 404, forbidden: 403, conflict: 409 };

/** Who asks, and at which table. The GM is at all of them. */
export type Whose = (key: string) => { actor: Actor; campaign?: string } | undefined;

interface Asked {
  request: IncomingMessage;
  response: ServerResponse;
  actor: Actor;
  query: URLSearchParams;
}

/** What is done with whole campaigns, outside the live connection: files, copies and modules. */
export class Platform {
  readonly modules: Modules;

  constructor(
    private readonly campaigns: Campaigns,
    private readonly assetsFolder: string,
    private readonly whose: Whose,
  ) {
    this.modules = new Modules(join(campaigns.folder, "modules"));
  }

  moduleFile(path: string): string | undefined {
    return this.modules.file(path);
  }

  answer(request: IncomingMessage, response: ServerResponse): void {
    this.route(request, response).catch((error: unknown) => {
      // The person left or lost the connection; there is nobody to answer.
      if (response.destroyed || response.headersSent) return void response.destroy();
      if (error instanceof ZipError) error = new TableError("invalid", error.message);
      if (!(error instanceof TableError)) console.error("A request failed", error);
      const { code, message } =
        error instanceof TableError ? error : { code: "internal", message: "Unexpected error" };
      // What is left of a file is not read, so the connection cannot be used again.
      if (!request.complete) response.setHeader("connection", "close");
      this.send(response, error instanceof TableError ? (STATUS[code] ?? 400) : 500, {
        error: { code, message },
      });
    });
  }

  private async route(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const { pathname, searchParams: query } = new URL(request.url ?? "/", "http://table");
    const key = /^Bearer (.+)$/.exec(request.headers.authorization ?? "")?.[1];
    const person = key ? this.whose(key) : undefined;
    if (!person) return this.send(response, 401, { error: { code: "unauthorized", message: "Who are you?" } });
    const { actor } = person;
    const asked: Asked = { request, response, actor, query };
    const [what, id = "", part, one, action] = pathname.slice("/api/".length).split("/");
    const method = request.method ?? "GET";
    const isOwner = actor.role === "gm" && actor.assistant === undefined;

    if (method === "GET" && what === "modules" && !id) {
      return this.send(response, 200, { modules: this.modules.list() });
    }
    if (what !== "campaigns") throw new TableError("not-found", "There is nothing there");
    if (method === "GET" && id && part === "export" && !one) {
      if (person.campaign !== undefined && person.campaign !== id) {
        throw new TableError("forbidden", "That is another campaign");
      }
      return this.export(asked, id);
    }
    if (!isOwner) throw new TableError("forbidden", "Only the GM does that");

    const call = `${method} ${part ?? ""}${one ? "/one" : ""}${action ? `/${action}` : ""}`;
    if (!id) {
      if (method === "GET") return this.send(response, 200, { campaigns: this.campaigns.list() });
      if (method === "POST") return this.create(asked);
    }
    switch (id ? call : undefined) {
      case "DELETE ":
        this.campaigns.remove(id);
        return this.send(response, 200, {});
      case "POST host":
      case "DELETE host":
        this.campaigns.host(id, method === "POST");
        return this.send(response, 200, {});
      case "POST import":
        return this.import(asked, id);
      case "GET backups":
        return this.send(response, 200, { backups: this.campaigns.backups(id) });
      case "POST backups":
        return this.send(response, 201, this.campaigns.backUp(id));
      case "DELETE backups/one":
        this.campaigns.removeBackup(id, one as string);
        return this.send(response, 200, {});
      case "POST backups/one/restore":
        this.campaigns.restore(id, one as string);
        return this.send(response, 200, {});
    }
    throw new TableError("not-found", "There is nothing there");
  }

  /** Empty, with a name, or with all that comes in a file. */
  private async create({ request, response, actor, query }: Asked): Promise<void> {
    if (!query.has("file")) {
      const parsed = z
        .object({ name: z.string().trim().min(1).max(120) })
        .safeParse(await readJson(request));
      if (!parsed.success) throw new TableError("invalid", "It needs a name");
      return this.send(response, 201, this.campaigns.create(actor, parsed.data.name));
    }
    const { parcel, missing } = await this.receive(request);
    if (parcel.root) throw new TableError("invalid", "That file is not a whole campaign");
    this.send(response, 201, { ...this.campaigns.create(actor, parcel.name, parcel), missing });
  }

  private async import({ request, response, actor, query }: Asked, id: string): Promise<void> {
    const from = query.get("module");
    const { parcel, missing } = from
      ? { parcel: this.modules.contentOf(from), missing: 0 }
      : await this.receive(request);
    // Asked after the file has arrived: the campaign may have closed meanwhile.
    this.send(response, 200, { ...this.find(id).receive(actor, parcel), missing });
  }

  private async export({ response, actor, query }: Asked, id: string): Promise<void> {
    const table = this.find(id);
    const kind = PORTABLE_KINDS.find((one) => one === query.get("kind"));
    const root = kind ? { kind, id: query.get("id") ?? "" } : undefined;
    if (!root && query.has("kind")) throw new TableError("invalid", "That does not travel alone");
    const isOwn = actor.role === "player" && root?.kind === "character" && table.isOwner(actor.playerId, root.id);
    if (!isOwn && (actor.role === "player" || (!root && actor.assistant !== undefined))) {
      throw new TableError("forbidden", "Only the GM does that");
    }
    const entities = collect(shelfOf(table, actor), root);
    const named = root ? nameIn(entities, root) : table.store.get("campaign", "main")?.name;
    const name = named || "Campaña";
    const parcel: Parcel = { format: "gvvtt", version: 1, name, ...(root ? { root } : {}), entities };

    response.writeHead(200, {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}.gvvtt`,
      "cache-control": "no-store",
    });
    const zip = new ZipWriter((part) => write(response, part));
    await zip.add("manifest.json", Buffer.from(JSON.stringify(parcel)));
    for (const file of filesOf(entities)) {
      const path = join(this.assetsFolder, file);
      if (existsSync(path)) await zip.add(`assets/${file}`, await readFile(path));
    }
    await zip.end();
    response.end();
  }

  /** Reads a file that somebody sends, and keeps the images and sounds that it brings. */
  private async receive(request: IncomingMessage): Promise<{ parcel: Parcel; missing: number }> {
    const folder = join(this.campaigns.folder, "incoming");
    await mkdir(folder, { recursive: true });
    const path = join(folder, `${randomUUID()}.partial`);
    try {
      await pipeline(request, createWriteStream(path));
      const zip = await ZipReader.open(path);
      try {
        const manifest = await zip.read("manifest.json", MOST.manifest);
        if (!manifest) throw new TableError("invalid", "That file does not come from a table");
        const parcel = readParcel(manifest.toString("utf8"));
        let missing = 0;
        for (const file of filesOf(parcel.entities)) {
          if (existsSync(join(this.assetsFolder, file))) continue;
          const content = await zip.read(`assets/${file}`, MOST.asset);
          const format = content && formatOf(content);
          // Its name says what is inside, so nothing else can come under it.
          if (content && typeof format === "object" && nameOf(content, format.extension) === file) {
            await storeAsset(this.assetsFolder, file, content);
          } else {
            missing++;
          }
        }
        return { parcel, missing };
      } finally {
        await zip.close();
      }
    } finally {
      await rm(path, { force: true });
    }
  }

  private find(id: string): Table {
    const table = this.campaigns.get(id);
    if (!table) throw new TableError("not-found", `There is no campaign "${id}"`);
    return table;
  }

  private send(response: ServerResponse, status: number, body: object): void {
    response.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
    response.end(JSON.stringify(body));
  }
}

/** Players take what they see, without the secrets of the GM. */
function shelfOf(table: Table, actor: Actor): Shelf {
  if (actor.role === "gm") return table.store;
  const view = table.view(actor);
  return {
    get: (kind, id) => view.get(`${kind}:${id}`) as object | undefined,
    list: () => [],
  };
}

function nameIn(entities: Parcel["entities"], root: { kind: Kind; id: string }): string {
  const { name, title } = entities.find(({ kind, data }) => kind === root.kind && data.id === root.id)
    ?.data as { name?: string; title?: string };
  return name ?? title ?? root.id;
}

/** Waits when the other side is slower than the disk. */
function write(response: ServerResponse, part: Buffer): Promise<void> {
  if (response.destroyed) return Promise.reject(new Error("Nobody is there"));
  if (response.write(part)) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const done = (act: () => void) => {
      response.off("drain", drained);
      response.off("close", closed);
      act();
    };
    const drained = () => done(resolve);
    const closed = () => done(() => reject(new Error("Nobody is there")));
    response.once("drain", drained);
    response.once("close", closed);
  });
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MOST.body) throw new TableError("invalid", "Too long");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new TableError("invalid", "Not JSON");
  }
}
