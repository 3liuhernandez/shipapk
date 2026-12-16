# AGENTS.md — ShipAPK (AWS Bootcamp Hackathon MVP)

## 1. Project Identity & Mission
**ShipAPK** is an AWS-native serverless platform for Android mobile developers (Flutter & React Native/Expo) that provides:
1. **Public App Showcase ("Mini Play Store")**: Shareable `/store/:slug` page displaying app icon, screenshots, description, goals/benefits, creator info, changelog history, and direct APK download.
2. **Developer Dashboard**: Authenticated portal to manage apps, edit showcase metadata, upload releases (`.apk` binaries and `.zip` OTA bundles), and manage per-app credentials (`appId` + `appApiKey`).
3. **Dual Update Check API**: Agnostic endpoint (`GET /v1/apps/{appId}/check-update`) authenticated via `x-api-key` that tells an installed Android app whether it needs `NONE`, `OTA` (lightweight zip bundle), or `BINARY` (full APK rebuild) and returns a temporary S3 Presigned download URL.

## 2. Hackathon MVP Scope & Anti-Scope-Creep Rules
We are building under a **tight hackathon deadline**. Always optimize for a **rock-solid, demonstrable end-to-end flow**.

- **IN SCOPE**:
  - Android only (`BINARY` `.apk` + `OTA` `.zip` packages).
  - Developer auth via Amazon Cognito User Pool (email + password).
  - Isolated per-app `appId` + `appApiKey` (hashed with SHA-256 in DynamoDB; shown once on creation/rotation).
  - Direct-to-S3 uploads & downloads using **Presigned URLs** (never stream binaries through Lambda).
  - React web app (Developer Dashboard + Public Store page).
  - Minimal mobile demo app to prove `NONE` -> `OTA` -> `BINARY` live.
- **STRICTLY OUT OF SCOPE (defer to pitch roadmap)**:
  - iOS / IPA / code signing / TestFlight equivalents.
  - Cloud builds (CodeBuild / compiling Flutter or React Native in AWS).
  - Payments, billing, subscriptions, app moderation, analytics dashboards, or multi-user teams.
  - Implementing Expo Updates proprietary manifest/signature protocol.

## 3. AWS Environment & Hard Constraints (VERIFIED)
- **AWS Account**: `233020277180` (`user3548`)
- **MANDATORY REGION**: **`us-east-2` (Ohio)**
  - **CRITICAL**: This account is governed by an AWS Organizations SCP (`p-ayzgf8al`) that **explicitly denies `us-east-1`**.
  - ALWAYS set `--region us-east-2` in AWS CLI commands and target `us-east-2` in CDK, SDK clients, and frontend configs.
- **AWS CLI Profile**:
  - `default` profile already configures `region = us-east-2`.
  - Environment variable `AWS_PROFILE=iuser` has NO default region; always pass `--region us-east-2` (or `--profile default`).
  - Do NOT use `--profile aws-user3548` (legacy note in `docs/`; profile does not exist locally).
- **Infrastructure as Code**:
  - Use **AWS CDK v2 (TypeScript)** in `infra/`. `CDKToolkit` is already bootstrapped in `us-east-2`.
  - Avoid manual console-only resources so the entire stack is reproducible and reviewable by judges.

## 4. Tech Stack & Repository Layout
- `infra/` — AWS CDK v2 (TypeScript): S3, DynamoDB, Cognito, API Gateway HTTP API, Lambda, Frontend hosting.
- `backend/` — Node.js 22 (TypeScript) Lambda handlers using AWS SDK v3 (`@aws-sdk/*`).
- `frontend/` — React + Vite + TypeScript + Tailwind CSS.
- `mobile-demo/` — Minimal Android test app consuming the ShipAPK update endpoint.
- `docs/` — Architecture specification (`docs/architecture.md`), roadmap (`docs/roadmap.md`), and original notes.

## 5. Engineering & Security Standards
1. **Presigned URLs Only**: APKs, OTA zips, icons, and screenshots MUST be uploaded/downloaded directly via S3 Presigned URLs (bypasses Lambda 6 MB payload limit).
2. **Credential Hygiene**:
   - Store only `SHA-256(apiKey)` in DynamoDB; never log or store plaintext API keys.
   - Never commit `.env`, AWS credentials, or `cdk.out`.
   - Use least-privilege CDK grants (`table.grantReadWriteData`, `bucket.grantPut`, etc.).
3. **API Consistency**: Follow exact schemas in `docs/architecture.md`. Return consistent JSON errors `{ "error": "...", "code": "..." }` with proper HTTP status codes and CORS headers.
4. **Verify Before Moving On**: After deploying backend endpoints, run an automated smoke test script before wiring up the frontend.
5. **Windows / PowerShell Compatibility**: Commands run on Windows (`pwsh`). Avoid Bash-only syntax (`export`, `&&` quirks in older shells, Unix paths) in scripts and instructions.

## 6. Agent Working Protocol
1. **Start of Session / Phase**: Read `MEMORY.md` to check deployed resource IDs, URLs, open decisions, and current progress.
2. **Before Schema or API Changes**: Check `docs/architecture.md` and keep it synchronized with actual code.
3. **After Deployments or Milestones**: Update `MEMORY.md` with newly created AWS resource names, ARNs, URLs, and completed tasks.
4. **Communication**: Respond concisely in **Spanish** (matching the user), keeping code, identifiers, and technical contracts clean and clear.
