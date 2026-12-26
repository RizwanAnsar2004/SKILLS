# Pitfalls found the hard way

Each of these looked fine in a default test and broke for real users. Check for them whenever pages become server-rendered.

## Hydration mismatches from locale and clock
Server-rendered text must equal the client's first render, or React (error #418) discards the server HTML and re-renders the page — losing the whole benefit, silently, only for some users.
- `n.toLocaleString()` / `d.toLocaleDateString()` without a locale → output depends on the browser locale ("1,490" vs "١٬٤٩٠" vs "1.490"). Pin the locale (`"en-US"`; Latin digits match a design that already uses `nu-latn` for Arabic dates).
- Dates built from local time (`getDate()`, `toLocaleDateString(locale)` without `timeZone`) differ between the server's timezone and the visitor's. Pin a timezone (`timeZone: "Asia/Riyadh"` for a Saudi store), e.g. via `Intl.DateTimeFormat(…).formatToParts`.
- `Date.now()`, `Math.random()`, `window`/`localStorage` reads in render.
- Verify with the locale/timezone stress test in `measurement.md`; `scripts/find-hydration-risks.sh` lists candidates.

## Language chosen on the client (RTL)
When the server always renders the default language:
- Set `dir`/`lang` on `<html>` from storage with a tiny inline `<script>` in `_document` `<Head>` — before first paint — so the page isn't laid out LTR and then mirrored.
- Apply the stored language immediately on load (bundled strings), not after a remote "strings" request; a provider that remounts the tree on language change should do it before the first client paint (layout effect), not seconds later.
- While the other language's data loads, show the default-language data as a stand-in rather than skeletons (see nextjs-patterns *Other-language stand-in*).
- The remaining small shift (text swapping to the other language) only disappears with server-side language (URL prefix or cookie) — list it as a later recommendation.

## Skeleton shown alongside content
`{loading && <Skeleton/>}` plus `{items.map(…)}` renders both whenever the hook holds data while loading (stand-in or stale-while-revalidate). When the fresh data lands, the skeleton disappears and everything jumps up. Use `loading && items.length === 0` (or `!data`). Same for early returns: `if (loading) return <Skeleton/>` → `if (loading && !data)`.

## State derived only in effects
`useEffect(() => setItems(data.map(…)))` never runs on the server, so the server HTML has an empty grid even with the data available. Seed state from data in `useState(() => …)`; skip mount-time "reset" effects.

## Eager images hidden by their own placeholder
An absolutely positioned shimmer paints above an in-flow `<img>`; an `opacity-0` image that becomes visible on `onLoad` waits for hydration. For eager (above-the-fold) images: render visible immediately and skip the overlay; the slot's background covers the gap.

## Stale closures in timers
A `setTimeout` scheduled with a callback captured when data first arrived keeps using that data — after a context switch (gender/language) it prefetches the wrong URLs. Read the latest function through a ref; key the effect on the inputs that change the URLs.

## CORS preflights hidden in "harmless" headers
A `LangID`/`UserId` header on every GET doubles round trips for every call. Easy to miss because Playwright's request list may not show the `OPTIONS` — confirm with CDP.

## Measurement traps
- `waitForLoadState('networkidle')` can hang for its full timeout when background refreshes keep firing — don't put it inside a timing measurement.
- Comparing a page whose "largest paint" is a heading (before) with one whose largest paint is now an image (after) can make LCP look worse while the page is actually better — say so.
- A first visit after a cache expiry (server prefetch, image optimizer) is slower; warm once per URL before measuring, and report the cold number separately.
- A slow third-party/test API can make one run an outlier; rerun before concluding, and report anything that doesn't reproduce rather than dropping it.
- Don't rebuild the "after" server while a background benchmark is still hitting it.
