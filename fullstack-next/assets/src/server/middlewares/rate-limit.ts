import type { NextRequest } from "next/server";
import { ApiException } from "./api-exception";
import { appSettings } from "../settings/app-settings";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

/**
 * Client address as seen by the trusted reverse proxy. Proxies append to X-Forwarded-For, so the left-most
 * entries are whatever the client sent; only the entry added by our own proxy (counted from the right) is trustworthy.
 * TRUST_PROXY_HOPS=1 matches deploy/nginx.conf.example (one nginx in front of the app).
 */
export function clientIp(req: NextRequest) {
  const chain = (req.headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const hops = Math.max(1, appSettings.trustProxyHops);
  return chain[Math.max(0, chain.length - hops)] || req.headers.get("x-real-ip") || "local";
}

/** Counts one hit for `key`; throws 429 once more than `limit` hits land inside `windowMs`. */
export function hitRateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 5000) {
      for (const [k, b] of buckets) if (b.resetAt < now) buckets.delete(k);
    }
    return;
  }
  bucket.count++;
  if (bucket.count > limit) throw ApiException.tooManyRequests(bucket.resetAt);
}

/** Throws 429 if `key` already used up `limit` within its window, without counting this call. */
export function assertUnderLimit(key: string, limit: number) {
  const bucket = buckets.get(key);
  if (bucket && bucket.resetAt >= Date.now() && bucket.count >= limit) {
    throw ApiException.tooManyRequests(bucket.resetAt, "Too many attempts. Please wait a few minutes and try again.");
  }
}

export function clearRateLimit(key: string) {
  buckets.delete(key);
}

export function enforceRateLimit(req: NextRequest, scope: string, limit: number, windowMs: number) {
  hitRateLimit(`${scope}:${clientIp(req)}`, limit, windowMs);
}
