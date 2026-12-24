import { describe, expect, it } from "vitest";
import type { Actor, Command, Signal } from "../src/index";
import { createEncounter, GM } from "./helpers";

type Context = ReturnType<typeof createEncounter>;
const NONE = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
const as = (context: Context, actor: Actor) => (command: object) =>
  context.table.execute(actor, command as Command) as Record<string, unknown>;
const get = (context: Context, actor: Actor, key: string) =>
  context.table.view(actor).get(key) as Record<string, unknown> | undefined;
const create = (context: Context, kind: string, data: object) =>
  as(context, GM)({ type: "entity.create", kind, data });

describe("journal", () => {
  it("shows an entry to some players, and never what is still a secret", () => {
    const context = createEncounter();
    const { ana, beto } = context;
    const content = "Hola\n:::secreto\nSECRET-SPY\n:::\nChau";
    create(context, "journal", { id: "nota", title: "Nota", content, readers: ["ana"] });
    expect(get(context, beto, "journal:nota")).toBeUndefined();
    expect(get(context, ana, "journal:nota")).toMatchObject({ content: "Hola\nChau" });
    expect(JSON.stringify([...context.table.view(ana)])).not.toContain("SECRET-SPY");
    // Who else reads it is not their business.
    expect(get(context, ana, "journal:nota")).not.toHaveProperty("readers");
  });

  it("lets players write their own entries, private or for everybody", () => {
    const context = createEncounter();
    const { ana, beto } = context;
    const [byAna, byBeto] = [as(context, ana), as(context, beto)];
    byAna({ type: "entity.create", kind: "journal", data: { id: "mia", title: "Mía", content: "x" } });
    expect(get(context, ana, "journal:mia")).toMatchObject({ own: true, canWrite: true });
    expect(get(context, beto, "journal:mia")).toBeUndefined();
    expect(get(context, GM, "journal:mia")).toMatchObject({ playerId: "ana", visibility: "gm" });
    const update = (patch: object) => ({ type: "entity.update", kind: "journal", id: "mia", patch });
    byAna(update({ visibility: "players", content: "todos" }));
    expect(get(context, beto, "journal:mia")).toMatchObject({ content: "todos", by: "Ana" });
    expect(get(context, beto, "journal:mia")).not.toHaveProperty("canWrite");
    expect(() => byBeto(update({ content: "no" }))).toThrow(/cannot/);
    expect(() => byAna(update({ playerId: "beto" }))).toThrow(/cannot/);
    byAna(update({ writers: ["beto"] }));
    byBeto(update({ content: "entre los dos" }));
    expect(() => byBeto(update({ writers: [] }))).toThrow(/cannot/);
    expect(() => byBeto({ type: "entity.delete", kind: "journal", id: "mia" })).toThrow(/cannot/);
    byAna({ type: "entity.delete", kind: "journal", id: "mia" });
    expect(get(context, GM, "journal:mia")).toBeUndefined();
    const forged = { id: "otra", title: "Otra", playerId: "beto" };
    expect(() => byAna({ type: "entity.create", kind: "journal", data: forged })).toThrow(/cannot/);
  });

  it("does not let somebody write over a secret that they do not see", () => {
    const context = createEncounter();
    const { ana } = context;
    const data = { id: "nota", title: "Nota", writers: ["ana"], content: "a\n:::secreto\nb\n:::" };
    create(context, "journal", data);
    expect(get(context, ana, "journal:nota")).not.toHaveProperty("canWrite");
    const update = { type: "entity.update", kind: "journal", id: "nota", patch: { content: "x" } };
    expect(() => as(context, ana)(update)).toThrow(/cannot/);
  });

  it("does not tell a player that an entry exists", () => {
    const context = createEncounter();
    create(context, "journal", { id: "nota", title: "Nota" });
    const update = (id: string) => () =>
      as(context, context.ana)({ type: "entity.update", kind: "journal", id, patch: { content: "x" } });
    const messageOf = (run: () => unknown) => {
      try {
        run();
      } catch (error) {
        return String(error).replace(/nota|nada/, "");
      }
      return "";
    };
    expect(messageOf(update("nota"))).toBe(messageOf(update("nada")));
  });
});

it("shows something to whoever the GM chooses, for a moment", () => {
  const context = createEncounter();
  const heard: Signal[] = [];
  context.table.onSignal((signal) => heard.push(signal));
  const image = `${"c".repeat(64)}.png`;
  as(context, GM)({ type: "signal.show", title: "El mapa", assetId: image, to: ["ana"] });
  expect(heard).toEqual([{ kind: "show", title: "El mapa", assetId: image, to: ["ana"] }]);
  expect(() => as(context, context.ana)({ type: "signal.show", title: "Yo" })).toThrow(/cannot/);
});

