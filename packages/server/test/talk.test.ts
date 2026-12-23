import { describe, expect, it, vi } from "vitest";
import type { Actor, Command, Signal } from "../src/index";
import { createEncounter, createTable, GM } from "./helpers";

const TUNE = `${"a".repeat(64)}.mp3`;
const STORM = `${"b".repeat(64)}.ogg`;

type Seen = Record<string, unknown> & { id: number };
const seen = (table: ReturnType<typeof createEncounter>["table"], actor: Actor, kind: string) =>
  [...table.view(actor)].filter(([key]) => key.startsWith(`${kind}:`)).map(([, value]) => value as Seen);

describe("chat", () => {
  const say = (context: ReturnType<typeof createEncounter>, actor: Actor, message: object) =>
    context.table.execute(actor, { type: "chat.say", ...message } as Command);

  it("reaches everybody with the name of whoever says it, and is still there later", () => {
    const context = createEncounter();
    const { table, ana, beto } = context;
    say(context, ana, { text: "  Hola a todos  " });
    say(context, GM, { text: "Bienvenidos" });
    for (const actor of [GM, ana, beto]) {
      expect(seen(table, actor, "chat")).toMatchObject([
        { by: ana.role === "player" ? ana.playerId : "", name: "Ana", kind: "say", text: "Hola a todos" },
        { by: ":gm", name: "GM", kind: "say", text: "Bienvenidos" },
      ]);
    }
    expect(context.store.messages(10)).toHaveLength(2);
  });

  it("keeps a whisper between who whispers, who hears it and the GM", () => {
    const context = createEncounter();
    const { table, gm, ana, beto } = context;
    const { playerId } = gm({ type: "player.invite", name: "Caro" }) as { playerId: string };
    const caro: Actor = { role: "player", playerId };
    say(context, ana, { text: "Tengo la llave", to: ["beto"] });
    expect(seen(table, beto, "chat")).toMatchObject([{ text: "Tengo la llave", to: ["beto"] }]);
    expect(seen(table, ana, "chat")).toHaveLength(1);
    expect(seen(table, GM, "chat")).toHaveLength(1);
    expect(seen(table, caro, "chat")).toHaveLength(0);
    say(context, ana, { text: "GM, miento", to: [":gm"] });
    expect(seen(table, beto, "chat")).toHaveLength(1);
    expect(() => say(context, ana, { text: "Hola", to: ["nadie"] })).toThrow(/nadie/);
  });

  it("lets each one speak as their own characters, and the GM as anybody", () => {
    const context = createEncounter();
    const { table, ana, beto } = context;
    say(context, ana, { text: "¡Al ataque!", as: { characterId: "aria" } });
    say(context, ana, { text: "desenvaina", emote: true, as: { tokenId: "t-aria" } });
    say(context, GM, { text: "Grr", as: { tokenId: "t-goblin" } });
    say(context, GM, { text: "¿Una cerveza?", as: { name: "La posadera" } });
    expect(seen(table, beto, "chat")).toMatchObject([
      { name: "Aria", characterId: "aria", kind: "say" },
      { name: "aria", tokenId: "t-aria", kind: "emote" },
      { name: "goblin", tokenId: "t-goblin" },
      { name: "La posadera" },
    ]);
    const forbidden = [{ characterId: "aria" }, { tokenId: "t-goblin" }, { name: "GM" }];
    for (const as of forbidden) {
      expect(() => say(context, beto, { text: "Soy otro", as })).toThrow(/cannot/);
    }
    // One that Beto cannot see looks the same as one that does not exist.
    expect(() => say(context, beto, { text: "?", as: { tokenId: "t-assassin" } })).toThrow(/There is no token/);
  });

  it("does not say which hidden token spoke", () => {
    const context = createEncounter();
    say(context, GM, { text: "Te veo…", as: { tokenId: "t-assassin" } });
    const [message] = seen(context.table, context.beto, "chat");
    expect(message).not.toHaveProperty("tokenId");
    expect(seen(context.table, GM, "chat")[0]).toMatchObject({ tokenId: "t-assassin" });
  });

  it("lets each one take back what they said, and the GM anything", () => {
    const context = createEncounter();
    const { table, ana, beto } = context;
    const { messageId } = say(context, ana, { text: "Ups" }) as { messageId: number };
    expect(() => table.execute(beto, { type: "chat.remove", messageId })).toThrow(/cannot/);
    table.execute(ana, { type: "chat.remove", messageId });
    expect(seen(table, beto, "chat")).toHaveLength(0);
    expect(context.store.messages(10)).toHaveLength(0);
    const other = say(context, ana, { text: "Otra" }) as { messageId: number };
    table.execute(GM, { type: "chat.remove", messageId: other.messageId });
    expect(seen(table, GM, "chat")).toHaveLength(0);
  });

  it("refuses an empty message", () => {
    expect(() => say(createEncounter(), GM, { text: "   " })).toThrow();
  });
});

