import type { Command } from "@gvvtt/server";
import { SendHorizontal } from "lucide-react";
import { useId, useState } from "react";
import { t } from "../i18n";
import { byName, listOf, type SeenPlayer } from "../table/model";
import { useTable } from "../table/session";
import { type Choice, IconButton, SelectField, TextField } from "../ui/controls";
import { GM_ID, type Listener, parseMessage, type Problem } from "./chat";

type Speaker = Extract<Command, { type: "chat.say" }>["as"];

/** Kept while another tab is open. */
const kept: { speaker?: string | undefined; name?: string | undefined; draft: string } = { draft: "" };
const OTHER = "other";

function useListeners(): Listener[] {
  const { entries, isGm } = useTable();
  const players = listOf<SeenPlayer>(entries, "player")
    .filter(({ self }) => !self)
    .sort(byName);
  return [...(isGm ? [] : [{ id: GM_ID, name: "GM" }]), ...players];
}

/** Writes to the others: aloud, in a whisper, with a gesture, or as one of their characters. */
export function ChatBox() {
  const { entries, isGm, isWatching, ownCharacters, selected, run, workbench } = useTable();
  const listeners = useListeners();
  const [draft, write] = useState(kept.draft);
  const [chosen, setChosen] = useState(kept.speaker);
  const [name, setName] = useState(kept.name);
  const [to, setTo] = useState<string>();
  const [problem, setProblem] = useState<Problem>();
  const inputId = useId();
  const change = (text: string) => {
    kept.draft = text;
    write(text);
    setProblem(undefined);
  };

  const speakers: Choice[] = isGm
    ? [
        ...(selected ? [["token", selected.name] as const] : []),
        [OTHER, t.chat.another],
      ]
    : ownCharacters.flatMap((id) => {
        const character = entries.get(`character:${id}`) as { name: string } | undefined;
        return character ? [[id, character.name] as const] : [];
      });
  const speaker = speakers.some(([id]) => id === chosen) ? chosen : undefined;
  const as: Speaker =
    speaker === undefined
      ? undefined
      : !isGm
        ? { characterId: speaker }
        : speaker === "token" && selected
          ? { tokenId: selected.id }
          : name?.trim()
            ? { name: name.trim() }
            : undefined;

  const send = async () => {
    const said = parseMessage(draft, listeners);
    if ("problem" in said) {
      if (said.problem === "command" && workbench.obey(draft)) return change("");
      return setProblem(said.problem);
    }
    const command =
      said.type === "chat.say"
        ? { ...said, ...(as ? { as } : {}), ...(to && !said.to ? { to: [to] } : {}) }
        : said;
    if (await run(command)) change("");
  };

  if (isWatching) return null;
  return (
    <section className="section chat-box">
      <form
        className="chat-write"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <label className="visually-hidden" htmlFor={inputId}>
          {t.chat.write}
        </label>
        <textarea
          id={inputId}
          rows={2}
          value={draft}
          placeholder={to ? t.chat.whisperTo(listeners.find(({ id }) => id === to)?.name ?? "") : t.chat.write}
          maxLength={4000}
          aria-invalid={problem !== undefined}
          aria-describedby={problem ? `${inputId}-error` : `${inputId}-hint`}
          onChange={({ target }) => change(target.value)}
          onKeyDown={(event) => {
            // A new line with Shift, and nothing while a word is being composed.
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            void send();
          }}
        />
        <IconButton type="submit" kind="primary" label={t.chat.send} disabled={!draft.trim()}>
          <SendHorizontal aria-hidden />
        </IconButton>
      </form>
      {problem ? (
        <p id={`${inputId}-error`} className="next-error" role="alert">
          {t.chat.problems[problem]}
        </p>
      ) : null}
      <div className="chat-options">
        {speakers.length ? (
          <SelectField
            label={t.chat.as}
            value={speaker}
            choices={speakers}
            empty={isGm ? "GM" : t.chat.myself}
            onChange={(id) => {
              kept.speaker = id;
              setChosen(id);
            }}
          />
        ) : null}
        {listeners.length ? (
          <SelectField
            label={t.chat.to}
            value={to}
            choices={listeners.map(({ id, name: text }) => [id, text] as const)}
            empty={t.chat.everybody}
            onChange={setTo}
          />
        ) : null}
      </div>
      {speaker === OTHER ? (
        <TextField
          label={t.chat.anotherName}
          value={name}
          maxLength={120}
          onChange={(next) => {
            kept.name = next;
            setName(next);
          }}
        />
      ) : null}
      <p id={`${inputId}-hint`} className="field-hint">
        {t.chat.hint}
      </p>
    </section>
  );
}
