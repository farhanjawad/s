import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import { portalGuardianLoginSchema } from "@scientica/contracts";
import { consumePortalLoginAttempt, verifySha256Password } from "@/lib/portal-auth";
import { encodePortalPrincipal } from "@/lib/portal-session";

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const parsed = portalGuardianLoginSchema.safeParse({
    phone: form.get("phone"),
    password: form.get("password"),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid guardian credentials" }, { status: 400 });
  }
  if (!process.env.DATABASE_POOLER_URL || !process.env.PORTAL_SESSION_SECRET) {
    return NextResponse.json({ error: "Guardian authentication is not configured" }, { status: 503 });
  }

  const ipAddress = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    ?? request.headers.get("x-real-ip")
    ?? "unknown";
  let withinLimit: boolean;
  try {
    withinLimit = await consumePortalLoginAttempt(`guardian:${parsed.data.phone}`, ipAddress);
  } catch {
    return NextResponse.json({ error: "Guardian authentication is temporarily unavailable" }, { status: 503 });
  }
  if (!withinLimit) {
    return NextResponse.json({ error: "Too many login attempts. Try again later." }, { status: 429 });
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_POOLER_URL });
  try {
    const result = await pool.query(`
      SELECT g.id, ga.password_hash
      FROM guardians g
      JOIN guardian_auth ga ON ga.guardian_id = g.id
      WHERE g.phone = $1
    `, [parsed.data.phone]);
    if (result.rowCount !== 1) {
      return NextResponse.json({ error: "Invalid guardian credentials" }, { status: 401 });
    }
    const guardian = result.rows[0] as { id: string; password_hash: string };
    if (!verifySha256Password(parsed.data.password, guardian.password_hash)) {
      return NextResponse.json({ error: "Invalid guardian credentials" }, { status: 401 });
    }

    const links = await pool.query(`
      SELECT gs.student_id::text
      FROM guardian_student gs
      JOIN students s ON s.id = gs.student_id
      WHERE gs.guardian_id = $1
        AND gs.verified_at IS NOT NULL
        AND s.status = 'active'
      ORDER BY gs.is_primary DESC, gs.student_id
      LIMIT 1
    `, [guardian.id]);
    const selectedChildId = links.rows[0]?.student_id ?? null;
    const response = NextResponse.redirect(new URL("/guardian", request.url));
    response.cookies.set("scientica_portal_session", encodePortalPrincipal({
      kind: "guardian",
      guardianId: guardian.id,
      selectedChildId,
    }), {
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
