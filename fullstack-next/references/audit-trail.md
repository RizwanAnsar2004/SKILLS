# Audit trail

Goal: the CMS can answer "who changed what, when, from where" for every record, with zero per-service code.
Copy `assets/src/server/utils/{db.ts,request-context.ts}` and `assets/src/server/services/audit-service.ts`.

## How it works

1. `handle()` runs the controller inside `requestContext.run({ user, ip: clientIp(req) }, ...)`
   (AsyncLocalStorage from `node:async_hooks`), so any code deeper in the call stack can read who is acting.
   The store lives on `globalThis` (like the cached Prisma client): with a per-module store, a second module instance
   (dev reload, separately bundled routes) gave the cached audited client a different store, and every CMS write was
   silently left out of the log (found in APRA by the E2E check "audit history has the update").
2. `utils/db.ts` exports two clients:
   - `dbBase` — plain PrismaClient (writes/reads `audit_logs`, so logging can't log itself);
   - `db = dbBase.$extends({ query: { $allModels: { create, update, upsert, delete, updateMany, deleteMany } } })`.
3. Each hook runs the real query and, when the model is in `AUDITED_MODELS` **and** a signed-in user is in the
   context, writes one row:
   - `create` → snapshot of the new row;
   - `update` / `upsert` → `findUnique` the before-row first, then `{ field: { from, to } }` for changed fields only
     (skip the entry if nothing changed — e.g. a login only bumping `lastLoginAt`);
   - `delete` → snapshot of the before-row (name kept even after the record is gone);
   - `updateMany` / `deleteMany` → one `bulk` entry with the `where` and count.
4. Public writes (orders, contact form, newsletter) have no user → not logged (they are their own records).
5. `writeAudit()` never throws; a failed log line must not fail the editor's save.

## Table

```prisma
model AuditLog {
  id         Int      @id @default(autoincrement())
  userId     Int?     @map("user_id")
  userName   String?  @map("user_name") @db.VarChar(120)   // copied: survives user deletion/rename
  userEmail  String?  @map("user_email") @db.VarChar(190)
  action     String   @db.VarChar(30)    // create | update | delete | bulk | login | login_failed | password_change | cache_purge
  entityType String   @map("entity_type") @db.VarChar(40)  // product, category, settings:home …
  entityId   Int?     @map("entity_id")
  entityName String?  @map("entity_name") @db.VarChar(200)
  changes    String?  @db.MediumText     // JSON
  ip         String?  @db.VarChar(64)
  createdAt  DateTime @map("created_at") @db.DateTime(3)
  @@index([createdAt])
  @@index([entityType, entityId])
  @@index([userId])
  @@map("audit_logs")
}
```

## Rules in `audit-service.ts`

- `AUDITED_MODELS`: Prisma model name → readable area name. Add every CMS-editable model; never `AuditLog`.
- `IGNORED` bookkeeping fields (`createdAt/By`, `updatedAt/By`, `lastLoginAt`) never count as a change.
- `SECRET` fields (`passwordHash`, tokens, API keys) are masked: `"(hidden)"` / `{from:"(hidden)", to:"(changed)"}`.
- Values are made JSON-plain (Date → ISO, Decimal → number, BigInt → number); long text cut at 2000 chars.
- `entityName` picks the first of `name, title, question, code, email, fileName, subject, key`.
- Settings rows hold one JSON document per group: `entityType = "settings:<group>"` and diff the parsed keys
  (`settingsDiff`), so the log says "home.heroTitle changed" instead of a giant string.
- Login / login_failed are written explicitly from the auth service with an `actor` override (no user in context).
- Admin actions that are not a plain row change get their own explicit entry and skip the generic hook: own password change →
  `password_change` (update via the base client, so no hash diff is stored), cache purge → `cache_purge`. Check every authenticated
  write endpoint: it must either go through the audited client or call `writeAudit` itself.
- In the activity UI, show number codes as words (status, role, type) and hide ids / *Id / passwordHash / *Json in snapshots.

## Read side (read only)

- `GET /v1/api/admin/audit-logs` (AdminRoles) — paginated, filters `action`, `entityType` (`settings` matches every
  `settings:*`), `userId`, `entityId`, `from`, `to`, `searchTerm` (entity/user name/email), sort whitelist
  `createdAt, action, entityType, userName`. `GET .../audit-logs/detail?id=`.
- No POST/PUT/DELETE (all `methodNotAllowed`). Entries are never edited from the CMS.
- CMS **Activity log** page: table (When · Who · Action pill · Area · Item · IP) with filters, and a detail modal
  rendering the diff as a "Field — Before → After" table using the detail modal's `fieldLabel`/`formatValue`.
- Per-record **History**: a button/tab on each edit page loading `?entityType=<type>&entityId=<id>`.

## Checklist when adding a model

- [ ] Add it to `AUDITED_MODELS`.
- [ ] Any secret columns added to `SECRET`.
- [ ] Writes go through `db`, not `dbBase`.
- [ ] E2E: create → update → `audit-logs?entityType=…&entityId=…` contains `update` with the changed field.
