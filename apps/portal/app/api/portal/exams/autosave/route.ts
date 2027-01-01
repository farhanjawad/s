import { NextRequest, NextResponse } from "next/server";
import { liveExamAnswerSchema } from "@scientica/contracts";
import { saveAnswerBatch } from "@/lib/autosave";
import { getPortalPrincipal, requirePortalAttemptScope } from "@/lib/portal-session";
import { Pool } from "pg";

export async function POST(request: NextRequest) {
  const principal = await getPortalPrincipal();
  if (principal?.kind !== "student") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await request.json();
  const parsed = liveExamAnswerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid answer batch" }, { status: 400 });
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
    if (process.env.DATABASE_POOLER_URL) {
      const pool = new Pool({ connectionString: process.env.DATABASE_POOLER_URL });
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const answer = {
          questionId: parsed.data.questionId,
          selectedLabels: parsed.data.selectedLabels,
          isFlagged: parsed.data.isFlagged ?? false,
        };
          await client.query(`
            INSERT INTO exam_attempt_answers (exam_attempt_id, exam_set_question_id, selected_labels, is_flagged)
            SELECT $1, esq.id, $2, $3
            FROM exam_set_questions esq
            JOIN exam_attempts ea ON ea.exam_set_id = esq.exam_set_id
            WHERE ea.id = $1 AND esq.question_id = $4
            ON CONFLICT (exam_attempt_id, exam_set_question_id)
            DO UPDATE SET selected_labels = EXCLUDED.selected_labels, is_flagged = EXCLUDED.is_flagged
          `, [parsed.data.attemptId, answer.selectedLabels, answer.isFlagged, answer.questionId]);
        await client.query("COMMIT");
      } catch {
        await client.query("ROLLBACK");
        throw new Error("Durable autosave unavailable");
      } finally {
        client.release();
        await pool.end();
      }
    }
  } catch {
    return NextResponse.json({ error: "Attempt scope unavailable" }, { status: 503 });
  }
  if (!ownsAttempt) {
    return NextResponse.json({ error: "Forbidden attempt scope" }, { status: 403 });
  }
  try {
    const acknowledged = await saveAnswerBatch(
      parsed.data.attemptId,
      parsed.data.sessionToken,
      [{ questionId: parsed.data.questionId, selectedLabels: parsed.data.selectedLabels, isFlagged: parsed.data.isFlagged ?? false }],
    );
    return NextResponse.json({ confirmed: true, ...acknowledged });
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Autosave unavailable",
      confirmed: false,
      pending: true,
    }, { status: 503 });
  }
}
