import { Swords, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t } from "../i18n";
import { chime } from "../sound/chime";
import { useOwnVolume } from "../sound/volume";
import { IconButton } from "../ui/controls";
import { combatOf } from "./model";
import { useTable } from "./session";

const SHOWN_FOR = 6000;

/** Tells a player that it is their turn, also when they are looking at another window. */
export function OwnTurn() {
  const { entries, scenes, tokens, controls, isGm, isWatching } = useTable();
  const [volume] = useOwnVolume();
  const [name, setName] = useState<string>();
  const loudness = useRef(volume);
  loudness.current = volume;

  const acting = scenes.flatMap(({ id }) => {
    const combat = combatOf(entries, id);
    const token = tokens.find((one) => one.id === combat?.currentTokenId);
    const isOwn = !isGm && !isWatching && token?.actor !== undefined && controls(token.actor);
    return combat && token && isOwn ? [{ key: `${id}:${combat.round}:${token.id}`, name: token.name }] : [];
  })[0];
  const known = useRef(acting?.key);
  const [key, who] = [acting?.key, acting?.name];
  useEffect(() => {
    // Whoever arrives in the middle of their turn sees the button to end it.
    const isNew = key !== undefined && key !== known.current;
    known.current = key;
    setName(isNew ? who : undefined);
    if (!isNew) return;
    chime(loudness.current);
    const title = document.title;
    document.title = `⚔ ${t.combat.yourTurn(who ?? "")}`;
    const back = () => {
      if (!document.hidden) document.title = title;
    };
    const timer = setTimeout(() => setName(undefined), SHOWN_FOR);
    const early = setTimeout(back, SHOWN_FOR);
    document.addEventListener("visibilitychange", back);
    return () => {
      clearTimeout(timer);
      clearTimeout(early);
      document.removeEventListener("visibilitychange", back);
      document.title = title;
    };
  }, [key, who]);

  if (!name) return null;
  return (
    <div className="notice notice-turn" role="status">
      <Swords aria-hidden />
      <p>{t.combat.yourTurn(name)}</p>
      <IconButton label={t.close} onClick={() => setName(undefined)}>
        <X aria-hidden />
      </IconButton>
    </div>
  );
}
