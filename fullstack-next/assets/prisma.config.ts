import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  // optional: `prisma generate` (and so `npm run build` / the Docker build) needs no database; migrate / seed
  // commands read DATABASE_URL from the environment and fail with a clear error if it's missing
  datasource: {
    url: process.env.DATABASE_URL ?? "",
  },
});
