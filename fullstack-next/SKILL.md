---
name: fullstack-next
description: >-
  Build or extend a full-stack Next.js 16 site with an SEO-first public site, a /v1/api backend
  (Prisma 7, MariaDB or Postgres) and a React CMS at /admin that controls everything public. Use for a
  new business, brochure, catalog, blog or e-commerce site with an admin panel or CMS, for "fullstack
  next", "same stack as nook" or "same stack as APRA", for a cinematic animated (GSAP) public site with
  an admin, or to add a resource, page, setting, API endpoint, CMS screen, audit log, upload, SEO or
  deploy step to a project built this way, even if the skill isn't named.
---

# Full-stack Next.js (SEO site + API + CMS)

One Node process serves the **public site** (server-rendered, zero framework JS), the **API** at
`/v1/api/*` and the **CMS** at `/admin` (a Vite React SPA built into `public/admin`). The CMS controls
every word, image, colour and link the public sees; nothing an owner might want to change is hard-coded.

Reference implementation: Example Site (`<path-to-reference-project>`). When it is on disk, read
the real file next to the blueprint, because it is the tested version.

## Pick the mode first

Look for `src/server/middlewares/handle.ts`, `src/server/utils/db.ts`, `src/lib/urls.ts` and `panel/`.

- **Init** (none exist): follow `references/init-project.md` end to end.
- **Add** (they exist): never re-scaffold. Match the existing code and use the recipe from the table
  below.

**Public pages are zero-JS by default.** Only when the user asks for a cinematic or animated site
(curtains, spotlights, particles, countdown, scroll reveals, "like the APRA site") build them with the
App Router, React and GSAP per `references/cinematic-public-pages.md` (reference implementation:
`<path-to-reference-project>`). Everything else stays the same, except that the strict CSP then covers
`/admin` only. Never switch an existing site's mode without asking.

## Non-negotiable rules

Each of these prevents a bug that actually happened. Don't relax them to save time.

1. **Read the bundled Next docs first.** For any feature you touch, read `node_modules/next/dist/docs/`
   and heed deprecations (`<Image priority>` is now `loading="eager" fetchPriority="high"`).
2. **Prisma ORM only**, no raw SQL in app code. Write migrations with `migrate diff` and apply them with
   `migrate deploy`; `migrate dev` refuses to run non-interactively.
3. **Layered backend:** route file → `handle()` → controller → service → `db`. Every response uses the
   envelope `{data, message, success, statusCode}` and errors are `ApiException.create()`. Every route
   file exports every HTTP method (unsupported ones = `methodNotAllowed`), and
   `src/app/v1/api/[...path]/route.ts` answers unknown endpoints with a JSON 404.
4. **IDs, never slugs.** No slug columns. Public URLs are `/<section>/<id>-<words>`, with the words
   computed from the name and never stored; wrong or old words get a 308 to the canonical URL. On the
   API, ids travel as `?id=`, never as path params.
5. **Every CMS write is audited automatically** (Prisma `$extends` + AsyncLocalStorage). Don't hand-write
   audit calls in services, except for the few events in `references/audit-trail.md` that aren't plain
   row changes, such as login and login_failed.
6. **All content images live in MinIO/S3** (private bucket, flat keys), served at `/media/<file>` with an
   immutable cache. None in `public/`.
7. **Public pages ship zero framework JS:**
   `export const config = { runtime: "nodejs", unstable_runtimeJS: false }`, a `_document` without
   `NextScript`, and interactivity from one hashed vanilla bundle. The CSP is `script-src 'self'`, so no
   inline scripts anywhere.
8. **Security defaults:** JWT HS256 via `node:crypto`, scrypt passwords, the user row re-checked on every
   request, per-IP limits keyed on the RIGHT-most `X-Forwarded-For` entry, failed logins limited per
   account.
9. **CMS forms are for non-technical people:** visible bordered inputs, a red `*` derived from the schema,
   submit never disabled for invalid input, plain labels with a `help` line, technical fields under
   "Advanced (optional)", and row actions (View details · View on website · Edit · Delete) on every list.
10. **Verify before you say done** (checklist below).
11. **The build needs no database and no runtime env.** Anything that reads the database or settings,
    including `manifest`, `sitemap`, `robots`, `opengraph-image` and App Router layouts, gets
    `export const dynamic = "force-dynamic"`. Read server config from `process.env` at runtime, never
    `NEXT_PUBLIC_*` or `next.config` `env` (harmless defaults like `SITE_TEMPLATE` are fine).
    `prisma.config.ts` uses `process.env.DATABASE_URL ?? ""`, not `env()`. Never create a real
    `.env.production` in the repo, because Next loads it automatically. Prove it by building with the
    database unreachable (`env -i … DB_PORT=1 next build`): only static icons may be prerendered.
