import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../../generated/prisma/client";
import { appSettings } from "../settings/app-settings";
import { currentRequest } from "./request-context";
import { AUDITED_MODELS, diff, entityName, settingsDiff, snapshot, writeAudit } from "../services/audit-service";

function createClient() {
  const adapter = new PrismaMariaDb({
    host: appSettings.db.host,
    port: appSettings.db.port,
    user: appSettings.db.user,
    password: appSettings.db.password,
    database: appSettings.db.name,
    connectionLimit: appSettings.db.poolLimit,
  });
  return new PrismaClient({ adapter });
}

type Row = Record<string, unknown>;
type Delegate = { findUnique: (a: unknown) => Promise<Row | null>; findMany: (a: unknown) => Promise<Row[]> };

/**
 * Audit trail, automatically: every create / update / delete / upsert made while a signed-in CMS user is handling a
 * request (requestContext from middlewares/handle) is written to audit_logs with a before/after diff.
 * Public writes (orders, contact form, newsletter) have no user and are not logged. Reads use the base client.
 */
function withAuditTrail(base: PrismaClient) {
  const delegate = (model: string) => (base as unknown as Record<string, Delegate>)[model.charAt(0).toLowerCase() + model.slice(1)];
  const active = (model: string) => Boolean(AUDITED_MODELS[model] && currentRequest()?.user);
  const typeOf = (model: string, row: Row | null) => (model === "Setting" && row?.key ? `settings:${String(row.key)}` : AUDITED_MODELS[model]);
  const idOf = (row: Row | null) => (typeof row?.id === "number" ? row.id : null);
  const changesOf = (model: string, before: Row | null, after: Row | null) => (model === "Setting" ? settingsDiff(before, after) : diff(before, after));

  return base.$extends({
    name: "audit-trail",
    query: {
      $allModels: {
        async create({ model, args, query }) {
          const result = (await query(args)) as Row;
          if (active(model)) {
            await writeAudit(base, { action: "create", entityType: typeOf(model, result), entityId: idOf(result), entityName: entityName(result), changes: snapshot(result) });
          }
          return result;
        },
        async update({ model, args, query }) {
          if (!active(model)) return query(args);
          const before = await delegate(model).findUnique({ where: (args as { where: unknown }).where });
          const result = (await query(args)) as Row;
          const changes = changesOf(model, before, result);
          // a sign-in only bumps lastLoginAt — that is logged as "login", not as a change
          if (Object.keys(changes).length) {
            await writeAudit(base, { action: "update", entityType: typeOf(model, result), entityId: idOf(result), entityName: entityName(result), changes });
          }
          return result;
        },
        async upsert({ model, args, query }) {
          if (!active(model)) return query(args);
          const before = await delegate(model).findUnique({ where: (args as { where: unknown }).where });
          const result = (await query(args)) as Row;
          const changes = before ? changesOf(model, before, result) : snapshot(result);
          if (!before || Object.keys(changes ?? {}).length) {
            await writeAudit(base, { action: before ? "update" : "create", entityType: typeOf(model, result), entityId: idOf(result), entityName: entityName(result), changes });
          }
          return result;
        },
        async delete({ model, args, query }) {
          if (!active(model)) return query(args);
          const before = await delegate(model).findUnique({ where: (args as { where: unknown }).where });
          const result = await query(args);
          await writeAudit(base, { action: "delete", entityType: typeOf(model, before), entityId: idOf(before), entityName: entityName(before), changes: snapshot(before) });
          return result;
        },
        async updateMany({ model, args, query }) {
          const result = (await query(args)) as { count: number };
          if (active(model) && result.count > 0) {
            const a = args as { where?: unknown; data?: unknown };
            await writeAudit(base, { action: "bulk", entityType: AUDITED_MODELS[model], entityName: `${result.count} record(s) updated`, changes: { where: a.where ?? null, set: snapshot(a.data as Row) } });
          }
          return result;
        },
        async deleteMany({ model, args, query }) {
          const result = (await query(args)) as { count: number };
          if (active(model) && result.count > 0) {
            await writeAudit(base, { action: "bulk", entityType: AUDITED_MODELS[model], entityName: `${result.count} record(s) deleted`, changes: { where: (args as { where?: unknown }).where ?? null } });
          }
          return result;
        },
      },
    },
  });
}

const globalForPrisma = globalThis as unknown as { prismaBase?: PrismaClient; prisma?: ReturnType<typeof withAuditTrail> };

/** Plain client: used by the audit trail itself (writing + reading audit_logs). */
export const dbBase = globalForPrisma.prismaBase ?? createClient();
/** The client every service uses — writes made by signed-in CMS users are audited. */
export const db = globalForPrisma.prisma ?? withAuditTrail(dbBase);

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prismaBase = dbBase;
  globalForPrisma.prisma = db;
}
