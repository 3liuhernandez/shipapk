# ShipAPK — End-to-End Execution Roadmap & Demo Plan

Target: Deliver a fully working, cloud-deployed AWS Serverless MVP for the AWS Bootcamp Hackathon.

---

## Phase 0 — Foundation & Context Setup [DONE]
- [x] Audit `docs/` requirements and narrow strict MVP scope.
- [x] Verify local toolchain (`Node 22`, `AWS CLI`, `CDK`, `Flutter`, `Git`) and AWS account (`233020277180` / `us-east-2` SCP constraint / bootstrapped `CDKToolkit`).
- [x] Create `AGENTS.md`, `MEMORY.md`, `docs/architecture.md`, `docs/roadmap.md`, and `.gitignore`.

---

## Phase 1 — AWS Infrastructure as Code (`infra/`)
Goal: Provision the entire AWS Serverless foundation in `us-east-2` with one `cdk deploy`.
- [ ] Initialize CDK v2 TypeScript app in `infra/`.
- [ ] Define `ShipApkStack` in `us-east-2`:
  - S3 bucket (private, CORS configured for browser PUT/GET).
  - DynamoDB tables: `ShipApkApps` (+ `SlugIndex`, `OwnerIndex`) and `ShipApkReleases`.
  - Amazon Cognito User Pool (email sign-in, self-signup enabled, auto-verify email or instant confirm option for smooth demo) + SPA App Client.
  - API Gateway HTTP API (CORS enabled, Cognito JWT Authorizer).
  - Node.js 22 Lambda functions (`NodejsFunction` with esbuild bundling) wired to all routes.
  - Stack Outputs: `ApiUrl`, `BucketName`, `UserPoolId`, `UserPoolClientId`, `AppsTableName`, `ReleasesTableName`.
- [ ] Deploy stack (`cdk deploy --region us-east-2`) and record all outputs in `MEMORY.md`.

---

## Phase 2 — Backend Logic & Smoke Tests (`backend/`)
Goal: Complete all 5 Lambda handlers and prove the full API works end-to-end before touching React.
- [ ] Implement shared utilities (`dynamo.ts`, `s3.ts`, `crypto.ts`, `http.ts`).
- [ ] Implement handlers:
  - `apps.ts` (`GET /apps`, `POST /apps`, `GET /apps/{appId}`, `PUT /apps/{appId}`, `POST /apps/{appId}/rotate-key`).
  - `uploadUrl.ts` (`POST /apps/{appId}/upload-url`).
  - `releases.ts` (`POST /apps/{appId}/releases`).
  - `publicStore.ts` (`GET /public/apps`, `GET /public/apps/{slug}`).
  - `checkUpdate.ts` (`GET /v1/apps/{appId}/check-update`).
- [ ] Run `backend/scripts/smoke-test.mjs` against the live AWS `us-east-2` API:
  1. Create/auth test user in Cognito -> get JWT.
  2. Create app -> capture `appId`, `slug`, `apiKey`.
  3. Request Presigned URL -> upload dummy OTA `.zip` & dummy `.apk` directly to S3.
  4. Register `BINARY` v1.0.0 -> register `OTA` v1.0.1 -> register `BINARY` v2.0.0.
  5. Verify `GET /public/apps/{slug}` returns presigned download URLs.
  6. Verify `GET /v1/apps/{appId}/check-update` returns `OTA` for `1.0.0/ota0`, `BINARY` for `1.0.0` once `2.0.0` exists, and `NONE` when up to date.

---

## Phase 3 — Frontend Web App (`frontend/`)
Goal: Clean, modern Play Store-inspired UI + fast Developer Dashboard, deployed to AWS.
- [ ] Scaffold Vite + React + TypeScript + Tailwind CSS app in `frontend/`.
- [ ] Implement Cognito auth flows (Sign Up, Email Code Confirmation, Sign In, Sign Out).
- [ ] Build **Developer Dashboard**:
  - Create app modal (immediately displays one-time `appApiKey` with Copy button).
  - Edit app showcase (name, short/long description, benefits list, icon & screenshots upload directly to S3).
  - Release manager (upload `.apk` or `.zip` OTA directly to S3 with progress indicator, set versionName, versionCode, targetBinaryVersion, changelog, mandatory flag).
  - Integration card (ready-to-copy endpoint URL, `curl`, Flutter & React Native snippets + Rotate Key button).
- [ ] Build **Public Store Page (`/store/:slug`)**:
  - Play Store-like layout: App icon, title, developer badge, Download Latest APK button, horizontal screenshot gallery, description, key benefits, and version changelog timeline.
- [ ] Build **Landing Page (`/`)**: Hero pitching ShipAPK + live directory of published apps + CTA to Developer Dashboard.
- [ ] Deploy frontend to AWS (S3 + CloudFront via CDK or Amplify Hosting) and update `MEMORY.md`.

---

## Phase 4 — Mobile Demo App (`mobile-demo/`)
Goal: Tangible Android app proving real-world dogfooding for the hackathon demo.
- [ ] Build lightweight Android app (Flutter or React Native) configured with `appId`, `apiKey`, and `API_BASE_URL`.
- [ ] Screen shows:
  - Current `binaryVersion` / `binaryCode` and `otaCode` + a visual badge/banner loaded from OTA config/asset.
  - **"Buscar actualizaciones"** button calling `GET /v1/apps/{appId}/check-update`.
  - Clear UI reaction for all 3 states:
    - `NONE`: "Tu app está actualizada"
    - `OTA`: Downloads the `.zip` (or JSON/bundle inside zip) from S3 Presigned URL and applies the live change without reinstalling!
    - `BINARY`: Displays changelog + "Descargar nuevo APK" button opening the S3 Presigned download URL (and highlights mandatory flag if set).

---

## Phase 5 — Demo Rehearsal, Backup Recording & Pitch
Goal: Zero surprises during the 3–5 minute live hackathon pitch.

### 3-Minute Live Demo Script
1. **Hook (30s)**: Explain the real developer pain — shipping Android apps in Flutter/RN when native dependencies change (OTA breaks, need APK rebuild) vs quick JS/asset tweaks (OTA is instant), without Play Store review delays.
2. **Developer Flow (60s)**: Log in to ShipAPK Dashboard -> show app showcase -> show isolated `appId` + `x-api-key` -> show live Public Store page (`/store/:slug`).
3. **Live Update #1 — OTA (45s)**: Upload an `OTA` `.zip` in Dashboard -> click "Check updates" on Mobile Demo -> app detects `updateType: "OTA"`, downloads directly from S3 Presigned URL, and updates live.
4. **Live Update #2 — Full APK (45s)**: Upload a `BINARY` `.apk` (v2.0.0, mandatory) -> click "Check updates" -> app detects `updateType: "BINARY"`, shows changelog and S3 Presigned download button; refresh Public Store page to show v2.0.0 live.
5. **AWS Architecture Close (20s)**: Show architecture diagram (100% Serverless in `us-east-2`: Cognito, API Gateway, Lambda, DynamoDB, S3 Presigned URLs, deployed via CDK).

### Pre-Pitch Checklist
- [ ] Run full cycle twice end-to-end.
- [ ] Record a clean 3-minute backup screen video (in case of Wi-Fi issues).
- [ ] Prepare 1-page architecture slide + roadmap slide (iOS, Cloud Builds via CodeBuild, Rollouts/Canary, Analytics).
