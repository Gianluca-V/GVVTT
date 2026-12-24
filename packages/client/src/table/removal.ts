import type { ActorRef, EditableKind } from "@gvvtt/server";
import { t } from "../i18n";
import { type Entries, listOf, type SeenToken } from "./model";
import { type Question, useTable } from "./session";

/** What to ask before deleting something, with what would be left behind without it. */
export function deletionOf(entries: Entries, kind: EditableKind, id: string): Question {
  const { name, title, actor } = (entries.get(`${kind}:${id}`) ?? {}) as {
    name?: string;
    title?: string;
    actor?: ActorRef;
  };
  const question: Question = {
    title: t.removal.title(name ?? title ?? id),
    text: t.removal.trash,
    action: t.delete,
  };
  const tokensOf = (ref: ActorRef) =>
    listOf<{ actor?: ActorRef }>(entries, "token").filter(
      (token) => token.actor?.kind === ref.kind && token.actor.id === ref.id,
    ).length;
  if (kind === "character" || kind === "npc") {
    const count = tokensOf({ kind, id });
    return count ? { ...question, also: t.removal.tokens(count) } : question;
  }
  if (kind !== "token" || actor?.kind !== "npc" || tokensOf(actor) > 1) return question;
  const creature = entries.get(`npc:${actor.id}`) as { name: string } | undefined;
  return creature ? { ...question, also: t.removal.creature(creature.name) } : question;
}

/** Everything that removes something goes through here, so nothing disappears without asking. */
export function useRemoval() {
  const { entries, run, ask } = useTable();
  return {
    /** Resolves to whether it was deleted. */
    async remove(kind: EditableKind, id: string): Promise<boolean> {
      const answer = await ask(deletionOf(entries, kind, id));
      if (!answer) return false;
      const { also: related } = answer;
      return (
        (await run({ type: "entity.delete", kind, id, ...(related ? { related } : {}) })) !==
        undefined
      );
    },
    /** Several tokens, as one change. */
    async removeTokens(tokens: readonly SeenToken[]): Promise<boolean> {
      const hasCreatures = tokens.some(({ actor }) => actor?.kind === "npc");
      const answer = await ask({
        title: t.group.delete(tokens.length),
        text: t.removal.trash,
        action: t.delete,
        ...(hasCreatures ? { also: t.group.creatures } : {}),
      });
      if (!answer) return false;
      const result = await run({
        type: "entity.delete-many",
        entities: tokens.map(({ id }) => ({ kind: "token", id })),
        ...(answer.also ? { related: true } : {}),
      });
      return result !== undefined;
    },
    /** For a part of something, such as an item of a character. */
    async confirm(name: string, text?: string): Promise<boolean> {
      const question = { title: t.removal.take(name), action: t.remove, ...(text ? { text } : {}) };
      return (await ask(question)) !== undefined;
    },
  };
}
