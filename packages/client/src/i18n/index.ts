import { es, type Strings } from "./es";

/** The language of the interface. */
export const t: Strings = es;

export function failureText(code: string, message: string): string {
  const text = t.failures[code] ?? t.failures.internal ?? message;
  // The detail names the field that was rejected.
  return code === "invalid" ? `${text} ${message}` : text;
}
