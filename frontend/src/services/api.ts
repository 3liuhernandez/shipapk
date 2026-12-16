import { APP_CONFIG } from "./config";
import { getStoredSession } from "./auth";
import type { ReleaseType, ShipApp, ShipRelease, UpdateCheckResult, UploadPurpose } from "../types";

async function request<T>(path: string, options: RequestInit = {}, authenticated = false): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };

  if (authenticated) {
    const session = getStoredSession();
    if (!session) {
      throw new Error("Tu sesion expiro. Inicia sesion nuevamente.");
    }
    headers.Authorization = `Bearer ${session.idToken}`;
  }

  const res = await fetch(`${APP_CONFIG.apiUrl}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Error HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  // Public
  listPublicApps: () => request<{ apps: ShipApp[] }>("/public/apps"),

  getPublicApp: (slug: string) =>
    request<{ app: ShipApp; latestBinary: ShipRelease | null; releases: ShipRelease[] }>(
      `/public/apps/${encodeURIComponent(slug)}`
    ),

  checkUpdate: (
    appId: string,
    apiKey: string,
    params: { currentBinaryCode: number; currentBinaryVersion: string; currentOtaCode: number }
  ) => {
    const qs = new URLSearchParams({
      currentBinaryCode: String(params.currentBinaryCode),
      currentBinaryVersion: params.currentBinaryVersion,
      currentOtaCode: String(params.currentOtaCode),
    });
    return request<UpdateCheckResult>(`/v1/apps/${encodeURIComponent(appId)}/check-update?${qs}`, {
      headers: { "x-api-key": apiKey },
    });
  },

  // Developer Authenticated
  listMyApps: () => request<{ apps: ShipApp[] }>("/apps", {}, true),

  createApp: (payload: {
    name: string;
    slug?: string;
    shortDescription?: string;
    longDescription?: string;
    benefits?: string[];
    ownerName?: string;
  }) =>
    request<{ app: ShipApp; apiKey: string }>(
      "/apps",
      { method: "POST", body: JSON.stringify(payload) },
      true
    ),

  getMyApp: (appId: string) =>
    request<{ app: ShipApp; releases: ShipRelease[] }>(`/apps/${encodeURIComponent(appId)}`, {}, true),

  updateApp: (
    appId: string,
    payload: {
      name?: string;
      slug?: string;
      shortDescription?: string;
      longDescription?: string;
      benefits?: string[];
      ownerName?: string;
      iconKey?: string;
      screenshotKeys?: string[];
    }
  ) =>
    request<{ app: ShipApp }>(
      `/apps/${encodeURIComponent(appId)}`,
      { method: "PUT", body: JSON.stringify(payload) },
      true
    ),

  deleteApp: (appId: string) =>
    request<{ deleted: boolean }>(`/apps/${encodeURIComponent(appId)}`, { method: "DELETE" }, true),

  rotateKey: (appId: string) =>
    request<{ appId: string; apiKey: string; apiKeyPrefix: string }>(
      `/apps/${encodeURIComponent(appId)}/rotate-key`,
      { method: "POST" },
      true
    ),

  getUploadUrl: (
    appId: string,
    payload: { purpose: UploadPurpose; fileName: string; contentType: string; versionName?: string }
  ) =>
    request<{ uploadUrl: string; s3Key: string; contentType: string; expiresIn: number }>(
      `/apps/${encodeURIComponent(appId)}/upload-url`,
      { method: "POST", body: JSON.stringify(payload) },
      true
    ),

  createRelease: (
    appId: string,
    payload: {
      type: ReleaseType;
      versionName: string;
      versionCode: number;
      targetBinaryVersion?: string;
      changelog: string;
      s3Key: string;
      fileName: string;
      fileSizeBytes?: number;
      isMandatory?: boolean;
    }
  ) =>
    request<{ release: ShipRelease }>(
      `/apps/${encodeURIComponent(appId)}/releases`,
      { method: "POST", body: JSON.stringify(payload) },
      true
    ),
};

export function uploadFileToS3(
  uploadUrl: string,
  file: File,
  contentType: string,
  onProgress?: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl, true);
    xhr.setRequestHeader("Content-Type", contentType);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(new Error(`Error subiendo archivo a S3 (HTTP ${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error("Error de red al subir el archivo a Amazon S3."));
    xhr.send(file);
  });
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return "-";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
