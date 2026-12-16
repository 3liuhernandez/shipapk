import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";

const DEFAULT_HEADERS: Record<string, string> = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type,Authorization,x-api-key",
  "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
};

export function jsonResponse(statusCode: number, body: unknown): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode,
    headers: DEFAULT_HEADERS,
    body: JSON.stringify(body),
  };
}

export function errorResponse(
  statusCode: number,
  error: string,
  code: string
): APIGatewayProxyStructuredResultV2 {
  return jsonResponse(statusCode, { error, code });
}

export function parseJsonBody<T = Record<string, unknown>>(event: APIGatewayProxyEventV2): T | null {
  if (!event.body) {
    return null;
  }
  try {
    const raw = event.isBase64Encoded
      ? Buffer.from(event.body, "base64").toString("utf8")
      : event.body;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export interface AuthUser {
  sub: string;
  email: string;
  name: string;
}

export function getAuthUser(event: APIGatewayProxyEventV2): AuthUser | null {
  const authorizer = (event.requestContext as unknown as {
    authorizer?: { jwt?: { claims?: Record<string, string> } };
  }).authorizer;
  const claims = authorizer?.jwt?.claims;
  if (!claims?.sub) {
    return null;
  }
  const email = claims.email || "";
  const name = claims.name || (email ? email.split("@")[0] : "Developer");
  return {
    sub: claims.sub,
    email,
    name,
  };
}

export function getHeaderInsensitive(
  headers: Record<string, string | undefined> | undefined,
  targetName: string
): string | undefined {
  if (!headers) {
    return undefined;
  }
  const lower = targetName.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower) {
      return v;
    }
  }
  return undefined;
}
