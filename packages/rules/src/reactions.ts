import { weaponAttack } from "./attacks";
import type { Character } from "./character";
import type { NpcAction } from "./creature";
import type { CharacterSheet } from "./derive";
import type { Npc, NpcSheet } from "./npc";
import type { RolledDamageType } from "./types";

/** What somebody can do with their reaction, as a command says it. */
export type ReactionOption =
  | {
      kind: "attack";
      name: string;
      attack:
        | { kind: "weapon"; entryId: string }
        | { kind: "unarmed" }
        | { kind: "action"; actionId: string };
    }
  | { kind: "spell"; name: string; spellId: string; slotLevel?: number; pact?: true }
  | { kind: "ability"; name: string; abilityId: string };

/** What happens to somebody, or near them. */
export type ReactionEvent =
  | { kind: "casts"; distance: number; sees: boolean }
  | {
      /** An attack that hits, and by how much. */
      kind: "hit";
      by: number;
      critical: boolean;
      delivery: "melee" | "ranged";
      damage: readonly RolledDamageType[];
      distance: number;
      sees: boolean;
    };

export const isReaction = (castingTime: string): boolean => /^\s*(1 )?(reacci[oó]n|reaction)/i.test(castingTime);

const CASTS = /lan[czs]\w*(?: \w+)? (?:un|el) conjuro|cast(?:s|ing)? (?:a|the) spell|contrahechizo|counterspell/i;
const HITS = /aciert[ae]|acertar|\bhits?\b|escudo en respuesta/i;
const HURTS =
  /(?:recib|sufr)\w* (?:\w+ )?daño|recibir daño|te (?:cause|haga|inflija) daño|(?:tak|deal)\w* (?:\w+ )?damage/i;
/** An attack against it, whether it hits or not. */
const ATTACKED = /tirada de ataque contra|attack roll against/i;
const MELEE = /ataque cuerpo a cuerpo|melee attack/i;
const RANGED = /ataque a distancia|ranged attack/i;
const BONUS = /suma (\d+) a su CA|bonificador de \+(\d+) a la CA|adds? (\d+) to its AC|\+(\d+) bonus to AC/i;

/** Whether some words, such as those of a stat block, wait for that. */
function waitsFor(text: string, event: ReactionEvent): boolean {
  // "Trigger: … Response: …", and only the first half tells when.
  const trigger = /(?:detonante|trigger):(.*?)(?:respuesta|response)[:;]/is.exec(text)?.[1] ?? text;
  if (event.kind === "casts") return CASTS.test(trigger);
  if (!HITS.test(trigger) && !HURTS.test(trigger) && !ATTACKED.test(trigger)) return false;
  if (MELEE.test(trigger) && event.delivery !== "melee") return false;
  if (RANGED.test(trigger) && event.delivery !== "ranged") return false;
  const [, ...bonuses] = BONUS.exec(text) ?? [];
  const bonus = Number(bonuses.find(Boolean) ?? 0);
  // What only adds to the armor class is wasted when it still hits.
  return bonus === 0 || (!event.critical && event.by < bonus);
}

const PHYSICAL: ReadonlySet<RolledDamageType> = new Set(["bludgeoning", "piercing", "slashing"]);
/** The features of the manual that answer an attack that hits. */
const FEATURES: Readonly<Record<string, (event: ReactionEvent & { kind: "hit" }) => boolean>> = {
  "deflect-attacks": ({ damage }) => damage.some((type) => PHYSICAL.has(type)),
  "uncanny-dodge": ({ sees }) => sees,
  "superior-hunters-defense": () => true,
  retaliation: ({ distance }) => distance <= 5,
};
export const isReactionFeature = (id: string): boolean => Object.hasOwn(FEATURES, id);

type Reactor = { sheet: CharacterSheet; character: Character } | { sheet: NpcSheet; npc: Npc };

