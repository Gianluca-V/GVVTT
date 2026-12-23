/**
 * Things ready to use at the table: variants for any item or creature, original ones, and props.
 * Loaded apart, like the bestiary, because only the GM needs it. Whatever the GM takes from here
 * becomes a copy in the campaign, free to change.
 */
import { type ContentPackInput, type Item, RARITIES } from "../content";
import type { NpcInput } from "../npc";
import type { Monster } from "../srd/bestiary";
import { SIZES } from "../types";
import { averageOf } from "./average";
import { CREATURE_VARIANTS, type CreatureVariant } from "./creature-variants";
import { ITEM_VARIANTS, type ItemVariant } from "./item-variants";

export { ORIGINAL_CREATURES } from "./creatures";
export { ORIGINAL_ITEMS } from "./items";
export {
  PREFAB_GROUPS,
  PREFABS,
  type Prefab,
  type PrefabGroup,
  type PrefabOptions,
  prefabArea,
  prefabAt,
} from "./prefabs";
export { PROP_CATEGORIES, PROP_GROUPS, PROPS, type Prop, type PropCategory, type PropGroup, SHELVES } from "./props";
export { lightAfter } from "./shine";
export { CREATURE_VARIANTS, type CreatureVariant, ITEM_VARIANTS, type ItemVariant };

export type NewItem = Omit<NonNullable<ContentPackInput["items"]>[number], "id">;
export type NewNpc = Omit<NpcInput, "id">;

type Rarity = (typeof RARITIES)[number];
const rarest = (one: Rarity | undefined, other: Rarity | undefined) =>
  RARITIES.findLast((rarity) => rarity === one || rarity === other);

const pick = <T extends { id: string }>(list: readonly T[], ids: readonly string[]) =>
  list.filter(({ id }) => ids.includes(id));
const joined = (...texts: (string | undefined)[]) => texts.filter(Boolean).join("\n\n");

export function variantsFor(item: Pick<Item, "weapon" | "armor">): ItemVariant[] {
  const kind = item.weapon ? "weapon" : item.armor ? "armor" : "other";
  return ITEM_VARIANTS.filter(({ fits }) => !fits || fits.includes(kind));
}

/** A new item made from another one. Variants apply in the order of their list. */
export function variantOfItem(item: Item, variantIds: readonly string[]): NewItem {
  const { id, image, ...rest } = item;
  const made: NewItem = {
    ...rest,
    ...(image ? { image } : {}),
    // Whoever is trained with the ordinary one is trained with this one too.
    ...(item.weapon || item.armor ? { base: item.base ?? id } : {}),
  };
  for (const variant of pick(variantsFor(item), variantIds)) {
    if (variant.suffix) made.name = `${made.name} ${variant.suffix}`;
    const rarity = rarest(made.rarity, variant.rarity);
    if (rarity) made.rarity = rarity;
    made.cost = (made.cost ?? 0) + (variant.cost ?? 0);
    made.description = joined(made.description, variant.description);
    const gmNotes = joined(made.gmNotes, variant.gmNotes);
    if (gmNotes) made.gmNotes = gmNotes;
    if (variant.attunement) made.attunement = true;
    if (variant.hides) made.hides = [...new Set([...(made.hides ?? []), ...variant.hides])];
    made.effects = [...(made.effects ?? []), ...(variant.effects ?? [])];
    const magicBonus = variant.magicBonus ?? 0;
    if (made.weapon) {
      made.weapon = {
        ...made.weapon,
        magicBonus: Math.max(made.weapon.magicBonus ?? 0, magicBonus),
        extraDamage: [...(made.weapon.extraDamage ?? []), ...(variant.extraDamage ?? [])],
      };
    }
    if (made.armor) {
      const { strength, ...armor } = made.armor;
      made.armor = {
        ...armor,
        magicBonus: Math.max(armor.magicBonus ?? 0, magicBonus),
        ...(variant.lightArmor
          ? { stealthDisadvantage: false }
          : strength === undefined
            ? {}
            : { strength }),
      };
    }
  }
  made.name = made.name.slice(0, LONGEST_NAME);
  return made;
}

const LONGEST_NAME = 120;
const CHALLENGES = [0, 0.125, 0.25, 0.5, ...Array.from({ length: 30 }, (_, index) => index + 1)];
function harder(challenge: number, steps: number): number {
  const place = CHALLENGES.findLastIndex((step) => step <= challenge);
  const last = CHALLENGES.length - 1;
  return CHALLENGES[Math.min(last, Math.max(0, place + steps))] ?? challenge;
}

