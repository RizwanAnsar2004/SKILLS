# Next.js patterns

Proven on Next.js 16 (pages router, `output: "standalone"`). Most ideas carry over to the app router and other SSR frameworks. **Read the project's bundled Next docs** (`node_modules/next/dist/docs/`) before writing code — versions differ (e.g. `images.qualities` is required from 16, middleware is called "proxy").

## Contents
- Building and serving like production
- Server-render with a seeded client cache
- Server prefetch cache (stale-while-revalidate)
- ISR vs per-request rendering
- Images
- Fonts
- Bundle
- API calls
- Listings
- Gotchas

## Building and serving like production

- Use the project's own build script settings (env file, `--webpack` if the standalone tracer needs it, `NEXT_PUBLIC_NOINDEX`, …).
- Standalone: copy `.next/static` → `.next/standalone/.next/static` and `public` → `.next/standalone/public`, then `PORT=3100 HOSTNAME=127.0.0.1 node server.js` in the background.
- If `next/font/google` fails to fetch during the build on a machine with broken IPv6, build with `NODE_OPTIONS=--dns-result-order=ipv4first`.
- Stop a server by port (`ss -ltnp | grep :3100` → kill the pid). Don't `pkill -f` a pattern that also matches your own shell command.

## Server-render with a seeded client cache

When components fetch through a shared client hook with a cache (SWR-style `useXGet(url)`), don't rewrite components — **prefetch the same URLs on the server and seed the cache**:

1. **URL builders shared by both sides.** Move every URL a page reads on first render into pure functions (`landingUrls(gender, genderId)`, `productDetailUrl(id)`, `plpListingUrl(scope)` …) used by the component *and* the server prefetch. A URL differing by one character is just a cache miss, so sharing builders is what makes this reliable.
2. **Fallback in page props.** `getStaticProps`/`getServerSideProps` returns `{ props: { fallback: { at, data: { [cacheKey]: value } } } }` where the key format equals the client cache key (e.g. `${langId}:${url}`) and `at` is when the **oldest** response was fetched.
3. **Server render reads it through context.** A provider in `_app` exposes `fallback.data`; the hook's initial state reads `cache[key] ?? fallback[key]`. Never write server responses into a module-level cache on the server (shared across users/requests).
4. **Client seeds the real cache before rendering.** In `_app` render (client only, idempotent via a `WeakSet` of seen fallbacks): copy entries into the cache; set "last fetched" to `fallback.at` (not now) so old ISR pages still revalidate; for signed-in users leave them stale so per-user fields (wishlist flags) refresh.
5. **State derived in effects must be seeded too.** Lists built in `useEffect` (infinite scroll `items`) are empty in the server HTML. Initialize state from the hook's data, mark the first page "applied", skip the "reset on scope change" effect on mount (track the previous scope key in a ref), and let a background refresh of page 1 (same URL, new object) replace it.
6. **Other-language stand-in.** If the language is a client-side choice, the server renders the default language. Let the hook return the other language's cached response while its own loads (`loading` stays true), and make components show skeletons only when there is *nothing* to show (`loading && items.length === 0`), so the page doesn't flash skeletons or jump. Payloads that carry both `NameEn`/`NameAr` already render correctly with the stand-in.

## Server prefetch cache (stale-while-revalidate)

All server prefetches are anonymous/public, so share them across requests in a module-level map:
- fresh < 30 s → use as is; stale < 10 min → use immediately and refresh in the background; otherwise wait — but only up to a limit (≈3 s for ISR pages, ≈1.5 s for per-request pages), then render without it and let the client fetch.
- One in-flight request per URL; failures are not cached; bound the map (evict stale, then oldest).
- Keep each entry's fetch time and pass the oldest as `fallback.at`.

