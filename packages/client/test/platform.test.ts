import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Campaigns, type ModuleInfo, type RecordField, startLiveServer } from "@gvvtt/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { en } from "../src/i18n/en";
import { es } from "../src/i18n/es";
import { LiveConnection } from "../src/live/connection";
import { createApi } from "../src/platform/api";
import { type ModuleApi, Workbench } from "../src/platform/workbench";
import { formulaOf, withValue } from "../src/story/record";
import { linkAs, linkCampaign, linkKey, linkOnly, linkPart, linkTo, linkViewer } from "../src/table/link";

afterEach(() => vi.unstubAllGlobals());

describe("links", () => {
  it("say the campaign of the GM, also in other windows", () => {
    vi.stubGlobal("location", { origin: "http://table" });
    expect(linkCampaign(linkTo("a key", "the-mine"))).toBe("the-mine");
    expect(linkKey(linkTo("a key", "the-mine"))).toBe("a key");
    const link = linkOnly("key", "map", "ana", "the-mine");
    expect([linkCampaign(link), linkViewer(link), linkPart(link)]).toEqual(["the-mine", "ana", "map"]);
    expect(linkCampaign(linkAs("key", "ana"))).toBeUndefined();
  });
});

describe("free sheets", () => {
  const fields: RecordField[] = [
    { id: "a", label: "Fuerza", type: "number", value: 3 },
    { id: "b", label: "Miedo", type: "number", value: -2 },
    { id: "c", label: "Suerte", type: "counter", value: 1, max: 5 },
    { id: "d", label: "Entrenada", type: "check", value: true },
    { id: "e", label: "Notas", type: "text", value: "7" },
  ];
  it.each([
    ["1d20 + [Fuerza]", "1d20 + 3"],
    ["1d20+[fuerza]", "1d20+ 3"],
    ["1d20 + [Miedo]", "1d20 - 2"],
    ["1d20 - [Miedo]", "1d20 + 2"],
    ["1d20 - [Suerte] + [Entrenada]", "1d20 - 1 + 1"],
    ["2d6", "2d6"],
  ])("%s rolls with the numbers of its lines", (written, rolled) => {
    expect(formulaOf(written, fields)?.replace(/\s/g, "")).toBe(rolled.replace(/\s/g, ""));
  });
  it.each(["1d20 + [Magia]", "1d20 + [Notas]", "hola", ""])("%s makes no sense", (written) => {
    expect(formulaOf(written, fields)).toBeUndefined();
  });
  it("changes one line and keeps the rest", () => {
    const next = withValue(fields, "c", 4);
    expect(next[2]).toEqual({ id: "c", label: "Suerte", type: "counter", value: 4, max: 5 });
    expect(next.filter((_, at) => at !== 2)).toEqual(fields.filter((_, at) => at !== 2));
  });
});

describe("languages", () => {
  /** Where each text is and what it is, without what it says. */
  const shape = (value: unknown, path = ""): string[] =>
    value && typeof value === "object"
      ? Object.entries(value).flatMap(([key, inside]) => shape(inside, `${path}/${key}`))
      : [`${path}: ${typeof value}`];
  it("every text is in both", () => expect(shape(en).sort()).toEqual(shape(es).sort()));
  it("no text is empty", () => {
    const empty = (value: unknown): boolean =>
      value && typeof value === "object" ? Object.values(value).some(empty) : value === "";
    expect(empty(en)).toBe(false);
  });
});

