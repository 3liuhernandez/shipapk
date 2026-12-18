import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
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

export async function headS3Object(
  key: string
): Promise<{ exists: boolean; contentLength?: number; contentType?: string }> {
  try {
    const res = await s3Client.send(
      new HeadObjectCommand({
        Bucket: STORAGE_BUCKET,
        Key: key,
      })
    );
    return {
      exists: true,
      contentLength: res.ContentLength,
      contentType: res.ContentType,
    };
  } catch (err: unknown) {
    const status = (err as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
    const name = (err as { name?: string })?.name;
    if (status === 404 || name === "NotFound" || name === "NoSuchKey") {
      return { exists: false };
    }
    throw err;
  }
}

export async function deleteS3Prefix(prefix: string): Promise<number> {
  if (!prefix || !prefix.startsWith("apps/")) {
    return 0;
  }

  let deletedCount = 0;
  let continuationToken: string | undefined;

  do {
    const listRes = await s3Client.send(
      new ListObjectsV2Command({
        Bucket: STORAGE_BUCKET,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      })
    );

    const keys = (listRes.Contents ?? [])
      .map((obj) => obj.Key)
      .filter((k): k is string => Boolean(k));

    if (keys.length > 0) {
      await s3Client.send(
        new DeleteObjectsCommand({
          Bucket: STORAGE_BUCKET,
          Delete: {
            Objects: keys.map((Key) => ({ Key })),
            Quiet: true,
          },
        })
      );
      deletedCount += keys.length;
    }

    continuationToken = listRes.IsTruncated ? listRes.NextContinuationToken : undefined;
  } while (continuationToken);

  return deletedCount;
}
