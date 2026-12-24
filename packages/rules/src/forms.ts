import type { Character } from "./character";
import type { Content } from "./content";
import type { Form } from "./creature";
import {
  type CharacterSheet,
  defensesOf,
  deriveOwnShape,
  type DeriveOptions,
  type D20Stat,
  fixed,
  fixedParts,
  passiveScore,
  proficiencyBonusAt,
  sensesOf,
  speedOf,
} from "./derive";
import type { FlatPart } from "./types";

/** The numbers of a character, or those of what it has turned into. */
export function deriveCharacter(
  character: Character,
  content: Content,
  options: DeriveOptions = {},
): CharacterSheet {
  const { form, ...own } = character;
  const itself = deriveOwnShape(own, content, options);
  if (!form) return itself;

  // Whatever somebody wears melts into their new body.
  const inventory = own.inventory.map((entry) => ({ ...entry, equipped: false }));
  const { str, dex, con } = form.abilities;
  const body: Character =
    form.kind === "wild-shape"
      ? { ...own, inventory, abilities: { ...own.abilities, str, dex, con } }
      : {
          ...own,
          ...{ inventory, abilities: form.abilities, classes: [], feats: [], features: [] },
          ...{ skills: {}, extraSaves: [], spells: [], activeFeatures: [], senses: undefined },
          ...{ species: undefined, background: undefined },
        };
  const sheet = deriveOwnShape(body, content, options);
  return {
    ...sheet,
    ...inBody(sheet, form, own),
    ...(form.kind === "polymorph" ? { proficiencyBonus: proficiencyBonusAt(form.challengeRating) } : {}),
    level: itself.level,
    // Nobody gains or loses hit points by changing: whoever does it gets temporary ones.
    maxHp: itself.maxHp,
    currentHp: itself.currentHp,
    missingContent: itself.missingContent,
  };
}

/** What comes from the creature, whoever is inside. */
function inBody(
  sheet: CharacterSheet,
  form: Form,
  { activeEffects }: Pick<Character, "activeEffects">,
): Partial<CharacterSheet> {
  const { effects, facts, conditions } = sheet;
  const base = (value: number): FlatPart => ({ source: { kind: "base" }, value });
  const speed = speedOf([base(form.speed), ...fixedParts(effects, "speed", facts)], conditions);
  const saves = raised(sheet.saves, form.saves);
  const skills = raised(sheet.skills, form.skills);
  const passive = passiveScore(skills.perception);
  const { kind, name, movement, actions, traits } = form;
  return {
    size: form.size,
    ac: fixed([base(form.ac), ...fixedParts(effects, "ac", facts)]),
    speed: speed.total,
    speedParts: speed.parts,
    ...sensesOf({ senses: form.senses, activeEffects }, form.darkvision),
    defenses: defensesOf(effects, form),
    ...{ saves, skills, weapons: [] },
    passivePerception: passive.total,
    passiveParts: passive.parts,
    form: { kind, name, movement, actions, traits },
  };
}

const TRAINING: ReadonlySet<string> = new Set(["ability", "proficiency", "expertise"]);

/** The better of what somebody knows and what the stat block prints. */
function raised<Key extends string>(
  stats: Record<Key, D20Stat>,
  printed: Partial<Record<Key, number>>,
): Record<Key, D20Stat> {
  const result = { ...stats };
  for (const [key, total] of Object.entries(printed) as [Key, number][]) {
    const stat = stats[key];
    const own = stat.parts
      .filter(({ source }) => TRAINING.has(source.kind))
      .reduce((sum, { value }) => sum + value, 0);
    if (total <= own) continue;
    const part = { source: { kind: "situation", id: "statblock" }, value: total - own } as const;
    result[key] = { ...stat, parts: [...stat.parts, part] };
  }
  return result;
}