const FLAT = /^(.*?)(?: ([+-]) (\d+))?$/;
function addTo(formula: string, bonus: number): string {
  const [, dice = formula, sign = "+", flat = "0"] = FLAT.exec(formula) ?? [];
  const value = Number(`${sign}${flat}`) + bonus;
  return value === 0 ? dice : `${dice} ${value < 0 ? "-" : "+"} ${Math.abs(value)}`;
}

type Action = NonNullable<NpcInput["actions"]>[number];

/** Also corrects the text of the action, which repeats its numbers. */
function changeAction(action: Action, { toHit = 0, dc = 0, damage = 0, extra }: CreatureVariant) {
  const { attack, save } = action;
  if (!attack && !save) return action;
  let text = action.description ?? "";
  const change = <T extends { damage?: { formula: string; type: never }[] }>(from: T): T => {
    const [first, ...others] = from.damage ?? [];
    if (!first) return from;
    const formula = addTo(first.formula, damage);
    text = text.replace(
      `${averageOf(first.formula)} (${first.formula})`,
      `${averageOf(formula)} (${formula})`,
    );
    return { ...from, damage: [{ ...first, formula }, ...others] };
  };
  const changed: Action = { ...action };
  if (attack) {
    const next = change(attack as never) as NonNullable<Action["attack"]>;
    const bonus = attack.bonus + toHit;
    const signed = (value: number) => `: ${value < 0 ? "-" : "+"}${Math.abs(value)}`;
    text = text.replace(signed(attack.bonus), signed(bonus));
    changed.attack = {
      ...next,
      bonus,
      damage: [...(next.damage ?? []), ...(extra ? [extra] : [])],
    };
    if (extra) text = joined(text, `Suma ${extra.formula} de daño adicional por su variante.`);
  }
  if (save) {
    const next = change(save as never) as NonNullable<Action["save"]>;
    text = text.replace(`CD ${save.dc}`, `CD ${save.dc + dc}`);
    changed.save = { ...next, dc: save.dc + dc };
  }
  return { ...changed, description: text };
}

/** A new creature made from one of the manual, or from one of the campaign. */
export function variantOfCreature(
  creature: Monster | NpcInput,
  variantIds: readonly string[],
): NewNpc {
  const { id: _, ...npc } = creature as NpcInput;
  const variants = pick(CREATURE_VARIANTS, variantIds);
  if (variants.length === 0) return npc;
  for (const variant of variants) {
    npc.maxHp = Math.max(1, Math.round(npc.maxHp * (variant.hitPoints ?? 1)));
    npc.ac = Math.min(40, Math.max(1, npc.ac + (variant.ac ?? 0)));
    npc.speed = Math.max(0, (npc.speed ?? 30) + (variant.speed ?? 0));
    npc.challengeRating = harder(npc.challengeRating ?? 0, variant.challenge ?? 0);
    const size = SIZES.indexOf(npc.size ?? "medium") + (variant.size ?? 0);
    npc.size = SIZES[Math.min(SIZES.length - 1, Math.max(0, size))] ?? "medium";
    if (variant.darkvision) npc.darkvision = Math.max(npc.darkvision ?? 0, variant.darkvision);
    npc.resistances = [...new Set([...(npc.resistances ?? []), ...(variant.resistances ?? [])])];
    npc.immunities = [...new Set([...(npc.immunities ?? []), ...(variant.immunities ?? [])])];
    npc.vulnerabilities = [
      ...new Set([...(npc.vulnerabilities ?? []), ...(variant.vulnerabilities ?? [])]),
    ];
    npc.actions = (npc.actions ?? []).map((action) => changeAction(action, variant));
    const known = new Set([...npc.actions, ...(npc.traits ?? [])].map((entry) => entry.id));
    const isNew = (entry: { id: string }) => !known.has(entry.id);
    npc.actions = [...npc.actions, ...(variant.actions ?? []).filter(isNew)];
    npc.traits = [...(npc.traits ?? []), ...(variant.traits ?? []).filter(isNew)];
    if (variant.legendary && !npc.legendary && !npc.traits.some(isLegendaryTrait)) {
      npc.legendary = variant.legendary;
    }
  }
  npc.name = `${npc.name} (${variants.map(({ name }) => name.toLowerCase()).join(", ")})`.slice(0, LONGEST_NAME);
  npc.gmNotes = joined(
    `Variante: ${variants.map(({ name, summary }) => `${name}. ${summary}`).join(" ")}`,
    npc.gmNotes && `Del perfil original: ${npc.gmNotes}`,
  );
  return npc;
}

const isLegendaryTrait = ({ name }: { name: string }) => /^(Acciones|Resistencia) legendaria/.test(name);
