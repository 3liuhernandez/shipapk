import crypto from "node:crypto";
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import {
  BatchWriteCommand,
  DeleteCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import {
  getAppById,
  getAppBySlug,
  hydrateReleaseUrl,
  listAppReleases,
  sanitizeAndHydrateApp,
} from "../lib/appsRepo.js";
import { generateApiKey, generateAppId, slugify } from "../lib/crypto.js";
import { APPS_TABLE, docClient, RELEASES_TABLE } from "../lib/dynamo.js";
import { errorResponse, getAuthUser, jsonResponse, parseJsonBody } from "../lib/http.js";
import { deleteS3Prefix } from "../lib/s3.js";
import type { AppRecord } from "../lib/types.js";

interface CreateAppBody {
  name?: string;
  slug?: string;
  shortDescription?: string;
  longDescription?: string;
  benefits?: string[];
  ownerName?: string;
}

interface UpdateAppBody {
  name?: string;
  slug?: string;
  shortDescription?: string;
  longDescription?: string;
  benefits?: string[];
  ownerName?: string;
  iconKey?: string;
  screenshotKeys?: string[];
}

async function resolveUniqueSlug(desired: string, currentAppId?: string): Promise<string> {
  const base = slugify(desired);
  const existing = await getAppBySlug(base);
  if (!existing || existing.appId === currentAppId) {
    return base;
  }
  return `${base}-${crypto.randomBytes(2).toString("hex")}`;
}

export const handler = async (
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyStructuredResultV2> => {
  try {
    const user = getAuthUser(event);
    if (!user) {
      return errorResponse(401, "Unauthorized developer request", "UNAUTHORIZED");
    }

    const method = event.requestContext.http.method.toUpperCase();
    const rawPath = event.rawPath || "";
    const appId = event.pathParameters?.appId;

    // GET /apps
    if (method === "GET" && !appId) {
      const { Items } = await docClient.send(
        new QueryCommand({
          TableName: APPS_TABLE,
          IndexName: "OwnerIndex",
          KeyConditionExpression: "ownerId = :ownerId",
          ExpressionAttributeValues: { ":ownerId": user.sub },
          ScanIndexForward: false,
        })
      );
      const apps = (Items as AppRecord[] | undefined) ?? [];
      const hydrated = await Promise.all(
        apps.map((app) =>
          sanitizeAndHydrateApp(app, { includeKeyPrefix: true, includeScreenshots: false })
        )
      );
      return jsonResponse(200, { apps: hydrated });
    }

    // POST /apps
    if (method === "POST" && !appId) {
      const body = parseJsonBody<CreateAppBody>(event);
      if (!body?.name || !body.name.trim()) {
        return errorResponse(400, "Field 'name' is required", "VALIDATION_ERROR");
      }

      const now = new Date().toISOString();
      const newAppId = generateAppId();
      const uniqueSlug = await resolveUniqueSlug(body.slug?.trim() || body.name.trim());
      const { rawKey, hash, prefix } = generateApiKey();

      const record: AppRecord = {
        appId: newAppId,
        slug: uniqueSlug,
        ownerId: user.sub,
        ownerName: body.ownerName?.trim() || user.name,
        name: body.name.trim(),
        shortDescription: body.shortDescription?.trim() || "",
        longDescription: body.longDescription?.trim() || "",
        benefits: Array.isArray(body.benefits)
          ? body.benefits.map((b) => String(b).trim()).filter(Boolean)
          : [],
        screenshotKeys: [],
        apiKeyHash: hash,
        apiKeyPrefix: prefix,
        createdAt: now,
        updatedAt: now,
      };

      await docClient.send(
        new PutCommand({
          TableName: APPS_TABLE,
          Item: record,
        })
      );

      const sanitized = await sanitizeAndHydrateApp(record);
      return jsonResponse(201, {
        app: sanitized,
        apiKey: rawKey,
      });
    }

    if (!appId) {
      return errorResponse(404, "Route not found", "NOT_FOUND");
    }

    const existingApp = await getAppById(appId);
    if (!existingApp) {
      return errorResponse(404, "App not found", "APP_NOT_FOUND");
    }
    if (existingApp.ownerId !== user.sub) {
      return errorResponse(403, "You do not own this application", "FORBIDDEN");
    }

    // POST /apps/{appId}/rotate-key
    if (method === "POST" && rawPath.endsWith("/rotate-key")) {
      const { rawKey, hash, prefix } = generateApiKey();
      const now = new Date().toISOString();

      await docClient.send(
        new UpdateCommand({
          TableName: APPS_TABLE,
          Key: { appId },
          UpdateExpression:
            "SET apiKeyHash = :hash, apiKeyPrefix = :prefix, updatedAt = :updatedAt",
          ExpressionAttributeValues: {
            ":hash": hash,
            ":prefix": prefix,
            ":updatedAt": now,
          },
        })
      );

      return jsonResponse(200, {
        appId,
        apiKey: rawKey,
        apiKeyPrefix: prefix,
      });
    }

    // GET /apps/{appId}
    if (method === "GET") {
      const [hydratedApp, releases] = await Promise.all([
        sanitizeAndHydrateApp(existingApp, { includeKeyPrefix: true, includeScreenshots: true }),
        listAppReleases(appId),
      ]);
      const hydratedReleases = await Promise.all(
        releases.map((r) => hydrateReleaseUrl(r, 900))
      );
      return jsonResponse(200, {
        app: hydratedApp,
        releases: hydratedReleases,
      });
    }

    // PUT /apps/{appId}
    if (method === "PUT") {
      const body = parseJsonBody<UpdateAppBody>(event);
      if (!body) {
        return errorResponse(400, "Invalid JSON payload", "INVALID_JSON");
      }

      const now = new Date().toISOString();
      const nextSlug =
        body.slug && body.slug.trim() && body.slug.trim() !== existingApp.slug
          ? await resolveUniqueSlug(body.slug.trim(), appId)
          : existingApp.slug;

      const safePrefix = `apps/${appId}/`;
      const iconKey =
        body.iconKey !== undefined
          ? body.iconKey === "" || body.iconKey.startsWith(safePrefix)
            ? body.iconKey || undefined
            : existingApp.iconKey
          : existingApp.iconKey;

      const screenshotKeys = Array.isArray(body.screenshotKeys)
        ? body.screenshotKeys.filter((k) => typeof k === "string" && k.startsWith(safePrefix))
        : existingApp.screenshotKeys;

      const updatedRecord: AppRecord = {
        ...existingApp,
        name: body.name !== undefined ? body.name.trim() || existingApp.name : existingApp.name,
        slug: nextSlug,
        shortDescription:
          body.shortDescription !== undefined
            ? body.shortDescription.trim()
            : existingApp.shortDescription,
        longDescription:
          body.longDescription !== undefined
            ? body.longDescription.trim()
            : existingApp.longDescription,
        ownerName:
          body.ownerName !== undefined
            ? body.ownerName.trim() || existingApp.ownerName
            : existingApp.ownerName,
        benefits: Array.isArray(body.benefits)
          ? body.benefits.map((b) => String(b).trim()).filter(Boolean)
          : existingApp.benefits,
        iconKey,
        screenshotKeys,
        updatedAt: now,
      };

      await docClient.send(
        new PutCommand({
          TableName: APPS_TABLE,
          Item: updatedRecord,
        })
      );

      const sanitized = await sanitizeAndHydrateApp(updatedRecord);
      return jsonResponse(200, { app: sanitized });
    }

    // DELETE /apps/{appId}
    if (method === "DELETE") {
      const releases = await listAppReleases(appId);
      if (releases.length > 0) {
        for (let i = 0; i < releases.length; i += 25) {
          const chunk = releases.slice(i, i + 25);
          await docClient.send(
            new BatchWriteCommand({
              RequestItems: {
                [RELEASES_TABLE]: chunk.map((r) => ({
                  DeleteRequest: { Key: { appId: r.appId, releaseId: r.releaseId } },
                })),
              },
            })
          );
        }
      }

      const deletedS3Objects = await deleteS3Prefix(`apps/${appId}/`);

      await docClient.send(
        new DeleteCommand({
          TableName: APPS_TABLE,
          Key: { appId },
        })
      );

      return jsonResponse(200, { deleted: true, appId, deletedS3Objects });
    }

    return errorResponse(405, "Method not allowed", "METHOD_NOT_ALLOWED");
  } catch (err) {
    console.error("apps handler error:", err);
    return errorResponse(500, "Internal server error", "INTERNAL_ERROR");
  }
};
