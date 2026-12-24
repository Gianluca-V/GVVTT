import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Actor, Campaigns, type LiveServer, startLiveServer } from "@gvvtt/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { joinedBy } from "../src/home/JoinForm";
import { followed, Lookout, type Sight } from "../src/home/lookout";
import {
  forgetTable,
  ownerKey,
  readInvitation,
  type Saved,
  savedTables,
  saveOwnerKey,
  saveTable,
} from "../src/home/saved";
import { entriesOf, idOf, ownerId } from "../src/home/shelf";

const KEY = "k".repeat(32);
const HERE = "http://localhost:4000";

function fakeStorage(): Storage {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  } as unknown as Storage;
}

const visit = (address: string) => vi.stubGlobal("location", new URL(address));

beforeEach(() => {
  vi.stubGlobal("localStorage", fakeStorage());
  vi.stubGlobal("sessionStorage", fakeStorage());
  visit(HERE);
});
afterEach(() => vi.unstubAllGlobals());

const mine: Saved = { origin: HERE, key: KEY, name: "Costa de Ébano", role: "player", as: "Ana" };

describe("an invitation", () => {
  it("is a whole link or only its key", () => {
    expect(readInvitation(`  ${KEY} `)).toEqual({ origin: HERE, key: KEY, isOwner: false });
    expect(readInvitation(`https://mesa.example/#key=${KEY}`)).toEqual({
      origin: "https://mesa.example",
      key: KEY,
      isOwner: false,
    });
    expect(readInvitation(`192.168.0.10:4000/#key=${KEY}`)?.origin).toBe("http://192.168.0.10:4000");
    expect(readInvitation(`${HERE}/#gm=${KEY}`)?.isOwner).toBe(true);
  });

  it("is refused when it cannot be one", () => {
    for (const text of ["", "hola", HERE, `${HERE}/#campaign=main`, `javascript://x/#key=${KEY}`]) {
      expect(readInvitation(text)).toBeUndefined();
    }
  });

  it("joins a campaign, or brings all those of a GM", () => {
    const asked = { origin: HERE, key: KEY, isOwner: false };
    const door = { campaign: "main", name: "La mina", isHosted: false, people: [] };
    expect(joinedBy(asked, { state: "seen", doors: [{ ...door, role: "player", as: "Ana" }] }, "?")).toEqual({
      kind: "player",
      table: { origin: HERE, key: KEY, name: "La mina", role: "player", as: "Ana" },
    });
    expect(joinedBy(asked, { state: "seen", doors: [{ ...door, role: "gm" }] }, "?")).toMatchObject({ kind: "owner" });
    expect(joinedBy(asked, { state: "refused" }, "?")).toBe("refused");
    expect(joinedBy(asked, { state: "away" }, "?")).toBe("away");
    // A safe page cannot ask, but the link may be good.
    expect(joinedBy(asked, { state: "unknown" }, "?")).toMatchObject({ kind: "player", table: { name: "?" } });
  });
});

