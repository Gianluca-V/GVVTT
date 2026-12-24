import type { Item, Spell, Weapon } from "./content";
import {
  type CharacterSheet,
  type D20Stat,
  d20Stat,
  type FixedStat,
  type Sheet,
} from "./derive";
import { type DiceTerm, formatTerms, parseFormula } from "./dice";
import { type FilterFacts, filterMatches } from "./effects";
import { hiddenMark } from "./details";
import { RuleError } from "./errors";
import type { NpcSheet } from "./npc";
import type { Ability, FlatPart, RolledDamageType, Source } from "./types";

export interface DamageComponent {
  source: Source;
  type: RolledDamageType;
  formula?: string;
  parts: FlatPart[];
  minimumFace?: number;
}

/** An attack ready to roll: every modifier is known except the circumstances of the target. */
export interface Attack {
  name: string;
  delivery: "melee" | "ranged";
  ability?: Ability;
  toHit: D20Stat;
  damage: DamageComponent[];
  criticalFrom: number;
  reach: number;
  range?: { normal: number; long: number };
  mastery?: Weapon["mastery"];
}

export interface WeaponAttackOptions {
  /** Uses the versatile damage. */
  twoHanded?: boolean;
  /** The extra attack of a light weapon. */
  offHand?: boolean;
  /** Throws a melee weapon that has the thrown property. */
  thrown?: boolean;
  /** Replaces the usual ability, for features that allow it. */
  ability?: Ability;
}

export function weaponAttack(
  sheet: CharacterSheet,
  entryId: string,
  options: WeaponAttackOptions = {},
): Attack {
  const equipped = sheet.weapons.find((candidate) => candidate.entryId === entryId);
  if (!equipped) throw new RuleError("weapon-not-equipped", entryId);

  const { item, weapon, trained } = equipped;
  const has = (property: Weapon["properties"][number]) => weapon.properties.includes(property);
  const monkWeapon =
    sheet.martialArtsDie !== undefined &&
    weapon.type === "melee" &&
    (weapon.category === "simple" || has("light"));
  const ability = options.ability ?? weaponAbility(sheet, weapon, has("finesse") || monkWeapon);
  const twoHanded = has("two-handed") || (options.twoHanded === true && !!weapon.versatileDamage);
  const facts: FilterFacts = {
    ...sheet.facts,
    ability,
    weapon: weapon.type,
    weaponId: item.base ?? item.id,
    twoHanded,
    finesseOrRanged: has("finesse") || weapon.type === "ranged",
  };

  const magic: FlatPart[] =
    weapon.magicBonus > 0
      ? [{ source: { kind: "situation", id: "magic-weapon", ...hiddenMark(item) }, value: weapon.magicBonus }]
      : [];
  const toHit = d20Stat(
    [
      abilityPart(sheet, ability),
      ...(trained ? [proficiencyPart(sheet)] : []),
      ...magic,
    ],
    sheet.effects,
    ["d20", "attack"],
    facts,
  );
  const heavyAbility = weapon.type === "melee" ? "str" : "dex";
  if (has("heavy") && sheet.abilities[heavyAbility].score < 13) {
    toHit.disadvantage.push({ kind: "situation", id: "heavy-weapon" });
  }

  let formula = twoHanded ? (weapon.versatileDamage ?? weapon.damage) : weapon.damage;
  if (monkWeapon && sheet.martialArtsDie) formula = largerDie(formula, sheet.martialArtsDie);

  const delivery = weapon.type === "ranged" || options.thrown ? "ranged" : "melee";
  const damage = attackDamage(sheet, facts, {
    source: { kind: "custom", name: item.name },
    formula,
    type: weapon.damageType,
    parts: [...damageAbilityPart(sheet, ability, options.offHand === true), ...magic],
  });
  damage.splice(1, 0, ...extraDamage(item, weapon));

  return {
    name: item.name,
    delivery,
    ability,
    toHit,
    damage,
    criticalFrom: criticalFrom(sheet, facts),
    reach: has("reach") ? 10 : 5,
    ...(delivery === "ranged" && weapon.range ? { range: weapon.range } : {}),
    ...(equipped.hasMastery ? { mastery: weapon.mastery } : {}),
  };
}

function weaponAbility(sheet: Sheet, weapon: Weapon, choosesBest: boolean): Ability {
  if (choosesBest) return bestOf(sheet, "str", "dex");
  return weapon.type === "ranged" ? "dex" : "str";
}

function bestOf(sheet: Sheet, first: Ability, second: Ability): Ability {
  return sheet.abilities[second].modifier > sheet.abilities[first].modifier ? second : first;
}

