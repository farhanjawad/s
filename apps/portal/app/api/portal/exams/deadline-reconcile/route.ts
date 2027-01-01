import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import { getPendingAnswerBatch } from "@/lib/autosave";

export async function POST(request: NextRequest) {
  const body = await request.json() as { attemptId?: string; eventKey?: string };
  if (!body.attemptId || !body.eventKey || !process.env.DATABASE_POOLER_URL) {
    return NextResponse.json({ error: "Invalid reconciliation request" }, { status: 400 });
  }
  const pool = new Pool({ connectionString: process.env.DATABASE_POOLER_URL });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const attempt = await client.query(`
      SELECT ea.id, ea.status, ea.session_token
      FROM exam_attempts ea JOIN exams e ON e.id = ea.exam_id
      WHERE ea.id = $1
      FOR UPDATE OF ea
    `, [body.attemptId]);
    if (attempt.rowCount !== 1) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }
    if (attempt.rows[0].status !== "in_progress") {
      await client.query("COMMIT");
      return NextResponse.json({ submitted: true, duplicate: true });
    }
    const pending = await getPendingAnswerBatch(body.attemptId);
    const pendingAnswers = pending !== null && pending.sessionToken === attempt.rows[0].session_token
      ? pending.answers
      : [];
    if (pendingAnswers.length) {
      for (const answer of pendingAnswers) {
        await client.query(`
          INSERT INTO exam_attempt_answers (exam_attempt_id, exam_set_question_id, selected_labels, is_flagged)
          SELECT $1, esq.id, $2, $3
          FROM exam_set_questions esq
          JOIN exam_attempts ea ON ea.exam_set_id = esq.exam_set_id
          WHERE ea.id = $1 AND esq.question_id = $4
          ON CONFLICT (exam_attempt_id, exam_set_question_id)
          DO UPDATE SET selected_labels = EXCLUDED.selected_labels, is_flagged = EXCLUDED.is_flagged
        `, [body.attemptId, answer.selectedLabels, answer.isFlagged, answer.questionId]);
      }
    }
    await client.query(`
      UPDATE exam_attempts
      SET status = 'auto_submitted',
          submitted_at = now(),
          submit_key = COALESCE(submit_key, $2),
          finalization_source = 'scheduler',
          finalization_event_key = COALESCE(finalization_event_key, $2),
          active_session_id = NULL
      WHERE id = $1
    `, [body.attemptId, body.eventKey]);
    await client.query("COMMIT");
    return NextResponse.json({ submitted: true, duplicate: false });
  } catch {
    await client.query("ROLLBACK").catch(() => undefined);
    return NextResponse.json({ error: "Reconciliation failed" }, { status: 503 });
  } finally {
    client.release();
    await pool.end();
  }
}
