import { createHmac, timingSafeEqual } from "node:crypto";
import { appSettings } from "../settings/app-settings";
import type { UserRoles } from "./constants";

export interface AuthClaims {
  sub: number;
  name: string;
  email: string;
  role: UserRoles;
  iss: string;
  aud: string;
  iat: number;
  exp: number;
}

const b64url = (input: Buffer | string) => Buffer.from(input).toString("base64url");

function sign(data: string) {
  return createHmac("sha256", appSettings.jwt.secret).update(data).digest("base64url");
}

export const JwtHandler = {
  generateToken(user: { id: number; name: string; email: string; role: number }) {
    const iat = Math.floor(Date.now() / 1000);
    const claims: AuthClaims = {
      sub: user.id,
      name: user.name,
      email: user.email,
      role: user.role as UserRoles,
      iss: appSettings.jwt.issuer,
      aud: appSettings.jwt.audience,
      iat,
      exp: iat + appSettings.jwt.expiresMinutes * 60,
    };
    const head = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const body = b64url(JSON.stringify(claims));
    return { token: `${head}.${body}.${sign(`${head}.${body}`)}`, expiresAt: new Date(claims.exp * 1000).toISOString() };
  },

  verify(token: string): AuthClaims | null {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [head, body, signature] = parts;
    const expected = Buffer.from(sign(`${head}.${body}`));
    const actual = Buffer.from(signature);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
    try {
      const header = JSON.parse(Buffer.from(head, "base64url").toString());
      if (header.alg !== "HS256") return null;
      const claims = JSON.parse(Buffer.from(body, "base64url").toString()) as AuthClaims;
      if (claims.iss !== appSettings.jwt.issuer || claims.aud !== appSettings.jwt.audience) return null;
      if (claims.exp * 1000 < Date.now()) return null;
      return claims;
    } catch {
      return null;
    }
  },
};
