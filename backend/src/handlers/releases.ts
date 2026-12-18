import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import { PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { getAppById, hydrateReleaseUrl } from "../lib/appsRepo.js";
import { generateReleaseId } from "../lib/crypto.js";
import { APPS_TABLE, docClient, RELEASES_TABLE } from "../lib/dynamo.js";
import { errorResponse, getAuthUser, jsonResponse, parseJsonBody } from "../lib/http.js";
import { headS3Object } from "../lib/s3.js";
import type { ReleaseRecord, ReleaseType } from "../lib/types.js";

interface CreateReleaseBody {
  type?: ReleaseType;
  versionName?: string;
  versionCode?: number;
  targetBinaryVersion?: string;
  changelog?: string;
  s3Key?: string;
  fileName?: string;
  fileSizeBytes?: number;
  isMandatory?: boolean;
}

export const handler = async (
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyStructuredResultV2> => {
  try {
    const user = getAuthUser(event);
    if (!user) {
      return errorResponse(401, "Unauthorized developer request", "UNAUTHORIZED");
    }

    const appId = event.pathParameters?.appId;
    if (!appId) {
      return errorResponse(400, "Missing appId path parameter", "VALIDATION_ERROR");
    }

    const app = await getAppById(appId);
    if (!app) {
      return errorResponse(404, "App not found", "APP_NOT_FOUND");
    }
    if (app.ownerId !== user.sub) {
      return errorResponse(403, "You do not own this application", "FORBIDDEN");
    }

    const body = parseJsonBody<CreateReleaseBody>(event);
    if (!body) {
      return errorResponse(400, "Invalid JSON payload", "INVALID_JSON");
    }

    if (body.type !== "BINARY" && body.type !== "OTA") {
      return errorResponse(400, "Field 'type' must be BINARY or OTA", "VALIDATION_ERROR");
    }
    if (!body.versionName || !body.versionName.trim()) {
      return errorResponse(400, "Field 'versionName' is required", "VALIDATION_ERROR");
    }
    const versionCode = Number(body.versionCode);
    if (!Number.isInteger(versionCode) || versionCode < 1) {
      return errorResponse(400, "Field 'versionCode' must be a positive integer", "VALIDATION_ERROR");
    }
    if (!body.s3Key || !body.s3Key.startsWith(`apps/${appId}/`)) {
      return errorResponse(
        400,
        "Field 's3Key' is required and must belong to this app",
        "VALIDATION_ERROR"
      );
    }

    const head = await headS3Object(body.s3Key);
    if (!head.exists) {
      return errorResponse(
        400,
        "Uploaded artifact was not found in S3 for the provided s3Key",
        "ARTIFACT_NOT_FOUND"
      );
    }

    const now = new Date().toISOString();
    const release: ReleaseRecord = {
      appId,
      releaseId: generateReleaseId(now),
      type: body.type,
      versionName: body.versionName.trim(),
      versionCode,
      targetBinaryVersion:
        body.type === "OTA" && body.targetBinaryVersion?.trim()
          ? body.targetBinaryVersion.trim()
          : undefined,
      changelog: body.changelog?.trim() || "No release notes provided.",
      s3Key: body.s3Key,
      fileName: body.fileName?.trim() || body.s3Key.split("/").pop() || "package",
      fileSizeBytes:
        typeof head.contentLength === "number"
          ? head.contentLength
          : typeof body.fileSizeBytes === "number" && body.fileSizeBytes >= 0
            ? body.fileSizeBytes
            : undefined,
      isMandatory: Boolean(body.isMandatory),
      createdAt: now,
    };

    await docClient.send(
      new PutCommand({
        TableName: RELEASES_TABLE,
        Item: release,
      })
    );

    // Update latest version summary on the parent app item if this code is newer
    if (body.type === "BINARY" && versionCode >= (app.latestBinaryCode ?? 0)) {
      await docClient.send(
        new UpdateCommand({
          TableName: APPS_TABLE,
          Key: { appId },
          UpdateExpression:
            "SET latestBinaryVersion = :v, latestBinaryCode = :c, updatedAt = :u",
          ExpressionAttributeValues: {
            ":v": release.versionName,
            ":c": versionCode,
            ":u": now,
          },
        })
      );
    } else if (body.type === "OTA" && versionCode >= (app.latestOtaCode ?? 0)) {
      await docClient.send(
        new UpdateCommand({
          TableName: APPS_TABLE,
          Key: { appId },
          UpdateExpression: "SET latestOtaVersion = :v, latestOtaCode = :c, updatedAt = :u",
          ExpressionAttributeValues: {
            ":v": release.versionName,
            ":c": versionCode,
            ":u": now,
          },
        })
      );
    }

    const hydrated = await hydrateReleaseUrl(release, 900);
    return jsonResponse(201, { release: hydrated });
  } catch (err) {
    console.error("releases handler error:", err);
    return errorResponse(500, "Internal server error", "INTERNAL_ERROR");
  }
};