function abilityPart(sheet: Sheet, ability: Ability): FlatPart {
  return { source: { kind: "ability", id: ability }, value: sheet.abilities[ability].modifier };
}

function proficiencyPart(sheet: Sheet): FlatPart {
  return { source: { kind: "proficiency" }, value: sheet.proficiencyBonus };
}

function damageAbilityPart(sheet: Sheet, ability: Ability, offHand: boolean): FlatPart[] {
  const part = abilityPart(sheet, ability);
  const trainedOffHand = sheet.effects.some((effect) => effect.target === "off-hand-damage");
  return offHand && !trainedOffHand && part.value > 0 ? [] : [part];
}

function extraDamage(item: Item, weapon: Weapon): DamageComponent[] {
  return weapon.extraDamage.map(({ formula, type }) => ({
    source: { kind: "custom", name: item.name, ...hiddenMark(item) },
    formula,
    type,
    parts: [],
  }));
}

/** Adds every matching damage effect to the main component of an attack. */
function attackDamage(
  sheet: Sheet,
  facts: FilterFacts,
  main: DamageComponent,
): DamageComponent[] {
  const matching = sheet.effects.filter(
    (effect) => effect.target === "damage" && filterMatches(effect.when, facts),
  );
  const extra: DamageComponent[] = [];
  const parts = [...main.parts];
  for (const { source, flat, dice, damageType } of matching) {
    const sameType = damageType === undefined || damageType === main.type;
    const flatPart: FlatPart[] = flat === 0 ? [] : [{ source, value: flat }];
    if (sameType) parts.push(...flatPart);
    if (dice || (!sameType && flat !== 0)) {
      extra.push({
        source,
        type: damageType ?? main.type,
        ...(dice ? { formula: dice } : {}),
        parts: sameType ? [] : flatPart,
      });
    }
  }
  const minimumFace = Math.max(1, ...matching.map((effect) => effect.minimumDamageFace ?? 1));
  return [{ ...main, parts, ...(minimumFace > 1 ? { minimumFace } : {}) }, ...extra];
}

function criticalFrom(sheet: Sheet, facts: FilterFacts): number {
  return Math.min(
    20,
    ...sheet.effects
      .filter((effect) => effect.target === "attack" && filterMatches(effect.when, facts))
      .map((effect) => effect.criticalFrom ?? 20),
  );
}

function largerDie(weaponDie: string, martialArtsDie: string): string {
  const average = (formula: string) =>
    parseFormula(formula).reduce(
      (sum, term) =>
        sum + term.sign * (term.kind === "flat" ? term.value : (term.count * (term.sides + 1)) / 2),
      0,
    );
  return average(martialArtsDie) > average(weaponDie) ? martialArtsDie : weaponDie;
}

export function unarmedAttack(sheet: CharacterSheet): Attack {
  const die = sheet.martialArtsDie;
  const ability = die ? bestOf(sheet, "str", "dex") : "str";
  const facts: FilterFacts = { ...sheet.facts, ability, weapon: "melee" };
  const source: Source = { kind: "base" };
  return {
    name: "unarmed",
    delivery: "melee",
    ability,
    toHit: d20Stat(
      [abilityPart(sheet, ability), proficiencyPart(sheet)],
      sheet.effects,
      ["d20", "attack"],
      facts,
    ),
    damage: attackDamage(sheet, facts, {
      source,
      formula: die ?? "1",
      type: "bludgeoning",
      parts: [abilityPart(sheet, ability)],
    }),
    criticalFrom: criticalFrom(sheet, facts),
    reach: 5,
  };
}

/** A creature, or a character that has turned into one. */
export type ActingSheet = Sheet & Pick<NpcSheet, "actions">;

export function npcAttack(sheet: ActingSheet, actionId: string): Attack {
  const action = sheet.actions.find((candidate) => candidate.id === actionId);
  if (!action) throw new RuleError("action-not-found", actionId);
  if (!action.attack) throw new RuleError("action-is-not-an-attack", actionId);

  const { type, bonus, reach, range, damage } = action.attack;
  const facts: FilterFacts = { ...sheet.facts, weapon: type };
  const source: Source = { kind: "custom", name: action.name };
  const [main, ...rest] = damage.map(
    (entry): DamageComponent => ({ source, formula: entry.formula, type: entry.type, parts: [] }),
  );
  return {
    name: action.name,
    delivery: type,
    toHit: d20Stat(
      [{ source: { kind: "situation", id: "statblock" }, value: bonus }],
      sheet.effects,
      ["d20", "attack"],
      facts,
    ),
    damage: main ? [...attackDamage(sheet, facts, main), ...rest] : [],
    criticalFrom: criticalFrom(sheet, facts),
    reach,
    ...(range ? { range } : {}),
  };
}

