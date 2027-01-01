import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import { portalQuestionReportSchema } from "@scientica/contracts";
import { getPortalPrincipal } from "@/lib/portal-session";

export async function POST(request: NextRequest) {
  const principal = await getPortalPrincipal();
  if (principal?.kind !== "student") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await request.json();
  const parsed = portalQuestionReportSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid question report" }, { status: 400 });
  if (!process.env.DATABASE_POOLER_URL) return NextResponse.json({ error: "Report unavailable" }, { status: 503 });
  const pool = new Pool({ connectionString: process.env.DATABASE_POOLER_URL });
  try {
    const eligible = await pool.query(`
      SELECT 1
      FROM exam_attempt_answers eaa
      JOIN exam_attempts ea ON ea.id = eaa.exam_attempt_id
      JOIN exam_set_questions esq ON esq.id = eaa.exam_set_question_id
      WHERE ea.student_id = $1
        AND esq.question_id = $2
        AND ($3::text IS NULL OR ea.exam_id::text = $3)
      LIMIT 1
    `, [principal.studentId, parsed.data.questionId, parsed.data.examId ?? null]);
    if (eligible.rowCount !== 1) return NextResponse.json({ error: "Out-of-scope question report" }, { status: 403 });
    await pool.query(`
      INSERT INTO question_reports(question_id, exam_id, student_id, reason_type, note)
      SELECT $1, $2::bigint, $3, $4, $5
      WHERE NOT EXISTS (
        SELECT 1 FROM question_reports qr
        WHERE qr.question_id = $1 AND qr.student_id = $3
      )
    `, [
      parsed.data.questionId,
      parsed.data.examId ?? null,
      principal.studentId,
      parsed.data.reasonType,
      parsed.data.note,
    ]);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Question report failed" }, { status: 503 });
  } finally {
    await pool.end();
  }
}
