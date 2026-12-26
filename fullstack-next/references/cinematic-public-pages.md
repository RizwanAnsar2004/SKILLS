# Cinematic public pages (React + GSAP) — opt-in

The default public site is zero-JS (Pages Router, vanilla bundle, Lighthouse 100). **Only when the user asks** for a
cinematic / animated / "premium event" look (stage curtains, spotlights, particles, staggered headline, countdown,
scroll reveals, parallax), build the public pages with the **App Router + React + GSAP** instead. The API (`/v1/api`),
the Vite CMS (`/admin`), Prisma, auth, audit trail and deploy stay exactly as in the rest of this skill.

Reference implementation: **a cinematic reference site** (`<path-to-reference-project>`): read the real files there first.
Hero `src/components/landing/HeroSection.tsx` · `ParticleBackground.tsx` · `SpotlightEffects.tsx` · `Countdown.tsx` ·
`Preloader.tsx` · `ScrollReveal.tsx` · `src/lib/ready.ts` · `src/lib/domain/countdown.ts` · stage CSS in
`src/styles/globals.css` (curtain, beam, arch, podium, floor) · tokens in `src/styles/tokens.css`.

## When to pick which

| User says | Public pages |
| --- | --- |
| nothing about motion, "fast", "SEO first", shop/catalogue/blog | zero-JS default (rest of this skill) |
| "cinematic", "curtains", "spotlights", "particles", "award show", "luxury launch", "like the APRA site" | this file |
| mixed (cinematic home + many content pages) | cinematic home + zero-JS for the content pages is possible; ask |

Ask before switching an existing zero-JS site; it costs JS weight and the strict CSP (see below).

## Stack and layout

- Next App Router for public pages: `src/app/(site)/layout.tsx` (preloader, navbar, footer), `page.tsx` per page.
  Pages stay **server components**; every animated piece is a small `"use client"` leaf.
- Tailwind v4 + one token file (`styles/tokens.css`); custom classes inside `@layer components` (unlayered CSS beats
  every utility: an unlayered `.arch { position: relative }` once collapsed the arches).
- GSAP (+ ScrollTrigger) is the only animation library. All copy comes from `src/content/*` (or the CMS settings, if
  site copy is CMS-managed), never hard-coded in components.
- The enquiry/contact form posts to the skill's own API (`POST /v1/api/enquiries`) through a thin service +
  TanStack Query mutation; show the server's `message` on success and its plain 4xx message on error.

## Effect recipes (as built in APRA)

| Effect | How |
| --- | --- |
| **Preloader** | Shown once per session (`sessionStorage` flag in try/catch), skipped for reduced motion; on finish calls `markReady()` (sets `html[data-ready]` + dispatches an event). |
| **Hero timeline** | One `gsap.timeline({ paused: true })` inside `gsap.context(..., rootRef)`; `onReady(() => tl.play())` so it starts after the preloader. Order: lights fade in → curtains slide (`xPercent`) → arch scales in → podium rises → logo → headline chars stagger (`yPercent: 115`) → fades → CTAs. |
| **Curtains** | Two absolutely positioned halves (`.curtain-l/-r`, velvet gradient + gold edge + inset shadow). Final position by `xPercent` (wider open on phones: 88 vs 72). Re-place them on a `matchMedia` breakpoint change via `ctx.add`, but only after the intro finished. |
| **Spotlights** | Pure CSS beams (`.beam-1..3`: conic/linear gradients, `transform-origin: top`, `@keyframes sway` rotating ±4°), `aria-hidden`, `pointer-events-none`. No JS. |
| **Particles** | One `<canvas>`, DPR capped at 1.5, fewer particles on phones / `navigator.hardwareConcurrency <= 4`, rAF loop that **stops** when off-screen (IntersectionObserver), in a background tab (`visibilitychange`) or with reduced motion; ResizeObserver for size. |
| **Headline** | Split words into `aria-hidden` char spans, with `aria-label` on the `<h1>` so screen readers read the word. |
| **Countdown** | Pure function `getTimeLeft(targetMs, nowMs)` in `lib/domain/countdown.ts` (100% unit-tested; the event date is an ISO string with its offset, e.g. `2027-01-20T00:00:00+05:00`), client leaf ticks with `setInterval(1000)`, digits re-key and animate with a CSS `@keyframes tick` (`animate-tick`). |
| **Scroll reveals / parallax** | One global `<ScrollReveal />`: `ScrollTrigger.batch('[data-reveal]', { once: true })` and `[data-parallax="-12"]` scrubbed `yPercent`. Content is hidden only by `@media (prefers-reduced-motion: no-preference) { html.js [data-reveal] { opacity: 0 } }`, with a one-line script in the root layout adding `html.js`, so nothing is invisible without JS or with reduced motion. |
| **Gold text** | `.text-gold-gradient` (background-clip text + `@keyframes goldflow`). |

## Non-negotiables for this mode

1. GSAP only in client components, always inside `gsap.context` with `ctx.revert()` cleanup (and listeners removed).
2. `prefers-reduced-motion`: set the **final** state with `gsap.set` and return; CSS keyframes off under the media query.
3. Animate `transform` / `opacity` only. Never put a `position: fixed` panel inside an element that may get
   `transform` / `filter` / `backdrop-filter` (it becomes the containing block: a mobile menu rendered 0 px tall).
4. Decorative layers are `aria-hidden` and `pointer-events-none`; real content stays in the DOM and readable.
5. Performance budget: LCP element (logo/headline) is server-rendered and visible without waiting for GSAP when motion
   is reduced; `next/image` with `loading="eager" fetchPriority="high"` for the hero logo; particles paused off-screen; keep the client JS for the
   home page around 200 KB first load. Measure with Lighthouse; it won't be 100 like zero-JS, so say what it is.
6. CSP: App Router pages need Next's inline scripts, so the strict `script-src 'self'` applies to `/admin` only
   (set it per path in `next.config` `headers()`); keep the other security headers site-wide.
7. In the Browser/automation pane, hidden tabs throttle GSAP (the intro can take ~15 s there); judge timing in a real,
   visible browser.

## Combining with the rest of the skill

- PostgreSQL instead of MariaDB works the same (APRA): `@prisma/adapter-pg` + `pg` (`new PrismaPg({ connectionString, max })`), `datasource db { provider = "postgresql" }`, `@db.Timestamptz(3)` / `@db.SmallInt`, and add `mode: "insensitive"` to every `contains` search.
- `next.config`: `serverExternalPackages` for the DB driver, the `/admin` rewrites, per-path CSP, `output: "standalone"`.
- `src/architecture.test.ts` (vitest) enforces: page files are server components; the public site never imports
  `src/server` or the Prisma client; only services touch `db`; every `/v1/api` route exports all five methods.
- SEO stays the same: metadata API, JSON-LD (Organization, WebSite, Event), sitemap/robots (disallow `/admin`, `/v1/`),
  share image ≤ 300 KB JPEG (WhatsApp drops bigger previews).