This keeps per-request pages at ~10–30 ms server time when warm and absorbs link-prefetch storms (every visible `<Link>` asks for its page's data).

## ISR vs per-request rendering

| Page depends on | Use |
|---|---|
| Nothing / path params only (home, department, product, article) | `getStaticProps` + `revalidate: 60`; dynamic ones `getStaticPaths` `{ paths: [] or known, fallback: "blocking" }`; return `notFound` for malformed ids |
| Query string (filters, sort, search, `?did=`) | `getServerSideProps` + the server prefetch cache |

Keep existing guards (e.g. unknown department → 404). ISR also makes link prefetches cheap (served from cache).

## Images

- Config (`next.config`): `images.remotePatterns` from a configurable list (env var with today's hosts as default, parsed in an import-free module so `next.config` can load it), `formats: ["image/webp"]` (AVIF encodes slowly on a cache miss), `qualities: [75]`, trimmed `deviceSizes`/`imageSizes` (fewer srcset candidates and cached variants), `minimumCacheTTL` long when upload paths are immutable.
- A helper that turns any URL into `{ src, srcSet, sizes }` via `getImageProps({ src, alt: "", fill: true, sizes, quality: 75 })`, used inside the shared `<Image>`/`<ResponsiveImage>` components so every usage benefits. Unknown hosts (and SVGs, local paths with query strings) pass through untouched.
- Presigned URLs (`X-Amz-Signature`) change every response and can't be cached: strip the query for buckets confirmed public (`curl` the bare URL first), keep the list configurable, and fall back to the original signed URL in the image component's `onError` (also when the failure happened before hydration: check `img.complete && !img.naturalWidth` on mount).
- Give every image a real `sizes` (cards ~20–25vw desktop / 50vw phone; thumbnails a px width; full-bleed `100vw`).
- The largest above-the-fold image: `loading="eager"`, `fetchPriority="high"`, and visible as soon as it decodes — a fade-in that waits for `onLoad` after hydration (and a positioned shimmer painted on top of it) delays LCP until the JS runs.
- `sharp` must be present (Next ships it); the optimizer caches in `.next/cache/images`. Repeat requests are ~ms.

## Fonts

- `next/font`: `preload: true` only for the 1–2 faces painted above the fold in the default language; everything else `preload: false` (still declared, downloaded only when used).
- Variable fonts: omit `weight` to get one file covering all weights.
- Drop weights never used (grep `font-thin`, `font-extralight`, `font-weight` values).
- Replace CSS `@import url(fonts.googleapis.com…)` (render-blocking third-party chain) with `next/font`.
- Fonts for other scripts (Arabic) don't belong in the default-language preload list.

## Bundle

- Find heavy libs in the main chunk: `grep -o <lib> .next/static/chunks/pages/_app-*.js | wc -l` for candidates (firebase, chart libs, editors, maps, date libs).
- A module that initializes an SDK at import time and is imported statically anywhere in the app shell defeats every lazy `import()` of it elsewhere — wrap it: `const get = async () => (await import("@/lib/firebase")).thing()`.
- Translations for every language bundled into `_app` → load per language.

## API calls

- **Preflights**: custom headers (`LangID`, `UserId`, `Content-Type` on GET) make a cross-origin GET non-simple. Verify the API returns identical data without the header for the default value (diff responses), then send it only when needed. Signed-in calls keep `Authorization` → suggest `Access-Control-Max-Age` server-side.
- **Not needed for first paint** (dropdown/mega-menu trees, recommendations): fetch on intent (`onMouseEnter`/`onFocus` on the containing region) or after load when idle (`setTimeout(…, 3000)` → `requestIdleCallback`), only where the UI exists (`matchMedia("(min-width: 768px)")`). Read the latest URL list through a ref and restart the timer when it changes (e.g. gender switch after load).
- **Duplicates**: two components asking for `count=5` and `count=6` of the same list → one URL, slice client-side.
- Empty or useless calls (e.g. a 5000-row resources call returning `{}`) → remove or cache; flag for the backend.

## Listings

- Tiny page sizes (5) with an infinite-scroll sentinel cause a chain of sequential requests to fill one screen. Use ~20 (divides 2/4/5-up grids), as an exported constant shared with the server prefetch.
- Keep skeleton counts at their old visual size when the batch grows.
- Mark the first row of products `priority` (eager).

## Gotchas

- `images.qualities` is required in Next 16; values outside it are coerced.
- `images.dangerouslyAllowLocalIP` defaults to false — an image host resolving to a private IP is refused.
- JSX comments: `{/* */}` can't sit inside a ternary branch next to an element; use `//` comments inside the element's attribute list instead.
- React compiler lint: don't write `ref.current` during render — update it in an effect.
- `router.query` on ISR pages: path params are there on the first render; search params are not (they arrive after hydration) — pages that need them belong to `getServerSideProps`.
