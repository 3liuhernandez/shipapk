import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  CognitoIdentityProviderClient,
  InitiateAuthCommand,
  SignUpCommand,
} from "@aws-sdk/client-cognito-identity-provider";

const REGION = "us-east-2";

function loadConfig() {
  const outputsPath = path.resolve(process.cwd(), "../infra/outputs.json");
  let outputs = {};
  if (fs.existsSync(outputsPath)) {
    const raw = JSON.parse(fs.readFileSync(outputsPath, "utf8"));
    outputs = raw.ShipApkStack || {};
  }
  const apiUrl = (process.env.API_URL || outputs.ApiUrl || "").replace(/\/$/, "");
  const clientId = process.env.USER_POOL_CLIENT_ID || outputs.UserPoolClientId || "";
  if (!apiUrl || !clientId) {
    throw new Error(
      "Missing API_URL or USER_POOL_CLIENT_ID. Deploy stack with --outputs-file outputs.json first."
    );
  }
  return { apiUrl, clientId };
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

async function apiFetch(url, options = {}) {
  const res = await fetch(url, options);
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, ok: res.ok, json };
}

async function main() {
  const { apiUrl, clientId } = loadConfig();
  console.log("Running ShipAPK smoke test against:", apiUrl);

  // 1. Cognito SignUp + SignIn (auto-confirmed via PreSignUp trigger)
  const cognito = new CognitoIdentityProviderClient({ region: REGION });
  const rand = crypto.randomBytes(4).toString("hex");
  const email = `smoke-${rand}@shipapk.test`;
  const password = `ShipApk${rand}99`;

  await cognito.send(
    new SignUpCommand({
      ClientId: clientId,
      Username: email,
      Password: password,
      UserAttributes: [
        { Name: "email", Value: email },
        { Name: "name", Value: "Smoke Tester" },
      ],
    })
  );

  const authRes = await cognito.send(
    new InitiateAuthCommand({
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: clientId,
      AuthParameters: {
        USERNAME: email,
        PASSWORD: password,
      },
    })
  );
  const idToken = authRes.AuthenticationResult?.IdToken;
  assert(Boolean(idToken), "Cognito IdToken must be returned");
  console.log("[PASS] 1. Cognito SignUp & SignIn succeeded");

  const authHeaders = {
    Authorization: `Bearer ${idToken}`,
    "Content-Type": "application/json",
  };

  // 2. Create app
  const createRes = await apiFetch(`${apiUrl}/apps`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      name: "Smoke Notes App",
      shortDescription: "Quick smoke-tested Android app",
      longDescription: "Full description for smoke test.",
      benefits: ["Offline ready", "Instant OTA"],
    }),
  });
  assert(createRes.status === 201, `POST /apps failed: ${JSON.stringify(createRes)}`);
  const { app, apiKey } = createRes.json;
  assert(app?.appId && app?.slug && apiKey?.startsWith("sk_live_"), "App & apiKey missing");
  console.log(`[PASS] 2. Created app ${app.appId} (slug: ${app.slug})`);

  // 3. List apps
  const listRes = await apiFetch(`${apiUrl}/apps`, { headers: authHeaders });
  assert(
    listRes.status === 200 && listRes.json.apps.some((a) => a.appId === app.appId),
    "Created app should appear in GET /apps"
  );
  console.log("[PASS] 3. Listed developer apps");

  // 4. Upload & register BINARY v1.0.0
  const bin1Payload = Buffer.from("DUMMY-APK-BINARY-V1.0.0-CONTENT");
  const up1 = await apiFetch(`${apiUrl}/apps/${app.appId}/upload-url`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      purpose: "binary",
      fileName: "smoke-v1.0.0.apk",
      contentType: "application/vnd.android.package-archive",
      versionName: "1.0.0",
    }),
  });
  assert(up1.status === 200 && up1.json.uploadUrl, "Upload URL for binary v1 failed");
  const s3Put1 = await fetch(up1.json.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": "application/vnd.android.package-archive" },
    body: bin1Payload,
  });
  assert(s3Put1.ok, `Direct S3 PUT failed: ${s3Put1.status}`);

  const rel1 = await apiFetch(`${apiUrl}/apps/${app.appId}/releases`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      type: "BINARY",
      versionName: "1.0.0",
      versionCode: 1,
      changelog: "Initial Android APK release",
      s3Key: up1.json.s3Key,
      fileName: "smoke-v1.0.0.apk",
      fileSizeBytes: bin1Payload.length,
      isMandatory: false,
    }),
  });
  assert(rel1.status === 201, `Register binary v1 failed: ${JSON.stringify(rel1)}`);
  console.log("[PASS] 4. Uploaded directly to S3 and registered BINARY v1.0.0");

  // 5. Upload & register OTA v1.0.1 targeting 1.0.0
  const otaPayload = Buffer.from(JSON.stringify({ banner: "Hola OTA v1.0.1", color: "#10b981" }));
  const upOta = await apiFetch(`${apiUrl}/apps/${app.appId}/upload-url`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      purpose: "ota",
      fileName: "bundle-1.0.1.zip",
      contentType: "application/zip",
      versionName: "1.0.1-ota",
    }),
  });
  assert(upOta.status === 200, "Upload URL for OTA failed");
  const s3PutOta = await fetch(upOta.json.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": "application/zip" },
    body: otaPayload,
  });
  assert(s3PutOta.ok, `Direct S3 PUT OTA failed: ${s3PutOta.status}`);

  const relOta = await apiFetch(`${apiUrl}/apps/${app.appId}/releases`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      type: "OTA",
      versionName: "1.0.1-ota",
      versionCode: 1,
      targetBinaryVersion: "1.0.0",
      changelog: "Live OTA banner update",
      s3Key: upOta.json.s3Key,
      fileName: "bundle-1.0.1.zip",
      fileSizeBytes: otaPayload.length,
      isMandatory: false,
    }),
  });
  assert(relOta.status === 201, `Register OTA failed: ${JSON.stringify(relOta)}`);
  console.log("[PASS] 5. Uploaded directly to S3 and registered OTA v1.0.1-ota");

  // 6. Check update auth failure
  const unauthCheck = await apiFetch(
    `${apiUrl}/v1/apps/${app.appId}/check-update?currentBinaryCode=1&currentBinaryVersion=1.0.0&currentOtaCode=0`
  );
  assert(unauthCheck.status === 401, "Missing x-api-key must return 401");

  // 7. Check update -> expects OTA
  const otaCheck = await apiFetch(
    `${apiUrl}/v1/apps/${app.appId}/check-update?currentBinaryCode=1&currentBinaryVersion=1.0.0&currentOtaCode=0`,
    { headers: { "x-api-key": apiKey } }
  );
  assert(
    otaCheck.status === 200 && otaCheck.json.updateType === "OTA",
    `Expected OTA update, got: ${JSON.stringify(otaCheck.json)}`
  );
  const otaDownload = await fetch(otaCheck.json.release.downloadUrl);
  assert(otaDownload.ok, "Presigned OTA download failed");
  const downloadedText = await otaDownload.text();
  assert(downloadedText === otaPayload.toString(), "Downloaded OTA content mismatch");
  console.log("[PASS] 6. Check-update detected OTA and presigned S3 download verified");

  // 8. Check update -> expects NONE when already on OTA 1
  const noneCheck = await apiFetch(
    `${apiUrl}/v1/apps/${app.appId}/check-update?currentBinaryCode=1&currentBinaryVersion=1.0.0&currentOtaCode=1`,
    { headers: { "x-api-key": apiKey } }
  );
  assert(
    noneCheck.status === 200 && noneCheck.json.updateType === "NONE",
    `Expected NONE, got: ${JSON.stringify(noneCheck.json)}`
  );
  console.log("[PASS] 7. Check-update returned NONE when up to date");

  // 9. Register BINARY v2.0.0 (mandatory) -> check-update must return BINARY
  const bin2Payload = Buffer.from("DUMMY-APK-BINARY-V2.0.0-NATIVE-SDK");
  const up2 = await apiFetch(`${apiUrl}/apps/${app.appId}/upload-url`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      purpose: "binary",
      fileName: "smoke-v2.0.0.apk",
      contentType: "application/vnd.android.package-archive",
      versionName: "2.0.0",
    }),
  });
  await fetch(up2.json.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": "application/vnd.android.package-archive" },
    body: bin2Payload,
  });
  await apiFetch(`${apiUrl}/apps/${app.appId}/releases`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      type: "BINARY",
      versionName: "2.0.0",
      versionCode: 2,
      changelog: "New native camera module requires full APK update",
      s3Key: up2.json.s3Key,
      fileName: "smoke-v2.0.0.apk",
      fileSizeBytes: bin2Payload.length,
      isMandatory: true,
    }),
  });

  const binCheck = await apiFetch(
    `${apiUrl}/v1/apps/${app.appId}/check-update?currentBinaryCode=1&currentBinaryVersion=1.0.0&currentOtaCode=1`,
    { headers: { "x-api-key": apiKey } }
  );
  assert(
    binCheck.status === 200 &&
      binCheck.json.updateType === "BINARY" &&
      binCheck.json.isMandatory === true,
    `Expected mandatory BINARY update, got: ${JSON.stringify(binCheck.json)}`
  );
  console.log("[PASS] 8. Check-update detected mandatory BINARY v2.0.0");

  // 10. Public showcase verification
  const pubRes = await apiFetch(`${apiUrl}/public/apps/${app.slug}`);
  assert(
    pubRes.status === 200 &&
      pubRes.json.app?.slug === app.slug &&
      !pubRes.json.app?.apiKeyHash &&
      pubRes.json.latestBinary?.versionName === "2.0.0",
    `Public store check failed: ${JSON.stringify(pubRes.json)}`
  );
  const apkDl = await fetch(pubRes.json.latestBinary.downloadUrl);
  assert(apkDl.ok && (await apkDl.text()) === bin2Payload.toString(), "Public APK download failed");
  console.log("[PASS] 9. Public store showcase & direct APK download verified");

  // 11. Cleanup smoke-test app
  const delRes = await apiFetch(`${apiUrl}/apps/${app.appId}`, {
    method: "DELETE",
    headers: authHeaders,
  });
  assert(delRes.status === 200 && delRes.json.deleted === true, "Cleanup DELETE /apps failed");
  console.log("[PASS] 10. Cleaned up smoke test app");

  console.log("\nALL SHIPAPK LIVE AWS SMOKE TESTS PASSED!");
}

main().catch((err) => {
  console.error("\nSMOKE TEST FAILED:", err);
  process.exit(1);
});
