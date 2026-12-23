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

/** What a window shows when it is not the whole table: the map, or one of the tabs. */
export function linkPart(link: string): string | undefined {
  const hash = link.slice(link.indexOf("#") + 1);
  return (link.includes("#") && new URLSearchParams(hash).get("only")) || undefined;
}

/** Another window for a second screen, with only a part of the table. */
export function linkOnly(key: string, part: string, playerId?: string): string {
  const base = playerId ? linkAs(key, playerId) : linkFor(encodeURIComponent(key));
  return `${base}&only=${encodeURIComponent(part)}`;
}

export function linkFor(key: string): string {
  return `${location.origin}/#key=${key}`;
}

/** Only works for the GM: the table as that player sees it. */
export function linkAs(key: string, playerId: string): string {
  return `${linkFor(encodeURIComponent(key))}&as=${encodeURIComponent(playerId)}`;
}
