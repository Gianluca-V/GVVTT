import { type Item, type Spell, SKILL_ABILITY } from "@gvvtt/rules";
import { t } from "../i18n";

const joined = (facts: (string | false | undefined)[]) => facts.filter(Boolean).join(" · ");

/** What an item is, in one line. The GM also reads how rare it is. */
export function itemFacts(item: Item): string {
  const { weapon, armor } = item;
  const bonus = weapon?.magicBonus || armor?.magicBonus;
  return joined([
    t.item.kinds[item.kind],
    weapon && (weapon.category === "simple" ? t.item.simple : t.item.martial),
    weapon && `${weapon.damage} ${t.damageTypes[weapon.damageType]}`,
    ...(weapon?.extraDamage ?? []).map(({ formula, type }) => `+${formula} ${t.damageTypes[type]}`),
    weapon?.range && t.sheet.range(weapon.range.normal, weapon.range.long),
    ...(weapon?.properties ?? []).map((property) => t.properties[property]),
    weapon?.mastery && t.masteries[weapon.mastery],
    armor && `${t.item.armorCategory[armor.category]}, ${t.item.armorAc} ${armor.category === "shield" ? "+" : ""}${armor.ac}`,
    bonus ? `+${bonus}` : undefined,
    item.weight ? `${item.weight} lb` : undefined,
    item.cost ? `${item.cost} ${t.sheet.currency.gp}` : undefined,
    item.attunement && t.item.attunement.toLowerCase(),
    item.rarity && t.rarities[item.rarity],
  ]);
}

export function spellFacts(spell: Spell): string {
  return joined([
    spell.level === 0 ? t.sheet.cantrips : t.sheet.spellLevel(spell.level),
    t.schools[spell.school],
    spell.castingTime,
    spell.rangeText ?? (spell.range ? t.feet(spell.range) : undefined),
    spell.components,
    spell.duration,
    spell.concentration && t.sheet.concentration,
    spell.ritual && t.sheet.ritual,
    spell.save && t.catalog.save(t.abilities[spell.save.ability]),
    ...spell.damage.map(({ formula, type }) => `${formula} ${t.rolledDamageTypes[type]}`),
  ]);
}

export const skillFacts = (skill: keyof typeof SKILL_ABILITY) => t.abilities[SKILL_ABILITY[skill]];
