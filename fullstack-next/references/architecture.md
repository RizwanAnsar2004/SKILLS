# Architecture

## The three apps in one process

| App | Lives in | Served at | Rendering |
| --- | --- | --- | --- |
| Public site | `src/pages/*` (Pages Router) + `src/templates/<name>` + `src/client/*.ts` | `/`, `/<section>/...` | SSR per request, zero framework JS, one hashed vanilla bundle |
| API | `src/app/v1/api/**/route.ts` (App Router route handlers) → `src/server/**` | `/v1/api/*` | JSON envelope |
| CMS panel | `panel/` (Vite + React + react-router, react-panel-builder template) | `/admin` | SPA built to `public/admin`, rewritten to `/admin/index.html` |
| Media | `src/app/media/[file]/route.ts` | `/media/<file>` | streams from MinIO/S3, immutable cache |
| SEO files | `src/app/{sitemap,robots,manifest}.ts`, `opengraph-image.tsx`, `icon.svg` | `/sitemap.xml` … | App Router metadata routes |

Why Pages Router for public pages: `unstable_runtimeJS: false` + a stripped `_document` lets a page ship **no**
React runtime, which is what makes Lighthouse 100 and a strict CSP easy. The App Router is used only where it has no
client cost (route handlers, metadata routes).

## Folder layout

```
prisma/
  schema.prisma              # generator "prisma-client", output ../src/generated/prisma, moduleFormat esm
  migrations/<ts>_<name>/migration.sql
  seed.ts                    # idempotent: admin user + starter content + default settings
prisma.config.ts             # schema, migrations path, seed command, datasource url = process.env.DATABASE_URL ?? ""
scripts/build-client.mjs     # esbuild → public/js/app.<hash>.js + src/client/manifest.json
src/
  app/
    v1/api/<resource>/route.ts            # public endpoints
    v1/api/<resource>/detail/route.ts     # GET ?id=
    v1/api/admin/<resource>/route.ts      # GET list, POST create, PUT ?id=, DELETE ?id=
    v1/api/admin/<resource>/detail/route.ts
    v1/api/[...path]/route.ts             # JSON 404 for unknown endpoints
    media/[file]/route.ts
    sitemap.ts robots.ts manifest.ts opengraph-image.tsx layout.tsx not-found.tsx
  pages/
    _app.tsx _document.tsx page-not-found.tsx index.tsx about.tsx <section>/[...].tsx
  client/                    # vanilla TS: cart, menus, forms — progressive enhancement only
  components/site/           # shell, seo-head, cms-view … (server-rendered React, no hooks/state)
  templates/<name>/          # one folder per visual design; index.tsx + styles.css; shared/base.css tokens
  templates/contract.ts      # compile-time: every template exports the same surface
  lib/                       # pure helpers shared by pages/services/client: urls, text, seo, markdown, page-data
  server/
    controllers/             # parse request → call service → return DTO (no Prisma here)
      admin/crud-controller.ts
    services/                # business logic + Prisma + cache; one per area (catalog, content, orders, settings…)
    middlewares/             # handle.ts, api-exception.ts, rate-limit.ts
    models/
      entities/              # TS shapes of settings documents, enums
      api/response.ts paged-result.ts message-response.ts
      api/dtos/request/      # pagination-query.ts, <resource>-save.ts (parsers)
      api/dtos/response/     # <resource>-dto.ts + mappers (add computed `path`)
    utils/                   # db.ts (audited client), jwt, password, auth-user, request-context, swr-cache,
                             # revalidate, audit (stamps), validate, constants
    settings/app-settings.ts # every env var read in ONE place, with defaults
  generated/prisma/          # Prisma client output (git-ignored)
panel/                       # CMS SPA (own package.json); builds into ../public/admin
deploy/                      # systemd unit, nginx example, env example, MinIO policy, README
Tests/api_tests.py           # E2E suite against a running server
```

## Request lifecycle (API)

```
route.ts  export const GET = handle(controller.listAsync, { roles: ContentRoles, cacheControl })
  handle(): rate limit → resolveAuthUser (JWT + DB re-check) → auth/role gate
          → requestContext.run({user, ip}) → controller(ctx)
  controller: PaginationQuery.fromSearchParams / parseWith(schema, await ctx.body()) / ctx.idParam()
  service: swrCache.get(key, loader, {tags}) for reads; db.<model>.create/update + audit stamps for writes,
           then invalidateContent(tag)
  db (audited client): Prisma $extends writes audit_logs with a diff
  handle(): ApiResponse.success(data) | ApiException → ApiResponse.failure | Prisma P20xx → 409/404
```

## Request lifecycle (public page)

```
getServerSideProps: load shell (site settings + nav) + page data through the SAME services (cached)
  → resolveSegment(): 308 to canonical URL if words differ, notFoundPage(res) if missing
  → publicCache(res) → props = serialize(dto)
Page component (from @template) renders HTML; SeoHead sets title/description/canonical/OG/JSON-LD
Browser gets HTML + inlined CSS + <script src="/js/app.<hash>.js" defer> (from manifest)
```

## Environment (all read in `app-settings.ts`)

`DATABASE_URL` (Prisma CLI) and `DB_HOST/PORT/USER/PASSWORD/NAME/POOL_LIMIT` (runtime adapter), `JWT_SECRET`,
`JWT_ISSUER/AUDIENCE/EXPIRES_MINUTES`, `SITE_URL`, `SITE_TEMPLATE` (default design only — the live one is picked in the CMS), `STORAGE_DRIVER=s3|local`, `S3_ENDPOINT`,
`S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_FORCE_PATH_STYLE`, `UPLOAD_DIR`,
`TRUST_PROXY_HOPS`, `NEXT_DIST_DIR`, admin seed vars. Secrets via getters that throw when missing (so builds that
don't need them don't fail, but a request that does fails loudly).


## Build split (user-approved 2026-10-18)

| Tool | Builds | Output | Served at |
|---|---|---|---|
| Next.js | public site (Pages Router, zero-JS) + API route handlers | `.next/` → standalone `server.js` | `/`, `/v1/api/*`, `/media/*`, SEO files |
| Vite | **only** the admin panel (`panel/`, React + react-router) | `public/admin/` | `/admin` (Next rewrite → `/admin/index.html`, hashed `/admin/assets/*` immutable) |
| esbuild | the public pages' vanilla TS script + per-design CSS strings | `public/js/<name>.<hash>.js`, `src/client/manifest.json`, `src/generated/template-css.ts` | `/js/*` (immutable) |

Order in `npm run build`: `prisma generate` → `node scripts/build-client.mjs` → `npm --prefix panel run build` →
`next build` → `node scripts/standalone.mjs`. All three outputs end up in the one standalone server (and the one
Docker image); nothing else runs in production.