/** What somebody could answer to what happens. Nothing when it would be of no use. */
export function reactionsTo(reactor: Reactor, event: ReactionEvent): ReactionOption[] {
  const options: ReactionOption[] = [];
  const isWorn = "npc" in reactor;
  const actions = isWorn ? reactor.sheet.actions : (reactor.sheet.form?.actions ?? []);
  for (const action of actions) {
    if (action.kind !== "reaction" || !waitsFor(action.description, event)) continue;
    if (isWorn && reactor.npc.rechargeSpent?.includes(action.id)) continue;
    options.push({ kind: "ability", name: action.name, abilityId: action.id });
  }
  for (const { spell, prepared } of reactor.sheet.spells) {
    if (!prepared || !isReaction(spell.castingTime)) continue;
    const isSelf = spell.range === 0;
    if (!isSelf && (!event.sees || event.distance > spell.range)) continue;
    const text = `${spell.castingTime} — ${isSelf ? spell.description : ""}`;
    const waits =
      event.kind === "casts" ? CASTS.test(spell.castingTime) : waitsFor(text, event) && !CASTS.test(spell.castingTime);
    const slot = waits ? cheapest(reactor, spell.id, spell.level) : undefined;
    if (slot) options.push({ kind: "spell", name: spell.name, spellId: spell.id, ...slot });
  }
  if (!isWorn && event.kind === "hit") {
    for (const { id, name } of reactor.sheet.features) {
      if (FEATURES[id]?.(event)) options.push({ kind: "ability", name, abilityId: id });
    }
  }
  return options;
}

/** The lowest slot that is left for a spell, or nothing when it cannot be cast. */
function cheapest(
  reactor: Reactor,
  spellId: string,
  level: number,
): { slotLevel?: number; pact?: true } | undefined {
  if (level === 0) return {};
  const { spellSlots, spells } = reactor.sheet;
  if ("npc" in reactor) {
    const { uses, left = 0, slotLevel } = spells.find(({ spell }) => spell.id === spellId) ?? {};
    const always = slotLevel === undefined ? {} : { slotLevel };
    if (uses !== undefined) return left > 0 ? always : undefined;
    if (!spellSlots.some((count) => count > 0)) return always;
  }
  const spent = "npc" in reactor ? (reactor.npc.spellSlotsSpent ?? []) : reactor.character.spellSlotsSpent;
  if (!("npc" in reactor)) {
    const { pactMagic } = reactor.sheet;
    const isLeft = pactMagic && pactMagic.slots > reactor.character.pactSlotsSpent;
    if (isLeft && pactMagic.level >= level) return { slotLevel: pactMagic.level, pact: true };
  }
  const index = spellSlots.findIndex((count, at) => at + 1 >= level && count > (spent[at] ?? 0));
  return index < 0 ? undefined : { slotLevel: index + 1 };
}

/** The melee attacks that somebody could make against whoever walks away, and how far each reaches. */
export function opportunitiesOf(
  sheet: CharacterSheet | NpcSheet,
): { reach: number; option: ReactionOption }[] {
  const withActions = (actions: readonly NpcAction[]) =>
    actions.flatMap((action) =>
      action.kind === "action" && action.attack?.type === "melee"
        ? [{ reach: action.attack.reach, option: actionOption(action) }]
        : [],
    );
  if ("actions" in sheet) return withActions(sheet.actions);
  if (sheet.form) return withActions(sheet.form.actions);
  const armed = sheet.weapons.flatMap(({ entryId }) => {
    const { delivery, reach, name } = weaponAttack(sheet, entryId);
    const option: ReactionOption = { kind: "attack", name, attack: { kind: "weapon", entryId } };
    return delivery === "melee" ? [{ reach, option }] : [];
  });
  if (armed.length > 0) return armed;
  return [{ reach: 5, option: { kind: "attack", name: "", attack: { kind: "unarmed" } } }];
}

const actionOption = ({ id, name }: NpcAction): ReactionOption => ({
  kind: "attack",
  name,
  attack: { kind: "action", actionId: id },
});
