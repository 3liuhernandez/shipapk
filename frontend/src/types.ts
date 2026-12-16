export type ReleaseType = "BINARY" | "OTA";
export type UploadPurpose = "icon" | "screenshot" | "binary" | "ota";
export type UpdateDecision = "NONE" | "OTA" | "BINARY";

export interface ShipApp {
  appId: string;
  slug: string;
  ownerId: string;
  ownerName: string;
  name: string;
  shortDescription: string;
  longDescription: string;
  benefits: string[];
  iconKey?: string;
  iconUrl?: string;
  screenshotKeys: string[];
  screenshotUrls?: string[];
  apiKeyPrefix?: string;
  latestBinaryVersion?: string;
  latestBinaryCode?: number;
  latestOtaVersion?: string;
  latestOtaCode?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ShipRelease {
  appId: string;
  releaseId: string;
  type: ReleaseType;
  versionName: string;
  versionCode: number;
  targetBinaryVersion?: string;
  changelog: string;
  s3Key: string;
  fileName: string;
  fileSizeBytes?: number;
  isMandatory: boolean;
  downloadUrl?: string;
  createdAt: string;
}

export interface UpdateCheckResult {
  appId: string;
  appName: string;
  updateType: UpdateDecision;
  isMandatory: boolean;
  release: ShipRelease | null;
}
