import type { Door } from "@gvvtt/server";
import { linkKey, linkOwner } from "../table/link";

/** A campaign that somebody joined. Its key is theirs, and works until the GM makes another. */
export interface Saved {
  /** Where its server is, such as `http://192.168.0.10:4000`. */
  origin: string;
  key: string;
  name: string;
  role: Exclude<Door["role"], "gm">;
  /** Their name there. */
  as?: string;
}

const TABLES = "gvvtt:tables";
const OWNER = "gvvtt:owner";
/** From when only the last table was remembered. */
const LAST = "gvvtt:last";

function read(text: string | null): unknown {
  try {
    return JSON.parse(text ?? "null");
  } catch {
    return null;
  }
}

/** A browser that keeps nothing asks for the link again. */
function keep(act: () => void): void {
  try {
    act();
  } catch {
    // Private windows, or a full disk.
  }
}

const isSaved = (one: Partial<Saved> | null): one is Saved =>
  typeof one?.origin === "string" &&
  typeof one.key === "string" &&
  typeof one.name === "string" &&
  (one.role === "player" || one.role === "assistant");

/** The latest one goes first. */
export function savedTables(): Saved[] {
  try {
    const found = read(localStorage.getItem(TABLES));
    if (Array.isArray(found)) return found.filter(isSaved);
    const last = read(localStorage.getItem(LAST)) as { key?: unknown; name?: unknown } | null;
    const { key, name } = last ?? {};
    if (typeof key !== "string" || typeof name !== "string") return [];
    return [{ origin: location.origin, key, name, role: "player" }];
  } catch {
    return [];
  }
}

const isSame = (one: Pick<Saved, "origin" | "key">, other: Pick<Saved, "origin" | "key">) =>
  one.origin === other.origin && one.key === other.key;

function write(tables: readonly Saved[]): void {
  keep(() => {
    localStorage.setItem(TABLES, JSON.stringify(tables));
    localStorage.removeItem(LAST);
  });
}

/** Adds a campaign, or learns its new name. Only a new one changes the order. */
export function saveTable(table: Saved): Saved[] {
  const tables = savedTables();
  const at = tables.findIndex((one) => isSame(one, table));
  if (at < 0) tables.unshift(table);
  else tables[at] = { ...tables[at], ...table };
  write(tables);
  return tables;
}

export function forgetTable(table: Pick<Saved, "origin" | "key">): Saved[] {
  const tables = savedTables().filter((one) => !isSame(one, table));
  write(tables);
  return tables;
}

const isOwnComputer = () => /^(localhost|127\.0\.0\.1|\[::1\]|.+\.localhost)$/.test(location.hostname);

/**
 * The key of the GM opens everything, and is another one each time that the server starts. On the
 * computer of the server every tab knows it; anywhere else, only the tab where it was opened.
 */
export function ownerKey(): string | undefined {
  try {
    return sessionStorage.getItem(OWNER) ?? localStorage.getItem(OWNER) ?? undefined;
  } catch {
    return undefined;
  }
}

export function saveOwnerKey(key: string | undefined): void {
  keep(() => {
    if (key === undefined) {
      sessionStorage.removeItem(OWNER);
      localStorage.removeItem(OWNER);
    } else (isOwnComputer() ? localStorage : sessionStorage).setItem(OWNER, key);
  });
}

/** Keys are 32 letters, numbers, dashes and underscores. */
const KEY = /^[\w-]{20,200}$/;

/** What somebody pastes to join: a whole link, or only its key, which is then of this server. */
export function readInvitation(text: string, here = location.origin) {
  const said = text.trim();
  if (KEY.test(said)) return { origin: here, key: said, isOwner: false };
  const owner = linkOwner(said);
  const key = owner ?? linkKey(said);
  if (!key) return undefined;
  const address = /^[a-z][a-z\d+.-]*:\/\//i.test(said) ? said : `http://${said}`;
  try {
    const { protocol, origin } = new URL(address);
    if (protocol !== "http:" && protocol !== "https:") return undefined;
    return { origin, key, isOwner: owner !== undefined };
  } catch {
    return undefined;
  }
}
