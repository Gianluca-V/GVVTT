/** What a link says after its `#`. */
function said(link: string, name: string): string | undefined {
  const hash = link.slice(link.indexOf("#") + 1);
  return (link.includes("#") && new URLSearchParams(hash).get(name)) || undefined;
}

/**
 * The key of a link such as `http://localhost:4000/#key=...`. It travels after the `#` so that
 * browsers never send it in a request.
 */
export const linkKey = (link: string) => said(link, "key");

/** The key of the GM of a server, which opens the home screen with all their campaigns. */
export const linkOwner = (link: string) => said(link, "gm");

/** Whose view a link of the GM opens, if it is not their own. */
export const linkViewer = (link: string) => said(link, "as");

/** Where the GM is, when the server has several campaigns. */
export const linkCampaign = (link: string) => said(link, "campaign");

/** What a window shows when it is not the whole table: the map, or one of the tabs. */
export const linkPart = (link: string) => said(link, "only");

/** Another window for a second screen, with only a part of the table. */
export function linkOnly(key: string, part: string, playerId?: string, campaign?: string): string {
  const base = playerId ? linkAs(key, playerId, campaign) : linkTo(key, campaign);
  return `${base}&only=${encodeURIComponent(part)}`;
}

export function linkFor(key: string): string {
  return `${location.origin}/#key=${key}`;
}

/** For the GM: one of the campaigns. */
export function linkTo(key: string, campaign?: string): string {
  const base = linkFor(encodeURIComponent(key));
  return campaign ? `${base}&campaign=${encodeURIComponent(campaign)}` : base;
}

/** Only works for the GM: the table as that player sees it. */
export function linkAs(key: string, playerId: string, campaign?: string): string {
  return `${linkTo(key, campaign)}&as=${encodeURIComponent(playerId)}`;
}
