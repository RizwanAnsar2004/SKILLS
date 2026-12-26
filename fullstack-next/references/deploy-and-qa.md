# Deploy, operate, test

Copy `assets/deploy/{app.service,nginx.conf.example,minio-policy.json}` and `assets/tests/api_tests.py`
(→ `Tests/api_tests.py`). Write a `deploy/README.md` + `deploy/<app>.env.example` per project.

## Production layout

```
nginx :443 (TLS, HSTS, gzip, client_max_body_size 6m)
  proxy_set_header X-Forwarded-For $remote_addr;   # SET, not $proxy_add_x_forwarded_for
  → 127.0.0.1:3000  node server.js — standalone build (systemd, user <app>)
       → MariaDB 127.0.0.1:3306      → MinIO 127.0.0.1:9000 (private bucket)
```

## Release steps

```bash
set -a; . /etc/<app>/<app>.env; set +a
npm ci && npm --prefix panel ci
npx prisma migrate deploy
npx prisma db seed                 # first deploy only; must be idempotent
npm run build                      # prisma generate → client bundle → panel → next build
sudo rsync -a --delete --exclude storage --exclude .next/cache --exclude .env .next/standalone/ /var/www/<app>/
sudo systemctl restart <app>
curl -s https://<domain>/v1/api/health
python3 Tests/api_tests.py --base https://<domain> --email <admin> --password <pw>
```

`package.json` scripts: `dev` (client watch + `next dev`), `build` (`prisma generate && client:build && panel:build
&& next build && node scripts/standalone.mjs`), `start`, `lint` (`tsc --noEmit`), `test:api`, `db:deploy`, `db:seed`, `client:build`, `panel:build`.

## Working on a machine where a server is already running

- Build into a separate dir so the running server isn't disturbed: `NEXT_DIST_DIR=.next-build npx next build`
  (`distDir: process.env.NEXT_DIST_DIR || ".next"` in `next.config.ts`).
- `next start` caches the `public/` directory listing at boot: after a client-bundle or panel build, **restart**
  it or the new hashed files 404.
- Stopping servers: `ss -ltnp | grep :3000` → `kill <pid>`. Don't `pkill -f next` / `pkill -f node` from an agent
  shell — the pattern can match your own shell or tooling.
- Don't stop/restart servers someone else (a parallel agent, the user) started unless asked.

## E2E suite (`Tests/api_tests.py`)

- Python 3 stdlib with optional `requests`; runs against a live base URL (`--base`, env fallbacks).
- `Runner.check(name, method, path, expect_status, token, body, predicate)` asserts status **and** envelope
  (`success`, `statusCode`), prints PASS/FAIL (with request, payload, expected, actual), **429 → SKIP**.
  `expect()` for computed checks (page status, redirects, audit scans). Exit code = number of failures.
- Cover for every resource: list/detail public, 401 without token, 403 wrong role, 400 bad id/body, create → detail
  → update → audit history → delete → 404, 405 on unsupported methods, JSON 404 on unknown paths.
- Platform checks: forged `X-Forwarded-For` doesn't bypass rate limits; canonical redirects (308) for wrong words /
  legacy links; public pages 200 with no `/_next/static/chunks` scripts; `/media/...` immutable header; sitemap lists
  record paths; robots disallows admin/API; audit entries mask `passwordHash`.
- Create test data with a unique marker and delete it at the end.

## Done checklist (before reporting a change complete)

- [ ] `npx tsc --noEmit` (root) and `npm --prefix panel run build` clean.
- [ ] Migration SQL reviewed, applied with `migrate deploy`; `prisma generate` run.
- [ ] `NEXT_DIST_DIR=.next-build npx next build` passes.
- [ ] Server restarted if `public/` changed; E2E suite 0 failures (SKIPs explained).
- [ ] Changed public pages: view-source has no framework JS, correct title/description/canonical/JSON-LD,
      Lighthouse mobile 100/100/100/100.
- [ ] CMS screen tried in a browser: required stars, help text, save errors visible, row actions work.
- [ ] Report what was verified and what was not, plainly.


## Standalone build (default)

