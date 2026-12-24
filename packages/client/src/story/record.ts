import { isFormula } from "@gvvtt/rules";
import type { GameRecord, RecordField } from "@gvvtt/server";

/** What a player receives has no notes of the GM, and says whether it is theirs. */
export type SeenRecord = Omit<GameRecord, "gmNotes" | "players"> &
  Partial<Pick<GameRecord, "gmNotes" | "players">> & { mine?: true };

const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase();

function numberOf(field: RecordField): number | undefined {
  if (field.type === "number" || field.type === "counter") return field.value;
  return field.type === "check" ? Number(field.value) : undefined;
}

/** `1d20 + [Strength]` with the number that the sheet says, or nothing when it makes no sense. */
export function formulaOf(written: string, fields: readonly RecordField[]): string | undefined {
  let isLost = false;
  const formula = written.replace(/([+-]?)\s*\[([^\]]+)\]/g, (_, sign: string, label: string) => {
    const field = fields.find((one) => plain(one.label) === plain(label));
    const value = field && numberOf(field);
    if (value === undefined) {
      isLost = true;
      return "";
    }
    const signed = Math.trunc(sign === "-" ? -value : value);
    return `${signed < 0 ? "-" : sign ? "+" : ""} ${Math.abs(signed)}`;
  });
  const tidy = formula.replace(/\s+/g, " ").trim();
  return !isLost && isFormula(tidy) ? tidy : undefined;
}

/** Another value for one line, as the whole list that is saved. */
export const withValue = (
  fields: readonly RecordField[],
  id: string,
  value: string | number | boolean,
): RecordField[] =>
  fields.map((field) => (field.id === id ? ({ ...field, value } as RecordField) : field));
