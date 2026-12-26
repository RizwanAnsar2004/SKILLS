import type { ServerResponse } from "node:http";
import { idFromSegment, idSegment, urlWords } from "./urls";

/** Pages Router data helpers (only imported from getServerSideProps, so tree-shaken from any client bundle). */

/** Shared caches/CDNs may serve a page for 60s and keep serving it stale for a day while it re-renders. */
export function publicCache(res: ServerResponse, sMaxAge = 60) {
  res.setHeader("Cache-Control", `public, s-maxage=${sMaxAge}, stale-while-revalidate=86400`);
}

export function privateNoStore(res: ServerResponse) {
  res.setHeader("Cache-Control", "private, no-store");
}

/**
 * Use instead of `{ notFound: true }`: with both routers present Next renders the App Router not-found
 * (React + inline scripts) for that, while this keeps the zero-JS 404 view (_app swaps it in on `notFound404`).
 */
export async function notFoundPage(res: ServerResponse): Promise<{ props: never }> {
  res.statusCode = 404;
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=86400");
  // load the CMS-managed 404 copy here (settings.pages.notFoundTitle / notFoundText)
  return { props: { notFound404: true } as never };
}

/** getServerSideProps props must be plain JSON (no undefined, Date or Decimal). */
export function serialize<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * Resolves a "<id>-<words>" URL segment against records: by id, or (for links from before ids were used) by matching words.
 * `redirect` is set when the URL isn't the record's canonical segment — callers answer with a permanent redirect.
 */
export function resolveSegment<T extends { id: number }>(segment: string, items: T[], nameOf: (t: T) => string) {
  const id = idFromSegment(segment);
  // no id = a link from before ids (or typed by hand): match the words exactly, else as the start of the name
  const words = id === null ? urlWords(segment) : "";
  const item =
    id !== null
      ? (items.find((i) => i.id === id) ?? null)
      : words
        ? (items.find((i) => urlWords(nameOf(i)) === words) ?? items.find((i) => urlWords(nameOf(i)).startsWith(`${words}-`)) ?? null)
        : null;
  const canonical = item ? idSegment(item.id, nameOf(item)) : null;
  return { item, redirect: item && canonical !== segment };
}

/** Permanent redirect result for getServerSideProps. */
export const permanentRedirect = (destination: string) => ({ redirect: { destination, permanent: true } }) as const;
