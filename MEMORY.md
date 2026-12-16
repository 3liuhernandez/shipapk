# MEMORY.md — ShipAPK Living Project Memory

> **Purpose**: Single source of truth for verified environment details, deployed AWS resource IDs/URLs, architectural decisions, progress, and gotchas. Update this file whenever infrastructure changes or a phase completes.

- **Last Updated**: 2026-12-16
- **Current Phase**: Phase 5 — Demo Rehearsal & Pitch (Full AWS Stack, Backend, Frontend & Mobile Demo built and deployed in `us-east-2`)

---

## 1. Verified Local Environment
- **OS / Shell**: Windows 10/11 (`pwsh`)
- **Workspace Root**: `c:\www\codigo-facilito\courses\Bootcamp AWS desde cero\cf-aws-hackathon`
- **Git Status**: Initialized (`main` branch, initial commit `8ab2106`)
- **Installed Tooling**:
  - Node.js `v22.13.1` / npm `11.21.1` / pnpm / npx
  - AWS CLI `2.43.7`
  - AWS CDK CLI (`cdk`) — installed globally via npm
  - Flutter SDK (`C:\flutter\bin\flutter.bat`) — installed locally
  - AWS SAM CLI — NOT installed (using AWS CDK instead)

---

## 2. Verified AWS Account State
- **Account ID**: `233020277180`
- **IAM User**: `arn:aws:iam::233020277180:user/user3548`
- **Active CLI Profiles**:
  - `default` -> `user3548`, `region = us-east-2` (from `~/.aws/config`)
  - `iuser` -> `user3548`, `region = <not set>` (currently active via `AWS_PROFILE` / `AWS_DEFAULT_PROFILE` env vars)
- **Region & SCP Constraint**:
  - Organization SCP `p-ayzgf8al` **explicitly denies `us-east-1`**.
  - **`us-east-2` (Ohio)** is allowed and operational.
- **Pre-existing Resources in `us-east-2`**:
  - CloudFormation Stack: `CDKToolkit` (CDK v2 already bootstrapped!)
  - S3 Bucket: `cdk-hnb659fds-assets-233020277180-us-east-2`
  - DynamoDB / Cognito / Lambda / API Gateway: Empty (ready for clean CDK deployment)

---

## 3. Deployed ShipAPK Resources Registry

| Resource | Logical Purpose | Name / ID / URL | Status |
| :--- | :--- | :--- | :--- |
| CloudFormation Stack | Main ShipAPK serverless stack | `ShipApkStack` | Active |
| AWS Region | Deployment region | `us-east-2` | Active |
| S3 Storage Bucket | APKs, OTA zips, icons, screenshots | `shipapkstack-storagebucket19db2ff8-file2ybsms1q` | Active |
| DynamoDB Apps Table | App profiles, slugs, API key hashes | `ShipApkApps` (`SlugIndex`, `OwnerIndex`) | Active |
| DynamoDB Releases Table | Binary & OTA release versions | `ShipApkReleases` | Active |
| Cognito User Pool | Developer authentication | `us-east-2_UiMjtLNNL` | Active |
| Cognito App Client | Frontend SPA auth client | `7ljo7dlko6mohqkn8ja4n30e0m` | Active |
| API Gateway HTTP API | REST API endpoint | `https://7a138y5tj0.execute-api.us-east-2.amazonaws.com` | Active |
| Frontend S3 Bucket | Static React SPA bucket | `shipapkstack-frontendbucketefe2e19c-bes9toppkuga` | Active |
| CloudFront Distribution | HTTPS CDN for Frontend SPA | `E274IDKRJAQN1B` | Active |
| Frontend Hosting URL | Dashboard & Public Store | `https://d1ax0zq42x4j3y.cloudfront.net` | Active |

---

## 4. Phase Progress Tracker
- [x] **Phase 0**: Project analysis, AWS environment audit, `AGENTS.md`, `MEMORY.md`, `docs/architecture.md`, `docs/roadmap.md`, `.gitignore`
- [x] **Phase 1**: AWS Infrastructure (`infra/` CDK stack) deployed to `us-east-2` (70/70 resources created)
- [x] **Phase 2**: Backend Lambdas (`backend/`) + end-to-end live AWS API smoke test (10/10 PASS)
- [x] **Phase 3**: Frontend Web App (`frontend/` React + Vite + Tailwind) built and deployed to S3 + CloudFront (`https://d1ax0zq42x4j3y.cloudfront.net`)
- [x] **Phase 4**: Mobile Demo App (`mobile-demo/` React Native / Expo) + `demo-assets/` ready to test `NONE -> OTA -> BINARY`
- [ ] **Phase 5**: Full demo rehearsal, backup video recording, and hackathon pitch prep

---

## 5. Architectural Decisions Log (ADRs)
| Date | Decision | Rationale |
| :--- | :--- | :--- |
| 2026-12-16 | Target `us-east-2` exclusively | Org SCP blocks `us-east-1`; `CDKToolkit` is already bootstrapped in `us-east-2`. |
| 2026-12-16 | Use AWS CDK v2 (TypeScript) for IaC | CDK CLI is installed, `CDKToolkit` is ready, and IaC makes hackathon deployments reproducible and judge-friendly. |
| 2026-12-16 | Custom agnostic update contract (`BINARY` + `OTA`) | Works for both Flutter and React Native without reimplementing Expo Updates protocol. |
| 2026-12-16 | Direct S3 Presigned URLs for uploads & downloads | Avoids Lambda 6 MB payload limit, improves speed, and showcases AWS serverless best practices. |
| 2026-12-16 | Separate Cognito (devs) vs `x-api-key` SHA-256 (apps) | Isolates credentials per app; leaking/rotating one app's key never affects other apps or dev login. |

---

## 6. Confirmed User Decisions
1. **Frontend Hosting**: 100% AWS Cloud inside CDK (checking CloudFront vs S3 Website / Amplify in `us-east-2`).
2. **Mobile Demo Framework**: **React Native / Expo** (easiest to test live during demo).
3. **Git Repo**: Initialized on `main` branch; commit cleanly at every milestone.

---

## 7. Known Gotchas & Troubleshooting Notes
- **Profile Mismatch in Original Notes**: `docs/mvp-context.md` mentioned `aws-user3548` and pre-existing `shipapk-storage-3548` / `ShipApkApps` / `ShipApkReleases`. Verified via CLI that those do NOT exist yet and the real active profile is `iuser` / `default` (`user3548`) in `us-east-2`.
- **SCP in `us-east-1`**: Any AWS command omitting `--region us-east-2` under profile `iuser` will fail or default wrongly; always pass `--region us-east-2` or set `AWS_DEFAULT_REGION=us-east-2`.
