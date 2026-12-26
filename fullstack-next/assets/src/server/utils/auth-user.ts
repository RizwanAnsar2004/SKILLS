import type { NextRequest } from "next/server";
import { db } from "./db";
import { JwtHandler, type AuthClaims } from "./jwt";
import type { UserRoles } from "./constants";

export function readAuthClaims(req: NextRequest): AuthClaims | null {
  const header = req.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return null;
  return JwtHandler.verify(header.slice(7).trim());
}

/**
 * Verified token claims re-checked against the users table, so deleting or disabling a user
 * (or changing their role) takes effect on the next request instead of when the token expires.
 */
export async function resolveAuthUser(req: NextRequest): Promise<AuthClaims | null> {
  const claims = readAuthClaims(req);
  if (!claims) return null;
  const user = await db.user.findUnique({ where: { id: claims.sub }, select: { name: true, email: true, role: true, isActive: true } });
  if (!user || !user.isActive) return null;
  return { ...claims, name: user.name, email: user.email, role: user.role as UserRoles };
}
