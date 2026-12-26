# Caching

Copy `assets/src/server/utils/{swr-cache,revalidate,app-router-revalidate}.ts`. No `swr`, `react-query` or
Redis packages — one in-process cache is enough for a single-node site and has no moving parts.

## Server cache: `swrCache`

```ts
swrCache.get(key, loader, { ttlMs = 60_000, staleMs = 24h, tags = [] })
```

- Fresh (< ttl): return cached. Stale (< ttl + stale): return cached **and** revalidate in the background.
  Missing/expired: load (concurrent callers share one in-flight promise — no stampede).
- Loader errors: keep serving the old value if there is one; otherwise propagate.
- LRU-ish eviction at 500 entries; kept on `globalThis` so dev HMR doesn't duplicate it.
- `swrCache.snapshot()` → hits/staleHits/misses/… for an admin "cache" endpoint; `clear()` for a "Clear cache" button.
- Keys: `"<area>:<what>[:<id>]"`; tags: `CacheTags.Site | Catalog | Content` (one per invalidation domain).

## Invalidation

Every service write ends with `invalidateContent(CacheTags.X)`. It drops tagged entries and runs registered hooks;
`app-router-revalidate.ts` (imported by `handle.ts`) registers `revalidatePath("/", "layout")` so App Router routes
(sitemap etc.) refresh too. Settings changes invalidate `Site` (everything renders the shell).

Cache only public, user-independent data. Admin lists/details read the DB directly (editors must see their write).

## HTTP caching

| What | Header |
| --- | --- |
| Public SSR pages (`publicCache(res)`) | `public, s-maxage=60, stale-while-revalidate=86400` |
| Public API (`PublicCache.short`) | `public, max-age=0, s-maxage=60, stale-while-revalidate=86400` |
| Rarely changing public API (`PublicCache.long`) | `public, max-age=300, s-maxage=600, stale-while-revalidate=604800` |
| Admin API, auth, errors, writes | `no-store` (handle default) |
| Checkout / tracking pages | `private, no-store` |
| `/js/*`, `/admin/assets/*`, `/media/*`, `/_next/static/*` | `public, max-age=31536000, immutable` (content-hashed / never-reused keys) |

`s-maxage` lets nginx/a CDN absorb traffic while browsers always revalidate HTML, so an edit shows up within a minute.
