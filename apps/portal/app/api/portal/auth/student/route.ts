import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import { portalStudentLoginSchema } from "@scientica/contracts";
import { encodePortalPrincipal } from "@/lib/portal-session";
import { consumePortalLoginAttempt } from "@/lib/portal-auth";

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const parsed = portalStudentLoginSchema.safeParse({
    registrationNo: form.get("registrationNo"),
    rollNo: form.get("rollNo"),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid portal credentials" }, { status: 400 });
  }

  if (!process.env.DATABASE_POOLER_URL
    || (process.env.NODE_ENV === "production" && !process.env.PORTAL_SESSION_SECRET)) {
    return NextResponse.json({ error: "Portal authentication is not configured" }, { status: 503 });
  }

  const ipAddress = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    ?? request.headers.get("x-real-ip")
    ?? "unknown";
  let withinLimit: boolean;
  try {
    withinLimit = await consumePortalLoginAttempt(
      `${parsed.data.registrationNo}:${parsed.data.rollNo}`,
      ipAddress,
    );
  } catch {
    return NextResponse.json({ error: "Portal authentication is temporarily unavailable" }, { status: 503 });
  }
  if (!withinLimit) {
    return NextResponse.json({ error: "Too many login attempts. Try again later." }, { status: 429 });
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_POOLER_URL });
  try {
    const result = await pool.query(
      `SELECT s.id
       FROM students s
       WHERE s.registration_no = $1 AND s.roll_no = $2 AND s.status = 'active'`,
      [parsed.data.registrationNo, parsed.data.rollNo],
    );
    if (result.rowCount !== 1) {
      return NextResponse.json({ error: "Invalid portal credentials" }, { status: 401 });
    }
    const student = result.rows[0] as { id: string };
    const sessionToken = crypto.randomUUID();
    const cookie = encodePortalPrincipal({ kind: "student", studentId: student.id, sessionToken });
    const response = NextResponse.redirect(new URL("/dashboard", request.url));
    response.cookies.set("scientica_portal_session", cookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });
    return response;
  } finally {
    await pool.end();
  }
}
