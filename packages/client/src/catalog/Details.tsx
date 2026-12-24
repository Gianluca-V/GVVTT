import type { Character, Item, Npc } from "@gvvtt/rules";
import { shownFacts, TOKEN_FACTS } from "@gvvtt/rules";
import type { Monster } from "@gvvtt/rules/bestiary";
import type { ActorRef, TokenDetails } from "@gvvtt/server";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { t } from "../i18n";
import { TokenFace } from "../map/TokenFace";
import { Turntable } from "../prep/Picture";
import { newCreatureCommand } from "../prep/place";
import { challengeText } from "../sheet/challenge";
import type { SeenRecord } from "../story/record";
import { RecordView } from "../story/Records";
import { ContainerView, type SeenContainer } from "../story/ContainerView";
import { byName, type Campaign, isFigure, listOf } from "../table/model";
import { useTable } from "../table/session";
import { Button, SelectField, ToggleSet } from "../ui/controls";
import { Dialog } from "../ui/Dialog";
import {
  CREATURE_ICON,
  Emblem,
  FEAT_ICON,
  ITEM_ICONS,
  SCHOOL_ICONS,
} from "../ui/emblems";
import { newId } from "../ui/ids";
import { ItemName } from "../ui/ItemName";
import { itemFacts, spellFacts } from "./facts";

type Workshop = typeof import("@gvvtt/rules/workshop");

/** Only the GM uses it, so it loads when it is needed. */
export function useWorkshop(wanted: boolean): Workshop | undefined {
  const [workshop, setWorkshop] = useState<Workshop>();
  const { warn } = useTable();
  useEffect(() => {
    if (!wanted || workshop) return;
    import("@gvvtt/rules/workshop").then(setWorkshop, () => warn(t.prepare.bestiaryFailed));
  }, [wanted, workshop, warn]);
  return workshop;
}

