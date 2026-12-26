# URLs: ids, not slugs

Copy `assets/src/lib/urls.ts` and the `resolveSegment`/`permanentRedirect` helpers from `assets/src/lib/page-data.ts`.

## Why

Slugs are a second identity that drifts: renames break links or leave stale words, duplicates need suffixes, editors
must understand them. An id never changes; the words after it are decoration for people and Google.

## Shape

- Public: `/<section>/<id>-<words>` → `/menu/12-hot-drinks/27-spanish-latte`, `/blog/8-opening-hours-update`.
- Words: `urlWords(name)` — lowercase, accents stripped, `&` → `and`, non-alphanumerics → `-`, ≤80 chars.
- `idSegment(id, name)` builds a segment; `idFromSegment(seg)` reads the leading digits (null otherwise).
- One path builder per resource in `lib/urls.ts` (`categoryPath`, `productPath`, `postPath`, `pagePath` …). Every
  link on the site, in the sitemap, in JSON-LD, in DTOs and in the CMS goes through them — never build a URL by
  string concatenation elsewhere.
- Special fixed URLs use a `kind` column: the Page with `kind = PageKind.About` is served at `/about`.
- Items listed on one page get id anchors: `/locations#branch-4`, `/menu#cat-3`.
- API: ids in the query string (`/v1/api/products/detail?id=27`).

## Page pattern

```ts
// src/pages/blog/[post].tsx
export const config = { runtime: "nodejs", unstable_runtimeJS: false };

export const getServerSideProps: GetServerSideProps = async ({ params, res }) => {
  const posts = await ContentService.getPublishedPostsAsync();            // cached list
  const { item, redirect } = resolveSegment(String(params!.post), posts, (p) => p.title);
  if (!item) return await notFoundPage(res);
  if (redirect) return permanentRedirect(postPath(item));                 // 308 → canonical
  publicCache(res);
  return { props: serialize({ shell: await loadShell(), post: item }) };
};
```

`resolveSegment` matches by id first; a segment with no id (`/blog/opening-hours-update`, a pre-id link) falls back
to matching the words, then redirects. A matched id with different words (renamed record) redirects too. For large
tables load by id (`findUnique`) instead of the cached list, then compare `idSegment(item.id, item.title)`.

DTOs expose `path: postPath(row)` so templates, sitemap and the CMS "View on website" button all agree.

## Migrating an existing slug column away

1. Add `kind TINYINT NOT NULL DEFAULT 0` (or whatever replaces the slug's special meaning).
2. Data step: `UPDATE pages SET kind = 1 WHERE slug = 'about';`
3. Drop the unique index and the `slug` column.
4. Keep old links working: `resolveSegment` word fallback + 308; for removed sections add `redirects()` in
   `next.config.ts`.
5. Remove slug fields from DTOs, validators, the CMS form ("Advanced" section), seeds and the E2E suite; grep for
   `slug` to finish.
