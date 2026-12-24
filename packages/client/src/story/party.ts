import { type CharacterSheet, passiveScore } from "@gvvtt/rules";
import { byName, isUsable, listOf, type SeenCharacter, type SeenPlayer, sheetOf } from "../table/model";
import { useTable } from "../table/session";

/** What the group knows of each one. */
export interface Member {
  id: string;
  name: string;
  level: number;
  languages: string[];
  passives: { perception: number; insight: number; investigation: number };
  /** Only when this person sees the whole character. */
  experience?: number | undefined;
}

/** The characters that somebody plays, or every character while there are no players. */
export function useParty(): Member[] {
  const { entries, isGm } = useTable();
  if (!isGm) {
    return listOf<Member>(entries, "member")
      .map((member) => ({
        ...member,
        experience: (entries.get(`character:${member.id}`) as SeenCharacter).experience,
      }))
      .sort(byName);
  }
  const played = listOf<SeenPlayer>(entries, "player").flatMap(({ characterIds }) => characterIds);
  return listOf<SeenCharacter>(entries, "character")
    .filter(({ id }) => played.length === 0 || played.includes(id))
    .flatMap(({ id, name, languages = [], experience }) => {
      const sheet = sheetOf(entries, { kind: "character", id });
      if (!isUsable(sheet)) return [];
      const { level, skills } = sheet as CharacterSheet;
      const passive = (skill: "perception" | "insight" | "investigation") =>
        passiveScore(skills[skill]).total;
      const passives = {
        perception: passive("perception"),
        insight: passive("insight"),
        investigation: passive("investigation"),
      };
      return [{ id, name, level, languages, passives, experience }];
    })
    .sort(byName);
}
