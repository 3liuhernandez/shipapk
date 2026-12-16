# ShipAPK — Technical Architecture & API Contract (MVP)

## 1. High-Level AWS Serverless Architecture

All resources are deployed in **`us-east-2` (Ohio)** via **AWS CDK v2 (TypeScript)**.

```mermaid
flowchart LR
    Dev["Developer Browser (Dashboard)"] -->|"Cognito JWT"| APIGW["Amazon API Gateway (HTTP API)"]
    Public["Public User Browser (/store/:slug)"] -->|"Public GET"| APIGW
    Mobile["Android App (Flutter / RN)"] -->|"x-api-key header"| APIGW

    Dev <-->|"Auth (SignUp / SignIn)"| Cognito["Amazon Cognito User Pool"]
    APIGW -->|"JWT Authorizer"| Cognito

    APIGW --> LambdaApps["Lambda: Apps & Keys"]
    APIGW --> LambdaReleases["Lambda: Releases & Upload URLs"]
    APIGW --> LambdaPublic["Lambda: Public Store"]
    APIGW --> LambdaCheck["Lambda: Check Update"]

    LambdaApps --> DDBApps[("DynamoDB: ShipApkApps")]
    LambdaReleases --> DDBApps
    LambdaReleases --> DDBRel[("DynamoDB: ShipApkReleases")]
    LambdaPublic --> DDBApps
    LambdaPublic --> DDBRel
    LambdaCheck --> DDBApps
    LambdaCheck --> DDBRel

    LambdaReleases -->|"Presigned PUT URL"| S3[("Amazon S3: Storage Bucket")]
    LambdaPublic -->|"Presigned GET URLs"| S3
    LambdaCheck -->|"Presigned GET URL"| S3

    Dev -.->|"Direct Upload (APK / OTA / Images)"| S3
    Public -.->|"Direct Download (APK / Images)"| S3
    Mobile -.->|"Direct Download (OTA zip / APK)"| S3
```

### Why Judges Will Love This Architecture
- **100% Serverless & Pay-Per-Use**: Zero idle EC2 servers; automatic scaling via Lambda, API Gateway HTTP API, DynamoDB On-Demand, Cognito, and S3.
- **Presigned URL Pattern**: Heavy binaries (`.apk`, `.zip`) and media bypass API Gateway and Lambda payload limits (6 MB), streaming directly between client and S3 with short-lived signed permissions.
- **Defense in Depth**: Developer identity (Cognito JWT) is strictly separated from per-app API credentials (`x-api-key` stored only as a SHA-256 hash). S3 bucket keeps **Block Public Access ON**.
- **Infrastructure as Code (CDK)**: One-command repeatable deployment (`cdk deploy`) with least-privilege IAM grants.

---

## 2. Monorepo Folder Structure

```text
cf-aws-hackathon/
├── AGENTS.md                 # Always-on rules & constraints for Antigravity
├── MEMORY.md                 # Living project state, resource IDs, decisions
├── .gitignore
├── docs/
│   ├── architecture.md       # This blueprint
│   ├── roadmap.md            # Step-by-step execution plan & demo script
│   ├── contex.md             # Original brainstorming transcript
│   └── mvp-context.md        # Original CLI summary
├── infra/                    # AWS CDK v2 (TypeScript)
│   ├── bin/shipapk.ts
│   ├── lib/shipapk-stack.ts
│   ├── cdk.json
│   └── package.json
├── backend/                  # Lambda source (Node.js 22 + TypeScript)
│   ├── src/
│   │   ├── handlers/
│   │   │   ├── apps.ts           # Create/list/get/update app & rotate key
│   │   │   ├── uploadUrl.ts      # Generate S3 Presigned PUT URLs
│   │   │   ├── releases.ts       # Register BINARY / OTA release
│   │   │   ├── publicStore.ts    # Public showcase & catalog
│   │   │   └── checkUpdate.ts    # Mobile update check (x-api-key)
│   │   └── lib/
│   │       ├── dynamo.ts         # DynamoDB DocumentClient helpers
│   │       ├── s3.ts             # S3 Presigned URL helpers
│   │       ├── crypto.ts         # API key generation & SHA-256 hashing
│   │       └── http.ts           # Standard JSON response & error helpers
│   ├── scripts/
│   │   └── smoke-test.mjs        # End-to-end API verification script
│   └── package.json
├── frontend/                 # React + Vite + TypeScript + Tailwind CSS
│   ├── src/
│   │   ├── pages/
│   │   │   ├── LandingPage.tsx       # Home + public app catalog
│   │   │   ├── AuthPage.tsx          # Cognito Sign In / Sign Up / Confirm
│   │   │   ├── DashboardPage.tsx     # Developer apps list & create modal
│   │   │   ├── AppManagePage.tsx     # Edit showcase, upload releases, API key & integration guide
│   │   │   └── PublicStorePage.tsx   # Play Store-style public showcase (/store/:slug)
│   │   ├── services/
│   │   │   ├── auth.ts               # Cognito auth client
│   │   │   └── api.ts                # Typed API client + S3 PUT uploader
│   │   └── components/
│   └── package.json
└── mobile-demo/              # Minimal Android demo app (Flutter or React Native)
```

