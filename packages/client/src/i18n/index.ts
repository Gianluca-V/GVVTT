import { en } from "./en";
import { es, type Strings } from "./es";

const TEXTS = { es, en } satisfies Record<string, Strings>;
export type Language = keyof typeof TEXTS;
export const LANGUAGES = [
  ["es", "Español"],
  ["en", "English"],
] as const satisfies readonly (readonly [Language, string])[];

const KEY = "gvvtt:language";

function chosen(): Language {
  try {
    const saved = localStorage.getItem(KEY) ?? "";
    if (Object.hasOwn(TEXTS, saved)) return saved as Language;
  } catch {
    // A browser that keeps nothing, or no browser at all.
  }
  return "es";
}

export const language: Language = chosen();
/** How dates and numbers are written. */
export const locale: string = language;

/** The language of the interface. */
export const t: Strings = TEXTS[language];

if (typeof document !== "undefined") document.documentElement.lang = language;

/** Texts are read once, so another language begins the page again. */
export function setLanguage(next: Language): void {
  try {
    localStorage.setItem(KEY, next);
  } catch {
    return;
  }
  location.reload();
}

export function failureText(code: string, message: string): string {
  const text = t.failures[code] ?? t.failures.internal ?? message;
  // The detail names the field that was rejected.
  return code === "invalid" ? `${text} ${message}` : text;
}
