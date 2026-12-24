import { describe, expect, it } from "vitest";
import { castingWays, type KnownSpell, type Spell } from "../src/index";

const known = (spell: Partial<Spell>, more: Partial<KnownSpell> = {}): KnownSpell => ({
  spell: { id: "x", name: "X", level: 1, ritual: false, ...spell } as Spell,
  prepared: true,
  ...more,
});

describe("the ways of casting a spell", () => {
  it("go from the lowest slot, and tell how many are left", () => {
    const sheet = { spellSlots: [4, 3, 0] };
    expect(castingWays(sheet, known({}), { spellSlotsSpent: [4, 1, 0] })).toEqual([
      { slotLevel: 1, left: 0 },
      { slotLevel: 2, left: 2 },
    ]);
    expect(castingWays(sheet, known({ level: 3 }), {})).toEqual([]);
    expect(castingWays(sheet, known({ level: 2, ritual: true }), {})).toEqual([
      { slotLevel: 2, left: 3 },
      { free: true },
    ]);
  });

  it("spend the pact first, which is back sooner", () => {
    const sheet = { spellSlots: [2], pactMagic: { slots: 2, level: 3 } };
    expect(castingWays(sheet, known({}), { pactSlotsSpent: 1 })).toEqual([
      { slotLevel: 3, pact: true, left: 1 },
      { slotLevel: 1, left: 2 },
    ]);
    expect(castingWays(sheet, known({ level: 4 }), {})).toEqual([]);
  });

  it("cost nothing for cantrips, nor for creatures without slots", () => {
    expect(castingWays({ spellSlots: [2] }, known({ level: 0 }), {})).toEqual([{}]);
    const creature = { isCreature: true };
    expect(castingWays({ spellSlots: [] }, known({}, { slotLevel: 3 }), creature)).toEqual([{ slotLevel: 3 }]);
    expect(castingWays({ spellSlots: [] }, known({}, { uses: 2, left: 1 }), creature)).toEqual([{ left: 1 }]);
    expect(castingWays({ spellSlots: [3] }, known({}), creature)).toEqual([{ slotLevel: 1, left: 3 }]);
  });
});
