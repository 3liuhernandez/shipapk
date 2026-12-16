import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import { getAppById, hydrateReleaseUrl, listAppReleases } from "../lib/appsRepo.js";
import { verifyApiKey } from "../lib/crypto.js";
import { errorResponse, getHeaderInsensitive, jsonResponse } from "../lib/http.js";
import type { UpdateDecision } from "../lib/types.js";

export const handler = async (
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyStructuredResultV2> => {
  try {
    const appId = event.pathParameters?.appId;
    if (!appId) {
      return errorResponse(400, "Missing appId path parameter", "VALIDATION_ERROR");
    }

    const apiKey = getHeaderInsensitive(event.headers, "x-api-key")?.trim();
    if (!apiKey) {
      return errorResponse(401, "Missing x-api-key header", "MISSING_API_KEY");
    }

    const app = await getAppById(appId);
    if (!app || !verifyApiKey(apiKey, app.apiKeyHash)) {
      return errorResponse(401, "Invalid appId or API key", "INVALID_API_KEY");
    }

    const qs = event.queryStringParameters || {};
    const currentBinaryCode = Number.parseInt(qs.currentBinaryCode || "0", 10) || 0;
    const currentOtaCode = Number.parseInt(qs.currentOtaCode || "0", 10) || 0;
    const currentBinaryVersion = qs.currentBinaryVersion?.trim() || "";

    const releases = await listAppReleases(appId);

    // 1. Check for a newer BINARY release first (native changes take priority over OTA)
    const latestBinary = releases
      .filter((r) => r.type === "BINARY")
      .sort((a, b) => b.versionCode - a.versionCode)[0];

    if (latestBinary && latestBinary.versionCode > currentBinaryCode) {
      const hydrated = await hydrateReleaseUrl(latestBinary, 900);
      return jsonResponse(200, {
        appId: app.appId,
        appName: app.name,
        updateType: "BINARY" as UpdateDecision,
        isMandatory: hydrated.isMandatory,
        release: hydrated,
      });
    }

    // 2. Otherwise check for a newer compatible OTA release
    const compatibleOtas = releases
      .filter((r) => {
        if (r.type !== "OTA") {
          return false;
        }
        if (!r.targetBinaryVersion || !currentBinaryVersion) {
          return true;
        }
        return r.targetBinaryVersion === currentBinaryVersion;
      })
      .sort((a, b) => b.versionCode - a.versionCode);

    const latestOta = compatibleOtas[0];
    if (latestOta && latestOta.versionCode > currentOtaCode) {
      const hydrated = await hydrateReleaseUrl(latestOta, 900);
      return jsonResponse(200, {
        appId: app.appId,
        appName: app.name,
        updateType: "OTA" as UpdateDecision,
        isMandatory: hydrated.isMandatory,
        release: hydrated,
      });
    }

    // 3. Up to date
    return jsonResponse(200, {
      appId: app.appId,
      appName: app.name,
      updateType: "NONE" as UpdateDecision,
      isMandatory: false,
      release: null,
    });
  } catch (err) {
    console.error("checkUpdate handler error:", err);
    return errorResponse(500, "Internal server error", "INTERNAL_ERROR");
  }
};
