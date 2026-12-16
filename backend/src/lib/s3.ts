import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const region = process.env.AWS_REGION || "us-east-2";

export const s3Client = new S3Client({ region });
export const STORAGE_BUCKET = process.env.STORAGE_BUCKET || "";

export async function createPresignedUploadUrl(
  key: string,
  contentType: string,
  expiresIn = 300
): Promise<string> {
  const command = new PutObjectCommand({
    Bucket: STORAGE_BUCKET,
    Key: key,
    ContentType: contentType,
  });
  return getSignedUrl(s3Client, command, { expiresIn });
}

export async function createPresignedDownloadUrl(
  key: string,
  expiresIn = 900,
  downloadFileName?: string
): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: STORAGE_BUCKET,
    Key: key,
    ...(downloadFileName
      ? { ResponseContentDisposition: `attachment; filename="${downloadFileName}"` }
      : {}),
  });
  return getSignedUrl(s3Client, command, { expiresIn });
}
