import { Redis } from "@upstash/redis";
import type { ExamAnswerState } from "./exam-domain";

function getRedis(): Redis | null {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) return null;
  return new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  });
}

export async function saveAnswerBatch(attemptId: string, sessionToken: string, answers: ExamAnswerState[]) {
  const redis = getRedis();
  if (!redis) throw new Error("Redis autosave is not configured");
  const key = `portal:exam:${attemptId}:autosave`;
  const result = await redis.set(key, {
    sessionToken,
    answers,
    acknowledgedAt: new Date().toISOString(),
  });
  if (result !== "OK") throw new Error("Redis autosave acknowledgment failed");
  return { key, acknowledgedAt: new Date().toISOString(), pending: false };
}

export async function getPendingAnswerBatch(attemptId: string): Promise<{ sessionToken: string; answers: ExamAnswerState[] } | null> {
  const redis = getRedis();
  if (!redis) return null;
  return await redis.get(`portal:exam:${attemptId}:autosave`) as { sessionToken: string; answers: ExamAnswerState[] } | null;
}
