# Backend blueprint

Copy from `assets/src/server/**`: `middlewares/{handle,api-exception,rate-limit}.ts`,
`models/api/{response,paged-result}.ts`, `models/api/dtos/request/pagination-query.ts`,
`utils/{db,jwt,password,auth-user,request-context,swr-cache,revalidate,app-router-revalidate,audit,validate,constants}.ts`,
`settings/app-settings.ts`, `controllers` pattern below.

## Prisma 7 + MariaDB

```prisma
generator client {
  provider     = "prisma-client"
  output       = "../src/generated/prisma"
  moduleFormat = "esm"
}
datasource db { provider = "mysql" }   // url lives in prisma.config.ts → process.env.DATABASE_URL ?? ""
```

Runtime client uses the driver adapter (see `assets/src/server/utils/db.ts`):
`new PrismaClient({ adapter: new PrismaMariaDb({ host, port, user, password, database, connectionLimit }) })`,
cached on `globalThis` in dev. Put `mariadb` and `@aws-sdk/client-s3` in `serverExternalPackages`.

Model conventions:
- `id Int @id @default(autoincrement())`; camelCase fields with `@map("snake_case")`; `@@map("plural_table")`.
- Strings get explicit `@db.VarChar(n)`; long text `@db.Text`/`@db.MediumText`; dates `@db.DateTime(3)`.
- Enums are TS enums stored as `Int @db.TinyInt` (stable, no Prisma enum migrations).
- Audit columns on every CMS table: `createdAt DateTime`, `createdBy Int?`, `updatedAt DateTime?`, `updatedBy Int?`
  — filled by `audit.create(user)` / `audit.update(user)` stamps in the service (who last touched it), while the
  audit trail keeps the full history.
- `sortOrder Int @default(0)`, `isActive Boolean @default(true)` on anything listable; index the filter columns.
- No `slug` columns (see `urls-ids.md`). Special records use a `kind` TINYINT (`PageKind.About = 1`).

### Migrations (non-interactive)

`prisma migrate dev` refuses to run without a TTY, so:

```bash
TS=$(date -u +%Y%m%d%H%M%S); NAME=add_<thing>
mkdir -p prisma/migrations/${TS}_${NAME}
npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script \
  > prisma/migrations/${TS}_${NAME}/migration.sql
# READ the SQL. Hand-add data steps (UPDATE ... before a DROP COLUMN) where needed.
npx prisma migrate deploy && npx prisma generate
```

Never edit an applied migration; add a new one. Data migrations (backfills, moving a slug flag into `kind`) go in the
same SQL file, ordered: add column → UPDATE → drop column.

## The `handle()` wrapper

```ts
// src/app/v1/api/admin/products/route.ts
import { handle, methodNotAllowed } from "@/server/middlewares/handle";
import { ContentRoles } from "@/server/utils/constants";
import { AdminProductsController as c } from "@/server/controllers/admin/admin-controllers";

export const GET = handle(c.listAsync, { roles: ContentRoles });
export const POST = handle(c.createAsync, { roles: ContentRoles, status: 201 });
export const PUT = handle(c.updateAsync, { roles: ContentRoles });
export const DELETE = handle(c.deleteAsync, { roles: ContentRoles });
export const PATCH = methodNotAllowed;          // every method is exported → JSON 405, never HTML

// public, cached
export const GET = handle(pub.MenuController.productDetailAsync, { cacheControl: PublicCache.short });
// public write, rate limited
export const POST = handle(pub.ContactController.sendAsync, { status: 201, rateLimit: { scope: "contact", limit: 5, windowMs: 10 * 60_000 } });
```

Options: `auth`, `roles`, `cacheControl` (default `no-store`), `status`, `rateLimit {scope, limit, windowMs}`.
`ctx` gives `req`, `query`, `user`, `body()` (400 on bad JSON, parsed once), `requireUser()`, `idParam(name="id")`
(400 unless a positive integer).

Errors: `throw ApiException.create(404, "Product not found.")` anywhere. Unknown errors → logged, 500 with a
generic message. Prisma: `P2002` → 409 "A record with this <field> already exists.", `P2003` → 409 "still
referenced", `P2025` → 404.

