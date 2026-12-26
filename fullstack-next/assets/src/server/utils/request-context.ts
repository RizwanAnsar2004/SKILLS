import { AsyncLocalStorage } from "node:async_hooks";
import type { AuthClaims } from "./jwt";

/** Who is making the current API request (set by middlewares/handle) — read by the audit trail. */
export interface RequestInfo {
  user: AuthClaims | null;
  ip: string | null;
}

// one store per process, kept on globalThis: the audited Prisma client is cached there too, and a second module
// instance (dev reloads, separately bundled routes) must not get its own store — the audit hook would then see no user
const globalForContext = globalThis as unknown as { appRequestContext?: AsyncLocalStorage<RequestInfo> };

export const requestContext = (globalForContext.appRequestContext ??= new AsyncLocalStorage<RequestInfo>());

export const currentRequest = (): RequestInfo | undefined => requestContext.getStore();
