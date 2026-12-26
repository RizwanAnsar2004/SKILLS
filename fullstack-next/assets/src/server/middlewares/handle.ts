import "../utils/app-router-revalidate";
import { NextResponse, type NextRequest } from "next/server";
import { ApiException } from "./api-exception";
import { clientIp, enforceRateLimit } from "./rate-limit";
import { requestContext } from "../utils/request-context";
import { ApiResponse } from "../models/api/response";
import { resolveAuthUser } from "../utils/auth-user";
import type { AuthClaims } from "../utils/jwt";
import type { UserRoles } from "../utils/constants";

export interface RequestContext {
  req: NextRequest;
  query: URLSearchParams;
  user: AuthClaims | null;
  body(): Promise<unknown>;
  requireUser(): AuthClaims;
  idParam(name?: string): number;
}

export interface HandleOptions {
  auth?: boolean;
  roles?: UserRoles[];
  cacheControl?: string;
  status?: number;
  rateLimit?: { scope: string; limit: number; windowMs: number };
}

const NO_STORE = "no-store";

function buildContext(req: NextRequest, user: AuthClaims | null): RequestContext {
  let parsed: Promise<unknown> | undefined;
  return {
    req,
    query: req.nextUrl.searchParams,
    user,
    body() {
      parsed ??= req.json().catch(() => {
        throw ApiException.create(400, "Request body must be valid JSON.");
      });
      return parsed;
    },
    requireUser() {
      if (!user) throw ApiException.create(401, "Unauthorized");
      return user;
    },
    idParam(name = "id") {
      const raw = req.nextUrl.searchParams.get(name);
      const id = Number(raw);
      if (!raw || !Number.isInteger(id) || id < 1) throw ApiException.create(400, `Query parameter '${name}' must be a positive integer.`);
      return id;
    },
  };
}

export function handle<T>(action: (ctx: RequestContext) => Promise<T>, options: HandleOptions = {}) {
  return async (req: NextRequest) => {
    try {
      if (options.rateLimit) enforceRateLimit(req, options.rateLimit.scope, options.rateLimit.limit, options.rateLimit.windowMs);
      const user = await resolveAuthUser(req);
      const needsAuth = options.auth || (options.roles && options.roles.length > 0);
      if (needsAuth && !user) throw ApiException.create(401, "Unauthorized");
      if (options.roles && user && !options.roles.includes(user.role)) throw ApiException.create(403, "Forbidden");

      // who + where for the audit trail (utils/db.ts reads it while the action writes to the database)
      const data = await requestContext.run({ user, ip: clientIp(req) }, () => action(buildContext(req, user)));
      const status = options.status ?? 200;
      return NextResponse.json(ApiResponse.success(data, null, status), {
        status,
        headers: { "Cache-Control": options.cacheControl ?? NO_STORE },
      });
    } catch (err) {
      const known = err instanceof ApiException ? err : mapPrismaError(err);
      const status = known ? known.statusCode : 500;
      const message = known ? known.message : "Something went wrong. Please try again.";
      if (!known) console.error("[api]", req.method, req.nextUrl.pathname, err);
      const headers: Record<string, string> = { "Cache-Control": NO_STORE };
      if (known?.retryAfter) headers["Retry-After"] = String(known.retryAfter);
      return NextResponse.json(ApiResponse.failure(status, message), { status, headers });
    }
  };
}

function mapPrismaError(err: unknown): ApiException | null {
  const code = (err as { code?: unknown })?.code;
  if (typeof code !== "string") return null;
  const target = (err as { meta?: { target?: unknown } }).meta?.target;
  const field = Array.isArray(target) ? target.join(", ") : typeof target === "string" ? target : "value";
  switch (code) {
    case "P2002":
      return ApiException.create(409, `A record with this ${field} already exists.`);
    case "P2003":
      return ApiException.create(409, "This record is still referenced by other data and cannot be changed or removed.");
    case "P2025":
      return ApiException.create(404, "Record not found.");
    default:
      return null;
  }
}

export const PublicCache = {
  short: "public, max-age=0, s-maxage=60, stale-while-revalidate=86400",
  long: "public, max-age=300, s-maxage=600, stale-while-revalidate=604800",
};

/** Exported for every HTTP method a route does not support, so 405s keep the JSON envelope. */
export const methodNotAllowed = handle(async (ctx) => {
  throw ApiException.create(405, `Method ${ctx.req.method} is not allowed on this endpoint.`);
});

/** Unknown /v1/api paths (catch-all route) answer with the envelope instead of the site's HTML 404 page. */
export const routeNotFound = handle(async () => {
  throw ApiException.create(404, "Endpoint not found.");
});
