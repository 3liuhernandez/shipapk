import crypto from "node:crypto";
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import { getAppById } from "../lib/appsRepo.js";
import { sanitizeFileName } from "../lib/crypto.js";
import { errorResponse, getAuthUser, jsonResponse, parseJsonBody } from "../lib/http.js";
import { createPresignedUploadUrl } from "../lib/s3.js";
import type { UploadPurpose } from "../lib/types.js";

interface UploadUrlBody {
  purpose?: UploadPurpose;
  fileName?: string;
  contentType?: string;
  versionName?: string;
}

const VALID_PURPOSES: UploadPurpose[] = ["icon", "screenshot", "binary", "ota"];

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

    const body = parseJsonBody<UploadUrlBody>(event);
    if (!body?.purpose || !VALID_PURPOSES.includes(body.purpose)) {
      return errorResponse(
        400,
        "Field 'purpose' must be one of: icon, screenshot, binary, ota",
        "VALIDATION_ERROR"
      );
    }

    if (!body.fileName || !body.fileName.trim()) {
      return errorResponse(400, "Field 'fileName' is required", "VALIDATION_ERROR");
    }

    const safeFileName = sanitizeFileName(body.fileName.trim());
    const contentType = body.contentType?.trim() || "application/octet-stream";

    // Basic content-type hygiene per upload purpose
    const allowedByPurpose: Record<UploadPurpose, RegExp> = {
      icon: /^image\/(png|jpeg|jpg|webp|svg\+xml)$/i,
      screenshot: /^image\/(png|jpeg|jpg|webp)$/i,
      binary: /^(application\/vnd\.android\.package-archive|application\/octet-stream)$/i,
      ota: /^(application\/zip|application\/x-zip-compressed|application\/json|application\/octet-stream)$/i,
    };
    if (!allowedByPurpose[body.purpose].test(contentType)) {
      return errorResponse(
        400,
        `Unsupported contentType '${contentType}' for purpose '${body.purpose}'`,
        "INVALID_CONTENT_TYPE"
      );
    }

    const stamp = Date.now();
    const shortId = crypto.randomBytes(3).toString("hex");
    const safeVersion = sanitizeFileName(body.versionName?.trim() || "unversioned");

    let s3Key: string;
    switch (body.purpose) {
      case "icon":
        s3Key = `apps/${appId}/assets/icon-${stamp}-${safeFileName}`;
        break;
      case "screenshot":
        s3Key = `apps/${appId}/assets/screenshots/${stamp}-${shortId}-${safeFileName}`;
        break;
      case "binary":
        s3Key = `apps/${appId}/releases/binary/${safeVersion}/${stamp}-${safeFileName}`;
        break;
      case "ota":
        s3Key = `apps/${appId}/releases/ota/${safeVersion}/${stamp}-${safeFileName}`;
        break;
    }

    const expiresIn = 300;
    const uploadUrl = await createPresignedUploadUrl(s3Key, contentType, expiresIn);

    return jsonResponse(200, {
      uploadUrl,
      s3Key,
      contentType,
      expiresIn,
    });
  } catch (err) {
    console.error("uploadUrl handler error:", err);
    return errorResponse(500, "Internal server error", "INTERNAL_ERROR");
  }
};