---

## 3. Data Model (Amazon DynamoDB — On-Demand)

### Table 1: `ShipApkApps`
- **Primary Key**: `appId` (String, Partition Key — e.g., `app_8f3a91c2`)
- **GSI 1 — `SlugIndex`**: Partition Key `slug` (String, unique URL-safe identifier — e.g., `mi-app-notas`)
- **GSI 2 — `OwnerIndex`**: Partition Key `ownerId` (String, Cognito `sub`), Sort Key `createdAt` (String, ISO-8601)

```json
{
  "appId": "app_8f3a91c2",
  "slug": "mi-app-notas",
  "ownerId": "cognito-sub-uuid",
  "ownerName": "Eliu Dev",
  "name": "Mi App de Notas",
  "shortDescription": "Notas rápidas offline con sincronización ligera",
  "longDescription": "Descripción completa de qué hace la app...",
  "benefits": [
    "Funciona sin internet",
    "Actualizaciones instantáneas OTA",
    "Ligera y sin anuncios"
  ],
  "iconKey": "apps/app_8f3a91c2/assets/icon-1734370000.png",
  "screenshotKeys": [
    "apps/app_8f3a91c2/assets/screenshots/s1.png",
    "apps/app_8f3a91c2/assets/screenshots/s2.png"
  ],
  "apiKeyHash": "sha256-hex-digest",
  "apiKeyPrefix": "sk_live_9a4f",
  "latestBinaryVersion": "1.0.0",
  "latestBinaryCode": 1,
  "latestOtaVersion": "1.0.1-ota",
  "latestOtaCode": 1,
  "createdAt": "2026-12-16T20:00:00.000Z",
  "updatedAt": "2026-12-16T20:15:00.000Z"
}
```

### Table 2: `ShipApkReleases`
- **Primary Key**:
  - Partition Key: `appId` (String)
  - Sort Key: `releaseId` (String — lexicographically sortable: `<ISO-timestamp>#<shortId>`, so querying with `ScanIndexForward: false` returns newest releases first)

```json
{
  "appId": "app_8f3a91c2",
  "releaseId": "2026-12-16T20:15:00.000Z#rel_a1b2c3",
  "type": "OTA",
  "versionName": "1.0.1-ota",
  "versionCode": 2,
  "targetBinaryVersion": "1.0.0",
  "changelog": "Nuevo banner de bienvenida y corrección de colores",
  "s3Key": "apps/app_8f3a91c2/releases/ota/1.0.1-ota/bundle.zip",
  "fileName": "bundle.zip",
  "fileSizeBytes": 148200,
  "isMandatory": false,
  "createdAt": "2026-12-16T20:15:00.000Z"
}
```

---

## 4. Storage Layout (Amazon S3)
- **Bucket**: Created by CDK with `blockPublicAccess: BLOCK_ALL`, `encryption: S3_MANAGED`.
- **CORS**: Allows `GET`, `PUT`, `HEAD` from `*` (for hackathon demo simplicity) with `AllowedHeaders: ["*"]` and `ExposedHeaders: ["ETag"]`.
- **Key Conventions**:
  - Icon: `apps/{appId}/assets/icon-{timestamp}.{ext}`
  - Screenshots: `apps/{appId}/assets/screenshots/{timestamp}-{uuid}.{ext}`
  - Binary APK: `apps/{appId}/releases/binary/{versionName}/{sanitizedFileName}`
  - OTA Bundle: `apps/{appId}/releases/ota/{versionName}/{sanitizedFileName}`
- **Presigned URL Expiry**:
  - Upload (`PUT`): `300` seconds (5 min)
  - Download (`GET`): `900` seconds (15 min) for APKs/OTAs and `3600` seconds (1 hour) for showcase images.

---

## 5. REST API Contract (API Gateway HTTP API)

