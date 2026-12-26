/**
 * Public URLs are "<id>-<words>": the database id finds the record, the words are made from its name for people and
 * Google and are never stored. A URL whose words don't match (renamed item, old link) redirects to the canonical one.
 * Pure module — safe for server pages, services, the vanilla client and the CMS.
 */

/** "Summer Menu & Co." → "summer-menu-and-co" (display words only — never used to look anything up). */
export function urlWords(input: string) {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/['’]/g, "") // "what's" → "whats", not "what-s"
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80)
    .replace(/-$/, "");
}

/** URL segment for a record: "27-summer-menu". */
export const idSegment = (id: number, name: string) => {
  const words = urlWords(name);
  return words ? `${id}-${words}` : String(id);
};

/** The id at the start of a URL segment ("27-summer-menu" → 27), or null for anything else. */
export function idFromSegment(segment: string | undefined | null): number | null {
  const match = /^(\d{1,9})(?:-|$)/.exec(segment ?? "");
  return match ? Number(match[1]) : null;
}

/** Special pages get a fixed URL via a `kind` column instead of a magic slug. */
export const PageKind = { Standard: 0, About: 1 } as const;

// ---- one path builder per public resource (examples — rename to the project's sections) ----
export const categoryPath = (c: { id: number; name: string }) => `/<section>/${idSegment(c.id, c.name)}`;
export const productPath = (c: { id: number; name: string }, p: { id: number; name: string }) => `${categoryPath(c)}/${idSegment(p.id, p.name)}`;
export const postPath = (p: { id: number; title: string }) => `/blog/${idSegment(p.id, p.title)}`;
/** The page marked as "About" lives at /about; every other info page at /info/<id>-<words>. */
export const pagePath = (p: { id: number; title: string; kind: number }) => (p.kind === PageKind.About ? "/about" : `/info/${idSegment(p.id, p.title)}`);
/** Records listed on one page (locations, categories on a menu) get an id anchor, never a name anchor. */
export const anchorFor = (prefix: string, r: { id: number }) => `${prefix}-${r.id}`;