- `next.config.ts`: `output: "standalone"`. `npm run build` = prisma generate → client script (+ per-design CSS) → panel →
  `next build` → `node scripts/standalone.mjs`, which copies `public/` and `<distDir>/static` into `<distDir>/standalone`
  (Next leaves both out; without them the CMS panel, site script, CSS and fonts 404).
- Release = `rsync -a --delete --exclude storage --exclude .next/cache --exclude .env .next/standalone/ /var/www/<app>/`
  then `systemctl restart`. Exclude `.env` (Next copies the build machine's); secrets come from the systemd EnvironmentFile.
  Keep `.next/cache` (resized images). Run `prisma migrate deploy` from the repo checkout, not the runtime folder.
- Anything that reads build output at runtime must look under `<cwd>/<distDir>/static` (cwd = standalone folder).
- Smoke test after every standalone build: health, a page, `/admin/` + an `/admin/assets/*.js`, `/js/<bundle>`, a font,
  `/_next/image?...` (AVIF via sharp), `/media/<file>`, admin login (DB through the traced Prisma client).

## Edge (nginx) — see assets/deploy/nginx.conf.example

- 60 s micro-cache for public HTML (`proxy_cache_use_stale updating` + background update + lock); a year for hashed
  assets and images; admin/API never cached.
- `limit_req` per IP: pages 10 r/s burst 40, API 20 r/s burst 60, login 10 r/min burst 5, `limit_conn` 40; `limit_req_status 429`.
- gzip 6 (+ brotli if the module exists), HTTP/2, TLS session cache, HSTS.
- App-level limits stay on abuse-prone endpoints; 429s carry `Retry-After` (ApiException.tooManyRequests).

## Browser suites live in the repo

- Put Playwright suites in `Tests/ui/` (own package.json with `playwright-core`, `npm test` = run-all) — never only in a
  session temp folder: those get wiped on restart. Three suites: public (customer flows, responsive, XSS, routes),
  cms (sections, row actions, CRUD reflected on the site, forms, status dropdown, settings, media, activity, design
  picker, roles) and e2e (staff + customer in one journey; rerun per design).
- Give every browser context its own `X-Forwarded-For` so per-IP rate limits (orders 10/10 min…) don't trip mid-run.
- Pick test data by shape, not by name: a "no choices" product must have zero option groups (optional groups open a sheet).
- Cancel test orders and delete test users/records at the end of each suite.


## Docker build (env-free image)

- Root `Dockerfile` (two stages, like the office's other Next apps): builder `node:24-alpine` →
  `COPY package.json package-lock.json` (+ `panel/package*.json`) → `npm ci --ignore-scripts && npm ci --prefix panel`
  (postinstall needs the full source) → `COPY . .` → `npm run build` (prisma generate → client bundle + design CSS →
  panel → next build → standalone copy). Runner `node:24-alpine`, user `nextjs` (uid 1001), copy only
  `.next/standalone` (it already contains `public/` and `.next/static`), `mkdir .next/cache` owned by nextjs,
  `PORT=3012 HOSTNAME=0.0.0.0`, `CMD ["node","server.js"]`. Build on the same libc you run on (sharp/swc binaries):
  build inside the image, don't copy a host build into Alpine. Prisma 7 needs Node ≥ 20.19 — use Node 22/24.
- No build ARGs: nothing secret or environment-specific is baked into layers; one image serves dev/QA/prod.
  Optional `ARG SITE_TEMPLATE` only.
- `.dockerignore`: node_modules (root, panel, tests), every build/generated folder, `.git`, docs/tests/QA output,
  and **every `.env*`** except `.env.example` / `.env.production.example`. Check the final image:
  `docker exec <c> ls -a /app` must show no `.env*`.
- Runtime: compose `env_file: .env` (root-only file next to the compose on the server; template
  `.env.production.example` in the repo). Host DB via its unix socket mount (`/run/mysqld:/run/mysqld` + `DB_SOCKET`),
  storage via its HTTPS endpoint. Volume for `/app/.next/cache` (resized images).
- Verify every image before pushing: `docker run --network host --env-file .env -e PORT=… nook-next:test`, then the
  API suite + `Tests/ui` (`BASE=http://localhost:PORT npm test`) against it; `robots.txt` must show the runtime
  `SITE_URL` (proves nothing was baked in at build).