describe("the campaigns of a browser", () => {
  it("stay, once each, with their latest name", () => {
    saveTable(mine);
    saveTable({ ...mine, key: "another" });
    const { as: _, ...unsigned } = mine;
    saveTable({ ...unsigned, name: "Costa de Marfil" });
    expect(savedTables().map(({ key, name, as }) => [key, name, as])).toEqual([
      ["another", "Costa de Ébano", "Ana"],
      [KEY, "Costa de Marfil", "Ana"],
    ]);
    expect(forgetTable(mine).map(({ key }) => key)).toEqual(["another"]);
    expect(savedTables()).toHaveLength(1);
  });

  it("begin with the last table of before", () => {
    localStorage.setItem("gvvtt:last", JSON.stringify({ key: KEY, name: "La mina" }));
    expect(savedTables()).toEqual([{ origin: HERE, key: KEY, name: "La mina", role: "player" }]);
    forgetTable({ origin: HERE, key: KEY });
    expect(savedTables()).toEqual([]);
  });

  it("are none when what was kept is broken", () => {
    localStorage.setItem("gvvtt:tables", "{no");
    expect(savedTables()).toEqual([]);
    localStorage.setItem("gvvtt:tables", '[null, {"key":1}]');
    expect(savedTables()).toEqual([]);
  });

  it("keep the key of the GM only on the computer of the server", () => {
    saveOwnerKey("secret");
    expect(localStorage.getItem("gvvtt:owner")).toBe("secret");
    saveOwnerKey(undefined);
    expect(ownerKey()).toBeUndefined();
    visit("https://mesa.example");
    saveOwnerKey("secret");
    expect(localStorage.getItem("gvvtt:owner")).toBeNull();
    expect(ownerKey()).toBe("secret");
  });

  it("do not take the new key of the GM for the one that stopped working", () => {
    const sights = new Map<string, Sight>([[ownerId("old"), { state: "refused" }]]);
    expect(sights.get(ownerId("old"))).toEqual({ state: "refused" });
    expect(sights.get(ownerId("new"))).toBeUndefined();
  });

  it("show their role and whether they are open", () => {
    const owner: Sight = {
      state: "seen",
      doors: [{ campaign: "main", name: "La mina", role: "gm", isHosted: true, people: ["GM"] }],
    };
    const list = (sight?: Sight) =>
      entriesOf({ origin: HERE, key: "gm", sight: owner }, [mine], new Map(sight ? [[idOf(mine), sight]] : []));
    expect(list().map(({ role, state }) => [role, state])).toEqual([
      ["gm", "hosted"],
      ["player", "looking"],
    ]);
    expect(list({ state: "away" })[1]?.state).toBe("offline");
    expect(list({ state: "refused" })[1]?.state).toBe("refused");
    const door = { campaign: "main", name: "Otra", role: "assistant" as const, as: "Beto", isHosted: false };
    expect(list({ state: "seen", doors: [{ ...door, people: [] }] })[1]).toMatchObject({
      ...{ name: "Otra", role: "assistant", as: "Beto", state: "offline" },
    });
  });
});

describe("the campaigns of a server that stops answering", () => {
  const seen: Sight = {
    state: "seen",
    doors: [{ campaign: "main", name: "La mina", role: "gm", isHosted: true, people: ["GM"] }],
  };

  it("stay in the list of the GM, offline", () => {
    // Every new attempt that fails says the same again.
    const away = followed(followed(seen, { state: "away" }), { state: "away" });
    const [entry] = entriesOf({ origin: HERE, key: "gm", sight: away }, [], new Map());
    expect(entry).toMatchObject({ name: "La mina", role: "gm", state: "offline", people: [] });
    expect(followed(away, seen)).toBe(seen);
    expect(followed(undefined, { state: "away" })).toEqual({ state: "away" });
    expect(followed(seen, { state: "refused" })).toEqual({ state: "refused" });
  });
});

describe("a lookout", () => {
  const GM: Actor = { role: "gm", name: "GM" };
  let folder: string;
  let campaigns: Campaigns;
  let server: LiveServer;
  const open: Lookout[] = [];

  beforeEach(async () => {
    folder = mkdtempSync(join(tmpdir(), "gvvtt-home-"));
    campaigns = new Campaigns(folder);
    server = await startLiveServer(campaigns, { gmKey: "gm-key", port: 0 });
  });
  afterEach(async () => {
    for (const lookout of open.splice(0)) lookout.stop();
    await server.close();
    campaigns.close();
    rmSync(folder, { recursive: true, force: true });
  });

  const watch = (key: string) => {
    const seen: Sight[] = [];
    open.push(new Lookout(`http://127.0.0.1:${server.port}`, key, (sight) => seen.push(sight), { every: 20 }));
    return seen;
  };

  it("sees a campaign open and close without asking for the key again", async () => {
    const { key } = campaigns.get("main")?.execute(GM, {
      type: "player.invite",
      name: "Ana",
    }) as { key: string };
    const seen = watch(key);
    const isHosted = () => {
      const last = seen.at(-1);
      return last?.state === "seen" ? last.doors[0]?.isHosted : undefined;
    };
    await vi.waitFor(() => expect(isHosted()).toBe(false));
    campaigns.host("main", true);
    await vi.waitFor(() => expect(isHosted()).toBe(true));
    campaigns.host("main", false);
    await vi.waitFor(() => expect(isHosted()).toBe(false));
  });

  it("tells a key of nobody from a server that is not there", async () => {
    const seen = watch("another");
    await vi.waitFor(() => expect(seen.at(-1)).toEqual({ state: "refused" }));
    const gone = watch("gm-key");
    await vi.waitFor(() => expect(gone.at(-1)?.state).toBe("seen"));
    await server.close();
    await vi.waitFor(() => expect(gone.at(-1)).toEqual({ state: "away" }), 5000);
  });
});
