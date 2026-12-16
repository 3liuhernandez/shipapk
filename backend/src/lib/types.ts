export type ReleaseType = "BINARY" | "OTA";
export type UploadPurpose = "icon" | "screenshot" | "binary" | "ota";
export type UpdateDecision = "NONE" | "OTA" | "BINARY";

export interface AppRecord {
  appId: string;
  slug: string;
  ownerId: string;
  ownerName: string;
  name: string;
  shortDescription: string;
  longDescription: string;
  benefits: string[];
  iconKey?: string;
  screenshotKeys: string[];
  apiKeyHash: string;
  apiKeyPrefix: string;
  latestBinaryVersion?: string;
  latestBinaryCode?: number;
  latestOtaVersion?: string;
  latestOtaCode?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ReleaseRecord {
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
  createdAt: string;
}

export interface SanitizedApp extends Omit<AppRecord, "apiKeyHash"> {
  iconUrl?: string;
  screenshotUrls?: string[];
}

export interface ReleaseWithUrl extends ReleaseRecord {
  downloadUrl?: string;
}
