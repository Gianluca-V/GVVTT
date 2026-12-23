import { describe, expect, it } from "vitest";
import { noisesAround, trackAt } from "../src/sound/listen";
import { type Listener, mingle, parseMessage } from "../src/talk/chat";
import type { SeenRoll, SeenToken } from "../src/table/model";

const PLAYERS: Listener[] = [
  { id: "ana", name: "Ana" },
  { id: "ana-maria", name: "Ana María" },
  { id: ":gm", name: "GM" },
];

describe("what somebody writes in the chat", () => {
  const parse = (text: string) => parseMessage(text, PLAYERS);

  it("is said as it is, without what is around it", () => {
    expect(parse("  Hola /r 1d20 ")).toEqual({ type: "chat.say", text: "Hola /r 1d20" });
    expect(parse("   ")).toEqual({ problem: "empty" });
  });

  it("can be a roll, a gesture or a whisper", () => {
    expect(parse("/r 2d6 + 3")).toEqual({ type: "roll.formula", formula: "2d6 + 3" });
    expect(parse("/tirar 1d20")).toEqual({ type: "roll.formula", formula: "1d20" });
    expect(parse("/rs 1d20")).toEqual({ type: "roll.formula", formula: "1d20", secret: true });
    expect(parse("/ciega 1d20")).toEqual({ type: "roll.formula", formula: "1d20", blind: true });
    expect(parse("/me suspira")).toEqual({ type: "chat.say", text: "suspira", emote: true });
    expect(parse("/w ana cuidado")).toEqual({ type: "chat.say", text: "cuidado", to: ["ana"] });
    expect(parse("/gm miento")).toEqual({ type: "chat.say", text: "miento", to: [":gm"] });
  });

  it("finds the longest name, with or without accents", () => {
    expect(parse("/w Ana Maria ¿venís?")).toMatchObject({ to: ["ana-maria"], text: "¿venís?" });
    expect(parse("/w anabel hola")).toEqual({ problem: "nobody" });
  });

  it("explains what it does not understand instead of saying it aloud", () => {
    expect(parse("/w")).toEqual({ problem: "nobody" });
    expect(parse("/w ana")).toEqual({ problem: "empty" });
    expect(parse("/r tres dados")).toEqual({ problem: "formula" });
    expect(parse("/bailar")).toEqual({ problem: "command" });
  });
});

it("puts messages and rolls together, the newest first", () => {
  const roll = (id: number, at: string) => ({ id, at }) as SeenRoll;
  const message = (id: number, at: string) => ({ id, at }) as never;
  const list = mingle([message(1, "2026-01-01T10:00"), message(2, "2026-01-01T12:00")], [
    roll(1, "2026-01-01T11:00"),
  ]);
  expect(list.map(({ key }) => key)).toEqual(["chat:2", "roll:1", "chat:1"]);
});

describe("where a list goes", () => {
  const list = (loop: boolean) => ({
    startedAt: 1000,
    loop,
    tracks: [
      { assetId: "a", seconds: 10 },
      { assetId: "b", seconds: 5 },
    ],
  });

  it("is worked out from the moment it began", () => {
    expect(trackAt(list(true), 1000)).toEqual({ index: 0, offset: 0 });
    expect(trackAt(list(true), 12_000)).toEqual({ index: 1, offset: 1 });
    expect(trackAt(list(true), 1000 + 15_000 + 3000)).toEqual({ index: 0, offset: 3 });
  });

  it("ends when it does not repeat, and waits for a clock that is behind", () => {
    expect(trackAt(list(false), 1000 + 15_000)).toBeUndefined();
    expect(trackAt(list(true), 500)).toEqual({ index: 0, offset: 0 });
    expect(trackAt({ startedAt: 0, loop: true, tracks: [] }, 5)).toBeUndefined();
  });
});

it("lets the GM hear a place from the chosen token, or everything softly", () => {
  const token = (id: string, x: number, sound?: object) =>
    ({ id, sceneId: "cave", size: "medium", position: { x, y: 0, elevation: 0 }, sound }) as unknown as SeenToken;
  const fire = token("fire", 0, { assetId: "f", radius: 20, volume: 0.8 });
  const near = token("near", 2);
  const heard = (chosen?: SeenToken) =>
    noisesAround([fire, near], chosen).map(({ id, volume }) => [id, volume]);
  expect(heard(near)).toEqual([["fire", 0.4]]);
  expect(heard(token("far", 9))).toEqual([]);
  expect(heard()).toEqual([["fire", 0.4]]);
});
