import type { Spell } from "./content";
import type { NpcAction, NpcCasting } from "./creature";
import type { Ability } from "./types";

const ABILITY_NAMES: Readonly<Record<string, Ability>> = {
  inteligencia: "int",
  sabiduría: "wis",
  carisma: "cha",
  constitución: "con",
};
const PRINTED = /utiliza (?:el|la|su) (\p{L}+) como aptitud mágica(?: \(([^)]*)\))?/u;
/** "A voluntad: luz, mano de mago" or "1/día cada uno: bola de fuego (versión de nivel 5)". */
const LIST = /^(?:(A voluntad)|(\d+)\/día(?: cada uno)?):\s*(.+)$/;

const names = new WeakMap<object, ReadonlyMap<string, string>>();
function idsByName(spells: ReadonlyMap<string, Spell>): ReadonlyMap<string, string> {
  const known = names.get(spells);
  if (known) return known;
  const ids = new Map([...spells.values()].map(({ id, name }) => [name.toLowerCase(), id]));
  names.set(spells, ids);
  return ids;
}

/** The spells of a creature: those that somebody chose for it, or those that its text tells. */
export function castingOf(
  npc: {
    spellcasting?: NpcCasting | undefined;
    actions: readonly Pick<NpcAction, "description">[];
    traits: readonly { description: string }[];
  },
  spells: ReadonlyMap<string, Spell>,
): NpcCasting | undefined {
  if (npc.spellcasting) return npc.spellcasting;
  for (const { description } of [...npc.actions, ...npc.traits]) {
    const [, named = "", numbers = ""] = PRINTED.exec(description) ?? [];
    const ability = ABILITY_NAMES[named.toLowerCase()];
    if (!ability) continue;
    const list = printedSpells(description, spells);
    if (list.length === 0) continue;
    const dc = /CD [^\d]*(\d+)/.exec(numbers)?.[1];
    const attack = /([+-]\d+) a acertar/.exec(numbers)?.[1];
    return {
      ability,
      slots: [],
      spells: list,
      ...(dc ? { saveDc: Number(dc) } : {}),
      ...(attack ? { attack: Number(attack) } : {}),
    };
  }
  return undefined;
}

function printedSpells(text: string, spells: ReadonlyMap<string, Spell>): NpcCasting["spells"] {
  const found = new Map<string, NpcCasting["spells"][number]>();
  for (const line of text.split("\n")) {
    const [, atWill, times, list] = LIST.exec(line.trim()) ?? [];
    if (!list) continue;
    // The notes of a spell go between brackets, and can have commas of their own.
    for (const [written] of list.matchAll(/(?:\([^)]*\)|[^,(])+/g)) {
      const name = written.replace(/\([^)]*\)/g, "").trim().replace(/\.$/, "").toLowerCase();
      const spellId = idsByName(spells).get(name);
      if (!spellId || found.has(spellId)) continue;
      const version = /versión de nivel (\d)/.exec(written)?.[1];
      found.set(spellId, {
        spellId,
        ...(atWill ? {} : { uses: Number(times) }),
        ...(version ? { slotLevel: Number(version) } : {}),
      });
    }
  }
  return [...found.values()];
}
