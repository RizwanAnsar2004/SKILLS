function required(name: string, fallback?: string) {
  const value = process.env[name] ?? fallback;
  if (value === undefined) throw new Error(`Missing environment variable ${name}`);
  return value;
}

export const appSettings = {
  db: {
    host: process.env.DB_HOST ?? "127.0.0.1",
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? "app",
    password: process.env.DB_PASSWORD ?? "",
    name: process.env.DB_NAME ?? "app_db",
    poolLimit: Number(process.env.DB_POOL_LIMIT ?? 10),
  },
  jwt: {
    get secret() {
      return required("JWT_SECRET");
    },
    issuer: process.env.JWT_ISSUER ?? "app-api",
    audience: process.env.JWT_AUDIENCE ?? "app-cms",
    expiresMinutes: Number(process.env.JWT_EXPIRES_MINUTES ?? 10080),
  },
  siteUrl: (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  uploadDir: process.env.UPLOAD_DIR ?? "./storage/uploads",
  storage: {
    driver: (process.env.STORAGE_DRIVER ?? "local").toLowerCase() === "s3" ? ("s3" as const) : ("local" as const),
    s3: {
      endpoint: process.env.S3_ENDPOINT || undefined,
      region: process.env.S3_REGION ?? "us-east-1",
      bucket: process.env.S3_BUCKET ?? "app-media",
      forcePathStyle: (process.env.S3_FORCE_PATH_STYLE ?? "true") === "true",
      get accessKeyId() {
        return required("S3_ACCESS_KEY");
      },
      get secretAccessKey() {
        return required("S3_SECRET_KEY");
      },
    },
  },
  maxUploadBytes: 5 * 1024 * 1024,
  /** Reverse proxies in front of the app that append to X-Forwarded-For (nginx = 1). */
  trustProxyHops: Number(process.env.TRUST_PROXY_HOPS ?? 1),
};