12. **Three build tools, one job each.** Next.js builds the public site and API. Vite builds **only** the
    admin panel (`panel/` → `public/admin`), never public pages. esbuild bundles the public vanilla
    script and each design's CSS. `npm run build` chains them; see `references/architecture.md` → "Build
    split".

## What to read

| Building or changing | Read |
| --- | --- |
| Folder layout, how the apps fit, request lifecycle, env vars, build split | `references/architecture.md` |
| API route, controller, service, DTO, validation, pagination, migration | `references/backend.md` |
| Audit trail, activity log, per-record history | `references/audit-trail.md` |
| Public URLs, redirects, renaming, removing a slug column | `references/urls-ids.md` |
| Public page, SEO head, JSON-LD, sitemap, 404, templates, Lighthouse | `references/public-site-seo-perf.md` |
| Cinematic public pages (on request only) | `references/cinematic-public-pages.md` |
| Settings, CMS-editable texts, themes, lists, forms, row actions, detail modal | `references/cms-panel.md`, plus the `react-panel-builder` skill for the panel template |
| Uploads, media library, MinIO | `references/storage-minio.md` |
| Server cache, HTTP cache headers, invalidation | `references/caching.md` |
| Auth, roles, rate limits, CSP, headers | `references/security.md` |
| systemd, nginx, Docker, env file, release, E2E tests, QA checklist | `references/deploy-and-qa.md` |

`assets/` holds tested, de-branded sources that mirror the project tree. Copy them instead of retyping,
and adjust only the marked places.

## Workflow for a change

1. Read the relevant reference and the neighbouring file (for example another resource's service), then
   copy its shape.
2. If the schema changes: edit `prisma/schema.prisma`, generate the SQL with `migrate diff`, review it,
   apply it.
3. Build backend, then public page, then CMS screen. Each layer consumes the previous one's DTO.
4. Extend `Tests/api_tests.py` for new endpoints, including the 401, 400, 404 and 405 paths.
5. Verify.

**A new resource touches all of these:** Prisma model + migration → entity and DTOs → service (cache +
invalidate) → controller → route files (public and admin, all methods) → `AUDITED_MODELS` → URL builder
and public page (if public) → sitemap → CMS list, form and sidebar entry → E2E checks.

## Verify before you say done

- `npx tsc --noEmit` and the panel build are clean.
- `next build` passes in a separate `NEXT_DIST_DIR`.
- The server was restarted if `public/` changed, and the E2E suite passes.
- Lighthouse was run on the changed public pages, and the change was checked in a browser.

The full checklist is in `references/deploy-and-qa.md` → "Done checklist".

## Common mistakes

**Routing and API**
- `{ notFound: true }` in `getServerSideProps` renders the App Router 404 (React + inline scripts, a CSP
  violation). Use `return await notFoundPage(res)`.
- Path params on API routes (`/products/[id]`). Use `?id=` with `ctx.idParam()`.
- Not exporting `methodNotAllowed` for unused methods: Next then returns an HTML 405.

**Data**
- A service write without `invalidateContent(tag)`: the site can show stale data for up to a day.
- A new model missing from `AUDITED_MODELS`: its edits silently skip the activity log.

**CMS forms**
- Yup validators that assume a string: Formik turns `""` into `undefined` first. Make them null-safe.
- Disabling submit while the form is invalid: editors can't find out what is missing.

**Performance**
- `content-visibility: auto` on cards or grids causes scroll layout shift. It is only for self-contained
  blocks far below the fold, with measured size hints.
- Preloading decorative fonts, or no `fetchPriority` on the LCP image.
- `hidden` elements shown by `display:flex`. Add `[hidden]{display:none!important}`.

**Running servers**
- `next start` caches the `public/` listing, so new hashed files 404 until you restart it.
- `pkill -f next` can kill your own shell. Find the PID with `ss -ltnp`, then `kill <pid>`.
- Building into `.next` while a server runs from it. Use `NEXT_DIST_DIR=.next-build`.

## User's standing preferences

- No backup copies (`.bak`, dumps, snapshots) unless asked; edit in place.
- No hosted artifacts or pages; report in chat as plain text.
- Never use the user's Gmail connector for project mail; use the project's own mailbox.
