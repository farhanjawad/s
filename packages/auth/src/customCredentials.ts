import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;

export function hashCustomCredential(secret: string): string {
  const normalized = secret.trim();
  if (!normalized) {
    throw new Error("Credential secret is required");
  }
  const salt = randomBytes(16);
  const digest = scryptSync(normalized, salt, KEY_LENGTH);
  return `${salt.toString("base64")}$${digest.toString("base64")}`;
}

export function verifyCustomCredential(secret: string, encoded: string): boolean {
  try {
    const separator = encoded.indexOf("$");
    if (separator < 1) {
      return false;
    }
    const salt = Buffer.from(encoded.slice(0, separator), "base64");
    const expected = Buffer.from(encoded.slice(separator + 1), "base64");
    const actual = scryptSync(secret, salt, KEY_LENGTH);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}