/** Damage of an NPC action, whether it uses an attack roll or a saving throw. */
export function npcActionDamage(sheet: ActingSheet, actionId: string): DamageComponent[] {
  const action = sheet.actions.find((candidate) => candidate.id === actionId);
  if (!action) throw new RuleError("action-not-found", actionId);
  if (action.attack) return npcAttack(sheet, actionId).damage;
  const source: Source = { kind: "custom", name: action.name };
  return (action.save?.damage ?? []).map(({ formula, type }) => ({
    source,
    formula,
    type,
    parts: [],
  }));
}

export interface PreparedSpell {
  spell: Spell;
  slotLevel: number;
  attack?: Attack;
  save?: { ability: Ability; dc: FixedStat; onSuccess: "half" | "none" };
  /** Damage of the spell, or of each projectile when there are several. */
  damage: DamageComponent[];
  healing?: { formula: string; parts: FlatPart[] };
  projectiles: number;
}

/** Whoever knows some spells: a character or a creature. */
export type Caster = Pick<
  CharacterSheet,
  "id" | "level" | "abilities" | "spells" | "spellcasting"
> &
  Sheet;

export function prepareSpell(
  sheet: Caster,
  spellId: string,
  options: { slotLevel?: number } = {},
): PreparedSpell {
  const known = sheet.spells.find(({ spell }) => spell.id === spellId);
  if (!known) throw new RuleError("spell-not-known", spellId);

  const { spell } = known;
  const casting =
    sheet.spellcasting.find(({ classId }) => classId === known.classId) ??
    sheet.spellcasting.find(({ classId }) => spell.classes.includes(classId)) ??
    sheet.spellcasting[0];
  if (!casting) throw new RuleError("cannot-cast-spells", sheet.id);

  const slotLevel = spell.level === 0 ? 0 : (options.slotLevel ?? known.slotLevel ?? spell.level);
  if (slotLevel < spell.level) throw new RuleError("slot-too-low", spellId);

  const upcast = slotLevel - spell.level;
  const tier = 1 + [5, 11, 17].filter((level) => sheet.level >= level).length;
  const source: Source = { kind: "custom", name: spell.name };

  const damage = spell.damage.map(({ formula, type, perSlot, addsAbility }): DamageComponent => {
    const scaled = spell.scalesWithLevel ? multiplyDice(formula, tier) : formula;
    const parts = addsAbility ? [abilityPart(sheet, casting.ability)] : [];
    return { source, type, formula: addDice(scaled, perSlot, upcast), parts };
  });

  const { projectiles } = spell;
  const count = projectiles
    ? projectiles.count * (projectiles.growsWithLevel ? tier : 1) + projectiles.perSlot * upcast
    : 1;

  return {
    spell,
    slotLevel,
    damage,
    projectiles: count,
    ...(spell.attack
      ? {
          attack: {
            name: spell.name,
            delivery: spell.attack,
            ability: casting.ability,
            toHit: casting.attack,
            damage,
            criticalFrom: 20,
            reach: Math.max(5, spell.range),
            ...(spell.attack === "ranged"
              ? { range: { normal: spell.range, long: spell.range } }
              : {}),
          },
        }
      : {}),
    ...(spell.save ? { save: { ...spell.save, dc: casting.saveDc } } : {}),
    ...(spell.healing
      ? {
          healing: {
            formula: addDice(spell.healing.formula, spell.healing.perSlot, upcast),
            parts: spell.healing.addsAbility ? [abilityPart(sheet, casting.ability)] : [],
          },
        }
      : {}),
  };
}

function multiplyDice(formula: string, factor: number): string {
  return formatTerms(
    parseFormula(formula).map((term) =>
      term.kind === "dice" ? { ...term, count: term.count * factor } : term,
    ),
  );
}

/** Adds `extra` the given number of times, merging dice of the same size. */
function addDice(formula: string, extra: string | undefined, times: number): string {
  if (!extra || times <= 0) return formula;
  const terms = parseFormula(formula);
  for (const added of parseFormula(extra)) {
    if (added.kind === "flat") {
      terms.push({ ...added, value: added.value * times });
      continue;
    }
    const match = terms.find(
      (term): term is DiceTerm =>
        term.kind === "dice" &&
        term.sides === added.sides &&
        term.sign === added.sign &&
        isPlain(term) &&
        isPlain(added),
    );
    if (match) match.count += added.count * times;
    else terms.push({ ...added, count: added.count * times });
  }
  return formatTerms(terms);
}

const isPlain = ({ keep, reroll, explodes, success }: DiceTerm) =>
  !keep && !reroll && !explodes && !success;
