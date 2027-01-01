import { createHmac, timingSafeEqual } from "node:crypto";

export type PortalPrincipal =
  | { kind: "student"; studentId: string; sessionToken: string }
  | { kind: "guardian"; guardianId: string; selectedChildId: string | null };

export function encodePortalPrincipal(principal: PortalPrincipal): string {
  const secret = process.env.PORTAL_SESSION_SECRET
    ?? (process.env.NODE_ENV !== "production" ? "development-only-portal-session-secret" : undefined);
  if (!secret) throw new Error("PORTAL_SESSION_SECRET is required");
  const payload = Buffer.from(JSON.stringify(principal), "utf8").toString("base64url");
  const signature = createHmac("sha256", secret).update(payload).digest();
  return `${payload}.${signature.toString("base64url")}`;
}

export function decodePortalPrincipal(cookieValue: string): PortalPrincipal | null {
  const secret = process.env.PORTAL_SESSION_SECRET
    ?? (process.env.NODE_ENV !== "production" ? "development-only-portal-session-secret" : undefined);
  if (!secret) return null;
  const separator = cookieValue.lastIndexOf(".");
  if (separator < 1) return null;
  const payload = cookieValue.slice(0, separator);
  const supplied = cookieValue.slice(separator + 1);
  const expected = createHmac("sha256", secret).update(payload).digest();
  const suppliedBuffer = Buffer.from(supplied, "base64url");
  if (suppliedBuffer.length !== expected.length || !timingSafeEqual(suppliedBuffer, expected)) return null;
  try {
    const principal = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as PortalPrincipal;
    if (principal.kind === "student") {
      return typeof principal.studentId === "string" && typeof principal.sessionToken === "string" ? principal : null;
    }
    if (principal.kind === "guardian") {
      return typeof principal.guardianId === "string"
        && (principal.selectedChildId === null || typeof principal.selectedChildId === "string")
        ? principal
        : null;
    }
  } catch {
    return null;
  }
  return null;
}