describe("sound", () => {
  const withLists = () => {
    const context = createEncounter();
    const track = (id: string, assetId = TUNE) => ({ id, name: `SECRET-${id}`, assetId, seconds: 60 });
    const list = (id: string, use: string, extra = {}) =>
      context.gm({
        type: "entity.create",
        kind: "playlist",
        data: { id, name: `SECRET-${id}`, use, tracks: [track("one"), track("two", STORM)], ...extra },
      });
    list("travel", "music");
    list("battle", "music");
    list("rain", "ambience", { volume: 0.3 });
    list("doors", "effects");
    return context;
  };

  it("plays for everybody from the same moment, without telling the names", () => {
    vi.useFakeTimers({ now: 5000 });
    try {
      const { table, gm, ana } = withLists();
      gm({ type: "sound.start", playlistId: "travel", trackId: "two" });
      const [music] = seen(table, ana, "music");
      expect(music).toMatchObject({
        startedAt: 5000,
        loop: true,
        volume: 0.6,
        tracks: [
          { assetId: STORM, seconds: 60 },
          { assetId: TUNE, seconds: 60 },
        ],
      });
      expect(JSON.stringify([...table.view(ana)])).not.toMatch(/SECRET-(travel|one|two)/);
      expect(seen(table, GM, "music")).toMatchObject([{ playlistId: "travel" }]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("changes the music for another and leaves the ambience", () => {
    const { table, gm, ana } = withLists();
    gm({ type: "sound.start", playlistId: "travel" });
    gm({ type: "sound.start", playlistId: "rain" });
    gm({ type: "sound.start", playlistId: "battle" });
    const playing = () => seen(table, GM, "music").map(({ playlistId }) => playlistId);
    expect(playing()).toEqual(["rain", "battle"]);
    gm({ type: "sound.stop", playlistId: "battle" });
    expect(playing()).toEqual(["rain"]);
    gm({ type: "entity.update", kind: "playlist", id: "rain", patch: { volume: 0.9 } });
    expect(seen(table, ana, "music")).toMatchObject([{ volume: 0.9 }]);
    gm({ type: "entity.delete", kind: "playlist", id: "rain" });
    expect(seen(table, ana, "music")).toEqual([]);
    gm({ type: "sound.start", playlistId: "battle" });
    gm({ type: "sound.stop" });
    expect(playing()).toEqual([]);
  });

  it("plays an effect once, and only the GM decides what sounds", () => {
    const { table, gm, ana } = withLists();
    const heard: Signal[] = [];
    table.onSignal((signal) => heard.push(signal));
    gm({ type: "sound.effect", playlistId: "doors", trackId: "one" });
    expect(heard).toEqual([{ kind: "sound", assetId: TUNE, volume: 0.6 }]);
    expect(seen(table, ana, "music")).toEqual([]);
    expect(() => table.execute(ana, { type: "sound.start", playlistId: "travel" })).toThrow(/cannot/);
    expect(() => gm({ type: "sound.effect", playlistId: "doors", trackId: "nope" })).toThrow(/nope/);
    expect([...table.view(ana).keys()].filter((key) => key.startsWith("playlist:"))).toEqual([]);
  });

  it("is louder near a token that sounds, without giving away where it is", () => {
    const { table, gm, ana, beto } = createEncounter();
    const sound = { assetId: STORM, radius: 20, volume: 0.8 };
    gm({ type: "entity.update", kind: "token", id: "t-assassin", patch: { sound } });
    const heard = () => seen(table, ana, "noise");
    expect(heard()).toMatchObject([{ sceneId: "cave", assetId: STORM, volume: 0.6 }]);
    expect(JSON.stringify(heard())).not.toContain("assassin");
    expect(Object.keys(heard()[0] ?? {}).sort()).toEqual(["assetId", "id", "sceneId", "volume"]);
    // Beto has nobody there.
    expect(seen(table, beto, "noise")).toEqual([]);
    gm({ type: "token.move", tokenId: "t-aria", path: [{ x: 8, y: 0, elevation: 0 }] });
    expect(heard()).toEqual([]);
    expect(table.view(beto).get("token:t-assassin")).toBeUndefined();
    gm({ type: "entity.update", kind: "token", id: "t-goblin", patch: { sound } });
    expect(table.view(ana).get("token:t-goblin")).not.toHaveProperty("sound");
  });

  it("needs a list that exists", () => {
    const { gm } = createTable();
    expect(() => gm({ type: "sound.start", playlistId: "none" })).toThrow(/none/);
  });
});
