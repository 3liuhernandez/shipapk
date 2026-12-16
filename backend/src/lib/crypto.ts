import crypto from "node:crypto";

export function generateAppId(): string {
  return `app_${crypto.randomBytes(5).toString("hex")}`;
}

export function generateApiKey(): { rawKey: string; hash: string; prefix: string } {
  const secret = crypto.randomBytes(20).toString("hex");
  const rawKey = `sk_live_${secret}`;
  const hash = hashApiKey(rawKey);
  const prefix = rawKey.slice(0, 14);
  return { rawKey, hash, prefix };
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHash("sha256").update(rawKey).digest("hex");
}

export function verifyApiKey(rawKey: string, expectedHash: string): boolean {
  const actualHash = hashApiKey(rawKey);
  const actualBuf = Buffer.from(actualHash, "hex");
  const expectedBuf = Buffer.from(expectedHash, "hex");
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function generateReleaseId(timestampIso: string): string {
  const suffix = crypto.randomBytes(4).toString("hex");
  return `${timestampIso}#rel_${suffix}`;
}

export function slugify(input: string): string {
  const base = input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || `app-${crypto.randomBytes(3).toString("hex")}`;
}

export function sanitizeFileName(fileName: string): string {
  const cleaned = fileName
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 100);
  return cleaned || "file.bin";
}