describe("random tables", () => {
  const rows = [
    { from: 1, to: 9, text: "Nada" },
    { from: 10, to: 20, text: "[[2d4]] lobos" },
  ];

  it("say what comes out, with its own dice rolled", () => {
    const context = createEncounter(10);
    create(context, "random-table", { id: "bosque", name: "Bosque", formula: "1d20", rows });
    const rolled = as(context, GM)({ type: "table.roll", tableId: "bosque" });
    expect(rolled).toMatchObject({ kind: "table", name: "Bosque", text: "8 lobos", roll: { total: 10 } });
    const [roll] = [...context.table.view(context.ana)].filter(([key]) => key.startsWith("roll:"));
    expect(roll?.[1]).toMatchObject({ result: { text: "8 lobos" } });
    as(context, GM)({ type: "table.roll", tableId: "bosque", secret: true });
    expect([...context.table.view(context.ana).keys()].filter((key) => key.startsWith("roll:"))).toHaveLength(1);
  });

  it("are for players only when the GM opens them", () => {
    const context = createEncounter();
    create(context, "random-table", { id: "bosque", name: "Bosque", rows });
    const roll = { type: "table.roll", tableId: "bosque" };
    expect(get(context, context.ana, "random-table:bosque")).toBeUndefined();
    expect(() => as(context, context.ana)(roll)).toThrow(/no random-table/);
    as(context, GM)({ type: "entity.update", kind: "random-table", id: "bosque", patch: { open: true } });
    // The name is enough: what can come out is a surprise.
    expect(get(context, context.ana, "random-table:bosque")).toEqual({ id: "bosque", name: "Bosque" });
    expect(as(context, context.ana)(roll)).toMatchObject({ kind: "table" });
  });
});

describe("decks", () => {
  const withDeck = (extra = {}) => {
    const context = createEncounter(1);
    const cards = ["uno", "dos", "tres", "cuatro"].map((id) => ({ id, name: `SECRET-${id}` }));
    create(context, "deck", { id: "destino", name: "Destino", cards, open: true, ...extra });
    return context;
  };
  const textOf = (context: Context, actor: Actor) => JSON.stringify([...context.table.view(actor)]);

  it("deal cards that only their owner sees", () => {
    const context = withDeck();
    const { ana, beto } = context;
    as(context, GM)({ type: "deck.shuffle", deckId: "destino" });
    as(context, ana)({ type: "deck.draw", deckId: "destino", count: 2 });
    const seen = get(context, ana, "deck:destino") as { hand: { id: string }[]; left: number };
    expect(seen).toMatchObject({ left: 2, hands: { ana: 2 } });
    expect(seen.hand).toHaveLength(2);
    expect(get(context, beto, "deck:destino")).toMatchObject({ left: 2, hands: { ana: 2 }, hand: [] });
    expect(textOf(context, beto)).not.toContain("SECRET");
    expect(() => as(context, ana)({ type: "deck.draw", deckId: "destino", count: 3 })).toThrow(/2 cards/);
    const [card] = seen.hand;
    as(context, ana)({ type: "deck.play", deckId: "destino", cardId: card?.id });
    expect(get(context, beto, "deck:destino")).toMatchObject({ top: { id: card?.id }, hands: { ana: 1 } });
    const [message] = [...context.table.view(beto)].filter(([key]) => key.startsWith("chat:"));
    expect(message?.[1]).toMatchObject({ name: "Ana", card: { deck: "Destino", name: `SECRET-${card?.id}` } });
    expect(() => as(context, beto)({ type: "deck.play", deckId: "destino", cardId: card?.id })).toThrow();
    as(context, GM)({ type: "deck.shuffle", deckId: "destino" });
    expect(get(context, ana, "deck:destino")).toMatchObject({ left: 4, hands: {}, hand: [] });
  });

  it("go through every card once, whatever the order", () => {
    const context = withDeck();
    as(context, GM)({ type: "deck.shuffle", deckId: "destino" });
    as(context, GM)({ type: "deck.draw", deckId: "destino", count: 4, to: "ana" });
    const { hand } = get(context, context.ana, "deck:destino") as { hand: { id: string }[] };
    expect(hand.map(({ id }) => id).sort()).toEqual(["cuatro", "dos", "tres", "uno"]);
  });

  it("are never in the order in which somebody wrote them", () => {
    const context = withDeck();
    // The die always takes the first of those left, unless nobody shuffled.
    context.table.execute(context.ana, { type: "deck.draw", deckId: "destino", count: 1 });
    expect(context.store.get("deck", "destino")?.pile).toHaveLength(3);
    const loaded = createEncounter(3);
    const cards = ["uno", "dos", "tres"].map((id) => ({ id, name: id }));
    create(loaded, "deck", { id: "d", name: "D", cards });
    as(loaded, GM)({ type: "deck.draw", deckId: "d" });
    expect(loaded.store.get("deck", "d")?.hands).toEqual({ ":gm": ["tres"] });
  });

  it("stay closed until the GM opens them", () => {
    const context = withDeck({ open: false });
    expect(get(context, context.ana, "deck:destino")).toBeUndefined();
    const draw = { type: "deck.draw", deckId: "destino" };
    expect(() => as(context, context.ana)(draw)).toThrow(/no deck/);
    expect(() => as(context, context.ana)({ ...draw, to: "beto" })).toThrow();
    as(context, GM)({ ...draw, to: "ana" });
    // Whoever has a card sees the deck that it comes from.
    expect(get(context, context.ana, "deck:destino")).toMatchObject({ hand: [{}] });
  });
});

