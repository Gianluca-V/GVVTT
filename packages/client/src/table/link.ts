/**
 * The key of a link such as `http://localhost:4000/#key=...`. It travels after the `#` so that
 * browsers never send it in a request.
 */
export function linkKey(link: string): string | undefined {
  const hash = link.slice(link.indexOf("#") + 1);
  return (link.includes("#") && new URLSearchParams(hash).get("key")) || undefined;
}

/** Whose view a link of the GM opens, if it is not their own. */
export function linkViewer(link: string): string | undefined {
  const hash = link.slice(link.indexOf("#") + 1);
  return (link.includes("#") && new URLSearchParams(hash).get("as")) || undefined;
}

export function linkFor(key: string): string {
  return `${location.origin}/#key=${key}`;
}

/** Only works for the GM: the table as that player sees it. */
export function linkAs(key: string, playerId: string): string {
  return `${linkFor(encodeURIComponent(key))}&as=${encodeURIComponent(playerId)}`;
}
