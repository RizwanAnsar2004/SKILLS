# Media storage (MinIO / S3)

Copy `assets/src/server/services/storage-service.ts`, `assets/src/app/media/[file]/route.ts`,
`assets/deploy/minio-policy.json`.

## Rules

- **Every** content image (products, banners, covers, logos, OG image) is uploaded through the CMS into the bucket.
  `public/` holds only build output (`js/`, `admin/`) and true static files (favicon SVG). Seeds upload their
  sample images through the same service.
- The bucket is **private**. The app serves files at `/media/<file>` with
  `Cache-Control: public, max-age=31536000, immutable` and `X-Content-Type-Options: nosniff`. Never link to MinIO.
- Keys are **flat** (`media-<uuid>-<safe-name>.<ext>`): `assertFlatKey` rejects `/`, `\`, `..`. A new upload gets a
  new key, so immutable caching is safe; replacing an image = new file + updated reference.
- `next/image` reads them via `images.localPatterns: [{ pathname: "/media/**" }]`.
- Drivers: `STORAGE_DRIVER=s3` (MinIO, AWS S3, R2 — change only `S3_ENDPOINT`/`S3_REGION`) or `local`
  (`UPLOAD_DIR`, dev fallback). Same `StorageDriver` interface: `putAsync(key, body, contentType)`, `getAsync`,
  `deleteAsync`. The S3 driver creates the bucket on first use (`HeadBucket` → 404 → `CreateBucket`).
- App credentials are a **scoped MinIO user** with a policy limited to the one bucket (Get/Put/Delete objects,
  ListBucket/GetBucketLocation) — never the root user.

## Upload endpoint (`POST /v1/api/admin/media`, ContentRoles)

- `multipart/form-data` via `await ctx.req.formData()`; or a base64 data URL from the crop input.
- Enforce `maxUploadBytes` (5 MB → 413 "Images must be 5 MB or smaller.") and an allow-list of types by **magic bytes**, not the client's MIME
  (JPEG `FF D8 FF`, PNG `89 50 4E 47`, GIF `GIF8`, WebP `RIFF....WEBP`, AVIF `ftypavif`). No SVG uploads (script risk).
- Store a `media` row (`fileName`, `key`, `url = /media/<key>`, `contentType`, `size`, `width/height` if known,
  `alt`, audit columns) so the library can list, search and show where an image is used.
- Delete: refuse (409) while referenced, or clear references deliberately; then `deleteAsync(key)`.
- nginx `client_max_body_size` slightly above the limit (6m).

## MinIO setup

```bash
docker run -d --name <app>-minio --restart unless-stopped \
  -p 127.0.0.1:9000:9000 -p 127.0.0.1:9001:9001 \
  -e MINIO_ROOT_USER=<root> -e MINIO_ROOT_PASSWORD=<strong> \
  -v <app>-minio-data:/data quay.io/minio/minio:latest server /data --console-address :9001
mc alias set <app> http://127.0.0.1:9000 <root> <strong>
mc mb <app>/<bucket>
mc admin user add <app> <app>-app <app-secret>
mc admin policy create <app> <bucket>-rw deploy/minio-policy.json
mc admin policy attach <app> <bucket>-rw --user <app>-app
```

Env: `STORAGE_DRIVER=s3 S3_ENDPOINT=http://127.0.0.1:9000 S3_REGION=us-east-1 S3_BUCKET=<bucket>
S3_ACCESS_KEY=<app>-app S3_SECRET_KEY=<app-secret> S3_FORCE_PATH_STYLE=true`.
Back up the MinIO volume (or `mc mirror`) together with the database.
