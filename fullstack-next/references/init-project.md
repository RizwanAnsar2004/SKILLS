# Init a new project

Replace `<app>` (kebab name), `<App>` (display name), `<domain>`, `<bucket>` everywhere. `$SKILL` =
`~/.claude/skills/fullstack-next`.

## 1. Scaffold

```bash
npx create-next-app@latest <app> --ts --no-tailwind --eslint --src-dir --app --import-alias "@/*" --use-npm
cd <app>
npm i @prisma/client @prisma/adapter-mariadb mariadb @aws-sdk/client-s3 server-only
npm i -D prisma tsx esbuild dotenv @types/node
```

Then **read `node_modules/next/dist/docs/`** for routing, route handlers, `next.config`, images and fonts before
writing code; note anything deprecated. Set `"type": "module"` in `package.json`.

## 2. Copy the generic sources

```bash
cp -r $SKILL/assets/src/. src/
mkdir -p scripts && cp $SKILL/assets/scripts/{build-client,standalone}.mjs scripts/
cp $SKILL/assets/{next.config.ts,prisma.config.ts,Dockerfile} .
cp $SKILL/assets/dockerignore .dockerignore
cp $SKILL/assets/env.production.example .env.production.example
mkdir -p deploy Tests && cp $SKILL/assets/deploy/* deploy/ && cp $SKILL/assets/tests/api_tests.py Tests/
mv src/lib/template-contract.ts src/templates/contract.ts   # once templates exist
```

Then adapt:
- `server/settings/app-settings.ts` — default DB/JWT/bucket names.
- `server/services/audit-service.ts` — `AUDITED_MODELS` for this project's models.
- `lib/urls.ts` — one path builder per public section.
- `server/utils/constants.ts` — roles, cache tags, enums.
- `next.config.ts` — template names, admin rewrites, CSP, redirects.
- Create `src/client/main.ts` (vanilla entry) and an empty `src/client/manifest.json` (`{"script":"/js/app.js"}`)
  before the first build.
- Add `src/app/v1/api/health/route.ts`: `GET` → `{ status: "ok" }` with a cheap ORM probe such as
  `await db.user.count()` (no raw SQL), and `methodNotAllowed` for the other methods.

## 3. Prisma

`prisma.config.ts` comes from the assets (copied in step 2). It reads `process.env.DATABASE_URL ?? ""` instead of
Prisma's `env()`, which throws when the variable is missing and would break the env-free build (SKILL.md rule 11).

Schema: generator/datasource from `backend.md`, models `User`, `Setting`, `Media`, `AuditLog` (see
`audit-trail.md`) + the domain models, all with audit columns. Create the DB + user (utf8mb4), then the first
migration with `migrate diff` (`--from-empty` for the very first one) and `migrate deploy`. Seed: admin user from env
(`ADMIN_EMAIL`, `ADMIN_PASSWORD`), default settings groups, a little sample content — idempotent (`upsert`).

## 4. Public site skeleton

- `src/pages/_document.tsx` (asset), `_app.tsx` (template wrapper + `notFound404` swap), `page-not-found.tsx`,
  `index.tsx`, section pages using `resolveSegment`.
- `src/templates/<name>/{index.tsx,styles.css,fonts.ts,components.tsx,home.tsx}` + `shared/base.css` with tokens
  and `[hidden]{display:none!important}`; `tsconfig.json` paths `"@template": ["./src/templates/<default>/index.tsx"]`.
- `components/site/{shell.tsx,seo-head.tsx}`; `lib/{site.ts,seo.ts,markdown.ts}`.
- `src/app/{sitemap.ts,robots.ts,manifest.ts,opengraph-image.tsx,icon.svg,layout.tsx,not-found.tsx}`,
  `src/app/media/[file]/route.ts` (asset), `src/app/v1/api/[...path]/route.ts` (asset).

## 5. CMS panel

Use the `react-panel-builder` skill to create `panel/` (Vite base `/admin/`, `build.outDir: "../public/admin"`,
`emptyOutDir: true`, API base `/v1/api`). Then copy `$SKILL/assets/panel/components/**` into
`panel/src/components/global/` and wire the FormBuilder extra types, RowActions, DetailModal, ViewOnSite, sidebar
groups, settings pages, Activity log (see `cms-panel.md`).

## 6. Scripts, env, first run

`package.json` scripts from `deploy-and-qa.md`. `.env` (git-ignored) + `.env.example` with every variable from
`architecture.md`. `.gitignore`: `.next*`, `src/generated`, `public/js`, `public/admin`, `storage/`, `.env`.

```bash
npm run client:build && npm run panel:build && npm run dev
python3 Tests/api_tests.py --email "$ADMIN_EMAIL" --password "$ADMIN_PASSWORD"
```

## 7. Deploy files

`deploy/README.md` (prereqs, DB, MinIO, app user, build/release, systemd, nginx+TLS, verify, updating),
`deploy/<app>.env.example`, the unit and nginx example from assets.