### A. Developer Endpoints (Protected by Cognito JWT Authorizer)
Header required: `Authorization: Bearer <idToken>`

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/apps` | List all apps owned by the authenticated developer (`OwnerIndex`). |
| `POST` | `/apps` | Create a new app. Generates `appId` and `apiKey` (`sk_live_<32-hex>`). Returns `{ app, apiKey }` (**`apiKey` is returned ONLY here**). |
| `GET` | `/apps/{appId}` | Get app metadata (with presigned asset URLs) + full release history. Verifies `ownerId === sub`. |
| `PUT` | `/apps/{appId}` | Update app showcase fields (`name`, `shortDescription`, `longDescription`, `benefits`, `ownerName`, `iconKey`, `screenshotKeys`). |
| `POST` | `/apps/{appId}/rotate-key` | Generate a new `apiKey`, overwrite `apiKeyHash`, return `{ apiKey, apiKeyPrefix }`. |
| `POST` | `/apps/{appId}/upload-url` | Request Presigned PUT URL. Body: `{ purpose: "icon" \| "screenshot" \| "binary" \| "ota", fileName, contentType, versionName? }`. Returns `{ uploadUrl, s3Key }`. |
| `POST` | `/apps/{appId}/releases` | Register a release after S3 upload completes. Body: `{ type: "BINARY" \| "OTA", versionName, versionCode, targetBinaryVersion?, changelog, s3Key, fileName, fileSizeBytes?, isMandatory? }`. Updates latest version pointers on `ShipApkApps`. |

### B. Public Store Endpoints (No Authentication)

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/public/apps` | List public summary of registered apps (for landing directory). |
| `GET` | `/public/apps/{slug}` | Fetch public Play Store ficha for `{slug}`: app details, presigned `iconUrl`, `screenshotUrls`, `latestBinary` (with presigned `downloadUrl`), and `releases` changelog list. Never exposes `apiKeyHash` or internal owner email. |

### C. Mobile Update Check Endpoint (Per-App API Key Auth)

`GET /v1/apps/{appId}/check-update?currentBinaryCode=1&currentBinaryVersion=1.0.0&currentOtaCode=0`

- **Header**: `x-api-key: sk_live_...`
- **Auth Logic**: Load app by `appId`, compute `SHA-256(x-api-key)`, compare using constant-time `crypto.timingSafeEqual` against `app.apiKeyHash`. Return `401` if invalid.
- **Decision Algorithm**:
  1. Query releases for `appId` (`ScanIndexForward: false`).
  2. Find newest release where `type === "BINARY"`.
     - If found AND `latestBinary.versionCode > currentBinaryCode`:
       -> Return `updateType: "BINARY"` + Presigned GET URL for the `.apk`.
  3. Otherwise, find newest release where `type === "OTA"` AND (`!targetBinaryVersion` OR `targetBinaryVersion === currentBinaryVersion`).
     - If found AND `latestOta.versionCode > currentOtaCode`:
       -> Return `updateType: "OTA"` + Presigned GET URL for the `.zip`.
  4. Otherwise:
     -> Return `updateType: "NONE"`.

- **Response Example (`200 OK`)**:
```json
{
  "appId": "app_8f3a91c2",
  "appName": "Mi App de Notas",
  "updateType": "OTA",
  "isMandatory": false,
  "release": {
    "releaseId": "2026-12-16T20:15:00.000Z#rel_a1b2c3",
    "type": "OTA",
    "versionName": "1.0.1-ota",
    "versionCode": 2,
    "targetBinaryVersion": "1.0.0",
    "changelog": "Nuevo banner de bienvenida y corrección de colores",
    "fileName": "bundle.zip",
    "fileSizeBytes": 148200,
    "downloadUrl": "https://shipapk-storage...s3.us-east-2.amazonaws.com/...",
    "createdAt": "2026-12-16T20:15:00.000Z"
  }
}
```
When no update is available:
```json
{
  "appId": "app_8f3a91c2",
  "appName": "Mi App de Notas",
  "updateType": "NONE",
  "isMandatory": false,
  "release": null
}
```

---

## 6. Developer Integration Snippet (Shown Inside Dashboard)

ShipAPK intentionally stays **framework-agnostic**. Inside the Developer Dashboard, each app displays a copy-pasteable integration card showing:
- `App ID`
- `Endpoint URL`: `https://<api-id>.execute-api.us-east-2.amazonaws.com/v1/apps/{appId}/check-update`
- `x-api-key` header usage
- Ready-to-copy snippets for **curl**, **Flutter (Dart)**, and **React Native (TypeScript)**.
