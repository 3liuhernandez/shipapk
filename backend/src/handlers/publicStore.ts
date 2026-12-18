import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import { ScanCommand } from "@aws-sdk/lib-dynamodb";
import {
  getAppBySlug,
  hydrateReleaseUrl,
  listAppReleases,
  sanitizeAndHydrateApp,
} from "../lib/appsRepo.js";
import { APPS_TABLE, docClient } from "../lib/dynamo.js";
import { errorResponse, jsonResponse } from "../lib/http.js";
import type { AppRecord } from "../lib/types.js";

export const handler = async (
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyStructuredResultV2> => {
  try {
    const slug = event.pathParameters?.slug;

    // GET /public/apps (projected to avoid reading apiKeyHash or longDescription)
    if (!slug) {
      const { Items } = await docClient.send(
        new ScanCommand({
          TableName: APPS_TABLE,
          Limit: 50,
          ProjectionExpression:
            "appId, slug, ownerName, #n, shortDescription, iconKey, latestBinaryVersion, latestBinaryCode, latestOtaVersion, latestOtaCode, createdAt, updatedAt",
          ExpressionAttributeNames: { "#n": "name" },
        })
      );
      const apps = ((Items as AppRecord[] | undefined) ?? []).sort((a, b) =>
        (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt)
      );
      const hydrated = await Promise.all(
        apps.map((app) =>
          sanitizeAndHydrateApp(app, { includeKeyPrefix: false, includeScreenshots: false })
        )
      );
      return jsonResponse(200, { apps: hydrated });
    }

    // GET /public/apps/{slug}
    const app = await getAppBySlug(slug);
    if (!app) {
      return errorResponse(404, "App showcase not found", "APP_NOT_FOUND");
    }

    const [hydratedApp, releases] = await Promise.all([
      sanitizeAndHydrateApp(app, { includeKeyPrefix: false, includeScreenshots: true }),
      listAppReleases(app.appId),
    ]);

    const binaryReleases = releases
      .filter((r) => r.type === "BINARY")
      .sort((a, b) => b.versionCode - a.versionCode);

    const latestBinary = binaryReleases[0]
      ? await hydrateReleaseUrl(binaryReleases[0], 900)
      : null;

    const hydratedReleases = await Promise.all(
      releases.map((r) => hydrateReleaseUrl(r, 900))
    );

    return jsonResponse(200, {
      app: hydratedApp,
      latestBinary,
      releases: hydratedReleases,
    });
  } catch (err) {
    console.error("publicStore handler error:", err);
    return errorResponse(500, "Internal server error", "INTERNAL_ERROR");
  }
};
