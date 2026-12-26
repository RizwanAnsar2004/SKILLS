import type { PrismaClient } from "../../generated/prisma/client";
import { currentRequest } from "../utils/request-context";
import { PagedResult } from "../models/api/paged-result";
import { applySort, type PaginationQuery } from "../models/api/dtos/request/pagination-query";
import { ApiException } from "../middlewares/api-exception";

/** Audit trail: who changed what, when — written automatically by the Prisma extension in utils/db.ts. */

export type AuditAction = "create" | "update" | "delete" | "bulk" | "login" | "login_failed" | "password_change" | "cache_purge";

/** Prisma model → readable area name shown in the CMS activity log. Models not listed are not audited. */
export const AUDITED_MODELS: Record<string, string> = {
  User: "user",
  Category: "category",
  Product: "product",
  Page: "page",
  Post: "post",
  Order: "order",
  Media: "media",
  Setting: "settings",
  // every CMS-editable model goes here; AuditLog itself must NEVER be listed
};

/** Bookkeeping fields that never count as a change. */
const IGNORED = new Set(["updatedAt", "updatedBy", "createdAt", "createdBy", "lastLoginAt"]);
const SECRET = new Set(["passwordHash"]);
const MAX_TEXT = 2000;

type Row = Record<string, unknown>;

function plain(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "object" && value !== null && "toFixed" in value && typeof (value as { toString: () => string }).toString === "function") {
    return Number((value as { toString: () => string }).toString()); // Prisma Decimal
  }
  if (typeof value === "string" && value.length > MAX_TEXT) return `${value.slice(0, MAX_TEXT)}…`;
  return value;
}

/** Record snapshot for create/delete entries (secrets masked, bookkeeping dropped). */
export function snapshot(row: Row | null | undefined): Row | null {
  if (!row) return null;
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) {
    if (IGNORED.has(k)) continue;
    out[k] = SECRET.has(k) ? "(hidden)" : plain(v);
  }
  return out;
}

/** { field: { from, to } } for every field that actually changed. */
export function diff(before: Row | null | undefined, after: Row | null | undefined): Record<string, { from: unknown; to: unknown }> {
  const out: Record<string, { from: unknown; to: unknown }> = {};
  if (!before || !after) return out;
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (IGNORED.has(key)) continue;
    const from = plain(before[key]);
    const to = plain(after[key]);
    if (JSON.stringify(from) === JSON.stringify(to)) continue;
    out[key] = SECRET.has(key) ? { from: "(hidden)", to: "(changed)" } : { from, to };
  }
  return out;
}

/** Settings rows hold a JSON document per group — diff its keys instead of the whole string. */
export function settingsDiff(before: Row | null | undefined, after: Row | null | undefined) {
  const parse = (r: Row | null | undefined) => {
    try {
      return JSON.parse(String(r?.value ?? "{}")) as Row;
    } catch {
      return {};
    }
  };
  return diff(parse(before), parse(after));
}

export const entityName = (row: Row | null | undefined): string | null => {
  if (!row) return null;
  for (const key of ["name", "title", "question", "code", "email", "fileName", "subject", "key"]) {
    const v = row[key];
    if (typeof v === "string" && v) return v.slice(0, 200);
  }
  return null;
};

export interface AuditEntry {
  action: AuditAction;
  entityType: string;
  entityId?: number | null;
  entityName?: string | null;
  changes?: unknown;
  /** override for entries written without a signed-in user (sign-in attempts) */
  actor?: { id: number | null; name: string | null; email: string | null };
}

/**
 * Writes one audit row with the current request's user + IP. Uses the BASE Prisma client (never the audited one,
 * so writing the log can't log itself) and never throws — a failed log entry must not break the user's action.
 */
export async function writeAudit(base: PrismaClient, entry: AuditEntry) {
  const req = currentRequest();
  const user = entry.actor ?? (req?.user ? { id: req.user.sub, name: req.user.name, email: req.user.email } : null);
  try {
    await base.auditLog.create({
      data: {
        userId: user?.id ?? null,
        userName: user?.name ?? null,
        userEmail: user?.email ?? null,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        entityName: entry.entityName ?? null,
        changes: entry.changes === undefined || entry.changes === null ? null : JSON.stringify(entry.changes),
        ip: req?.ip ?? null,
        createdAt: new Date(),
      },
    });
  } catch (err) {
    console.error("[audit] could not write entry", entry.action, entry.entityType, err);
  }
}

export interface AuditLogDto {
  id: number;
  userId: number | null;
  userName: string | null;
  userEmail: string | null;
  action: string;
  entityType: string;
  entityId: number | null;
  entityName: string | null;
  changes: unknown;
  ip: string | null;
  createdAt: string;
}

type AuditRow = {
  id: number;
  userId: number | null;
  userName: string | null;
  userEmail: string | null;
  action: string;
  entityType: string;
  entityId: number | null;
  entityName: string | null;
  changes: string | null;
  ip: string | null;
  createdAt: Date;
};

const toDto = (r: AuditRow): AuditLogDto => {
  let changes: unknown = null;
  try {
    changes = r.changes ? JSON.parse(r.changes) : null;
  } catch {
    changes = r.changes;
  }
  return { ...r, changes, createdAt: r.createdAt.toISOString() };
};

export interface AuditFilters {
  action: string | null;
  entityType: string | null;
  userId: number | null;
  entityId: number | null;
  from: Date | null;
  to: Date | null;
}

/** Read side used by the CMS "Activity log" (read only — entries are never edited or deleted from the CMS). */
export function auditQueries(base: PrismaClient) {
  return {
    async listAsync(q: PaginationQuery, f: AuditFilters) {
      const where = {
        ...(f.action ? { action: f.action } : {}),
        ...(f.entityType ? { entityType: f.entityType.startsWith("settings") && !f.entityType.includes(":") ? { startsWith: "settings" } : f.entityType } : {}),
        ...(f.userId ? { userId: f.userId } : {}),
        ...(f.entityId ? { entityId: f.entityId } : {}),
        ...(f.from || f.to ? { createdAt: { ...(f.from ? { gte: f.from } : {}), ...(f.to ? { lt: f.to } : {}) } } : {}),
        ...(q.searchTerm
          ? { OR: [{ entityName: { contains: q.searchTerm } }, { userName: { contains: q.searchTerm } }, { userEmail: { contains: q.searchTerm } }] }
          : {}),
      };
      const [rows, total] = await Promise.all([
        base.auditLog.findMany({
          where,
          orderBy: applySort(q, ["createdAt", "action", "entityType", "userName"] as const, "createdAt"),
          skip: q.skip,
          take: q.pageSize,
        }),
        base.auditLog.count({ where }),
      ]);
      return PagedResult.create(rows.map(toDto), q.pageNumber, q.pageSize, total);
    },

    async getAsync(id: number) {
      const row = await base.auditLog.findUnique({ where: { id } });
      if (!row) throw ApiException.create(404, "Activity entry not found.");
      return toDto(row);
    },
  };
}
