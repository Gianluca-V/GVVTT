import type { ReactionOption } from "@gvvtt/rules";
import type { ReactionNotice } from "@gvvtt/server";
import { X, Zap, ZapOff } from "lucide-react";
import { t } from "../i18n";
import { type Entries, listOf, type SeenToken } from "../table/model";
import { useTable } from "../table/session";
import { Button, IconButton } from "../ui/controls";
import { attackName } from "./explain";

export const noticesIn = (entries: Entries, sceneId: string | undefined): ReactionNotice[] =>
  listOf<ReactionNotice>(entries, "reaction").filter((notice) => notice.sceneId === sceneId);

/** The tokens that already used their reaction. Only the GM is told. */
export const reactedIn = (entries: Entries, sceneId: string): readonly string[] =>
  (entries.get(`reacted:${sceneId}`) as { tokenIds: string[] } | undefined)?.tokenIds ?? [];

/** Who could answer to what has just happened. The GM asks their player, or does it. */
export function ReactionCard({ notice }: { notice: ReactionNotice }) {
  const { tokens, run } = useTable();
  const { id, trigger, byTokenId, name = "", total, armorClass, entries, sceneId } = notice;
  const by = tokens.find((one) => one.id === byTokenId);
  const rows = entries.flatMap(({ tokenId, options }) => {
    const token = tokens.find((one) => one.id === tokenId);
    return token ? [{ token, options }] : [];
  });
  if (!by || rows.length === 0) return null;
  const title =
    trigger === "leaves"
      ? t.reactions.leaves(by.name)
      : trigger === "casts"
        ? t.reactions.casts(by.name, name)
        : t.reactions.hit(by.name, rows[0]?.token.name ?? "", attackName(name));
  return (
    <section className="request reaction plate" aria-label={title}>
      <header>
        <div>
          <strong>
            <Zap aria-hidden /> {title}
          </strong>
          <span>
            {total === undefined || armorClass === undefined
              ? t.reactions.could
              : t.reactions.against(total, armorClass)}
          </span>
        </div>
        <IconButton
          label={t.reactions.dismiss}
          onClick={() => run({ type: "reaction.dismiss", reactionId: id })}
        >
          <X aria-hidden />
        </IconButton>
      </header>
      <ul>
        {rows.map(({ token, options }) => (
          <li key={token.id}>
            <span>{token.name}</span>
            <span className="reaction-options">
              {options.map((option) => (
                <OptionButton key={keyOf(option)} option={option} token={token} by={by} sceneId={sceneId} />
              ))}
              <IconButton
                label={t.reactions.spent(token.name)}
                onClick={() => run({ type: "reaction.spend", sceneId, tokenId: token.id })}
              >
                <ZapOff aria-hidden />
              </IconButton>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const keyOf = (option: ReactionOption): string =>
  option.kind === "attack" ? JSON.stringify(option.attack) : `${option.kind}:${option.name}`;

function OptionButton({
  option,
  token,
  by,
  sceneId,
}: {
  option: ReactionOption;
  token: SeenToken;
  by: SeenToken;
  sceneId: string;
}) {
  const { run, rollOptions } = useTable();
  const { actor } = token;
  if (!actor) return null;
  const onMap = {
    ...{ tokenId: token.id, targetTokenId: by.id },
    ...(rollOptions.secret ? { secret: true as const } : {}),
  };
  const use = async () => {
    const done =
      option.kind === "attack"
        ? await run({ type: "roll.attack", actor, attack: option.attack, ...onMap })
        : option.kind === "ability"
          ? await run({ type: "ability.use", actor, abilityId: option.abilityId, ...onMap })
          : await run({
              type: "spell.cast",
              ...(actor.kind === "npc" ? { npcId: actor.id } : { characterId: actor.id }),
              spellId: option.spellId,
              ...(option.slotLevel === undefined ? {} : { slotLevel: option.slotLevel }),
              ...(option.pact ? { pact: true } : {}),
              ...onMap,
            });
    // Spells and abilities are already counted.
    if (done && option.kind === "attack") await run({ type: "reaction.spend", sceneId, tokenId: token.id });
  };
  const name = option.name || t.sheet.unarmed;
  const level = option.kind === "spell" ? option.slotLevel : undefined;
  return (
    <Button onClick={use} aria-label={t.reactions.use(token.name, name)}>
      {name}
      {level === undefined ? null : <small>{t.sheet.spellLevel(level)}</small>}
    </Button>
  );
}
