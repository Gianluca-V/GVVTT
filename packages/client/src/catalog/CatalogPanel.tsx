import { CONDITIONS, matchesSearch, SKILLS } from "@gvvtt/rules";
import type { Monster } from "@gvvtt/rules/bestiary";
import type { LucideIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { t } from "../i18n";
import { type Cargo, draggable } from "../prep/carry";
import { Picture } from "../prep/Picture";
import { shotOfLook } from "../prep/shots";
import { challengeText } from "../sheet/challenge";
import { type Subject, useTable } from "../table/session";
import { Button, choicesOf, SelectField, TextField } from "../ui/controls";
import {
  CONDITION_ICONS,
  CREATURE_ICON,
  Emblem,
  FEAT_ICON,
  ITEM_ICONS,
  SCHOOL_ICONS,
  SKILL_ICON,
  TRAIT_ICON,
} from "../ui/emblems";
import { ItemName } from "../ui/ItemName";
import { useWorkshop } from "./Details";
import { skillFacts, spellFacts } from "./facts";

type Kind = keyof typeof t.catalog.kinds;

interface Listed {
  key: string;
  name: string;
  detail: string;
  icon: LucideIcon;
  image?: string | undefined;
  /** The model of a creature, which is its picture. */
  model?: string | undefined;
  /** Only items have one. */
  item?: Parameters<typeof ItemName>[0]["item"];
  /** What the filters look at. */
  groups: readonly string[];
  subject: Subject;
  /** What goes to the map when it is dragged there. */
  cargo?: Cargo;
}

const PAGE = 50;

/** Everything that the game has a text for, to read it and, for the GM, to use it. */
export function CatalogPanel() {
  const { isGm, inspect, edit } = useTable();
  const [kind, setKind] = useState<Kind>("spells");
  const [search, setSearch] = useState<string>();
  const [group, setGroup] = useState<string>();
  const [other, setOther] = useState<string>();
  const [shown, setShown] = useState(PAGE);
  const listed = useListed(kind);
  const kinds = choicesOf(t.catalog.kinds).filter(([id]) => isGm || id !== "creatures");
  const [first, second] = useFilters(kind);

  const found = useMemo(
    () =>
      listed
        ?.filter(
          ({ name, detail, groups }) =>
            (!group || groups.includes(group)) &&
            (!other || groups.includes(other)) &&
            matchesSearch(`${name} ${detail}`, search ?? ""),
        )
        .sort((a, b) => a.name.localeCompare(b.name)),
    [listed, group, other, search],
  );
  const restart = () => setShown(PAGE);

  return (
    <div className="catalog">
      <div className="fields">
        <SelectField
          label={t.catalog.kind}
          value={kind}
          choices={kinds}
          onChange={(next) => {
            if (!next) return;
            setKind(next);
            setGroup(undefined);
            setOther(undefined);
            restart();
          }}
        />
        {[
          [first, group, setGroup] as const,
          [second, other, setOther] as const,
        ].map(([filter, value, set]) =>
          filter ? (
            <SelectField
              key={filter.label}
              label={filter.label}
              value={value}
              choices={filter.choices}
              empty={t.catalog.any}
              onChange={(next) => {
                set(next);
                restart();
              }}
            />
          ) : null,
        )}
      </div>
      <TextField
        label={t.catalog.search}
        value={search}
        onChange={(next) => {
          setSearch(next);
          restart();
        }}
        placeholder={t.search}
      />
      {isGm && (kind === "spells" || kind === "feats" || kind === "items") ? (
        <Button onClick={() => edit({ kind: kind === "spells" ? "spell" : kind === "feats" ? "feat" : "item" })}>
          {t.catalog.create[kind]}
        </Button>
      ) : null}
      <p className="field-hint" role="status">
        {found ? t.found(found.length, shown) : t.catalog.loading}
      </p>
      <ul className="rows catalog-list">
        {found?.slice(0, shown).map(({ key, name, detail, icon, image, model, item, subject, cargo }) => (
          <li key={key}>
            <button
              type="button"
              className="catalog-row"
              onClick={() => inspect(subject)}
              {...(cargo && isGm ? draggable(cargo) : {})}
            >
              <Face icon={icon} image={image} model={model} />
              <span>
                <strong>{item ? <ItemName item={item} /> : name}</strong>
                <small>{detail}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {found && found.length > shown ? (
        <Button onClick={() => setShown(shown + PAGE)}>{t.log.more}</Button>
      ) : null}
    </div>
  );
}

function Face({ icon, image, model }: Pick<Listed, "icon" | "image" | "model">) {
  const shot = image ? undefined : shotOfLook({ model });
  return shot ? <Picture shot={shot} icon={icon} /> : <Emblem icon={icon} image={image} />;
}

function useListed(kind: Kind): Listed[] | undefined {
  const { content, isGm } = useTable();
  const wantsCreatures = kind === "creatures";
  const workshop = useWorkshop(isGm && wantsCreatures);
  const [bestiary, setBestiary] = useState<readonly Monster[]>();
  const { warn } = useTable();
  useEffect(() => {
    if (!wantsCreatures || bestiary) return;
    import("@gvvtt/rules/bestiary").then(
      (book) => setBestiary(book.SPANISH_BESTIARY),
      () => warn(t.prepare.bestiaryFailed),
    );
  }, [wantsCreatures, bestiary, warn]);

  return useMemo((): Listed[] | undefined => {
    switch (kind) {
      case "spells":
        return [...content.spells.values()].map((spell) => ({
          key: spell.id,
          name: spell.name,
          detail: spellFacts({ ...spell, components: "", duration: "", damage: [] }),
          icon: SCHOOL_ICONS[spell.school],
          image: spell.image,
          groups: [`level-${spell.level}`, ...spell.classes],
          subject: { kind: "spell", id: spell.id },
        }));
      case "feats":
        return [...content.feats.values()].map((feat) => ({
          key: feat.id,
          name: feat.name,
          detail: "",
          icon: FEAT_ICON,
          image: feat.image,
          groups: [],
          subject: { kind: "feat", id: feat.id },
        }));
      case "traits":
        return [...content.classes.values(), ...content.subclasses.values(), ...content.species.values()]
          .flatMap((source) =>
            source.features.map((feature): Listed => {
              const from =
                "classId" in source
                  ? `${content.classes.get(source.classId)?.name}, ${source.name}`
                  : source.name;
              const facts = content.species.has(source.id)
                ? from
                : `${from} · ${t.sheet.level(feature.level)}`;
              return {
                key: `${source.id}:${feature.id}`,
                name: feature.name,
                detail: facts,
                icon: TRAIT_ICON,
                groups: [source.id, ..."classId" in source ? [source.classId] : []],
                subject: {
                  kind: "text",
                  title: feature.name,
                  facts,
                  text: feature.description,
                  icon: TRAIT_ICON,
                },
              };
            }),
          );
      case "skills":
        return SKILLS.map((skill) => ({
          key: skill,
          name: t.skills[skill],
          detail: skillFacts(skill),
          icon: SKILL_ICON,
          groups: [],
          subject: {
            kind: "text",
            title: t.skills[skill],
            facts: skillFacts(skill),
            text: t.skillTexts[skill],
            icon: SKILL_ICON,
          },
        }));
      case "states":
        return CONDITIONS.map((condition) => ({
          key: condition,
          name: t.conditions[condition],
          detail: "",
          icon: CONDITION_ICONS[condition],
          groups: [],
          subject: {
            kind: "text",
            title: t.conditions[condition],
            facts: t.catalog.kinds.states,
            text: t.conditionTexts[condition],
            icon: CONDITION_ICONS[condition],
          },
        }));
      case "items":
        return [...content.items.values()].map(
          (item): Listed => ({
            key: item.id,
            name: item.name,
            detail: t.item.kinds[item.kind],
            icon: ITEM_ICONS[item.kind],
            image: item.image,
            item,
            groups: [item.kind, ...(item.rarity ? [`rarity-${item.rarity}`] : [])],
            subject: { kind: "item", id: item.id },
            cargo: { kind: "item", item },
          }),
        );
      case "creatures": {
        if (!bestiary || !workshop) return undefined;
        const own = new Set(workshop.ORIGINAL_CREATURES.map(({ id }) => id));
        return [...workshop.ORIGINAL_CREATURES, ...bestiary].map((creature) => ({
          key: creature.id,
          name: creature.name,
          detail: `${creature.creatureType} · ${t.sheet.challenge(challengeText(creature.challengeRating))}`,
          icon: CREATURE_ICON,
          image: creature.portrait,
          model: creature.model,
          groups: [`challenge-${creature.challengeRating}`, own.has(creature.id) ? "own" : "manual"],
          subject: { kind: "creature", creature },
          cargo: { kind: "creature", creature },
        }));
      }
    }
  }, [kind, content, bestiary, workshop]);
}

interface Filter {
  label: string;
  choices: readonly (readonly [string, string])[];
}

function useFilters(kind: Kind): readonly (Filter | undefined)[] {
  const { content, isGm } = useTable();
  const classes = [...content.classes.values()].map(({ id, name }) => [id, name] as const);
  switch (kind) {
    case "spells":
      return [
        {
          label: t.character.level,
          choices: Array.from({ length: 10 }, (_, level) => [
            `level-${level}`,
            level === 0 ? t.sheet.cantrips : t.sheet.spellLevel(level),
          ]),
        },
        { label: t.character.class, choices: classes },
      ];
    case "traits":
      return [
        {
          label: t.catalog.source,
          choices: [
            ...classes,
            ...[...content.species.values()].map(({ id, name }) => [id, name] as const),
          ],
        },
      ];
    case "items":
      return [
        { label: t.item.kind, choices: choicesOf(t.item.kinds) },
        isGm
          ? {
              label: t.item.rarity,
              choices: choicesOf(t.rarities).map(([id, name]) => [`rarity-${id}`, name] as const),
            }
          : undefined,
      ];
    case "creatures":
      return [
        {
          label: t.npc.challenge,
          choices: [0, 0.125, 0.25, 0.5, ...Array.from({ length: 30 }, (_, index) => index + 1)].map(
            (rating) => [`challenge-${rating}`, challengeText(rating)] as const,
          ),
        },
        {
          label: t.catalog.origin,
          choices: [
            ["manual", t.catalog.manual],
            ["own", t.catalog.original],
          ],
        },
      ];
    default:
      return [];
  }
}