describe("modules", () => {
  const module = (id: string): ModuleInfo => ({ id, name: id, script: "main.js" });
  const bench = (script: (api: ModuleApi) => unknown) => {
    const listeners = new Set<() => void>();
    const run = vi.fn(async () => undefined);
    const table = {
      isGm: true,
      entries: () => new Map(),
      onChange: (listener: () => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      onCue: () => () => {},
      run,
    };
    const load = vi.fn(async () => ({ default: script }));
    return { workbench: new Workbench(table, load), listeners, load, run };
  };

  it("adds what its script says and takes it all away", async () => {
    const left = vi.fn();
    const said = vi.fn();
    const { workbench, listeners, load } = bench((api) => {
      api.addPanel({ title: "Weather", render: () => {} });
      api.addCommand("Weather", said);
      api.onChange(() => {});
      return left;
    });
    workbench.use([module("weather")]);
    await vi.waitFor(() => expect(workbench.getPanels()).toHaveLength(1));
    expect(load).toHaveBeenCalledWith("/modules/weather/main.js");
    expect(workbench.obey("/weather  rain today")).toBe(true);
    expect(said).toHaveBeenCalledWith("rain today");
    expect(workbench.obey("/other")).toBe(false);
    // The same one does not begin twice.
    workbench.use([module("weather")]);
    expect(load).toHaveBeenCalledTimes(1);
    await Promise.resolve();

    workbench.use([]);
    expect(workbench.getPanels()).toEqual([]);
    expect(workbench.obey("/weather")).toBe(false);
    expect(listeners.size).toBe(0);
    expect(left).toHaveBeenCalledTimes(1);
  });

  it("a script that fails leaves the table alone", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { workbench } = bench((api) => {
      api.addCommand("bad", () => {
        throw new Error("no");
      });
      throw new Error("never ready");
    });
    workbench.use([module("bad")]);
    await vi.waitFor(() => expect(error).toHaveBeenCalledTimes(1));
    expect(workbench.obey("/bad")).toBe(true);
    expect(error).toHaveBeenCalledTimes(2);
    error.mockRestore();
  });
});

describe("campaigns from the page", () => {
  const GM = { role: "gm", name: "GM" } as const;
  let close: (() => Promise<void>) | undefined;
  afterEach(() => close?.());

  const open = async () => {
    const folder = mkdtempSync(join(tmpdir(), "gvvtt-client-"));
    const campaigns = new Campaigns(folder);
    campaigns.host("main", true);
    const assets = join(folder, "assets");
    const server = await startLiveServer(campaigns, { gmKey: "gm-key", port: 0, assetsFolder: assets });
    const connections: LiveConnection[] = [];
    close = async () => {
      for (const connection of connections) connection.close();
      await server.close();
      campaigns.close();
      rmSync(folder, { recursive: true, force: true });
    };
    const web = fetch;
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) =>
      web(`http://127.0.0.1:${server.port}${path}`, init),
    );
    const connect = async (key: string, campaign?: string) => {
      const url = `ws://127.0.0.1:${server.port}/live`;
      const connection = new LiveConnection({ url, key, campaign, retryDelays: [10] });
      connections.push(connection);
      await vi.waitFor(() => expect(connection.getSnapshot().status).toBe("online"), 3000);
      return connection;
    };
    return { campaigns, connect };
  };

  it("creates one, goes to it, and takes things from another", async () => {
    const { campaigns, connect } = await open();
    const warn = vi.fn();
    const api = createApi("gm-key", warn);
    const made = await api.create("La mina");
    expect((await api.campaigns())?.map(({ name }) => name)).toContain("La mina");
    const there = await connect("gm-key", made?.id);
    expect(there.getSnapshot().campaign).toBe(made?.id);

    campaigns.get("main")?.execute(GM, {
      type: "entity.create",
      kind: "journal",
      data: { id: "rumor", title: "Un rumor" },
    });
    const exported = await fetch("/api/campaigns/main/export?kind=journal&id=rumor", {
      headers: { authorization: "Bearer gm-key" },
    });
    const file = new File([await exported.arrayBuffer()], "rumor.gvvtt");
    expect(await api.bring(made?.id ?? "", file)).toMatchObject({ count: 1, missing: 0 });
    await vi.waitFor(() =>
      expect([...there.getSnapshot().entries.keys()].some((key) => key.startsWith("journal:"))).toBe(true),
    );
    expect(warn).not.toHaveBeenCalled();
    expect(await api.bring(made?.id ?? "", new File(["no"], "no.gvvtt"))).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("tells an assistant from a player, who cannot touch the campaigns", async () => {
    const { campaigns, connect } = await open();
    const { key, playerId } = campaigns.get("main")?.execute(GM, { type: "player.invite", name: "Ana" }) as {
      key: string;
      playerId: string;
    };
    const warn = vi.fn();
    expect(await createApi(key, warn).campaigns()).toBeUndefined();
    expect(warn).toHaveBeenCalledWith(es.failures.forbidden);

    const ana = await connect(key);
    expect(ana.getSnapshot()).toMatchObject({ role: "player", isAssistant: false });
    campaigns.get("main")?.execute(GM, {
      type: "player.update",
      playerId,
      patch: { role: "assistant" },
    });
    await vi.waitFor(
      () => expect(ana.getSnapshot()).toMatchObject({ role: "gm", isAssistant: true, status: "online" }),
      3000,
    );
  });
});
