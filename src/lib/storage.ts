import "server-only";
import { randomUUID } from "node:crypto";
import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

// Neon Object Storage (S3-compatible). `neon deploy` writes AWS_ACCESS_KEY_ID,
// AWS_SECRET_ACCESS_KEY, AWS_ENDPOINT_URL_S3 and AWS_REGION. Vercel reserves the AWS_* names,
// so on Vercel the same values are set as NEON_S3_ACCESS_KEY_ID, NEON_S3_SECRET_ACCESS_KEY,
// NEON_S3_ENDPOINT and NEON_S3_REGION. The `media` bucket is public_read, so stored images are
// served straight from the endpoint.

export const MEDIA_BUCKET = "media";
const MAX_BYTES = 2 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg" };

const cfg = () => ({
  endpoint: process.env.NEON_S3_ENDPOINT ?? process.env.AWS_ENDPOINT_URL_S3,
  region: process.env.NEON_S3_REGION ?? process.env.AWS_REGION ?? "us-east-2",
  accessKeyId: process.env.NEON_S3_ACCESS_KEY_ID ?? process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.NEON_S3_SECRET_ACCESS_KEY ?? process.env.AWS_SECRET_ACCESS_KEY,
});

let s3: S3Client | null = null;
function client() {
  const c = cfg();
  if (!c.endpoint || !c.accessKeyId || !c.secretAccessKey) {
    throw new Error("Object storage not configured (NEON_S3_* / AWS_* env missing). Run `neon deploy`.");
  }
  s3 ??= new S3Client({
    forcePathStyle: true,
    endpoint: c.endpoint,
    region: c.region,
    credentials: { accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey },
  });
  return s3;
}

export function publicUrl(key: string) {
  return `${cfg().endpoint!.replace(/\/$/, "")}/${MEDIA_BUCKET}/${key}`;
}

/** Upload an admin image (max 2 MB, images only). Returns its public URL. New key per upload so CDNs never serve stale bytes. */
export async function uploadImage(file: File, folder: string): Promise<string> {
  const ext = TYPES[file.type];
  if (!ext) throw new Error("শুধু PNG, JPG, WEBP বা SVG ছবি");
  if (file.size > MAX_BYTES) throw new Error("ছবি সর্বোচ্চ ২ MB");
  const key = `${folder}/${randomUUID()}.${ext}`;
  await client().send(
    new PutObjectCommand({
      Bucket: MEDIA_BUCKET,
      Key: key,
      Body: new Uint8Array(await file.arrayBuffer()),
      ContentType: file.type,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
  return publicUrl(key);
}

export async function putBytes(key: string, body: Uint8Array, contentType: string) {
  await client().send(new PutObjectCommand({ Bucket: MEDIA_BUCKET, Key: key, Body: body, ContentType: contentType }));
  return publicUrl(key);
}

export async function deleteKey(key: string) {
  await client().send(new DeleteObjectCommand({ Bucket: MEDIA_BUCKET, Key: key }));
}