/** What is known about the thing that somebody opened. */
export function Details() {
  const { inspected, inspect, content, failure } = useTable();
  if (!inspected) return null;
  const close = () => inspect(undefined);
  let title = "";
  let body: ReactNode = null;
  if (inspected.kind === "token") return <TokenDialog id={inspected.id} onClose={close} />;
  if (inspected.kind === "text") {
    const { facts, text, icon } = inspected;
    title = inspected.title;
    body = <Entry emblem={<Emblem icon={icon} />} facts={facts} text={text} />;
  } else if (inspected.kind === "creature") {
    title = inspected.creature.name;
    body = <CreatureEntry key={inspected.creature.id} creature={inspected.creature} />;
  } else if (inspected.kind === "item") {
    const item = content.items.get(inspected.id);
    if (!item) return null;
    title = item.name;
    body = <ItemEntry key={item.id} item={item} />;
  } else if (inspected.kind === "spell") {
    const spell = content.spells.get(inspected.id);
    if (!spell) return null;
    title = spell.name;
    body = (
      <Entry
        emblem={<Emblem icon={SCHOOL_ICONS[spell.school]} image={spell.image} />}
        facts={spellFacts(spell)}
        text={spell.description}
        gmNotes={spell.gmNotes}
      >
        <EditEntry kind="spell" entry={spell} />
      </Entry>
    );
  } else {
    const feat = content.feats.get(inspected.id);
    if (!feat) return null;
    title = feat.name;
    body = (
      <Entry
        emblem={<Emblem icon={FEAT_ICON} image={feat.image} />}
        facts={t.catalog.kinds.feats}
        text={feat.description}
        gmNotes={feat.gmNotes}
      >
        <EditEntry kind="feat" entry={feat} />
      </Entry>
    );
  }
  return (
    <Dialog title={title} onClose={close}>
      <div className="form-body">
        {body}
        {failure ? (
          <p className="form-failure" role="alert">
            {failure}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}

function Entry({
  emblem,
  facts,
  text,
  gmNotes,
  children,
}: {
  emblem: ReactNode;
  facts: ReactNode;
  text: string;
  gmNotes?: string | undefined;
  children?: ReactNode;
}) {
  return (
    <div className="details">
      <div className="details-head">
        {emblem}
        <p className="facts">{facts}</p>
      </div>
      {text ? <p className="prose">{text}</p> : null}
      {gmNotes ? <Secret text={gmNotes} /> : null}
      {children}
    </div>
  );
}

function Secret({ text }: { text: string }) {
  return (
    <aside className="secret">
      <h4>{t.details.secret}</h4>
      <p className="prose">{text}</p>
    </aside>
  );
}

/** Changing an entry of the manual keeps the change in this campaign, under the same id. */
function EditEntry({
  kind,
  entry,
}: {
  kind: "item" | "spell" | "feat";
  entry: { id: string; name: string };
}) {
  const { isGm, entries, edit } = useTable();
  if (!isGm) return null;
  const { id } = entry;
  const own = entries.has(`${kind}:${id}`);
  return (
    <div className="button-row">
      <Button kind="gm" onClick={() => edit(own ? { kind, id } : { kind, template: entry })}>
        {t.edit}
      </Button>
      <p className="field-hint">{own ? t.catalog.ownHint : t.catalog.manualHint}</p>
    </div>
  );
}

function ItemEntry({ item }: { item: Item }) {
  const { isGm, entries, run, edit } = useTable();
  const workshop = useWorkshop(isGm);
  const [chosen, setChosen] = useState<string[]>([]);
  const [given, setGiven] = useState<string>();
  const variant = workshop && chosen.length ? workshop.variantOfItem(item, chosen) : undefined;
  const owners = [
    ...listOf<Character>(entries, "character").map((one) => ["character", one] as const),
    ...listOf<Npc>(entries, "npc").map((one) => ["npc", one] as const),
  ].sort(([, a], [, b]) => byName(a, b));

  const give = async (key: string) => {
    const [kind, one] = owners.find(([kind, { id }]) => `${kind}:${id}` === key) ?? [];
    if (!kind || !one) return;
    const inventory = [...(one.inventory ?? []), { id: newId(item.id), itemId: item.id, quantity: 1 }];
    const patch = { inventory };
    if (await run({ type: "entity.update", kind, id: one.id, patch })) setGiven(one.name);
  };

  return (
    <Entry
      emblem={<Emblem icon={ITEM_ICONS[item.kind]} image={item.image} />}
      facts={
        <>
          <strong>
            <ItemName item={item} />
          </strong>{" "}
          {itemFacts(item)}
        </>
      }
      text={item.description}
      gmNotes={item.gmNotes}
    >
      <EditEntry kind="item" entry={item} />
      {isGm ? (
        <>
          <div className="inline-form">
            <SelectField
              label={t.catalog.give}
              value={undefined}
              empty="…"
              choices={owners.map(([kind, { id, name }]) => [`${kind}:${id}`, name] as const)}
              onChange={(key) => key && void give(key)}
            />
            {given ? <p role="status">{t.catalog.given(given)}</p> : null}
          </div>
          {workshop ? (
            <>
              <ToggleSet
                label={t.catalog.variants}
                choices={workshop.variantsFor(item).map(({ id, name }) => [id, name] as const)}
                chosen={chosen}
                onChange={setChosen}
              />
              <Button
                kind="primary"
                disabled={!variant}
                onClick={() => variant && edit({ kind: "item", template: variant })}
              >
                {variant ? t.catalog.make(variant.name) : t.catalog.chooseVariant}
              </Button>
            </>
          ) : null}
        </>
      ) : null}
    </Entry>
  );
}

function CreatureEntry({ creature }: { creature: Monster }) {
  const { run, scene, tokens, center, openSheet, inspect, edit } = useTable();
  const workshop = useWorkshop(true);
  const [chosen, setChosen] = useState<string[]>([]);
  if (!workshop) return null;
  const made = workshop.variantOfCreature(creature, chosen);
  const { actions = [], traits = [] } = made;
  const add = async (place: boolean) => {
    const id = newId(made.name);
    const created = await run(
      place && scene
        ? newCreatureCommand(scene, tokens, { ...made, id }, center.current)
        : { type: "entity.create", kind: "npc", data: { ...made, id } },
    );
    if (!created) return;
    inspect(undefined);
    openSheet({ kind: "npc", id });
  };

  return (
    <Entry
      emblem={
        made.portrait || !made.model ? <Emblem icon={CREATURE_ICON} image={made.portrait} /> : null
      }
      facts={[
        t.sizes[made.size ?? "medium"],
        made.creatureType,
        t.sheet.challenge(challengeText(made.challengeRating ?? 0)),
        `${t.details.armorClass} ${made.ac}`,
        `${made.maxHp} ${t.details.hp}`,
        t.feet(made.speed ?? 30),
        made.movement,
      ]
        .filter(Boolean)
        .join(" · ")}
      text={made.description ?? ""}
    >
      <Turntable look={{ model: made.model }} />
      <ToggleSet
        label={t.catalog.variants}
        choices={workshop.CREATURE_VARIANTS.map(({ id, name }) => [id, name] as const)}
        chosen={chosen}
        onChange={setChosen}
      />
      <div className="button-row">
        {scene ? (
          <Button kind="primary" onClick={() => add(true)}>
            {t.prepare.place}
          </Button>
        ) : null}
        <Button onClick={() => add(false)}>{t.catalog.keep}</Button>
        <Button kind="gm" onClick={() => edit({ kind: "npc", template: made })}>
          {t.catalog.editFirst}
        </Button>
      </div>
      <Texts title={t.sheet.actions} list={actions} />
      <Texts title={t.sheet.traits} list={traits} />
    </Entry>
  );
}

function Texts({
  title,
  list,
}: {
  title: string;
  list: readonly { name: string; description?: string | undefined }[];
}) {
  if (!list.length) return null;
  return (
    <section className="details-list">
      <h3>{title}</h3>
      {list.map(({ name, description }, index) => (
        <article key={`${name}${index}`} className="feature">
          <h4>{name}</h4>
          {description ? <p className="prose">{description}</p> : null}
        </article>
      ))}
    </section>
  );
}

function TokenDialog({ id, onClose }: { id: string; onClose(): void }) {
  const { tokens, isGm, controls, openSheet, inspect, edit, entries, run } = useTable();
  const token = tokens.find((other) => other.id === id);
  if (!token) return null;
  const { actor, details, name } = token;
  const npc =
    isGm && actor?.kind === "npc" ? (entries.get(`npc:${actor.id}`) as Npc | undefined) : undefined;
  const campaign = entries.get("campaign:main") as Campaign | undefined;
  const record = entries.get(`record:${token.record}`) as SeenRecord | undefined;
  const text = details?.description ?? (token.description || npc?.description);
  const open = (ref: ActorRef) => {
    openSheet(ref);
    inspect(undefined);
  };
  const states = [
    ...token.conditions.map((condition) => t.conditions[condition]),
    ...(token.statuses ?? []),
  ];

  return (
    <Dialog title={name} onClose={onClose}>
      <div className="form-body details">
        <div className="details-head">
          <span className="details-face" style={{ ["--token" as string]: token.color }}>
            <TokenFace token={token} />
          </span>
          <p className="facts">
            {[
              t.sizes[token.size],
              details?.type ?? npc?.creatureType,
              token.health && t.map.health[token.health],
              ...states,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        {isFigure(token) ? <Turntable look={token} /> : null}
        {text ? <p className="prose">{text}</p> : null}
        {!text && !isGm && !details && !record ? <p className="empty">{t.details.nothing}</p> : null}
        {details ? <KnownFacts details={details} /> : null}
        {record ? (
          <section>
            <h3>{record.name}</h3>
            <RecordView record={record} />
          </section>
        ) : null}
        {listOf<SeenContainer>(entries, "container")
          .filter(({ tokenId }) => tokenId === id)
          .map((container) => (
            <section key={container.id}>
              <h3>{container.name}</h3>
              <ContainerView container={container} />
            </section>
          ))}
        {isGm ? (
          <>
            {token.gmNotes ? <Secret text={token.gmNotes} /> : null}
            {npc?.gmNotes ? <Secret text={npc.gmNotes} /> : null}
            <ToggleSet
              label={t.details.shows}
              choices={TOKEN_FACTS.map((fact) => [fact, t.details.facts[fact]] as const)}
              chosen={shownFacts(token, campaign)}
              onChange={(shows) =>
                run({ type: "entity.update", kind: "token", id, patch: { shows } })
              }
            />
            <p className="field-hint">
              {token.shows ? t.details.showsOwn : t.details.showsCampaign}{" "}
              {token.shows ? (
                <Button
                  kind="quiet"
                  onClick={() =>
                    run({ type: "entity.update", kind: "token", id, patch: {}, unset: ["shows"] })
                  }
                >
                  {t.details.showsReset}
                </Button>
              ) : null}
            </p>
          </>
        ) : null}
        <div className="button-row">
          {isGm ? (
            <Button kind="gm" onClick={() => edit({ kind: "token", id })}>
              {t.details.editTexts}
            </Button>
          ) : null}
          {actor && controls(actor) ? (
            <Button onClick={() => open(actor)}>{t.token.openSheet}</Button>
          ) : null}
        </div>
      </div>
    </Dialog>
  );
}

/** The part of the profile that the GM shows. */
function KnownFacts({ details }: { details: TokenDetails }) {
  const { hitPoints, armorClass, speed, abilities, defenses, traits = [], actions = [] } = details;
  const types = (list: readonly (keyof typeof t.damageTypes)[] = []) =>
    list.map((type) => t.damageTypes[type]).join(", ");
  const known = (
    [
      [t.sheet.ac, armorClass],
      [t.sheet.hp, hitPoints && `${hitPoints.current}/${hitPoints.max}`],
      [t.sheet.speed, speed && `${speed}`],
      [
        t.sheet.abilities,
        abilities &&
          Object.entries(abilities)
            .map(([id, score]) => `${t.abilityCodes[id as keyof typeof t.abilityCodes]} ${score}`)
            .join(", "),
      ],
      [t.npc.resistances, types(defenses?.resistances)],
      [t.npc.immunities, types(defenses?.immunities)],
      [t.npc.vulnerabilities, types(defenses?.vulnerabilities)],
      [
        t.npc.conditionImmunities,
        defenses?.conditionImmunities.map((condition) => t.conditions[condition]).join(", "),
      ],
    ] as const
  ).filter(([, value]) => value !== undefined && value !== "");
  return (
    <>
      {known.length ? (
        <dl className="known">
          {known.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <Texts title={t.sheet.actions} list={actions} />
      <Texts title={t.sheet.traits} list={traits} />
    </>
  );
}
