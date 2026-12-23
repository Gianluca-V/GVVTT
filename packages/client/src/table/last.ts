const KEY = "gvvtt:last";

interface LastTable {
  key: string;
  name: string;
}

/** Where a player was, for a page that opens without a link, such as the installed one. */
export function lastTable(): LastTable | undefined {
  try {
    const { key, name } = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<LastTable>;
    return typeof key === "string" && typeof name === "string" ? { key, name } : undefined;
  } catch {
    return undefined;
  }
}

/** Nothing forgets it, since the key does not work any longer. */
export function rememberTable(table: LastTable | undefined): void {
  try {
    if (table) localStorage.setItem(KEY, JSON.stringify(table));
    else localStorage.removeItem(KEY);
  } catch {
    // A browser that keeps nothing asks for the link again.
  }
}
