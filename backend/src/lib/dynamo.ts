import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

const region = process.env.AWS_REGION || "us-east-2";

const ddbClient = new DynamoDBClient({ region });

export const docClient = DynamoDBDocumentClient.from(ddbClient, {
  marshallOptions: {
    removeUndefinedValues: true,
  },
});

export const APPS_TABLE = process.env.APPS_TABLE || "ShipApkApps";
export const RELEASES_TABLE = process.env.RELEASES_TABLE || "ShipApkReleases";
