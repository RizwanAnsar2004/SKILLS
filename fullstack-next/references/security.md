# Security

Copy `assets/src/server/utils/{jwt,password,auth-user}.ts`, `assets/src/server/middlewares/rate-limit.ts`.

## Auth

- **JWT HS256 with `node:crypto`** (no jsonwebtoken dependency): header `{alg:"HS256",typ:"JWT"}`, claims
  `{sub, name, email, role, iss, aud, iat, exp}`. Verify: 3 parts, `timingSafeEqual` on the signature, `alg` must be
  HS256, `iss`/`aud` match, not expired. `JWT_SECRET` ≥ 32 random bytes (`openssl rand -hex 32`), env only.
- **Passwords: scrypt** (`N=16384, r=8, p=1`, 64-byte key, 16-byte salt) stored as `scrypt$<salt>$<key>`;
  compare with `timingSafeEqual`. Minimum length 8; changing it requires the current password.
- **`resolveAuthUser` re-checks the DB on every request**: user exists, `isActive`, and takes role/name/email from
  the row — so disabling/deleting a user or changing their role works immediately, not at token expiry.
- Panel stores the token in memory + `localStorage`, sends `Authorization: Bearer`; a 401 logs out. No cookies →
  no CSRF surface on the API.
- Roles: `UserRoles { SuperAdmin=0, Admin=1, Editor=2 }`, groups `AdminRoles`, `ContentRoles` passed to
  `handle(..., { roles })`. Users/settings/audit = AdminRoles; content = ContentRoles. Nobody can deactivate, re-role
  or delete their own account (400 with a plain sentence).

## Rate limits

- In-memory fixed-window buckets (single node). `handle(..., { rateLimit: { scope, limit, windowMs } })` keys on
  `scope:clientIp`. Apply to login, contact form, newsletter, order placement, uploads.
- `clientIp()` uses the **right-most** `X-Forwarded-For` entry counting `TRUST_PROXY_HOPS` (default 1) from the
  right — left entries are client-controlled. nginx must *set* (`$remote_addr`), not append, and the app must
  listen on 127.0.0.1 only.
- Per-account login guard on **failed** attempts only: `assertUnderLimit("login:"+email, 10)` before checking,
  `hitRateLimit(key, 10, 10 min)` on failure, `clearRateLimit(key)` on success — an attacker can't lock out a user
  who then logs in correctly, and can't rotate IPs to brute-force one account.

## Input & output

- All bodies through `parseWith(schema)`; lengths capped to column sizes; ids via `ctx.idParam()`.
- Prisma only (parameterised). Sort columns whitelisted (`applySort`).
- Markdown renderer escapes HTML; JSON embedded in pages is escaped for `</script>` (`<` → `<`).
- Theme colours injected into CSS are validated as `#rrggbb`; URLs from the CMS validated `^(https?:|/|mailto:|tel:)`.
- Uploads: magic-byte allow-list, size cap, no SVG, flat random keys.
- Error responses never include stack traces or Prisma messages (logged server-side only).
- Secret fields never appear in DTOs or audit diffs (`passwordHash` masked).

## Headers (`next.config.ts` `headers()`)

`Content-Security-Policy`: `default-src 'self'; script-src 'self'` (+ `'unsafe-eval'` in dev only);
`style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self';
object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'`.
Plus `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
`X-Frame-Options: SAMEORIGIN`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`,
`poweredByHeader: false`. HSTS is set by nginx.

No inline `<script>` code anywhere (public site or panel) — JSON data blocks only.

## Ops

- systemd unit runs as a dedicated non-root user, `ProtectSystem=strict`, writable paths only `storage/` and
  `.next/cache`; secrets in `/etc/<app>/<app>.env` (`640 root:<app>`).
- DB user has rights on its own database only; MinIO app user only on its bucket.
- Change the seeded admin password on first login.
