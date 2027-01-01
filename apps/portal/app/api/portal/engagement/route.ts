import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import { portalInquirySchema, replySchema } from "@scientica/contracts";
import { getPortalPrincipal, requirePortalGuardianChild } from "@/lib/portal-session";
import { getPortalEngagement } from "@/lib/portal-engagement";

export async function GET(_request: NextRequest) {
  const principal = await getPortalPrincipal();
  if (!principal || principal.kind === "student" && !principal.studentId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    return NextResponse.json(await getPortalEngagement(principal));
  } catch {
    return NextResponse.json({ error: "Engagement unavailable" }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const principal = await getPortalPrincipal();
  if (!principal) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const form = await request.formData();
  const action = String(form.get("action") ?? "");
  if (!process.env.DATABASE_POOLER_URL) return NextResponse.json({ error: "Engagement unavailable" }, { status: 503 });
  const pool = new Pool({ connectionString: process.env.DATABASE_POOLER_URL });
  try {
    if (action === "qa") {
      const parsed = replySchema.safeParse({
        contextId: String(form.get("threadId") ?? ""),
        bodyMd: String(form.get("bodyMd") ?? ""),
      });
      if (!parsed.success) return NextResponse.json({ error: "Invalid Q&A message" }, { status: 400 });
      const studentId = principal.kind === "student"
        ? principal.studentId
        : principal.selectedChildId;
      if (!studentId) return NextResponse.json({ error: "A child must be selected" }, { status: 403 });
      if (principal.kind === "guardian" && !await requirePortalGuardianChild(principal.guardianId, studentId)) {
        return NextResponse.json({ error: "Forbidden child scope" }, { status: 403 });
      }
      const inserted = await pool.query(`
        INSERT INTO qa_messages(thread_id, author_id, body_md)
        SELECT qt.id, $2, $3
        FROM qa_threads qt
        JOIN enrollments e ON e.course_id = qt.course_id
        WHERE qt.id = $1 AND e.student_id = $4 AND e.status = 'active'
        RETURNING id
      `, [parsed.data.contextId, principal.kind === "student" ? principal.studentId : principal.guardianId, parsed.data.bodyMd, studentId]);
      if (inserted.rowCount !== 1) return NextResponse.json({ error: "Forbidden thread scope" }, { status: 403 });
      return NextResponse.json({ ok: true });
    }
    if (action === "inquiry") {
      const parsed = portalInquirySchema.safeParse({
        studentId: String(form.get("studentId") ?? ""),
        subject: String(form.get("subject") ?? ""),
        bodyMd: String(form.get("bodyMd") ?? ""),
      });
      if (!parsed.success) return NextResponse.json({ error: "Invalid inquiry" }, { status: 400 });
      const studentId = principal.kind === "student" ? principal.studentId : principal.selectedChildId;
      if (!studentId || parsed.data.studentId !== studentId) {
        return NextResponse.json({ error: "Forbidden student scope" }, { status: 403 });
      }
      if (principal.kind === "guardian" && !await requirePortalGuardianChild(principal.guardianId, studentId)) {
        return NextResponse.json({ error: "Forbidden child scope" }, { status: 403 });
      }
      await pool.query(`
        INSERT INTO inquiries(student_id, guardian_id, subject, body_md)
        VALUES($1,$2,$3,$4)
      `, [
        studentId,
        principal.kind === "guardian" ? principal.guardianId : null,
        parsed.data.subject,
        parsed.data.bodyMd,
      ]);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Unknown engagement action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Engagement action failed" }, { status: 503 });
  } finally {
    await pool.end();
  }
}