describe("containers", () => {
  const withChest = (extra = {}) => {
    const context = createEncounter();
    create(context, "item", { id: "gema", name: "Gema", kind: "treasure", cost: 50, gmNotes: "SECRET-CURSE" });
    create(context, "container", {
      id: "cofre",
      name: "Cofre",
      open: true,
      notes: "SECRET-NOTES",
      items: [{ id: "g", itemId: "gema", quantity: 3 }],
      currency: { gp: 10 },
      ...extra,
    });
    return context;
  };
  const inventoryOf = (context: Context) => context.store.get("character", "aria");

  it("open for the players when the GM says so", () => {
    const context = withChest({ open: false });
    const { ana } = context;
    expect(get(context, ana, "container:cofre")).toBeUndefined();
    expect(get(context, ana, "item:gema")).toBeUndefined();
    const take = { type: "container.take", containerId: "cofre", entryId: "g", characterId: "aria" };
    expect(() => as(context, ana)(take)).toThrow(/no container/);
    as(context, GM)({ type: "entity.update", kind: "container", id: "cofre", patch: { open: true } });
    expect(get(context, ana, "container:cofre")).toMatchObject({ items: [{ itemId: "gema" }] });
    expect(get(context, ana, "item:gema")).toMatchObject({ name: "Gema" });
    expect(JSON.stringify([...context.table.view(ana)])).not.toMatch(/SECRET-(NOTES|CURSE)/);
  });

  it("give what they have to a character, and take it back", () => {
    const context = withChest();
    const { ana, beto } = context;
    const take = { type: "container.take", containerId: "cofre", entryId: "g", characterId: "aria" };
    as(context, ana)({ ...take, quantity: 2 });
    expect(inventoryOf(context)?.inventory).toMatchObject([{ itemId: "longbow" }, { itemId: "gema", quantity: 2 }]);
    expect(context.store.get("container", "cofre")?.items).toMatchObject([{ quantity: 1 }]);
    expect(() => as(context, ana)({ ...take, quantity: 2 })).toThrow(/1/);
    expect(() => as(context, beto)(take)).toThrow(/cannot/);
    as(context, ana)(take);
    expect(context.store.get("container", "cofre")?.items).toEqual([]);
    const entry = inventoryOf(context)?.inventory.find(({ itemId }) => itemId === "gema");
    // The same thing does not take two places.
    expect(entry).toMatchObject({ quantity: 3 });
    as(context, ana)({ type: "container.put", containerId: "cofre", characterId: "aria", entryId: entry?.id, quantity: 3 });
    expect(context.store.get("container", "cofre")?.items).toMatchObject([{ itemId: "gema", quantity: 3 }]);
    as(context, ana)({ type: "container.coins", containerId: "cofre", characterId: "aria", currency: { gp: 4 } });
    expect(inventoryOf(context)?.currency).toEqual({ ...NONE, gp: 4 });
    as(context, ana)({ type: "container.coins", containerId: "cofre", characterId: "aria", currency: { gp: -1 } });
    expect(context.store.get("container", "cofre")?.currency).toEqual({ ...NONE, gp: 7 });
    const tooMuch = { type: "container.coins", containerId: "cofre", characterId: "aria", currency: { pp: 1 } };
    expect(() => as(context, ana)(tooMuch)).toThrow(/coins/);
  });

  it("sell and buy when they are a shop", () => {
    const context = withChest({ use: "shop", items: [{ id: "g", itemId: "gema", quantity: 3, price: 40 }] });
    const { ana } = context;
    const buy = { type: "container.take", containerId: "cofre", entryId: "g", characterId: "aria" };
    expect(() => as(context, ana)(buy)).toThrow(/40/);
    expect(get(context, ana, "container:cofre")).toMatchObject({ items: [{ price: 40 }] });
    as(context, GM)({ type: "entity.update", kind: "character", id: "aria", patch: { currency: { gp: 45 } } });
    as(context, ana)(buy);
    expect(inventoryOf(context)?.currency).toEqual({ ...NONE, gp: 5 });
    expect(context.store.get("container", "cofre")?.currency).toEqual({ ...NONE, gp: 50 });
    const entry = inventoryOf(context)?.inventory.find(({ itemId }) => itemId === "gema");
    as(context, ana)({ type: "container.put", containerId: "cofre", characterId: "aria", entryId: entry?.id });
    // Half of what the manual says that it is worth.
    expect(inventoryOf(context)?.currency).toEqual({ ...NONE, gp: 30 });
    const coins = { type: "container.coins", containerId: "cofre", characterId: "aria", currency: { gp: 1 } };
    expect(() => as(context, ana)(coins)).toThrow(/cannot/);
  });

  it("share their coins among the characters", () => {
    const context = withChest();
    create(context, "character", { id: "bron", name: "Bron" });
    create(context, "character", { id: "cid", name: "Cid" });
    const split = { type: "container.split", containerId: "cofre", characterIds: ["aria", "bron", "cid"] };
    expect(() => as(context, context.ana)(split)).toThrow(/cannot/);
    as(context, GM)(split);
    expect(context.store.get("character", "bron")?.currency).toEqual({ ...NONE, gp: 3 });
    expect(context.store.get("container", "cofre")?.currency).toEqual({ ...NONE, gp: 1 });
  });

  it("keep an item that is worn from staying worn inside", () => {
    const context = withChest();
    as(context, context.ana)({ type: "container.put", containerId: "cofre", characterId: "aria", entryId: "bow" });
    expect(inventoryOf(context)?.inventory).toEqual([]);
    as(context, context.ana)({
      type: "container.take",
      containerId: "cofre",
      entryId: context.store.get("container", "cofre")?.items.at(-1)?.id,
      characterId: "aria",
    });
    expect(inventoryOf(context)?.inventory).toMatchObject([{ itemId: "longbow", equipped: false }]);
  });
});

