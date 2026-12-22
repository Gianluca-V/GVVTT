const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Whether a text contains every word of the search, without minding accents or capitals. */
export function matchesSearch(text: string, search: string): boolean {
  const where = normalize(text);
  return normalize(search)
    .split(/\s+/)
    .every((word) => where.includes(word));
}
