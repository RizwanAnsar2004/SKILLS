---
name: frontend-optimizer
description: >-
  Measure-first performance work for websites and web apps (Next.js, React, any SSR or SPA frontend):
  audit the live site, record a baseline, fix the biggest problems, and prove every change with
  before/after numbers. Use to evaluate, audit, speed up or optimize a site: "evaluate this site", "why
  is my site slow", "improve LCP/CLS/Core Web Vitals", "make the pages load faster", "reduce bundle
  size", "images are too heavy", "the page jumps while loading", or a before/after comparison, even if
  "performance" is never mentioned. Covers Arabic/RTL sites.
---

# Frontend optimizer

A measure → change → re-measure loop that makes a real site faster without breaking it. The value is not
a list of tips but **proven** improvements: every change ships with numbers taken the same way before and
after, in every language the site serves.

The method is framework-neutral. Next.js specifics are in `references/nextjs-patterns.md`.

## Ground rules

- **Never push, deploy or run release scripts unless the user says so in that moment.** Committing also
  waits for an explicit ask. Local edits, builds and servers are fine.
- **Keep every figure.** Append each round to a figures file in the session scratchpad (format in
  `references/measurement.md` → *Figures file*) and save the headline numbers to memory, because the
  scratchpad doesn't outlive the session.
- **Don't add work the user didn't ask for.** If they want one item at a time: do it, measure it, report
  it, then offer the next.
- **Report in plain language:** "how long until the main content shows", "does the page jump", "how much
  data is downloaded". Terms like LCP or CLS go in brackets at most. Simple tables, few columns.
- **Be honest about limits.** Local numbers come from a fast desktop next to the server; live will be
  slower. Say where each number came from, flag flaky runs, and never claim a live improvement before it
  is deployed and measured.

## Workflow

### 1. Audit the live site (read-only)

- **Is the content in the HTML?** `curl` the page and strip the tags. An empty shell that fills in after
  the JS boots is usually the biggest single problem.
- **Headers and files:** caching, compression, security headers, `robots.txt`, `sitemap.xml`.
- **Browser metrics**, using the benchmark in `references/measurement.md`: first content, largest element,
  layout shift, requests, bytes by type, API calls and when the first one starts.
- **What blocks what.** Typical finds: dozens of preloaded fonts, full-size images shown as thumbnails,
  signed image URLs that can never be cached, a CORS preflight on every API call, duplicate or empty
  calls, data fetched only after hydration, link-prefetch storms.

Give a prioritised evaluation (critical / high / medium) with evidence. **If the user asked only to
"evaluate", stop here** and let them choose.

### 2. Set up a fair before/after rig

- Build **the way production builds** (read the build and deploy scripts: standalone output, bundler, the
  right `.env.*`). Use the API the user names; ask if it is unclear.
- Run a **"before" build on its own port** and the working tree on another. Build "before" from HEAD in a
  separate folder with `git worktree add <scratch>/before HEAD`, so the user's uncommitted work is never
  touched, and remove the worktree at the end. A worktree holds tracked files only: copy in the ignored
  `.env*` files the build uses and install dependencies there, or the two builds won't be comparable.
- Compare interleaved, with cold browser contexts, at least 2 runs each, in every language.
- Record the baseline (live and local) **before changing anything**.

### 3. Fix, highest impact first

Pick from what the audit found. Unless another file is named, details are in the matching section of
`references/nextjs-patterns.md`.

| Problem | Fix | Section |
|---|---|---|
| HTML is an empty shell; data arrives after the JS boots | Render pages with their data: ISR when keyed only by path params, per-request SSR with a short server cache when keyed by query strings. Seed the client cache so hooks render the same frame | *Server-render with a seeded client cache* |
| Full-size images, no srcset, uncacheable signed URLs, lazy hero | Framework image optimizer with real `sizes`; strip signatures for public buckets, falling back to the signed URL; eager + `fetchPriority="high"` on the largest above-the-fold image | *Images* |
| Many preloaded fonts, CSS `@import` of web fonts | Preload only the 1–2 faces above the fold; variable fonts; drop unused weights; no third-party `@import` | *Fonts* |
| Heavy SDKs in the main bundle | Dynamic-import what only some users need, and look for static imports that defeat an intended lazy one | *Bundle* |
| A preflight before every API call | Drop custom headers from simple GETs when the value is the API default (first verify the responses are identical) | *API calls* |
| Calls the first view doesn't need | Load on intent (pointer, focus) or when idle; skip where the UI doesn't exist, such as a desktop menu on phones | *API calls* |
| Duplicate calls with slightly different URLs | Share one URL and cache key | *API calls* |
| Infinite lists fetching tiny pages | A batch that fills a screen (about 20), shared between client and server prefetch | *Listings* |
| Layout shift | Find what moves with layout-shift attribution, then fix the cause: reserved space, content before skeleton, RTL before first paint | `references/pitfalls.md` |

### 4. Verify every change

1. Type-check and lint. Compare lint findings with the original files so you own only what you introduced.
2. Make a production build, restart the local server, and check the **server HTML** contains the content.
3. Re-run the same benchmark, before against after, in every language.
4. **Hydration stress test:** load each server-rendered page with a different browser locale *and*
   timezone (such as `ar-SA` + New York, `de-DE` + Auckland). Text that depends on locale or clock breaks
   hydration and silently throws away the server render. Find candidates with
   `scripts/find-hydration-risks.sh <src-dir>`.
5. If something looks off, investigate before reporting, and say so if it doesn't reproduce.

### 5. Report

Lead with the outcome in one or two sentences. Then plain Before / After / Live tables for *time until
main content shows*, *does the page jump* and *data downloaded*. Then bugs fixed, behaviour users will
notice, and what is still open. Say plainly whether anything was committed, pushed or deployed.

### 6. Recommend next steps

Keep one numbered list across the session, with done items marked, grouped as: quick wins · medium effort
· testing (mobile on throttled 4G, signed-in flows, real-user monitoring) · backend and server
(compression, CORS max-age, slow endpoints, CDN) · later (server-side i18n, SEO). Suggest an order and ask
which to do next.

## References

- `references/measurement.md`: benchmark snippets, layout-shift attribution, locale/timezone stress test,
  plain-language thresholds, figures file format.
- `references/nextjs-patterns.md`: rendering, caching, images, fonts, bundle, API calls, listings,
  Next.js 16 gotchas.
- `references/pitfalls.md`: hydration mismatches, RTL and language switching, skeletons, stale closures,
  measurement traps. **Read it whenever a page becomes server-rendered.**
