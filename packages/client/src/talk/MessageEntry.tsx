import type { SeenMessage } from "@gvvtt/server";
import { Trash2 } from "lucide-react";
import { t } from "../i18n";
import { useColors } from "../map/Pointers";
import { listOf, type SeenPlayer } from "../table/model";
import { useTable } from "../table/session";
import { assetUrl, IconButton } from "../ui/controls";
import { GM_ID } from "./chat";

export function MessageEntry({ message }: { message: SeenMessage }) {
  const { entries, isGm, isWatching, run } = useTable();
  const colorOf = useColors();
  const { id, by, name, kind, to, text, card } = message;
  const players = listOf<SeenPlayer>(entries, "player");
  const nameOf = (one: string) =>
    one === GM_ID ? "GM" : (players.find((player) => player.id === one)?.name ?? t.chat.gone);
  const author = nameOf(by);
  const isOwn = isGm || players.some((player) => player.self && player.id === by);
  return (
    <li
      className={`said said-${kind} ${to ? "said-whisper" : ""}`}
      style={{ ["--voice" as string]: colorOf(by) }}
    >
      <p className="said-head">
        <strong>{name}</strong>
        {name === author ? null : <small>{author}</small>}
        {to ? <small>{t.chat.whispered(to.map(nameOf).join(", "))}</small> : null}
      </p>
      {card ? (
        <figure className="said-card">
          {card.image ? <img src={assetUrl(card.image)} alt="" /> : null}
          <figcaption>
            <small>{card.deck}</small>
            <strong>{card.name}</strong>
            {card.text ? <p>{card.text}</p> : null}
          </figcaption>
        </figure>
      ) : (
        <p className="said-text">{kind === "emote" ? `${name} ${text}` : text}</p>
      )}
      {isOwn && !isWatching ? (
        <IconButton
          className="said-remove"
          label={t.chat.remove}
          onClick={() => run({ type: "chat.remove", messageId: id })}
        >
          <Trash2 aria-hidden />
        </IconButton>
      ) : null}
    </li>
  );
}
