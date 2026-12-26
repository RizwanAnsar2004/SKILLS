import type { AuthClaims } from "./jwt";

export const audit = {
  create(user: AuthClaims | null) {
    return { createdAt: new Date(), createdBy: user?.sub ?? null };
  },
  update(user: AuthClaims | null) {
    return { updatedAt: new Date(), updatedBy: user?.sub ?? null };
  },
};
