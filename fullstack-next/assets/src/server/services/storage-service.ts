import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  NoSuchKey,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { appSettings } from "../settings/app-settings";
import { ApiException } from "../middlewares/api-exception";

export interface StorageDriver {
  readonly name: "local" | "s3";
  putAsync(key: string, body: Buffer, contentType: string): Promise<void>;
  getAsync(key: string): Promise<Buffer | null>;
  deleteAsync(key: string): Promise<void>;
}

function assertFlatKey(key: string) {
  if (!key || key.includes("/") || key.includes("\\") || key.includes("..")) {
    throw ApiException.create(400, "Storage keys must be a single flat name.");
  }
}

export const uploadRoot = () => path.resolve(/*turbopackIgnore: true*/ process.cwd(), appSettings.uploadDir);

class LocalStorage implements StorageDriver {
  readonly name = "local" as const;

  async putAsync(key: string, body: Buffer) {
    assertFlatKey(key);
    await mkdir(uploadRoot(), { recursive: true });
    await writeFile(path.join(/*turbopackIgnore: true*/ uploadRoot(), key), body);
  }

  async getAsync(key: string) {
    assertFlatKey(key);
    try {
      return await readFile(path.join(/*turbopackIgnore: true*/ uploadRoot(), key));
    } catch {
      return null;
    }
  }

  async deleteAsync(key: string) {
    assertFlatKey(key);
    await unlink(path.join(/*turbopackIgnore: true*/ uploadRoot(), key)).catch(() => undefined);
  }
}

class S3Storage implements StorageDriver {
  readonly name = "s3" as const;
  private client: S3Client | null = null;
  private bucketReady: Promise<void> | null = null;

  private get s3() {
    const cfg = appSettings.storage.s3;
    this.client ??= new S3Client({
      endpoint: cfg.endpoint,
      region: cfg.region,
      forcePathStyle: cfg.forcePathStyle,
      credentials: { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey },
    });
    return this.client;
  }

  private get bucket() {
    return appSettings.storage.s3.bucket;
  }

  private ensureBucketAsync() {
    this.bucketReady ??= this.s3
      .send(new HeadBucketCommand({ Bucket: this.bucket }))
      .then(() => undefined)
      .catch(async (err) => {
        const status = (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
        if (status !== 404) throw err;
        await this.s3.send(new CreateBucketCommand({ Bucket: this.bucket }));
      })
      .catch((err) => {
        this.bucketReady = null;
        throw err;
      });
    return this.bucketReady;
  }

  async putAsync(key: string, body: Buffer, contentType: string) {
    assertFlatKey(key);
    await this.ensureBucketAsync();
    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );
  }

  async getAsync(key: string) {
    assertFlatKey(key);
    try {
      const res = await this.s3.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
      if (!res.Body) return null;
      return Buffer.from(await res.Body.transformToByteArray());
    } catch (err) {
      const status = (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
      if (err instanceof NoSuchKey || status === 404) return null;
      throw err;
    }
  }

  async deleteAsync(key: string) {
    assertFlatKey(key);
    await this.s3.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
}

const globalForStorage = globalThis as unknown as { appStorage?: StorageDriver };

const cached = globalForStorage.appStorage;

export const StorageService: StorageDriver =
  cached && cached.name === appSettings.storage.driver ? cached : appSettings.storage.driver === "s3" ? new S3Storage() : new LocalStorage();

globalForStorage.appStorage = StorageService;
