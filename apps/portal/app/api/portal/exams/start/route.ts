import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import { getPortalPrincipal } from "@/lib/portal-session";
import { evaluateExamWindow } from "@/lib/exam-domain";

export async function POST(request: NextRequest) {
  const principal = await getPortalPrincipal();
  if (principal?.kind !== "student") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  let body: { attemptId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid exam request" }, { status: 400 });
  }
  if (!body.attemptId || !process.env.DATABASE_POOLER_URL) {
    return NextResponse.json({ error: "Exam start unavailable" }, { status: 503 });
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_POOLER_URL });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(`
      SELECT ea.id, ea.student_id::text, ea.status, ea.started_at::text,
             ea.deadline_at::text, ea.active_session_id, e.starts_at::text, e.ends_at::text
      FROM exam_attempts ea
      JOIN exams e ON e.id = ea.exam_id
      WHERE ea.id = $1
        AND ea.student_id = $2
      FOR UPDATE OF ea
    `, [body.attemptId, principal.studentId]);
    if (result.rowCount !== 1) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Forbidden attempt scope" }, { status: 403 });
    }
    const attempt = result.rows[0] as {
      id: string;
      status: string;
      started_at: string | null;
      deadline_at: string | null;
      active_session_id: string | null;
      starts_at: string | null;
      ends_at: string | null;
    };
    if (attempt.status !== "in_progress") {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Exam attempt is not active" }, { status: 409 });
    }
    const windowState = evaluateExamWindow(new Date(), attempt.starts_at, attempt.ends_at);
    if (windowState === "before_window") {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Exam has not started", startsAt: attempt.starts_at }, { status: 409 });
    }
    if (windowState === "after_window") {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Exam window has ended", endsAt: attempt.ends_at }, { status: 409 });
    }
    if (attempt.active_session_id && attempt.active_session_id !== principal.sessionToken) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Competing exam session" }, { status: 409 });
    }
    const updated = await client.query(`
      UPDATE exam_attempts
      SET active_session_id = $1,
          started_at = COALESCE(started_at, now()),
          deadline_at = COALESCE(deadline_at, $2),
          session_token = COALESCE(session_token, $1)
      WHERE id = $3
      RETURNING started_at::text, deadline_at::text
    `, [principal.sessionToken, attempt.ends_at ?? null, attempt.id]);
    await client.query("COMMIT");
    return NextResponse.json({
      attemptId: attempt.id,
      sessionToken: principal.sessionToken,
      startedAt: updated.rows[0].started_at,
      deadlineAt: updated.rows[0].deadline_at,
    });
  } catch {
    await client.query("ROLLBACK").catch(() => undefined);
    return NextResponse.json({ error: "Exam start unavailable" }, { status: 503 });
  } finally {
    client.release();
    await pool.end();
  }
}
