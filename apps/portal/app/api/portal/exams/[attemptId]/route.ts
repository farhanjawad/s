import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import { getPortalPrincipal, requirePortalAttemptScope } from "@/lib/portal-session";
import { projectLiveSnapshot } from "@/lib/live-exam";

export async function GET(request: NextRequest, context: { params: Promise<{ attemptId: string }> }) {
  const principal = await getPortalPrincipal();
  if (principal?.kind !== "student") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { attemptId } = await context.params;
  if (!await requirePortalAttemptScope(principal.studentId, attemptId, principal.sessionToken)) {
    return NextResponse.json({ error: "Forbidden attempt scope" }, { status: 403 });
  }
  if (!process.env.DATABASE_POOLER_URL) return NextResponse.json({ error: "Exam unavailable" }, { status: 503 });
  const pool = new Pool({ connectionString: process.env.DATABASE_POOLER_URL });
  try {
    const attempt = await pool.query(`
      SELECT ea.started_at::text, ea.deadline_at::text, e.starts_at::text, e.ends_at::text
      FROM exam_attempts ea JOIN exams e ON e.id = ea.exam_id
      WHERE ea.id = $1 AND ea.student_id = $2 AND ea.status = 'in_progress'
    `, [attemptId, principal.studentId]);
    if (attempt.rowCount !== 1) return NextResponse.json({ error: "Exam attempt unavailable" }, { status: 409 });
    const now = Date.now();
    const startsAt = attempt.rows[0].starts_at ? Date.parse(attempt.rows[0].starts_at) : now;
    const endsAt = attempt.rows[0].ends_at ? Date.parse(attempt.rows[0].ends_at) : now;
    if (now < startsAt) return NextResponse.json({ error: "Exam has not started" }, { status: 409 });
    if (now >= endsAt) return NextResponse.json({ error: "Exam window has ended" }, { status: 409 });
    const questions = await pool.query(`
      SELECT esq.question_id::text AS question_id, esq.position, esq.snapshot
      FROM exam_attempts ea
      JOIN exam_set_questions esq ON esq.exam_set_id = ea.exam_set_id
      WHERE ea.id = $1 AND ea.student_id = $2
      ORDER BY esq.position
    `, [attemptId, principal.studentId]);
    return NextResponse.json({
      attemptId,
      sessionToken: principal.sessionToken,
      startedAt: attempt.rows[0].started_at,
      deadlineAt: attempt.rows[0].deadline_at ?? attempt.rows[0].ends_at,
      questions: questions.rows.map(row => projectLiveSnapshot(row.snapshot, row.question_id, row.position)),
    }, { headers: { "cache-control": "private, no-store" } });
  } finally {
    await pool.end();
  }
}
