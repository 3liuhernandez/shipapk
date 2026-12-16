# MEMORY.md — ShipAPK Living Project Memory

> **Purpose**: Single source of truth for verified environment details, deployed AWS resource IDs/URLs, architectural decisions, progress, and gotchas. Update this file whenever infrastructure changes or a phase completes.

- **Last Updated**: 2026-12-16
- **Current Phase**: Phase 0 — Foundation & Documentation (Ready for Phase 1: AWS Infrastructure)

---

## 1. Verified Local Environment
- **OS / Shell**: Windows 10/11 (`pwsh`)
- **Workspace Root**: `c:\www\codigo-facilito\courses\Bootcamp AWS desde cero\cf-aws-hackathon`
- **Git Status**: Not initialized yet (`git` is installed at `C:\Program Files\Git\cmd\git.exe`)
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
*(Populate immediately after `cdk deploy`)*

| Resource | Logical Purpose | Name / ID / URL | Status |
| :--- | :--- | :--- | :--- |
| CloudFormation Stack | Main ShipAPK backend stack | `ShipApkStack` (planned) | Pending |
| AWS Region | Deployment region | `us-east-2` | Confirmed |
| S3 Storage Bucket | APKs, OTA zips, icons, screenshots | TBD | Pending |
| DynamoDB Apps Table | App profiles, slugs, API key hashes | `ShipApkApps` (planned) | Pending |
| DynamoDB Releases Table | Binary & OTA release versions | `ShipApkReleases` (planned) | Pending |
| Cognito User Pool | Developer authentication | TBD | Pending |
| Cognito App Client | Frontend SPA auth client | TBD | Pending |
| API Gateway HTTP API | REST API endpoint | TBD | Pending |
| Frontend Hosting URL | Dashboard & Public Store | TBD | Pending |

---

## 4. Phase Progress Tracker
- [x] **Phase 0**: Project analysis, AWS environment audit, `AGENTS.md`, `MEMORY.md`, `docs/architecture.md`, `docs/roadmap.md`, `.gitignore`
- [ ] **Phase 1**: AWS Infrastructure (`infra/` CDK stack) & initial deploy to `us-east-2`
- [ ] **Phase 2**: Backend Lambdas (`backend/`) + end-to-end API smoke test
- [ ] **Phase 3**: Frontend Web App (`frontend/` React + Vite + Tailwind) + deploy
- [ ] **Phase 4**: Mobile Demo App (`mobile-demo/`) demonstrating `NONE` -> `OTA` -> `BINARY`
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

## 6. Pending User Decisions (Confirm Before Phase 1/3/4)
1. **Frontend Hosting**: Deploy React SPA via **S3 + CloudFront inside the same CDK stack** (recommended: 1-command deploy, zero extra setup) vs **AWS Amplify Hosting**?
2. **Mobile Demo Framework**: Build `mobile-demo/` in **Flutter** (SDK already installed locally!) vs **React Native / Expo**?
3. **Git Repo**: Initialize `git init` in the project root now?

---

## 7. Known Gotchas & Troubleshooting Notes
- **Profile Mismatch in Original Notes**: `docs/mvp-context.md` mentioned `aws-user3548` and pre-existing `shipapk-storage-3548` / `ShipApkApps` / `ShipApkReleases`. Verified via CLI that those do NOT exist yet and the real active profile is `iuser` / `default` (`user3548`) in `us-east-2`.
- **SCP in `us-east-1`**: Any AWS command omitting `--region us-east-2` under profile `iuser` will fail or default wrongly; always pass `--region us-east-2` or set `AWS_DEFAULT_REGION=us-east-2`.
