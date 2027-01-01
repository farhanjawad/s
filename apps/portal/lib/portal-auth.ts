import { createHash as createCryptoHash } from "node:crypto";
import { timingSafeEqual } from "node:crypto";
import { Redis } from "@upstash/redis";

const inMemoryAttempts = new Map<string, { count: number; expiresAt: number }>();

export async function consumePortalLoginAttempt(identity: string, ipAddress: string): Promise<boolean> {
  const key = `portal:login:${createHash(identity)}:${createHash(ipAddress)}`;
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (redisUrl && redisToken) {
    const redis = new Redis({ url: redisUrl, token: redisToken });
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, 15 * 60);
    return count <= 10;
  }

  const now = Date.now();
  const current = inMemoryAttempts.get(key);
  if (!current || current.expiresAt <= now) {
    inMemoryAttempts.set(key, { count: 1, expiresAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (current.count >= 10) return false;
  current.count += 1;
  return true;
}

function createHash(value: string): string {
  return createCryptoHash("sha256").update(value).digest("hex");
}

export function verifySha256Password(password: string, storedHash: string): boolean {
  if (!storedHash.startsWith("sha256:")) return false;
  const supplied = createCryptoHash("sha256").update(password).digest();
  const stored = Buffer.from(storedHash.slice("sha256:".length), "hex");
  return stored.length === supplied.length && timingSafeEqual(supplied, stored);
}
