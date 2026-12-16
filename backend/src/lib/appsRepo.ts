import { GetCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { APPS_TABLE, docClient, RELEASES_TABLE } from "./dynamo.js";
import { createPresignedDownloadUrl } from "./s3.js";
import type { AppRecord, ReleaseRecord, ReleaseWithUrl, SanitizedApp } from "./types.js";

export async function getAppById(appId: string): Promise<AppRecord | null> {
  const { Item } = await docClient.send(
    new GetCommand({
      TableName: APPS_TABLE,
      Key: { appId },
    })
  );
  return (Item as AppRecord | undefined) ?? null;
}

export async function getAppBySlug(slug: string): Promise<AppRecord | null> {
  const { Items } = await docClient.send(
    new QueryCommand({
      TableName: APPS_TABLE,
      IndexName: "SlugIndex",
      KeyConditionExpression: "slug = :slug",
      ExpressionAttributeValues: { ":slug": slug },
      Limit: 1,
    })
  );
  return (Items?.[0] as AppRecord | undefined) ?? null;
}

export async function listAppReleases(appId: string): Promise<ReleaseRecord[]> {
  const { Items } = await docClient.send(
    new QueryCommand({
      TableName: RELEASES_TABLE,
      KeyConditionExpression: "appId = :appId",
      ExpressionAttributeValues: { ":appId": appId },
      ScanIndexForward: false,
    })
  );
  return (Items as ReleaseRecord[] | undefined) ?? [];
}

export async function sanitizeAndHydrateApp(
  app: AppRecord,
  options: { includeKeyPrefix?: boolean; includeScreenshots?: boolean } = {}
): Promise<SanitizedApp> {
  const { includeKeyPrefix = true, includeScreenshots = true } = options;
  const { apiKeyHash: _omit, ...rest } = app;
  const sanitized: SanitizedApp = {
    ...rest,
    apiKeyPrefix: includeKeyPrefix ? app.apiKeyPrefix : "",
  };

  if (app.iconKey) {
    sanitized.iconUrl = await createPresignedDownloadUrl(app.iconKey, 3600);
  }

  if (includeScreenshots && app.screenshotKeys?.length) {
    sanitized.screenshotUrls = await Promise.all(
      app.screenshotKeys.map((key) => createPresignedDownloadUrl(key, 3600))
    );
  } else {
    sanitized.screenshotUrls = [];
  }

  return sanitized;
}

export async function hydrateReleaseUrl(
  release: ReleaseRecord,
  expiresIn = 900
): Promise<ReleaseWithUrl> {
  const downloadUrl = await createPresignedDownloadUrl(
    release.s3Key,
    expiresIn,
    release.fileName
  );
  return {
    ...release,
    downloadUrl,
  };
}