Route shape: `/v1/api/<resource>` (+ `/detail`, `/admin/<resource>`, `/admin/<resource>/detail`, action routes like
`/admin/orders/status`). **No `[id]` path params** — ids are `?id=`, which keeps every route a static file and
every handler's validation in one place.

## Controllers

Thin: parse → service → DTO. Admin CRUD resources reuse `crudController`:

```ts
export function crudController<TDto, TSave>(config: {
  schema: Parser<TSave>;
  list: (q: PaginationQuery, params: URLSearchParams) => Promise<PagedResult<TDto>>;
  get: (id: number) => Promise<TDto>;
  save: (dto: TSave, user: AuthClaims, id?: number) => Promise<TDto>;
  remove: (id: number, user: AuthClaims) => Promise<void>;
  label: string;            // "Product" → "Product deleted."
}) {
  return {
    listAsync: (ctx) => config.list(PaginationQuery.fromSearchParams(ctx.query), ctx.query),
    detailAsync: (ctx) => config.get(ctx.idParam()),
    createAsync: async (ctx) => config.save(parseWith(config.schema, await ctx.body()), ctx.requireUser()),
    updateAsync: async (ctx) => config.save(parseWith(config.schema, await ctx.body()), ctx.requireUser(), ctx.idParam()),
    deleteAsync: async (ctx) => { await config.remove(ctx.idParam(), ctx.requireUser()); return MessageResponse.create(`${config.label} deleted.`); },
  };
}
export const AdminProductsController = crudController({ schema: productSaveSchema, list: CatalogService.listProductsAsync, ... });
```

## Validation (`utils/validate.ts`, no zod/yup on the server)

Small parser combinators: `v.string({min,max,email,pattern,oneOf})`, `v.number({min,max,int})`, `v.boolean()`,
`v.optional(p)`, `v.array(p,{max})`, `v.object({...})`, `parseWith(schema, body)` → typed value or 400
`"<path> must be …"`. Trim strings, cap lengths to the column size, clamp arrays. Messages are shown to editors
verbatim, so write them in plain words.

## Pagination

`PaginationQuery.fromSearchParams(params)` → `{pageNumber, pageSize (default 20, max 100), sortColumn,
sortDirection, searchTerm (≤100 chars), skip}`; `applySort(q, ["name","price","createdAt"] as const, "createdAt")`
whitelists sort columns (never pass user input to `orderBy` directly). Lists return
`PagedResult.create(items, page, pageSize, total)` → `{items, page, pageSize, total, hasMore}`. Run `findMany` and
`count` in `Promise.all`.

## Services

```ts
export const CatalogService = {
  getMenuAsync: () => swrCache.get("catalog:menu", async () => mapMenu(await db.category.findMany({...})), { ttlMs: 60_000, tags: [CacheTags.Catalog] }),

  async saveProductAsync(dto: ProductSave, user: AuthClaims, id?: number) {
    const data = { ...toData(dto), ...(id ? audit.update(user) : audit.create(user)) };
    const row = id ? await db.product.update({ where: { id }, data }) : await db.product.create({ data });
    invalidateContent(CacheTags.Catalog);
    return toAdminDto(row);
  },
};
```

- Services own Prisma; controllers never import `db`.
- Use `db` (audited) for everything; `dbBase` only inside the audit trail.
- Response DTOs are explicit mappers (never return raw rows: Decimal/Date/secret fields leak). Public DTOs add the
  computed `path` from `lib/urls.ts`; admin DTOs add it too so the CMS can link to the site.
- Delete guards: check dependants first and throw a 409 with a helpful sentence ("Move its 4 products first").

## Auth service

- `POST /v1/api/auth/login`: per-IP `rateLimit` option + per-account guard:
  `assertUnderLimit("login:"+email, 10)` before verifying; on failure `hitRateLimit(key, 10, 10*60_000)` and
  `writeAudit(dbBase, { action: "login_failed", actor: {...} })`; on success `clearRateLimit(key)`, update
  `lastLoginAt` (ignored by the diff), `writeAudit(... "login")`, return `{ token, expiresAt, user }`.
- Same 401 message for unknown email and wrong password.
- `GET /auth/me`, `PUT /auth/profile`, `PUT /auth/password` (verify current password).
