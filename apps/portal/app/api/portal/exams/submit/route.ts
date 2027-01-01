import { NextRequest, NextResponse } from "next/server";
import { liveExamSubmissionSchema } from "@scientica/contracts";
import { getPortalPrincipal, requirePortalAttemptScope } from "@/lib/portal-session";
import { getPendingAnswerBatch } from "@/lib/autosave";
import { Pool } from "pg";

export async function POST(request: NextRequest) {
  const principal = await getPortalPrincipal();
  if (principal?.kind !== "student") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = liveExamSubmissionSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid submission" }, { status: 400 });
  }
  if (parsed.data.sessionToken !== principal.sessionToken) {
    return NextResponse.json({ error: "Competing exam session" }, { status: 409 });
  }
  let ownsAttempt: boolean;
  try {
    ownsAttempt = await requirePortalAttemptScope(
      principal.studentId,
      parsed.data.attemptId,
      principal.sessionToken,
    );
  } catch {
    return NextResponse.json({ error: "Attempt scope unavailable" }, { status: 503 });
  }
  if (!ownsAttempt) {
    return NextResponse.json({ error: "Forbidden attempt scope" }, { status: 403 });
  }
  if (!process.env.DATABASE_POOLER_URL) {
    return NextResponse.json({ error: "Submission authority unavailable" }, { status: 503 });
  }
  const pool = new Pool({ connectionString: process.env.DATABASE_POOLER_URL });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const attempt = await client.query(`
      SELECT ea.id, ea.status, ea.active_session_id, ea.deadline_at::text,
             e.ends_at::text
      FROM exam_attempts ea JOIN exams e ON e.id = ea.exam_id
      WHERE ea.id = $1 AND ea.student_id = $2
      FOR UPDATE OF ea
    `, [parsed.data.attemptId, principal.studentId]);
    if (attempt.rowCount !== 1 || attempt.rows[0].status !== "in_progress") {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Attempt is not active" }, { status: 409 });
    }
    if (attempt.rows[0].active_session_id !== principal.sessionToken) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Competing exam session" }, { status: 409 });
    }
    const pending = await getPendingAnswerBatch(parsed.data.attemptId);
    if (pending?.sessionToken === principal.sessionToken) {
      for (const answer of pending.answers) {
        await client.query(`
          INSERT INTO exam_attempt_answers (exam_attempt_id, exam_set_question_id, selected_labels, is_flagged)
          SELECT $1, esq.id, $2, $3
          FROM exam_set_questions esq
          JOIN exam_attempts ea ON ea.exam_set_id = esq.exam_set_id
          WHERE ea.id = $1 AND esq.question_id = $4
          ON CONFLICT (exam_attempt_id, exam_set_question_id)
          DO UPDATE SET selected_labels = EXCLUDED.selected_labels, is_flagged = EXCLUDED.is_flagged
        `, [parsed.data.attemptId, answer.selectedLabels, answer.isFlagged, answer.questionId]);
      }
    }
    await client.query(`
      UPDATE exam_attempts
      SET status = 'submitted',
          submitted_at = now(),
          submit_key = COALESCE(submit_key, $2),
          finalization_source = 'portal',
          finalization_event_key = COALESCE(finalization_event_key, $2),
          active_session_id = NULL
      WHERE id = $1
    `, [parsed.data.attemptId, parsed.data.submitKey]);
    await client.query("COMMIT");
    return NextResponse.json({ submitted: true, attemptId: parsed.data.attemptId });
  } catch {
    await client.query("ROLLBACK").catch(() => undefined);
    return NextResponse.json({ error: "Submission failed" }, { status: 503 });
  } finally {
    client.release();
    await pool.end();
  }
}