it("gives experience to several characters at once", () => {
  const context = createEncounter();
  create(context, "character", { id: "bron", name: "Bron", experience: 50 });
  const give = { type: "party.experience", characterIds: ["aria", "bron"], experience: 100 };
  expect(() => as(context, context.ana)(give)).toThrow(/cannot/);
  as(context, GM)(give);
  expect(context.store.get("character", "aria")?.experience).toBe(100);
  expect(context.store.get("character", "bron")?.experience).toBe(150);
});

it("tells players what their companions notice, and nothing else of their sheets", () => {
  const context = createEncounter();
  const member = get(context, context.beto, "member:aria");
  expect(member).toMatchObject({ id: "aria", name: "Aria", level: 1, passives: { perception: 10 } });
  expect(JSON.stringify(member)).not.toContain("SECRET");
  expect(member).not.toHaveProperty("currentHp");
  // Somebody that no player has is not in the group.
  create(context, "character", { id: "traidor", name: "SECRET-TRAITOR" });
  expect(get(context, context.beto, "member:traidor")).toBeUndefined();
});

it("keeps prepared encounters away from the players", () => {
  const context = createEncounter();
  create(context, "encounter", { id: "e", name: "SECRET-E", groups: [{ npcId: "goblin", count: 3 }] });
  expect(get(context, context.ana, "encounter:e")).toBeUndefined();
  expect(() => create(context, "encounter", { id: "f", name: "F", groups: [{ npcId: "nadie" }] })).toThrow(/nadie/);
});

describe("time", () => {
  it("goes by for everybody, and takes away what does not last that long", () => {
    const context = createEncounter();
    const effect = (id: string, rounds?: number) => ({ id, name: id, effects: [], ...(rounds ? { rounds } : {}) });
    const activeEffects = [effect("corto", 10), effect("largo", 100), effect("siempre")];
    as(context, GM)({ type: "entity.update", kind: "character", id: "aria", patch: { activeEffects } });
    as(context, GM)({ type: "time.advance", minutes: 5 });
    expect(context.store.get("character", "aria")?.activeEffects).toMatchObject([
      { id: "largo", rounds: 50 },
      { id: "siempre" },
    ]);
    expect(get(context, context.ana, "campaign:main")).toMatchObject({ time: 5 });
    as(context, GM)({ type: "time.advance", minutes: -10 });
    expect(get(context, context.ana, "campaign:main")).toMatchObject({ time: 0 });
    expect(() => as(context, context.ana)({ type: "time.advance", minutes: 5 })).toThrow(/cannot/);
  });
});
