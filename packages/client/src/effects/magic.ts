import type { Cue, Happening } from "@gvvtt/server";
import type { SeenToken } from "../table/model";
import {
  ABILITY_TESTS, CONDITIONS, DAMAGE_HUES, DEATH_SAVE, FEATURES, HEALTH, hitOf, INITIATIVE, OTHER_FEATURE,
  OTHER_STATE, otherSpell, powerEffect, SAVES, SCHOOL_HUES, SKILLS, SOME_TEST, strikeEffect,
} from "./deeds";
import type { Played } from "./Effects";
import { circle, missile } from "./moves";
import { spotOf } from "./places";
import { type Recipe, SPELLS } from "./spells";
import type { Effect, Spot } from "./types";

const circles = new Map<string, Effect>();
/** The circle under whoever casts: more points for higher levels. */
function circleOf(school: string, level: number): Effect {
  const key = `${school} ${level}`;
  const known = circles.get(key);
  if (known) return known;
  const points = Math.min(8, 3 + Math.ceil(level / 1.5));
  const made = { layers: circle(SCHOOL_HUES[school] ?? "arcane", { points, radius: 0.75 + level * 0.05 }) };
  circles.set(key, made);
  return made;
}

/** What is seen when something happens: usually one thing, and a circle under each spell. */
export function recipesOf(happening: Happening): readonly Recipe[] {
  switch (happening.kind) {
    case "spell": {
      const { spellId, school, level, damage, heals = false, projectiles = 1, moment } = happening;
      if (moment === "hit") return [hitOf(damage ? [damage] : [])];
      const casting = circleOf(school, level);
      if (moment === "circle") return [casting];
      const own = spellId === undefined ? undefined : SPELLS[spellId];
      const recipe = own ?? otherSpell(school, level, damage, heals);
      // Its own drawing already has as many bolts as the spell has at its level.
      if (own || projectiles < 2) return [casting, recipe];
      const hue = damage ? DAMAGE_HUES[damage] : "arcane";
      return [casting, { ...recipe, layers: [...recipe.layers, ...missile(hue, { count: Math.min(5, projectiles) })] }];
    }
    case "strike":
      return [strikeEffect(happening.strike, happening.damage)];
    case "hit":
      return [hitOf(happening.damage, happening.critical)];
    case "power":
      return [powerEffect(happening)];
    case "feature":
      return [FEATURES[happening.featureId ?? ""] ?? OTHER_FEATURE];
    case "condition":
      return [happening.condition ? CONDITIONS[happening.condition] : OTHER_STATE];
    case "health":
      return [HEALTH[happening.change]];
    case "test":
      return [testOf(happening.test)];
  }
}

function testOf(test: Extract<Happening, { kind: "test" }>["test"]): Recipe {
  switch (test?.kind) {
    case "ability":
      return ABILITY_TESTS[test.ability];
    case "save":
      return SAVES[test.ability];
    case "skill":
      return SKILLS[test.skill];
    case "initiative":
      return INITIATIVE;
    case "death-save":
      return DEATH_SAVE;
    default:
      return SOME_TEST;
  }
}

/** In front of somebody, some squares away. */
function inFront(from: Spot, squares: number): Spot {
  const angle = from.turn + Math.PI / 2;
  const far = squares + from.side / 2;
  return { ...from, x: from.x + Math.cos(angle) * far, y: from.y + Math.sin(angle) * far, side: 1 };
}

/** Where everything that happens is drawn. Nothing, if it happens in another scene. */
export function playedOf(
  { happening, tokenId, targetTokenId }: Cue,
  tokens: readonly SeenToken[],
  placeOf: (token: SeenToken) => Spot = (token) => spotOf(token),
): Played[] {
  const token = tokens.find(({ id }) => id === tokenId);
  if (!token) return [];
  const target = tokens.find(({ id }) => id === targetTokenId);
  const from = placeOf(token);
  return recipesOf(happening).map((recipe) => ({
    effect: recipe,
    from,
    to: target ? placeOf(target) : recipe.ahead ? inFront(from, recipe.ahead) : from,
    isGhost: token.hidden ?? false,
  }));
}
